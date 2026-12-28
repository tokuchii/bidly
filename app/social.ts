export const social=[['google','Google'],['github','GitHub'],['facebook','Facebook'],['x','X']] as const
export type Platform=typeof social[number][0]
export type Providers=Record<Platform,boolean>&{email:boolean;signup:boolean}
export const none:Providers={email:false,google:false,github:false,facebook:false,x:false,signup:false}
export const isPlatform=(p:unknown):p is Platform=>social.some(([key])=>key===p)
const origins:Record<Platform,string[]>={
 google:['https://accounts.google.com'],
 github:['https://github.com'],
 facebook:['https://www.facebook.com','https://facebook.com'],
 x:['https://x.com','https://twitter.com']
}
export function safeProviderURL(provider:Platform,value:unknown){
 if(typeof value!=='string')return false
 try{
  const url=new URL(value)
  return !url.username&&!url.password&&origins[provider].includes(url.origin)
 }catch{return false}
}
