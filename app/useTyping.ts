'use client'
import {useEffect,useRef,useState} from 'react'
import {subscribeTyping,typingChannel,createTypingTimer,type Relay,type Signal} from './typing'

export function useTyping(relay:Relay|undefined,lot:string,me:number,peer:number,pub:string,secret:string,enabled:boolean,refresh:()=>void){
 const [typing,setTyping]=useState(false)
 const channels=useRef(new Set<Awaited<ReturnType<typeof subscribeTyping>>>())
 const timer=useRef<ReturnType<typeof createTypingTimer>|null>(null)
 const callback=useRef(refresh)
 useEffect(()=>{callback.current=refresh},[refresh])
 useEffect(()=>{
  setTyping(false)
  if(!enabled||!relay||!secret||!peer||!pub)return
  let dead=false,refreshing=0
  const connections=channels.current
  const send=(s:Signal)=>connections.forEach(c=>c.send(s))
  const controller=createTypingTimer(send,value=>{if(!dead)setTyping(value)})
  timer.current=controller
  function pause(){controller.stop();controller.hide()}
  function visibility(){if(document.hidden)pause()}
  async function connect(target:string){
   try{
    const room=typingChannel(lot,me,peer,target,secret)
    const conn=await subscribeTyping(relay!,room,signal=>{
     if(dead||document.hidden)return
     controller.receive(signal)
     if(signal==='refresh'&&Date.now()-refreshing>500){refreshing=Date.now();callback.current()}
    },ok=>{if(!dead){if(ok)controller.reconnect();else controller.hide()}})
    if(dead)conn.close()
    else connections.add(conn)
   }catch{/* Polling still delivers messages if the transient presence channel is unavailable. */}
  }
  for(const target of pub.split(',').slice(0,6))void connect(target)
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',pause)
  window.addEventListener('blur',pause)
  return ()=>{
   dead=true;controller.close();timer.current=null;connections.forEach(c=>c.close());connections.clear()
   document.removeEventListener('visibilitychange',visibility)
   window.removeEventListener('pagehide',pause)
   window.removeEventListener('blur',pause)
  }
 },[relay,lot,me,peer,pub,secret,enabled])
 return {typing:typing&&enabled,change:(hasText:boolean)=>timer.current?.change(hasText),stop:()=>timer.current?.stop(),sent:()=>channels.current.forEach(c=>c.send('refresh'))}
}
