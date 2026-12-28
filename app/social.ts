export const social=[['google','Google'],['github','GitHub']] as const
export type Platform=typeof social[number][0]
export type Providers=Record<Platform,boolean>&{email:boolean;signup:boolean}
export const none:Providers={email:false,google:false,github:false,signup:false}
export const isPlatform=(p:unknown):p is Platform=>social.some(([key])=>key===p)
const origins:Record<Platform,string[]>={
 google:['https://accounts.google.com'],
 github:['https://github.com']
}
export function safeProviderURL(provider:Platform,value:unknown){
 if(!isPlatform(provider)||typeof value!=='string')return false
 try{
  const url=new URL(value)
  return !url.username&&!url.password&&origins[provider].includes(url.origin)
 }catch{return false}
}
