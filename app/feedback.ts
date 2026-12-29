// The browser emits one click for a tap, a mouse click, or a key-activated
// button. Do not also play audio on pointerdown, change, submit or navigation.
export function isUserClick(event:MouseEvent, target:Element){
 if(!event.isTrusted||event.button!==0||target.closest(':disabled,[aria-disabled="true"]'))return false
 // The label's native action forwards a second click to its field.
 const label=target.closest('label')
 if(label?.control && !target.closest('input,textarea,select,button,a'))return false
 return true
}

export function clickRipple(event:MouseEvent, target:Element){
 if(event.detail===0||!window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)').matches)return
 const layer=target.closest('dialog[open]')||document.body
 const halo=document.createElement('span')
 halo.className='click-halo'
 halo.setAttribute('aria-hidden','true')
 halo.style.left=event.clientX+'px'
 halo.style.top=event.clientY+'px'
 layer.appendChild(halo)
 halo.addEventListener('animationend',()=>halo.remove(),{once:true})
 window.setTimeout(()=>halo.remove(),420)
}

export type Cue='tap'|'sent'|'received'
// lastMessage counts only incoming messages. Establish a silent baseline
// per member, and aggregate a burst from multiple conversations into one cue.
export function incomingAlerts(){
 let member=0,last:number|null=null
 return (me:number,lots:{lastMessage:number|null}[])=>{
   const latest=lots.reduce((t,lot)=>Math.max(t,lot.lastMessage??0),0)
   if(member!==me){member=me;last=null}
   const fresh=last!==null&&latest>last
   last=Math.max(last??0,latest)
   return fresh
 }
}

export function blimpPlayer(withChat=false){
 let ctx:AudioContext|undefined
 let bytes:Promise<ArrayBuffer>|undefined
 let chatBytes:Promise<ArrayBuffer>|undefined
 let chatClip:Promise<AudioBuffer>|undefined
 let clip:Promise<AudioBuffer>|undefined
 let output:GainNode|undefined
 let ready:Promise<void>|undefined
 let enabled=false
 let generation=0
 function preload(){
   if(!bytes){
    bytes=fetch('/sfx/blimp.wav',{cache:'force-cache'}).then(r=>{
     if(!r.ok)throw Error('Audio unavailable')
     return r.arrayBuffer()
    })
    bytes.catch(()=>{bytes=undefined})
   }
   return bytes
 }
 function chat(){
   if(!chatBytes){
    chatBytes=fetch('/sfx/chat.wav',{cache:'force-cache'}).then(r=>{
     if(!r.ok)throw Error('Audio unavailable')
     return r.arrayBuffer()
    })
    chatBytes.catch(()=>{chatBytes=undefined})
   }
   return chatBytes
 }
 function enable(value:boolean){
   enabled=value
   if(value){preload();if(withChat)chat()}
   else {
    generation++
    output?.disconnect()
    output=undefined
   }
 }
 function prepare(){
   if(!enabled)return
   try{
    const Audio=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
    if(!Audio)return
    if(!ctx||ctx.state==='closed'){
      ctx=new Audio()
      clip=undefined;chatClip=undefined
      output=undefined
    }
    const context=ctx
    ready=context.state==='running'?undefined:context.resume().catch(()=>{})
    if(!clip){
      clip=preload().then(b=>context.decodeAudioData(b.slice(0)))
      clip.catch(()=>{clip=undefined})
    }
    if(withChat&&!chatClip){
      chatClip=chat().then(b=>context.decodeAudioData(b.slice(0)))
      chatClip.catch(()=>{chatClip=undefined})
    }
    if(!output){
      output=context.createGain()
      output.gain.value=.32
      output.connect(context.destination)
    }
   }catch{/* Unsupported audio must never block the auction. */}
 }
 async function play(cue:Cue='tap'){
   if(!enabled||document.hidden)return
   const start=performance.now()
   const pending=generation
   prepare()
   const context=ctx
   const sample=cue==='tap'?clip:chatClip
   if(!context||!sample)return
   try{
    const [buffer]=await Promise.all([sample,ready])
    if(!enabled||pending!==generation||!output||document.hidden||performance.now()-start>280)return
    if(context.state!=='running')return
    const source=context.createBufferSource()
    source.buffer=buffer
    if(cue==='sent')source.playbackRate.value=1.25
    if(cue==='received')source.playbackRate.value=.93
    source.connect(output)
    source.onended=()=>source.disconnect()
    source.start()
   }catch{/* A muted device still has visual feedback. */}
 }
 function dispose(){
   enable(false)
   void ctx?.close().catch(()=>{})
 }
 return {enable,prepare,play,dispose}
}
