import {safeProviderURL,type Platform} from './social.ts'

// These are only sanity checks. A provider can still reject a revoked ID or wrong secret.
export function configurationIssue(provider:Platform,target:string,project:string){
 if(!safeProviderURL(provider,target))return 'provider'
 const query=new URL(target).searchParams
 const id=query.get('client_id')?.trim()||''
 if(query.get('redirect_uri')!==new URL('/auth/v1/callback',project).href)return 'configuration'
 if(!id||/\s/.test(id))return 'configuration'
 if(provider==='facebook'&&!/^\d+$/.test(id))return 'configuration'
 if(provider==='google'&&!id.endsWith('.apps.googleusercontent.com'))return 'configuration'
 if((provider==='github'||provider==='x')&&id.length<8)return 'configuration'
 return null
}

// No user state, cookies or PKCE values go into the anonymous configuration check.
// Only a specific Google configuration rejection blocks sign-in. Network failures fall through.
export async function googleConfiguration(target:string,request=fetch){
 const actual=new URL(target)
 if(actual.origin!=='https://accounts.google.com')return null
 const check=new URL('/o/oauth2/v2/auth','https://accounts.google.com')
 for(const k of ['client_id','redirect_uri','scope','response_type']){
  const value=actual.searchParams.get(k)
  if(value)check.searchParams.set(k,value)
 }
 try{
  const r=await request(check,{redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(3200),next:{revalidate:60}})
  const location=r.headers.get('location')
  if(!location)return null
  const dest=new URL(location,check)
  if(dest.origin!==check.origin||!dest.pathname.endsWith('/oauth/error'))return null
  const reason=Buffer.from(dest.searchParams.get('authError')||'','base64url').toString()
  if(reason.includes('redirect_uri_mismatch'))return 'redirect'
  if(/invalid_client|deleted_client/.test(reason))return 'configuration'
 }catch{}
 return null
}
