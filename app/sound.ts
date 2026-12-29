'use client'
import {useCallback,useEffect,useRef,useState} from 'react'
import {blimpPlayer,clickRipple,isUserClick} from './feedback'

const preference='bidly.ui-sounds'
export function useSounds(withChat=false){
 const [on,display]=useState(true)
 const enabled=useRef(true)
 const player=useRef<ReturnType<typeof blimpPlayer>|null>(null)
 useEffect(()=>{
   const audio=blimpPlayer(withChat)
   player.current=audio
   const sync=()=>{
     try{enabled.current=localStorage.getItem(preference)!=='off'}catch{}
     display(enabled.current)
     audio.enable(enabled.current)
   }
   function activate(event:MouseEvent){
     const target=event.target
     if(!(target instanceof Element)||!isUserClick(event,target))return
     if(!target.closest('[data-sound-toggle],[data-chat-send]'))void audio.play()
     clickRipple(event,target)
   }
   sync()
   window.addEventListener('storage',sync)
   window.addEventListener('pointerdown',audio.prepare,true)
   window.addEventListener('keydown',audio.prepare,true)
   window.addEventListener('click',activate,true)
   return ()=>{
    window.removeEventListener('storage',sync)
    window.removeEventListener('pointerdown',audio.prepare,true)
    window.removeEventListener('keydown',audio.prepare,true)
    window.removeEventListener('click',activate,true)
    player.current=null
    audio.dispose()
   }
 },[withChat])
 const chatCue=useCallback((kind:'sent'|'received')=>{void player.current?.play(kind)},[])
 const toggle=useCallback(()=>{
   const value=!enabled.current
   enabled.current=value
   player.current?.enable(value)
   display(value)
   try{localStorage.setItem(preference,value?'on':'off')}catch{}
   if(value)void player.current?.play()
   return value
 },[])
 return {on,toggle,chatCue}
}
