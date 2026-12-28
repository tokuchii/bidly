import {createServerClient} from '@supabase/ssr'
import {NextResponse,type NextRequest} from 'next/server'
import {projectUrl,publishable,authCookies} from './app/settings'

export async function proxy(request:NextRequest){
 let response=NextResponse.next({request})
 if(projectUrl&&publishable&&request.cookies.getAll().some(c=>c.name.startsWith('sb-')&&c.name.includes('auth-token'))){
  const client=createServerClient(projectUrl,publishable,{cookieOptions:authCookies,cookies:{
   getAll:()=>request.cookies.getAll(),
   setAll(values,headers){
    for(const {name,value} of values)request.cookies.set(name,value)
    response=NextResponse.next({request})
    for(const {name,value,options} of values)response.cookies.set(name,value,options)
    for(const [name,value] of Object.entries(headers||{}))response.headers.set(name,value)
   }
  }})
  await client.auth.getClaims()
 }
 response.headers.set('Cache-Control','private, no-store')
 return response
}
export const config={matcher:['/','/login','/pass/:path*','/account/:path*']}
