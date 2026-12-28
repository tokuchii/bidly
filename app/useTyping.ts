'use client'
import {useEffect,useRef,useState} from 'react'
import {subscribeTyping,typingChannel,createTypingTimer,type Relay,type Signal} from './typing'

export function useTyping(relay:Relay|undefined,lot:string,me:number,peer:number,pub:string,secret:string,enabled:boolean,refresh:()=>void){
 const [typing,setTyping]=useState(false)
 const channel=useRef<Awaited<ReturnType<typeof subscribeTyping>>|null>(null)
 const timer=useRef<ReturnType<typeof createTypingTimer>|null>(null)
 const callback=useRef(refresh)
 useEffect(()=>{callback.current=refresh},[refresh])
 useEffect(()=>{
  setTyping(false)
  if(!enabled||!relay||!secret||!peer||!pub)return
  let dead=false,refreshing=0
  const send=(s:Signal)=>channel.current?.send(s)
  const controller=createTypingTimer(send,value=>{if(!dead)setTyping(value)})
  timer.current=controller
  function pause(){controller.stop();controller.hide()}
  function visibility(){if(document.hidden)pause()}
  async function connect(){
   try{
    const room=typingChannel(lot,me,peer,pub,secret)
    const conn=await subscribeTyping(relay!,room,signal=>{
     if(dead||document.hidden)return
     controller.receive(signal)
     if(signal==='refresh'&&Date.now()-refreshing>500){refreshing=Date.now();callback.current()}
    },ok=>{if(!dead){if(ok)controller.reconnect();else controller.hide()}})
    if(dead)conn.close()
    else channel.current=conn
   }catch{/* Polling still delivers messages if the transient presence channel is unavailable. */}
  }
  void connect()
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',pause)
  window.addEventListener('blur',pause)
  return ()=>{
   dead=true;controller.close();timer.current=null;channel.current?.close();channel.current=null
   document.removeEventListener('visibilitychange',visibility)
   window.removeEventListener('pagehide',pause)
   window.removeEventListener('blur',pause)
  }
 },[relay,lot,me,peer,pub,secret,enabled])
 return {typing:typing&&enabled,change:(hasText:boolean)=>timer.current?.change(hasText),stop:()=>timer.current?.stop(),sent:()=>channel.current?.send('refresh')}
}
