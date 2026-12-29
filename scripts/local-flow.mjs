// Run against the production build with an isolated HTTP double for Supabase.
// The separate SQL suite runs the real migrations and access rules on PostgreSQL.
import {postForm,formHeaders} from './native-form.mjs'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomUUID,randomBytes} from 'node:crypto'
import {newPair} from '../app/messenger.ts'

const site='http://127.0.0.1:3431',service='http://127.0.0.1:54381'
const username='alice_01',email='member@example.invalid',password=randomUUID(),auction=randomUUID()
const user={id:randomUUID(),email,email_confirmed_at:new Date().toISOString(),role:'authenticated',aud:'authenticated',user_metadata:{},identities:[{provider:'google'}],app_metadata:{provider:'email'}}
let logoutStatus=200,logouts=0,manual=false,badSetup=false,profile=null,lookup,link,signup,callback,reset,updated
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,service)
 const parts=[]
 for await(const chunk of req)parts.push(chunk)
 const input=parts.length?JSON.parse(Buffer.concat(parts)):null
 const respond=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 if(url.pathname==='/reverse'){
  assert.equal(req.headers.authorization,undefined)
  assert.equal(req.headers.cookie,undefined)
  assert.equal(url.searchParams.get('lat'),'14.5995')
  assert.equal(url.searchParams.get('lon'),'120.9842')
  assert.equal(url.searchParams.get('limit'),'1')
  return respond({features:[{properties:{city:'Manila',state:'Metro Manila',country:'Philippines',street:'Quezon Boulevard',postcode:'1001',district:'Quiapo'}}]})
 }
 if(url.pathname==='/auth/v1/settings')return respond({external:{email:true,google:true,github:true,facebook:true,twitter:true,x:true},disable_signup:false})
 if(url.pathname==='/auth/v1/authorize'){
  const provider=url.searchParams.get('provider')
  const hosts={google:'accounts.google.com',github:'github.com',facebook:'www.facebook.com'}
  const client_id=badSetup?'wrong':provider==='google'?'test.apps.googleusercontent.com':'123456789101112'
  const dest=new URL('https://'+hosts[provider]+'/authorize')
  dest.search=new URLSearchParams({client_id,redirect_uri:service+'/auth/v1/callback'})
  res.writeHead(302,{Location:dest.href});return res.end()
 }
 if(url.pathname==='/auth/v1/signup'){user.user_metadata=input.data;signup={input,redirect:url.searchParams.get('redirect_to')};return respond({...user,email_confirmed_at:null})}
 if(url.pathname==='/auth/v1/recover'){reset={input,redirect:url.searchParams.get('redirect_to')};return respond({})}
 if(url.pathname==='/auth/v1/token'){
  if(url.searchParams.get('grant_type')==='pkce')callback=input
  else if(input.email!==email||input.password!==password)return respond({code:400,error_code:'invalid_credentials',msg:'Invalid credentials'},400)
  return respond({access_token:'local-test-access',refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer',user})
 }
 if(url.pathname==='/auth/v1/logout'){
  assert.equal(req.headers.authorization,'Bearer local-test-access')
  assert.equal(url.searchParams.get('scope'),'local')
  logouts++
  return logoutStatus===200?respond({}):respond({code:logoutStatus,msg:'Mock Auth unavailable'},logoutStatus)
 }
 if(url.pathname==='/auth/v1/user/identities/authorize'){
  if(req.headers.authorization!=='Bearer local-test-access')return respond({message:'No session'},401)
  link=url.searchParams
  if(!manual)return respond({code:400,error_code:'manual_linking_disabled',msg:'Manual linking is disabled'},400)
  if(link.get('provider')==='facebook')return respond({url:'https://www.facebook.com/dialog/oauth?client_id=123456789012345&redirect_uri='+service+'/auth/v1/callback'})
  return respond({url:'https://github.com/login/oauth/authorize?client_id=local-test-client&redirect_uri='+service+'/auth/v1/callback'})
 }
 if(url.pathname==='/auth/v1/user'){
  if(req.headers.authorization!=='Bearer local-test-access')return respond({message:'No session'},401)
  if(req.method==='PUT')updated=input
  return respond(user)
 }
 if(url.pathname==='/rest/v1/rpc/bidly_pass')return respond(null)
 if(url.pathname==='/rest/v1/rpc/bidly_sealed_login')return respond(lookup&&input.p_ticket===lookup.ticket?lookup.sealed:null)
 if(url.pathname==='/rest/v1/rpc/bidly_device'){
  assert.equal(req.headers.authorization,'Bearer local-test-access')
  assert.deepEqual(input,{p_pub:profile.pub})
  return respond({me:profile.id})
 }
 if(['/rest/v1/rpc/bidly_me','/rest/v1/rpc/bidly_join'].includes(url.pathname)){
  if(req.headers.authorization!=='Bearer local-test-access')return respond({code:'42501'},401)
  if(input.p_handle==='reserved')return respond({error:'Username taken.',status:409})
  if(input.p_pub&&!profile){
   profile={id:1,pub:input.p_pub,username:input.p_handle}
   lookup={ticket:input.p_ticket,sealed:input.p_sealed}
  }
  if(input.p_handle&&!input.p_pub&&profile&&!profile.username)profile.username=input.p_handle
  return respond(profile)
 }
 if(url.pathname==='/rest/v1/rpc/bidly_feed')return respond({me:1,lots:[],inbox:[],detail:null,now:Date.now()})
 return respond({message:'Unexpected request'},404)
})
server.listen(54381,'127.0.0.1')
await once(server,'listening')
const proc=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3431'],{stdio:'inherit',env:{...process.env,SITE_URL:site,SUPABASE_URL:service,BIDLY_GEOCODER_URL:service,BIDLY_GATE_KEY:randomBytes(40).toString('hex'),SUPABASE_PUBLISHABLE_KEY:'local-testing-only'}})
const jar=new Map()
async function send(path,body=null,expected=200,custom={}){
 const Cookie=[...jar].map(([key,value])=>key+'='+value).join('; ')
 const res=body instanceof URLSearchParams?await postForm(new URL(path,site),{...custom,Cookie}):
  await fetch(site+path,{method:body?'POST':'GET',headers:{Origin:site,'Content-Type':'application/json','X-Bidly':'member',...custom,Cookie},body:body?JSON.stringify(body):undefined,redirect:'manual'})
 const raw=await res.text()
 assert.equal(res.status,expected,path+' returned '+res.status+' '+raw.slice(0,100))
 for(const line of res.headers.getSetCookie()){
  const cookie=line.split(';')[0],at=cookie.indexOf('=')
  if(cookie.slice(at+1))jar.set(cookie.slice(0,at),cookie.slice(at+1));else jar.delete(cookie.slice(0,at))
  if(cookie.slice(at+1))assert.match(line,/HttpOnly/i)
 }
 if(res.status===303||res.status===307)return new URL(res.headers.get('Location'),site)
 return res.headers.get('Content-Type')?.includes('application/json')?JSON.parse(raw):raw
}
const post=(action,params={},status=200)=>send('/api/auth',{action,auction,...params},status)
try{
 await new Promise(ok=>setTimeout(ok,1100))
 assert.equal((await send('/api/health')).ok,true)
 for(const [path,title] of [['/privacy','Privacy policy'],['/data-deletion','Data deletion instructions']]){
  const page=await send(path)
  assert.ok(page.includes('<h1>'+title+'</h1>')&&page.includes('mailto:')&&page.includes('Facebook'))
 }
 const signedOut=await send('/login')
 for(const path of ['/privacy','/data-deletion'])assert.ok(signedOut.includes('href="'+path+'"'))
 const manila=await send('/places/m.json')
 assert.ok(manila.includes('Manila, Metro Manila, Philippines'))
 assert.equal((await send('/places/centers-m.json'))['Manila, Metro Manila, Philippines'].length,2)
 assert.ok((await send('/places/grid-10-30.json')).some(row=>row[2]==='Manila, Metro Manila, Philippines'))
 const pin={lat:14.59951,lng:120.98421}
 await send('/api/location',pin,401)
 await send('/api/location',pin,403,{'Sec-Fetch-Site':'cross-site'})
 await send('/api/market',null,401)
 assert.match(signedOut,/<form[^>]*action="\/auth\/start"[^>]*method="post"/i)
 const start=new URL('/auth/start',site)
 const mobile={...formHeaders,'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/MessengerForiOS;]'}
 for(const bad of [{Origin:'https://other.invalid'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Mode':'cors'}]){
  assert.equal((await postForm(start,{...mobile,...bad},'provider=facebook')).status,403)
 }
 assert.equal((await postForm(start,mobile,'provider=x')).status,400)
 for(const provider of ['facebook','google','github']){
  const id=randomUUID()
  const r=await postForm(start,provider==='facebook'?mobile:{...mobile,Origin:site},'provider='+provider+'&auction='+id)
  assert.equal(r.status,303)
  const auth=new URL(r.headers.get('location'))
  assert.equal(auth.origin+auth.pathname,service+'/auth/v1/authorize')
  assert.equal(auth.searchParams.get('provider'),provider)
  assert.equal(auth.searchParams.get('redirect_to'),site+'/auth/callback')
  assert.ok(auth.searchParams.get('code_challenge'))
  assert.ok(r.headers.getSetCookie().some(c=>c.includes('code-verifier=')&&c.includes('HttpOnly')))
  assert.ok(r.headers.getSetCookie().some(c=>c.startsWith('bidly-flow=login.'+id)))
  for(const line of r.headers.getSetCookie()){
   const pair=line.split(';')[0],at=pair.indexOf('=')
   jar.set(pair.slice(0,at),pair.slice(at+1))
  }
  const back=await send('/auth/callback?code=mobile-test',null,303)
  assert.equal(back.origin+back.pathname,site+'/login')
  assert.equal(back.searchParams.get('auction'),id)
  assert.equal(back.searchParams.has('failed'),false)
  assert.ok(callback.code_verifier)
  assert.equal(jar.has('bidly-flow'),false)
  jar.clear()
 }
 await post('oauth',{provider:'unknown'},400)
 await post('link',{provider:'github'},401)
 assert.equal((await send('/account/connections',null,307)).pathname,'/login')
 for(const provider of ['google','github','facebook']){
  const auth=new URL((await post('oauth',{provider})).url)
  assert.equal(auth.origin,service)
  assert.equal(auth.searchParams.get('provider'),provider)
  assert.equal(auth.searchParams.get('redirect_to'),site+'/auth/callback')
  assert.ok(auth.searchParams.get('code_challenge'))
  jar.clear()
 }
 badSetup=true
 for(const provider of ['google','github','facebook'])assert.equal((await post('oauth',{provider},409)).state,'configuration')
 badSetup=false
 await post('register',{username:'bad@name',email,password},400)
 assert.equal((await post('register',{username,email,password})).state,'check')
 assert.equal(signup.input.data.bidly_handle,username)
 assert.equal(signup.redirect,site+'/auth/callback')
 assert.equal(signup.input.email,email)
 assert.ok(signup.input.code_challenge)
 const dst=await send('/auth/callback?code=local-test',null,303)
 assert.equal(dst.searchParams.get('auction'),auction)
 assert.equal(dst.origin,site)
 assert.ok(callback.code_verifier)
 assert.match(await send(dst.pathname+dst.search),/Choose a username/)
 const pair=newPair()
 assert.equal((await post('join',{pub:pair.pub,username:'reserved'},409)).state,'taken')
 assert.equal((await post('join',{pub:pair.pub,username})).me,1)
 assert.ok(!lookup.sealed.includes(email))
 await post('device',{owner:randomUUID(),pub:pair.pub},401)
 await post('device',{owner:user.id,pub:'bad'},400)
 assert.equal((await post('device',{owner:user.id,pub:pair.pub})).me,1)
 await send('/api/location',{lat:14,lng:199},400)
 assert.deepEqual((await send('/api/location',pin)).address,{city:'Manila',region:'Metro Manila',country:'Philippines',district:'Quiapo',street:'Quezon Boulevard',postal:'1001'})
 assert.equal((await send('/login?unlock=1&auction='+auction,null,307)).searchParams.get('auction'),auction)
 assert.equal((await send('/api/market')).name,username)
 assert.equal((await send(dst.pathname+dst.search,null,307)).searchParams.get('auction'),auction)
 assert.match(await send('/account/connections'),/Connected accounts/)
 assert.equal((await post('link',{provider:'google'},409)).state,'linked')
 for(const provider of ['x','twitter']){
  for(const action of ['oauth','link'])assert.equal((await post(action,{provider},400)).state,'invalid')
 }
 assert.equal((await post('link',{provider:'github'},409)).state,'manual')
 manual=true
 for(const [provider,host,label] of [['github','github.com','GitHub'],['facebook','www.facebook.com','Facebook']]){
  const redirect=new URL((await post('link',{provider})).url)
  assert.equal(redirect.hostname,host)
  assert.equal(link.get('redirect_to'),site+'/auth/callback')
  assert.ok(link.get('code_challenge'))
  user.identities.push({provider})
  const linked=await send('/auth/callback?code=local-link',null,303)
  assert.equal(linked.pathname,'/account/connections')
  assert.equal(linked.searchParams.get('linked'),provider)
  assert.ok(!(await send(linked.pathname+linked.search)).includes('Connect '+label))
  assert.equal((await post('link',{provider},409)).state,'linked')
 }
 const form=formHeaders
 const path='/api/auth?logout=1'
 await send(path,new URLSearchParams(),403,{...form,'Sec-Fetch-Site':'cross-site'})
 await send('/api/auth',new URLSearchParams(),403,form)
 assert.equal((await send('/api/market')).me,1)
 assert.equal(logouts,0)
 const cookie=[...jar.keys()].find(name=>name.endsWith('-auth-token'))
 assert.ok(cookie)
 jar.set('bidly-flow','login.'+auction)
 jar.set(cookie+'-code-verifier','test-verifier')
 jar.set('language','fil')
 const landing=await send(path,new URLSearchParams(),303,form)
 assert.equal(landing.href,site+'/login')
 assert.equal(logouts,1)
 assert.deepEqual([...jar.keys()],['language'])
 assert.match(await send('/login'),/Sign in to Bidly/)
 assert.match(await send('/'),/Sign in to Bidly/)
 await send('/api/market',null,401)
 assert.equal((await post('signin',{email,password:'wrong'},401)).state,'credentials')
 for (const identifier of ['absent',username])assert.equal((await post('signin',{identifier,password:'wrong'},401)).state,'credentials')
 assert.equal((await post('signin',{identifier:' ALICE_01 ',password})).state,'ok')
 assert.equal((await send('/api/market')).name,username)
 const token=jar.get(cookie)
 jar.delete(cookie)
 jar.set(cookie+'.0',token.slice(0,80))
 jar.set(cookie+'.1',token.slice(80))
 assert.equal((await send('/api/market')).me,1)
 assert.equal((await send(path,{},200,{'X-Bidly':'logout'})).state,'signed-out')
 assert.equal(logouts,2)
 assert.deepEqual([...jar.keys()],['language'])
 await send('/api/market',null,401)
 assert.equal((await post('signin',{identifier:email,password})).state,'ok')
 profile.username=null
 assert.match(await send('/login'),/Choose a username/)
 assert.equal((await post('name',{username})).state,'ok')
 assert.equal(profile.pub,pair.pub)
 assert.equal((await send('/api/market')).me,1)
 logoutStatus=400
 assert.equal((await send(path,{},200,{'X-Bidly':'logout'})).state,'signed-out')
 assert.equal(logouts,3)
 assert.deepEqual([...jar.keys()],['language'])
 await send('/api/market',null,401)
 logoutStatus=200
 assert.equal((await send(path,{},200,{'X-Bidly':'logout'})).state,'signed-out')
 assert.equal((await post('forgot',{email})).state,'check')
 assert.equal(reset.input.email,email)
 const update=await send('/auth/callback?code=local-recovery',null,303)
 assert.equal(update.searchParams.get('reset'),'1')
 assert.equal((await post('update',{password})).state,'ok')
 assert.equal(updated.password,password)
 assert.equal((await send('/api/market')).me,1)
 const invalid=await send('/auth/callback?next=https://example.invalid',null,303)
 assert.equal(invalid.origin,site)
 assert.equal(invalid.searchParams.get('failed'),'1')
 user.identities=[{provider:'github'}]
 await post('link',{provider:'google'},503) // The test double returns GitHub for this request.
 user.identities=[{provider:'google'}]
 await post('link',{provider:'github'})
 user.id=randomUUID()
 const mismatch=await send('/auth/callback?code=different-owner',null,303)
 assert.equal(mismatch.searchParams.get('failed'),'1')
 await send('/api/market',null,401)
 console.log('Local registration, username/email login, OAuth, linking, auction return, chat, password reset and logout passed')
}finally{
 proc.kill('SIGTERM')
 server.closeAllConnections()
 server.close()
}
