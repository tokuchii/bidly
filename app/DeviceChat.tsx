'use client'
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react'
import {credentials,sessionKey,type Pair} from './messenger'
import {deviceKeys,previousKey} from './device-keys'

type Identity={me:number;uid:string;tag:string;primary:string}
type Chat={primary?:string;device:Pair|null;history:Pair|null;failed:boolean;retry:()=>void;restore?:(value:string)=>Promise<boolean>}
const Context=createContext<Chat>({device:null,history:null,failed:false,retry:()=>{}})
export const useDeviceChat=()=>useContext(Context)

export function DeviceChat({me,uid,tag,primary,children}:Identity&{children:ReactNode}){
 const [device,ready]=useState<Pair|null>(null)
 const [history,remember]=useState<Pair|null>(null)
 const [failed,fail]=useState(false)
 const [attempt,retry]=useState(0)
 useEffect(()=>{
  let live=true
  async function start(){
   fail(false)
   const old=previousKey(me,primary)
   const pair=await deviceKeys(tag,old)
   if(!live)return
   const res=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json','X-Bidly':'member'},
    body:JSON.stringify({action:'device',owner:uid,pub:pair.pub}),cache:'no-store',signal:AbortSignal.timeout(15000)})
   if(res.status===401&&live){window.location.replace('/login');return}
   if(!res.ok||(await res.json()).me!==me)throw Error()
   if(live){remember(pair.pub===primary?pair:old);ready(pair)}
  }
  start().catch(()=>{if(live)fail(true)})
  return ()=>{live=false}
 },[me,uid,tag,primary,attempt])
 async function restore(value:string){
  const pair=await credentials(uid,value)
  if(pair.pub!==primary)return false
  try{sessionStorage.setItem(sessionKey(me),pair.secret)}catch{}
  remember(pair)
  return true
 }
 return <Context.Provider value={{primary,device,history,failed,retry:()=>retry(n=>n+1),restore}}>{children}</Context.Provider>
}
