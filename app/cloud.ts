import 'server-only'
import {cache} from 'react'
import {cookies} from 'next/headers'
import {createServerClient} from '@supabase/ssr'
import {normalizeHandle} from './handles'
import {none,isPlatform} from './social'
import {MarketError} from './market'
import {authCookies,projectUrl,publishable} from './settings'

export async function authClient(){
 const jar=await cookies()
 if(!projectUrl||!publishable)throw Error('Missing Auth settings')
 return createServerClient(projectUrl,publishable,{cookieOptions:authCookies,cookies:{
   getAll:()=>jar.getAll(),
   setAll(values){
     try{for(const {name,value,options} of values)jar.set(name,value,options)}
     catch{/* Read-only server components refresh in the Next proxy. */}
   }
 },global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}})
}
export async function providers(){
 const off=none
 if(!projectUrl||!publishable)return off
 try{
  const res=await fetch(projectUrl+'/auth/v1/settings',{headers:{apikey:publishable},next:{revalidate:60},signal:AbortSignal.timeout(5500)})
  if(!res.ok)return off
  const {external,disable_signup}=await res.json()
  return {email:external?.email===true,google:external?.google===true,github:external?.github===true,
   facebook:external?.facebook===true,
   // Supabase versions that only list 'twitter' omit the separate X OAuth 2.0 switch.
   x:external?.x===true||(external?.x===undefined&&process.env.BIDLY_X_ENABLED==='true'),signup:disable_signup===false}
 }catch{return off}
}
export async function rpc(name:string,params:Record<string,unknown>){
 const {data,error}=await (await authClient()).rpc(name,params)
 if(error){
  if(error.code==='42501'||error.code==='PGRST301')throw new MarketError('Sign in to continue.',401)
  throw new Error('Bidly database '+error.code)
 }
 if(data?.error)throw new MarketError(data.error,data.status||400)
 return data
}
export const identity=cache(async()=>{
 if(!(await cookies()).getAll().some(c=>c.name.startsWith('sb-')&&c.name.includes('auth-token')&&!c.name.endsWith('-verifier')))return null
 const {data:{user},error}=await (await authClient()).auth.getUser()
 if(error||!user?.email_confirmed_at||!user.email||user.is_anonymous)return null
 const linked=(user.identities||[]).map(i=>i.provider).filter(isPlatform)
 return {uid:user.id,email:user.email,linked,suggestion:normalizeHandle(user.user_metadata?.bidly_handle)||''}
})
type Profile={id:number;pub:string;username:string|null}
export const currentAccount=cache(async()=>{
 const user=await identity()
 if(!user)return null
 const profile=await rpc('bidly_me',{}) as Profile|null
 return {...user,profile}
})
export async function member(){
 const account=await currentAccount()
 return account?.profile?{id:account.profile.id,name:account.profile.username||account.email}:null
}
