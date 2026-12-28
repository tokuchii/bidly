import {validCode} from './pass-data.ts'
import type {Platform} from './social.ts'

// A new browser must start its own OAuth flow so the verifier stays in that browser.
export function browserLogin(agent:string,origin:string,provider:Platform,context:{pass?:string;auction?:string;register?:boolean}){
 if(provider==='github'||!/(?:FBAN\/|FBAV\/|FB_IAB\/|Instagram\b|MessengerLite\/)/i.test(agent))return null
 const android=/Android/i.test(agent)
 if(!android&&!/(?:iPhone|iPad|iPod|FBIOS|MessengerForiOS)/i.test(agent))return null
 const url=new URL('/login',origin)
 if(url.protocol!=='https:'||url.username||url.password)return null
 if(validCode(context.pass))url.searchParams.set('pass',context.pass)
 else if(validCode(context.auction))url.searchParams.set('auction',context.auction)
 if(context.register)url.searchParams.set('register','1')
 const link=url.href
 const chrome=android?'intent://'+url.host+url.pathname+url.search+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(link)+';end':null
 return {provider,link,chrome}
}
export type BrowserLogin=NonNullable<ReturnType<typeof browserLogin>>
