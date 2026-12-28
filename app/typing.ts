import nacl from 'tweetnacl'
export type Relay={url:string;key:string}
const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const base64=(v:Uint8Array)=>btoa(String.fromCharCode(...v))
const encode=(value:string)=>new TextEncoder().encode(value)
export type Signal='typing'|'idle'|'refresh'

// Reuse the enrolled chat key pair, with separate domains for each auction, pair and signal.
export function typingChannel(lot:string,me:number,peer:number,pub:string,secret:string){
 const shared=nacl.box.before(bytes(pub),bytes(secret))
 const scope=[lot,Math.min(me,peer),Math.max(me,peer)].join(':')
 const derive=(purpose:string)=>nacl.hash(Uint8Array.from([...encode('bidly:typing:v1:'+scope+':'+purpose+':'),...shared])).slice(0,32)
 const topic='ty_'+Array.from(derive('room'),b=>b.toString(16).padStart(2,'0')).join('')
 const sendKey=derive(String(me)),receiveKey=derive(String(peer))
 const seen=new Set<string>()
 return {
  topic,
  seal(signal:Signal,now=Date.now()){
   const nonce=nacl.randomBytes(24)
   const data=encode(JSON.stringify([signal,now]))
   return base64(Uint8Array.from([...nonce,...nacl.secretbox(data,nonce,sendKey)]))
  },
  open(value:unknown,now=Date.now()):Signal|null{
   if(typeof value!=='string'||value.length>150||value.length<60||seen.has(value))return null
   try{
    const packet=bytes(value)
    const data=nacl.secretbox.open(packet.slice(24),packet.slice(0,24),receiveKey)
    if(!data)return null
    const [signal,sent]=JSON.parse(new TextDecoder().decode(data))
    if(!['typing','idle','refresh'].includes(signal)||!Number.isSafeInteger(sent)||Math.abs(sent-now)>30000)return null
    seen.add(value)
    if(seen.size>64)seen.delete(seen.values().next().value!)
    return signal
   }catch{return null}
  }
 }
}

export async function subscribeTyping(relay:Relay,room:ReturnType<typeof typingChannel>,receive:(s:Signal)=>void,ready:(ok:boolean)=>void){
 const {createClient}=await import('@supabase/supabase-js')
 const client=createClient(relay.url,relay.key,{auth:{persistSession:false,detectSessionInUrl:false,autoRefreshToken:false}})
 const channel=client.channel(room.topic,{config:{broadcast:{self:false}}})
 let joined=false,closed=false
 channel.on('broadcast',{event:'signal'},({payload})=>{
  const signal=room.open(payload?.box)
  if(!closed&&signal)receive(signal)
 }).subscribe(s=>{joined=s==='SUBSCRIBED';if(!closed)ready(joined)})
 return {
  send(signal:Signal){
   if(!joined||closed)return
   void channel.send({type:'broadcast',event:'signal',payload:{box:room.seal(signal)}}).catch(()=>{})
  },
  close(){closed=true;void client.removeChannel(channel).catch(()=>{}).finally(()=>client.realtime.disconnect())}
 }
}

export function createTypingTimer(send:(signal:Signal)=>void,show:(active:boolean)=>void){
 let active=false,last=0
 let idle:ReturnType<typeof setTimeout>|undefined,expire:ReturnType<typeof setTimeout>|undefined
 function stop(){
  clearTimeout(idle)
  if(active)send('idle')
  active=false
 }
 function hide(){clearTimeout(expire);show(false)}
 return {
  change(hasText:boolean){
   if(!hasText)return stop()
   if(!active||Date.now()-last>=1300){send('typing');last=Date.now()}
   active=true;clearTimeout(idle);idle=setTimeout(stop,2400)
  },
  receive(signal:Signal){
   if(signal!=='typing')return hide()
   clearTimeout(expire);show(true);expire=setTimeout(hide,3900)
  },
  reconnect(){if(active)send('typing')},
  stop,
  hide,
  close(){stop();clearTimeout(expire)}
 }
}
