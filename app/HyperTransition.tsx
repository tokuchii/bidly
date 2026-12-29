'use client'
import {useEffect,useRef} from 'react'
import type {SeamTransitionLoopHandle} from '@hyperframes/shader-transitions'

const motion='(prefers-reduced-motion: no-preference) and (forced-colors: none)'
function frame(w:number,h:number,image?:HTMLImageElement,reverse=false){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error()
 if(image){
  const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight)
  const width=image.naturalWidth*scale,height=image.naturalHeight*scale
  ctx.fillStyle='#f2f1f9'
  ctx.fillRect(0,0,w,h)
  ctx.drawImage(image,(w-width)/2,(h-height)/2,width,height)
 }else{
  // Only paint the glass highlights. Form controls and messages stay in the DOM.
  const g=ctx.createLinearGradient(reverse?w:0,h*.16,reverse?0:w,h*.84)
  g.addColorStop(0,'#ddd9ff');g.addColorStop(.26,'#bde7ff')
  g.addColorStop(.41,'#fafbff');g.addColorStop(.46,'#c7abff')
  g.addColorStop(.65,'#eedbff');g.addColorStop(.79,'#fff8fd');g.addColorStop(1,'#c7e4ff')
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
 }
 return canvas
}

// One forward pass, then release the textures and reveal the native UI.
// Skip the overlay on late imports, unsupported GPUs and reduced-motion devices.
export function HyperTransition({scene,photo=false}:{scene:string;photo?:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const previous=useRef<{scene:string;image?:HTMLImageElement}|null>(null)
 useEffect(()=>{
  const surface=canvas.current
  const before=previous.current
  const image=photo?surface?.parentElement?.querySelector('img')??undefined:undefined
  previous.current={scene,image}
  if(!surface||!before||before.scene===scene||document.hidden||!window.matchMedia)return
  const media=window.matchMedia(motion)
  if(!media.matches||photo&&(!image||!before.image?.naturalWidth))return
  let loop:SeamTransitionLoopHandle|undefined,anim:Animation|undefined,dead=false
  let timeout=0
  const start=performance.now()
  function stop(){
   if(dead)return
   dead=true
   loop?.stop()
   anim?.cancel()
   window.clearTimeout(timeout)
   media.removeEventListener?.('change',stop)
   document.removeEventListener('visibilitychange',stop)
  }
  media.addEventListener?.('change',stop)
  document.addEventListener('visibilitychange',stop)
  async function play(out:HTMLCanvasElement){
   const [hf]=await Promise.all([import('@hyperframes/shader-transitions'),image?.decode()])
   if(dead||performance.now()-start>180)return
   const rect=out.getBoundingClientRect()
   if(!rect.width||!rect.height)return
   const scale=Math.min(photo?window.devicePixelRatio:1,(photo?780:400)/Math.max(rect.width,rect.height))
   const w=out.width=Math.max(1,Math.round(rect.width*scale))
   const h=out.height=Math.max(1,Math.round(rect.height*scale))
   const duration=photo?280:400
   loop=hf.playSeamTransitionLoop(out,frame(w,h,before?.image),frame(w,h,image,true),photo?'sdf-iris':'ripple-waves',{loopMs:duration*2})
   timeout=window.setTimeout(stop,duration+200)
   await loop.ready
   if(dead)return
   const keys=photo?[{opacity:1},{opacity:1,offset:.78},{opacity:0}]:
    [{opacity:0},{opacity:.24,offset:.24},{opacity:.13,offset:.62},{opacity:0}]
   anim=out.animate(keys,{duration,easing:'ease-out'})
   anim.onfinish=stop
  }
  void play(surface).catch(stop)
  return stop
 },[scene,photo])
 return <canvas ref={canvas} aria-hidden="true" className={photo?'hf-photo':'hf-glass'}/>
}
