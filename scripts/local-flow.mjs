// Run against the production build with an isolated HTTP double for Supabase.
// The separate SQL suite runs the real migrations and access rules on PostgreSQL.
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomUUID,randomBytes} from 'node:crypto'
import {credentials} from '../app/messenger.ts'

const site='http://127.0.0.1:3431',service='http://127.0.0.1:54381'
const username='alice_01',email='member@example.invalid',password=randomUUID(),auction=randomUUID()
const user={id:randomUUID(),email,email_confirmed_at:new Date().toISOString(),role:'authenticated',aud:'authenticated',user_metadata:{},identities:[{provider:'google'}],app_metadata:{provider:'email'}}
let badSetup=false,profile=null,lookup,link,signup,callback,reset,updated
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,service)
 const parts=[]
 for await(const chunk of req)parts.push(chunk)
 const input=parts.length?JSON.parse(Buffer.concat(parts)):null
 const respond=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 if(url.pathname==='/auth/v1/settings')return respond({external:{email:true,google:true,github:true,facebook:true,twitter:false},disable_signup:false})
 if(url.pathname==='/auth/v1/authorize'){
  const provider=url.searchParams.get('provider')
  const hosts={google:'accounts.google.com',facebook:'www.facebook.com',github:'github.com',x:'x.com'}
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
 if(url.pathname==='/auth/v1/logout')return respond({})
 if(url.pathname==='/auth/v1/user/identities/authorize'){
  if(req.headers.authorization!=='Bearer local-test-access')return respond({message:'No session'},401)
  link=url.searchParams
  if(link.get('provider')==='facebook')return respond({code:400,error_code:'manual_linking_disabled',msg:'Manual linking is disabled'},400)
  return respond({url:'https://github.com/login/oauth/authorize?client_id=local-test-client&redirect_uri='+service+'/auth/v1/callback'})
 }
 if(url.pathname==='/auth/v1/user'){
  if(req.headers.authorization!=='Bearer local-test-access')return respond({message:'No session'},401)
  if(req.method==='PUT')updated=input
  return respond(user)
 }
 if(url.pathname==='/rest/v1/rpc/bidly_pass')return respond(null)
 if(url.pathname==='/rest/v1/rpc/bidly_sealed_login')return respond(lookup&&input.p_ticket===lookup.ticket?lookup.sealed:null)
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
const proc=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3431'],{stdio:'inherit',env:{...process.env,SITE_URL:site,SUPABASE_URL:service,BIDLY_GATE_KEY:randomBytes(40).toString('hex'),BIDLY_X_ENABLED:'true',SUPABASE_PUBLISHABLE_KEY:'local-testing-only'}})
const jar=new Map()
async function send(path,body=null,expected=200){
 const res=await fetch(site+path,{method:body?'POST':'GET',headers:{Origin:site,'Content-Type':'application/json','X-Bidly':'member',Cookie:[...jar].map(([key,value])=>key+'='+value).join('; ')},body:body?JSON.stringify(body):undefined,redirect:'manual'})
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
 await send('/api/market',null,401)
 await post('oauth',{provider:'unknown'},400)
 await post('link',{provider:'github'},401)
 assert.equal((await send('/account/connections',null,307)).pathname,'/login')
 for(const provider of ['google','github','facebook','x']){
  const auth=new URL((await post('oauth',{provider})).url)
  assert.equal(auth.origin,service)
  assert.equal(auth.searchParams.get('provider'),provider)
  assert.equal(auth.searchParams.get('redirect_to'),site+'/auth/callback')
  assert.ok(auth.searchParams.get('code_challenge'))
  jar.clear()
 }
 badSetup=true
 for(const provider of ['google','github','facebook','x'])assert.equal((await post('oauth',{provider},409)).state,'configuration')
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
 assert.match(await send(dst.pathname+dst.search),/Protect your chat/)
 const pair=await credentials(user.id,randomUUID())
 assert.equal((await post('join',{pub:pair.pub,username:'reserved'},409)).state,'taken')
 assert.equal((await post('join',{pub:pair.pub,username})).me,1)
 assert.ok(!lookup.sealed.includes(email))
 assert.equal((await post('chat',{pub:pair.pub})).me,1)
 assert.equal((await send('/api/market')).name,username)
 assert.equal((await send(dst.pathname+dst.search,null,307)).searchParams.get('auction'),auction)
 assert.match(await send('/account/connections'),/Connected accounts/)
 assert.equal((await post('link',{provider:'google'},409)).state,'linked')
 assert.equal((await post('link',{provider:'facebook'},409)).state,'manual')
 const provider=new URL((await post('link',{provider:'github'})).url)
 assert.equal(provider.hostname,'github.com')
 assert.equal(link.get('redirect_to'),site+'/auth/callback')
 assert.ok(link.get('code_challenge'))
 user.identities.push({provider:'github'})
 const linked=await send('/auth/callback?code=local-link',null,303)
 assert.equal(linked.pathname,'/account/connections')
 assert.equal(linked.searchParams.get('linked'),'github')
 assert.doesNotMatch(await send(linked.pathname+linked.search),/Connect GitHub/)
 await send('/api/auth?logout=1',{},303)
 await send('/api/market',null,401)
 assert.equal((await post('signin',{email,password:'wrong'},401)).state,'credentials')
 for (const identifier of ['absent',username])assert.equal((await post('signin',{identifier,password:'wrong'},401)).state,'credentials')
 assert.equal((await post('signin',{identifier:' ALICE_01 ',password})).state,'ok')
 assert.equal((await send('/api/market')).name,username)
 await send('/api/auth?logout=1',{},303)
 assert.equal((await post('signin',{identifier:email,password})).state,'ok')
 profile.username=null
 assert.match(await send('/login'),/Choose a username/)
 assert.equal((await post('name',{username})).state,'ok')
 assert.equal(profile.pub,pair.pub)
 assert.equal((await send('/api/market')).me,1)
 await send('/api/auth?logout=1',{},303)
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
 await post('link',{provider:'x'},503) // The test double returns GitHub for this request.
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
