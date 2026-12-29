'use client'
import {useRef,useState,useEffect,useMemo} from 'react'
import {LockKeyhole,Send,Truck,Copy,Check} from 'lucide-react'
import {useLanguage} from './language'
import type {Detail} from './models'
import type {Action} from './ui'
import {useTyping} from './useTyping'
import type {Relay} from './typing'
import {unseal,sendBox,readBox,addressedTo} from './messenger'
import {useDeviceChat} from './DeviceChat'

type Props={data:Detail;me:number;peer:number;relay?:Relay;refresh:()=>void;drafts:Map<string,string>;act:Action;busy:boolean;active:boolean;final:boolean}
export default function Conversation({data,me,peer,relay,refresh,drafts,act,busy,active,final}:Props){
 const {lot,contacts=[],messages}=data
 const {t,member,when}=useLanguage()
 const seller=lot.seller===me
 const draftId=lot.id+':'+me+':'+peer
 const {device,history,failed:keyError,retry,primary,restore}=useDeviceChat()
 const key=device?.secret||''
 const [recover,setRecover]=useState(false)
 const [invalid,setInvalid]=useState(false)
 const [checking,setChecking]=useState(false)
 const [text,setText]=useState(()=>drafts.get(draftId)||'')
 function draft(value:string){
  setText(value)
  if(value)drafts.set(draftId,value)
  else drafts.delete(draftId)
 }
 const [tracking,showTracking]=useState(false)
 const [carrier,setCarrier]=useState('')
 const [number,setNumber]=useState('')
 const [copied,copy]=useState('')
 const [failed,fail]=useState(false)
 const list=useRef<HTMLDivElement>(null)
 const contact=contacts.find(c=>c.id===peer)
 const peerKeys=data.devices?.[peer]||[contact?.pub||'']
 // A poll creates new objects even for identical ciphertext. Reuse only
 // successful decryptions for this mounted thread and discard expired rows.
 const cache=useRef(new Map<number,{token:string;value:string}>())
 const thread=useMemo(()=>messages.filter(m=>(m.sender===me&&m.recipient===peer)||(m.sender===peer&&m.recipient===me)).map(m=>{
   const token=[draftId,m.sender,m.recipient,device?.pub,history?.pub,contact?.pub,m.body].join(':')
   const saved=cache.current.get(m.id)
   let value:string|null=saved?.token===token?saved.value:null
   if(!value&&device&&contact){
    if(m.body.startsWith('v1.')){
     if(history)value=unseal(m.body,lot.id,m.sender,m.recipient,contact.pub,history.secret)
    }else{
     value=readBox(m.body,lot.id,m.sender,m.recipient,device)
     if(!value&&history&&history.pub!==device.pub)value=readBox(m.body,lot.id,m.sender,m.recipient,history)
    }
   }
   return {...m,value,token}
 }),[messages,me,peer,lot.id,device,history,contact,draftId])
 useEffect(()=>{
  const next=new Map<number,{token:string;value:string}>()
  for(const m of thread)if(m.value)next.set(m.id,{token:m.token,value:m.value})
  cache.current=next
 },[thread])
 const older=data.legacy&&!!primary&&!history&&thread.some(m=>!m.value&&addressedTo(m.body,primary))
 const inbound=thread.filter(m=>m.recipient===me&&!m.seen)
 const unread=inbound.filter(m=>m.value).at(-1)?.id
 const last=thread.at(-1)?.id
 const liveChat=active||(final&&!lot.cancelled&&!!lot.leader&&(seller?peer===lot.leader:lot.leader===me))
 const presence=useTyping(relay,lot.id,me,peer,peerKeys.join(','),key,!!contact&&!contact.blocked&&liveChat,refresh)
 useEffect(()=>{if(list.current)list.current.scrollTop=list.current.scrollHeight},[last,peer,key])
 useEffect(()=>{
   if(!unread||!peer||!key||!list.current)return
   const el=list.current
   let visible=false,reading=false
   const mark=async()=>{
    if(document.hidden||!visible||reading)return
    reading=true
    try{
     const result=await fetch('/api/market',{method:'POST',headers:{'X-Bidly':'member','Content-Type':'application/json'},body:JSON.stringify({action:'read',peer,through:unread,id:lot.id})})
     if(!result.ok)reading=false
    }catch{reading=false}
   }
   const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;void mark()})
   observer.observe(el)
   document.addEventListener('visibilitychange',mark)
   return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',mark)}
 },[lot.id,unread,peer,key])
 if(!contact||!peer)return <p className="empty">{t('Chat unavailable.')}</p>
 function renderMessage(value:string|null,from:number){
   if(!value)return t('Cannot open message.')
   if(from!==lot.seller||!final||!liveChat||!value.startsWith('bidly-shipping-v1 '))return value
   try{
     const [service,code]=JSON.parse(value.substring('bidly-shipping-v1 '.length))
     if(typeof service!=='string'||typeof code!=='string'||service.length>50||code.length>80)return value
     return <><strong>{t('Tracking number')}</strong><br/>{service}<br/><button type="button" className="track-code" onClick={async()=>{try{await navigator.clipboard.writeText(code);copy(code);setTimeout(()=>copy(''),2000)}catch{fail(true)}}}>{code}{copied===code?<Check size={15}/>:<Copy size={15}/>}</button></>
   }catch{return value}
 }
 async function send(event:React.FormEvent,shipping=false){
  event.preventDefault()
  if(!contact||busy||!device)return
  if(shipping&&(!final||!seller||!carrier.trim()||!number.trim()))return
  const content=shipping?'bidly-shipping-v1 '+JSON.stringify([carrier.trim(),number.trim()]):text.trim()
  if(!content)return
  presence.stop()
  fail(false)
  try{
   const body=sendBox(content,lot.id,me,contact.id,device,[...peerKeys,...(data.devices?.[me]||[])])
   if(await act({id:lot.id,action:'message',peer:contact.id,body})){presence.sent();if(shipping){showTracking(false);setCarrier('');setNumber('')}else draft('')}
  }catch{fail(true)}
 }
 return <div className="chat-box">
    <div className="talk-head">
     <small className="encryption"><LockKeyhole size={13}/>{t('End-to-end encrypted')}</small>
     <button className="text" disabled={busy} onClick={()=>{presence.stop();void act({id:lot.id,action:'mute',peer,block:!contact.blocked})}}>{t(contact.blocked?'Unblock':'Block')}</button>
    </div>
    {!device?<p className="locked" role="status">{keyError?<>{t('Chat unavailable.')} <button type="button" className="auth-link" onClick={retry}>{t('Retry')}</button></>:t('Loading')}</p>:<>
      {older&&restore&&<div className="history-tools">
        {!recover?<button className="auth-link" type="button" onClick={()=>setRecover(true)}>{t('Restore older messages')}</button>:
        <form onSubmit={async e=>{
         e.preventDefault()
         const input=e.currentTarget.elements.namedItem('previous') as HTMLInputElement
         setChecking(true)
         try{setInvalid(!await restore(input.value))}catch{setInvalid(true)}finally{input.value='';setChecking(false)}
        }}>
         <input type="password" autoComplete="off" name="previous" maxLength={128} placeholder={t('Previous chat passphrase')} aria-label={t('Previous chat passphrase')} required/>
         <button className="auth-link" type="submit" disabled={checking}>{t('Restore')}</button>
         <button className="auth-link" type="button" onClick={()=>{setRecover(false);setInvalid(false)}}>{t('Close')}</button>
         {invalid&&<small role="alert">{t('Check your chat passphrase.')}</small>}
        </form>}
      </div>}
      <div className="thread" ref={list} role="log" aria-label={t('Private chat')} aria-live="polite">
        {thread.length===0&&<small>{t(active?'Ask about condition, pickup or delivery.':'Arrange payment and delivery here.')}</small>}
        {thread.map(m=><div key={m.id} className={m.sender===me?'mine':''}><span dir="auto">{m.value?renderMessage(m.value,m.sender):t('Unavailable on this device')}</span>
        <small>{when(m.sent)}{m.sender===me?' · '+t(m.seen?'Seen':'Sent'):''}</small></div>)}
      </div>
      <div className="typing-line" role="status" aria-live="polite">{presence.typing&&<><span aria-hidden="true"><i/><i/><i/></span>{t('{0} is typing…',member(peer))}</>}</div>
      {!liveChat?<small>{t('This conversation is closed.')}</small>:contact.blocked?<small>{t('Chat unavailable.')}</small>:<>
       {!text&&active&&!seller&&<div className="quick-ask">{['Any defects?','Can you ship this item?'].map(q=><button type="button" key={q} onClick={()=>draft(t(q))}>{t(q)}</button>)}</div>}
       {final&&seller&&lot.delivery!=='Meetup only'&&<><button type="button" className="text track-button" aria-expanded={tracking} onClick={()=>showTracking(!tracking)}><Truck size={16}/>{t('Share tracking details')}</button>
        {tracking&&<form className="tracking-card" onSubmit={e=>send(e,true)}>
        <input aria-label={t('Courier')} placeholder={t('Courier')} required maxLength={50} value={carrier} onChange={e=>setCarrier(e.target.value)}/>
        <input aria-label={t('Tracking number')} placeholder={t('Tracking number')} required maxLength={80} value={number} onChange={e=>setNumber(e.target.value)}/>
        <button data-chat-send className="btn primary" disabled={busy||!carrier.trim()||!number.trim()}><Send size={16}/>{t('Send message')}</button></form>}</>}
       <form className="message" onSubmit={e=>send(e)}><input aria-label={t('Message')} placeholder={t('Write a message…')} maxLength={1000} disabled={busy} value={text} onBlur={presence.stop} onChange={e=>{draft(e.target.value);presence.change(!!e.target.value.trim())}}/><button data-chat-send aria-label={t('Send message')} className="icon primary" disabled={busy||!text.trim()}><Send size={17}/></button></form>
       <small>{t('Never share passwords or verification codes.')}</small>
       {failed&&<small role="alert">{t('Please try again.')}</small>}
      </>}
    </>}
 </div>
}
