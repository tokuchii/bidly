import {cookies} from 'next/headers'
import {NextResponse} from 'next/server'
import {authClient} from '../../cloud'
import {siteOrigin} from '../../settings'
import {isPlatform} from '../../social'
import {validCode} from '../../pass-data'
export const dynamic='force-dynamic'
export async function GET(req:Request){
 const jar=await cookies()
 const [mode,id,owner]=(jar.get('bidly-flow')?.value||'').split('.')
 const code=new URL(req.url).searchParams.get('code')
 const linking=mode==='link'&&isPlatform(id)&&validCode(owner)
 const destination=new URL(linking?'/account/connections':'/login',siteOrigin())
 if(!linking&&validCode(id))destination.searchParams.set('auction',id)
 let success=false
 if(code&&code.length<=2048){
  try{
   const client=await authClient()
   const {data,error}=await client.auth.exchangeCodeForSession(code)
   success=!!(data.user?.email_confirmed_at&&!error)
   if(linking&&success&&data.user?.id!==owner){
    success=false
    await client.auth.signOut({scope:'local'})
   }
  }catch{}
 }
 if(!success)destination.searchParams.set('failed','1')
 else{
  if(mode==='reset')destination.searchParams.set('reset','1')
  if(linking)destination.searchParams.set('linked',id)
  jar.delete('bidly-flow')
 }
 return NextResponse.redirect(destination,{status:303,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
}
