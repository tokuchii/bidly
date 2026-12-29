import {cookies} from 'next/headers'
import {NextResponse} from 'next/server'
import {authClient,providers} from '../../cloud'
import {sameOriginForm} from '../../logout'
import {validCode} from '../../pass-data'
import {authCookies,projectUrl,siteOrigin} from '../../settings'
import {isPlatform} from '../../social'

const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}
const reject=(status:number)=>new Response(null,{status,headers})

// A normal, top-level form navigation works even before hydration. Keep the
// PKCE verifier on this origin and redirect the browser, never a fetch request.
export async function POST(req:Request){
 const origin=siteOrigin()
 const h=req.headers
 if(h.get('sec-fetch-site')==='cross-site'||(h.get('origin')!==origin&&!sameOriginForm(h)))return reject(403)
 if(h.get('content-type')?.split(';')[0].trim()!=='application/x-www-form-urlencoded'||Number(h.get('content-length'))>512)return reject(400)
 const failure=new URL('/login?failed=social',origin)
 try{
  const form=await req.formData()
  const provider=form.get('provider'),auction=form.get('auction')
  const id=validCode(auction)?auction:''
  if(id)failure.searchParams.set('auction',id)
  if(!isPlatform(provider))return reject(400)
  if((await providers())[provider]){
   const callback=origin+'/auth/callback'
   const client=await authClient()
   const {data,error}=await client.auth.signInWithOAuth({provider,options:{redirectTo:callback,skipBrowserRedirect:true}})
   if(!error&&data.url){
    const url=new URL(data.url)
    if(url.origin===new URL(projectUrl).origin&&url.pathname==='/auth/v1/authorize'&&
       url.searchParams.get('provider')===provider&&url.searchParams.get('redirect_to')===callback&&
       url.searchParams.get('code_challenge')){
     const jar=await cookies()
     jar.set('bidly-flow','login.'+id,{...authCookies,maxAge:3600})
     return NextResponse.redirect(url,{status:303,headers})
    }
   }
  }
 }catch{/* Do not return provider errors or the authorization URL to the page. */}
 return NextResponse.redirect(failure,{status:303,headers})
}
