import {cookies} from 'next/headers'
import {NextResponse} from 'next/server'
import {normalizeHandle,openLogin,protectLogin,ticket} from '../../handles'
import {sameOriginLogoutForm,sessionCookie} from '../../logout'
import {isPlatform,safeProviderURL} from '../../social'
import {configurationIssue,googleConfiguration} from '../../oauth-check'
import {authClient,identity,providers,rpc} from '../../cloud'
import {authCookies,projectUrl,siteOrigin} from '../../settings'
import {validCode} from '../../pass-data'
import {MarketError} from '../../market'
const headers={'Cache-Control':'private, no-store'}
const reply=(status:number,state:string,extra:Record<string,unknown>={})=>Response.json({state,...extra},{status,headers})
export async function POST(req:Request){
 try{
  const origin=siteOrigin()
  const logout=new URL(req.url).searchParams.get('logout')==='1'
  const validOrigin=req.headers.get('origin')===origin||(logout&&sameOriginLogoutForm(req.headers))
  if(!validOrigin||req.headers.get('sec-fetch-site')==='cross-site')return reply(403,'forbidden')
  const jar=await cookies()
  if(logout){
    const original=jar.getAll()
    // End this browser's session even when the refresh token is stale or
    // Supabase cannot confirm revocation. Include any chunk created by a refresh.
    try{
      const client=await authClient(AbortSignal.timeout(6500))
      const {error}=await client.auth.signOut({scope:'local'})
      if(error)console.warn('Bidly logout revocation was not confirmed')
    }catch{console.warn('Bidly logout revocation was unavailable')}
    const names=new Set([...original,...jar.getAll()].map(c=>c.name))
    for(const name of names){
      if(sessionCookie(name,projectUrl))jar.set(name,'',{...authCookies,maxAge:0,expires:new Date(0)})
    }
    if(req.headers.get('x-bidly')==='logout')return reply(200,'signed-out')
    return NextResponse.redirect(origin+'/login',{status:303,headers})
  }
  const client=await authClient()
  if(req.headers.get('x-bidly')!=='member'||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>4096)return reply(400,'invalid')
  const {action,email,password,provider,auction,pub,username,identifier}=await req.json()
  const name=normalizeHandle(username)
  const onError=(error:{code?:string;status?:number})=>{
   if(error.status===429||error.code?.includes('rate_limit'))return reply(429,'rate')
   if(error.code==='email_not_confirmed')return reply(403,'unconfirmed')
   if(error.code==='email_address_not_authorized'||error.code==='email_address_invalid'||error.code==='unexpected_failure')return reply(503,'delivery')
   if(error.code==='weak_password'||error.code==='same_password')return reply(400,'password')
   if(error.code==='invalid_credentials')return reply(401,'credentials')
   if(error.code==='manual_linking_disabled')return reply(409,'manual')
   if(error.code==='identity_already_exists')return reply(409,'linked')
   if(error.code==='user_already_exists')return reply(200,'check')
   return reply(503,'retry')
  }
  if(action==='join'||action==='name'){
    const user=await identity()
    if(!user)return reply(401,'signin')
    if(!name)return reply(400,'username')
    if(action==='join'&&(typeof pub!=='string'||!/^[a-zA-Z0-9+/]{43}=$/.test(pub)))return reply(400,'invalid')
    const profile=await rpc('bidly_join',{p_handle:name,p_ticket:ticket(name),p_sealed:protectLogin(name,user.uid,user.email),p_pub:action==='join'?pub:null})
    return reply(200,'ok',{me:profile.id})
  }
  if(action==='chat'){
    const user=await identity()
    if(!user)return reply(401,'signin')
    if(typeof pub!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(pub))return reply(400,'invalid')
    const profile=await rpc('bidly_me',{})
    if(!profile||profile.pub!==pub)return reply(403,'wrongchat')
    return reply(200,'ok',{me:profile.id})
  }
  const needPass=['register','signin','update'].includes(action)
  if(needPass&&(typeof password!=='string'||password.length>128||!password||(action!=='signin'&&password.length<12)))return reply(400,'password')
  if(action==='update'){
    if(!await identity())return reply(401,'signin')
    const {error}=await client.auth.updateUser({password})
    return error?onError(error):reply(200,'ok')
  }
  const callback=origin+'/auth/callback'
  function remember(){
   const id=validCode(auction)?auction:''
   jar.set('bidly-flow',(action==='forgot'?'reset':'login')+'.'+id,{...authCookies,maxAge:3600})
  }
  if(action==='oauth'||action==='link'){
    if(!isPlatform(provider))return reply(400,'invalid')
    const owner=action==='link'?await identity():null
    if(action==='link'&&!owner)return reply(401,'signin')
    if(owner?.linked.includes(provider))return reply(409,'linked')
    if(!(await providers())[provider])return reply(409,'provider')
    // Use the provider's default scopes, including the email scope requested by Supabase.
    const args={provider,options:{redirectTo:callback,skipBrowserRedirect:true}}
    const {data,error}=owner?await client.auth.linkIdentity(args):await client.auth.signInWithOAuth(args)
    if(error)return onError(error)
    if(!data.url)return reply(503,'retry')
    if(owner){
      if(!safeProviderURL(provider,data.url))return reply(503,'retry')
      const issue=configurationIssue(provider,data.url,projectUrl)||(provider==='google'?await googleConfiguration(data.url):null)
      if(issue)return reply(409,issue)
      jar.set('bidly-flow','link.'+provider+'.'+owner.uid,{...authCookies,maxAge:900})
    }else{
      const url=new URL(data.url)
      if(url.origin!==new URL(projectUrl).origin||url.pathname!=='/auth/v1/authorize'||url.searchParams.get('provider')!==provider)return reply(503,'retry')
      // Leave the real PKCE request and its cookies to the browser. Check only public
      // provider metadata here, never the user's verifier, session or authorization code.
      const check=new URL(url.pathname,url.origin)
      check.search=new URLSearchParams({provider,redirect_to:callback}).toString()
      try{
        const response=await fetch(check,{redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(4200)})
        const destination=response.headers.get('location')
        if(destination&&safeProviderURL(provider,destination)){
          const issue=configurationIssue(provider,destination,projectUrl)||(provider==='google'&&url.protocol==='https:'?await googleConfiguration(destination):null)
          if(issue)return reply(409,issue)
        }else if(response.status===400||response.status===422)return reply(409,'configuration')
      }catch{/* An unavailable diagnostic must not prevent a normal provider login. */}
      remember()
    }
    return reply(200,'oauth',{url:data.url})
  }
  if(action==='signin'){
   const start=Date.now()
   const invalid=async()=>{
     // Same outward error and minimum delay for unknown handles and rejected passwords.
     const remaining=650+Math.floor(Math.random()*110)-(Date.now()-start)
     if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining))
     return reply(401,'credentials')
   }
   const raw=typeof identifier==='string'?identifier:email
   if(typeof raw!=='string'||raw.length>254||!raw.trim())return invalid()
   let address=raw.trim(),owner:string|undefined
   if(!address.includes('@')){
     const handle=normalizeHandle(address)
     if(!handle)return invalid()
     const sealed=await rpc('bidly_sealed_login',{p_ticket:ticket(handle)})
     const resolved=openLogin(handle,sealed)
     if(!resolved)return invalid()
     address=resolved.email;owner=resolved.uid
   }
   const {data,error}=await client.auth.signInWithPassword({email:address,password})
   if(error)return error.code==='invalid_credentials'?invalid():onError(error)
   if(owner&&data.user?.id!==owner){
     await client.auth.signOut({scope:'local'})
     return invalid()
   }
   if(!data.user?.email_confirmed_at)return reply(403,'unconfirmed')
   jar.delete('bidly-flow')
   return reply(200,'ok')
  }
  if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email))return reply(400,'email')
  if(action==='register'){
   if(!name)return reply(400,'username')
   const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:callback,data:{bidly_handle:name}}})
   if(error)return onError(error)
   if(data.session&&data.user?.email_confirmed_at)return reply(200,'ok')
   remember()
   return reply(200,'check')
  }
  if(action==='forgot'){
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:callback})
    if(error)return onError(error)
    remember()
    return reply(200,'check')
  }
  return reply(400,'invalid')
 }catch(e){
  if(e instanceof MarketError)return reply(e.status,e.status===409?'taken':e.message==='Check your chat passphrase.'?'wrongchat':'retry')
  return reply(503,'retry')
 }
}
