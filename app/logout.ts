export const logoutPath='/api/auth?logout=1'
export const logoutNotice='bidly.signed-out'

// A native POST from a page with no-referrer sends Origin: null. Accept that
// case only for a same-origin form navigation, never a JSON request.
export function sameOriginForm(headers:Headers){
 const origin=headers.get('origin')
 return (origin===null||origin==='null')&&headers.get('sec-fetch-site')==='same-origin'&&
  headers.get('sec-fetch-mode')==='navigate'&&
  headers.get('content-type')?.split(';')[0].trim()==='application/x-www-form-urlencoded'
}

export const sameOriginLogoutForm=sameOriginForm

export function sessionCookie(name:string,project:string){
 if(name==='bidly-flow')return true
 if(!project)return false
 const prefix='sb-'+new URL(project).hostname.split('.')[0]+'-auth-token'
 return name===prefix||name.startsWith(prefix+'.')||name.startsWith(prefix+'-')
}

export async function requestLogout(request:typeof fetch=fetch){
 const response=await request(logoutPath,{
  method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
  headers:{'X-Bidly':'logout','Content-Type':'application/json'},body:'{}',
  signal:AbortSignal.timeout(15000)
 })
 if(!response.ok|| (await response.json()).state!=='signed-out')throw new Error('Sign out failed')
}
