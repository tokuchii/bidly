import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const base=new URL(process.argv[2]),project=new URL(process.argv[3])
const site=base.origin
const call=(path,init={})=>fetch(new URL(path,base),{...init,signal:AbortSignal.timeout(20000),redirect:'manual'})
const login=await call('/login')
assert.equal(login.status,200)
const body=await login.text()
assert.ok(body.includes('Username or email')&&body.includes('autoComplete="username"')&&body.includes('autoComplete="current-password"'))
for(const provider of ['Google','GitHub','Facebook']){
 const button=body.match(new RegExp('<button[^>]*aria-label="Continue with '+provider+'"[^>]*>'))
 assert.ok(button&&!button[0].includes('disabled'),provider+' must be enabled')
}
const signup=await (await call('/login?register=1')).text()
assert.ok(signup.includes('name="username"')&&signup.includes('type="email"')&&signup.includes('name="repeat"'))
assert.doesNotMatch(body+signup,/src="\/x\.svg"/i)
assert.match(signup,/aria-label="Continue with Facebook"/)
console.log('Login and registration fields verified, Google, GitHub and Facebook offered')
const headers={Origin:site,'X-Bidly':'member','Content-Type':'application/json'}
const post=(action,params={})=>call('/api/auth',{method:'POST',headers,body:JSON.stringify({action,...params})})
for(const provider of ['x','twitter']){
 for(const action of ['oauth','link'])assert.equal((await post(action,{provider})).status,400)
}
console.log('Removed providers are rejected by both sign-in and linking')
for(const provider of ['google','github','facebook'])assert.equal((await post('link',{provider})).status,401)
const guest=await call('/account/connections')
assert.equal(guest.status,307)
assert.equal(new URL(guest.headers.get('location'),base).pathname,'/login')
console.log('Private account page and linking API require a session')
const hostname={google:'accounts.google.com',github:'github.com',facebook:'www.facebook.com'}
const missing=[]
for(const [provider,expected] of Object.entries(hostname)){
 const auction=randomUUID()
 const result=await post('oauth',{provider,auction})
 const returned=await result.json()
 if(result.status===409&&['redirect','configuration'].includes(returned.state)){
  console.log(provider,'requires',returned.state==='redirect'?'a registered OAuth redirect URI':'a provider-issued Client ID and matching secret')
  missing.push(provider)
  continue
 }
 assert.equal(result.status,200,provider+' sign-in')
 const start=new URL(returned.url)
 assert.equal(start.origin,project.origin)
 assert.equal(start.pathname,'/auth/v1/authorize')
 assert.equal(start.searchParams.get('redirect_to'),site+'/auth/callback')
 assert.equal(start.searchParams.get('provider'),provider)
 assert.ok(start.searchParams.get('code_challenge'))
 const jar=result.headers.getSetCookie()
 assert.ok(jar.some(line=>line.includes('code-verifier')&&/HttpOnly/i.test(line)&&/Secure/i.test(line)))
 const resp=await call(start)
 assert.equal(resp.status,302,provider+' authorization')
 const destination=new URL(resp.headers.get('location'))
 assert.equal(destination.hostname,expected)
 assert.equal(destination.searchParams.get('redirect_uri'),project.origin+'/auth/v1/callback')
 if(provider==='facebook'){
  assert.match(destination.searchParams.get('client_id')||'',/^\d+$/)
  assert.ok(destination.searchParams.get('scope')?.split(/[ ,]+/).includes('email'))
 }
 console.log(provider,resp.status,destination.hostname,'(stopped before consent)')
 // Return our own uncompleted flow as a cancellation. No account credentials or provider session are used.
 if(provider==='google'||provider==='facebook'){
  const state=destination.searchParams.get('state')
  assert.ok(state)
  const stop=new URL('/auth/v1/callback',project)
  stop.search=new URLSearchParams({error:'access_denied',error_description:'User cancelled sign-in',state})
  const cancel=await call(stop)
  assert.equal(cancel.status,302)
  const back=new URL(cancel.headers.get('location'))
  assert.equal(back.origin+back.pathname,site+'/auth/callback','Check the Site URL and redirect allowlist in Supabase Auth')
  const end=await call(back,{headers:{Cookie:jar.map(line=>line.split(';')[0]).join('; ')}})
  assert.equal(end.status,303)
  const loginUrl=new URL(end.headers.get('location'),base)
  assert.equal(loginUrl.origin,site)
  assert.equal(loginUrl.pathname,'/login')
  assert.equal(loginUrl.searchParams.get('auction'),auction)
  assert.equal(loginUrl.searchParams.get('failed'),'1')
  console.log(provider,'returned via Supabase to Bidly and the auction was preserved on cancellation')
 }
}

if(missing.length){
 console.log('External configuration still needed for '+missing.join(', '))
 process.exitCode=2
}
