'use client'
import {useEffect,useRef} from 'react'
import {ArrowLeft,ChevronRight,MessageCircleMore,MessagesSquare,Minus,ArrowUpRight,LockKeyhole} from 'lucide-react'
import {useLanguage} from './language'
import Conversation from './Conversation'
import {live,type Detail,type Feed,type Lot} from './models'
import type {Relay} from './typing'
import {photo,Spinner,type Action} from './ui'

export type Thread={lot:string;peer:number}
type Props={hidden:boolean;opened:boolean;toggle:(open:boolean)=>void;thread:Thread|null;select:(thread:Thread|null)=>void;
 me:number;lots:Lot[];inbox:Feed['inbox'];now:number;serverTime:number;data:Detail|null;pending:boolean;offline:boolean;
 act:Action;busy:boolean;viewLot:(id:string)=>void;relay?:Relay;refresh:()=>void}
export default function ChatBubble({hidden,opened,toggle,thread,select,me,lots,inbox,now,serverTime,data,pending,offline,act,busy,viewLot,relay,refresh}:Props){
 const {t,member,when}=useLanguage()
 const drafts=useRef(new Map<string,string>())
 const pane=useRef<HTMLElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 const unread=inbox.reduce((sum,item)=>sum+item.unread,0)
 const byId=new Map(lots.map(l=>[l.id,l]))
 const lot=thread&&(data?.lot||byId.get(thread.lot))
 function minimize(){
  toggle(false)
  requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))
 }
 useEffect(()=>{
  if(hidden||!opened)return
  const node=pane.current
  node?.focus({preventScroll:true})
  const viewport=window.visualViewport
  function adapt(){
   if(!node||!viewport)return
   const bottom=window.innerHeight-viewport.height-viewport.offsetTop
   node.style.setProperty('--keyboard',Math.max(0,bottom)+'px')
   node.style.setProperty('--visible-height',viewport.height+'px')
  }
  adapt()
  viewport?.addEventListener('resize',adapt)
  viewport?.addEventListener('scroll',adapt)
  return ()=>{viewport?.removeEventListener('resize',adapt);viewport?.removeEventListener('scroll',adapt)}
 },[hidden,opened,thread?.lot,thread?.peer])
 if(hidden)return null
 const badge=unread>0?<b className="bubble-badge">{unread>99?'99+':unread}</b>:null
 if(!opened)return <button ref={trigger} type="button" className="bubble-launch" aria-label={t('Inbox')+(unread?' · '+t('{0} unread',unread):'')} title={t('Inbox')} aria-haspopup="dialog" aria-expanded={false} onClick={()=>toggle(true)}>
  <MessageCircleMore size={27} strokeWidth={2}/>{badge}
 </button>
 const closed=!!lot&&(serverTime>=lot.ends||!!lot.cancelled)
 return <aside tabIndex={-1} className="bubble-pane" role="dialog" aria-label={t('Inbox')} ref={pane} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();minimize()}}}>
  <div className="bubble-head">
   {thread?<button type="button" className="icon" aria-label={t('Back')} disabled={busy} onClick={()=>select(null)}><ArrowLeft size={18}/></button>:<span className="bubble-logo"><MessagesSquare size={20}/></span>}
   <div className="bubble-title"><h2>{thread?member(thread.peer):t('Inbox')}</h2>
    {thread&&lot?<small>{t(lot.seller===thread.peer?'Seller':closed&&lot.leader===thread.peer?'Winner':'Buyer inquiries')}</small>:
     <small>{unread?t('{0} unread',unread):<><LockKeyhole size={12}/>{t('End-to-end encrypted')}</>}</small>}
   </div>
   <button type="button" className="icon" onClick={minimize} aria-label={t('Minimize chat')} title={t('Minimize chat')}><Minus size={19}/></button>
  </div>
  {offline&&<p role="status" className="bubble-alert">{t('Live updates paused. Check your connection.')}</p>}
  {thread?<>
   {lot&&<button className="bubble-product" type="button" disabled={busy} onClick={()=>viewLot(lot.id)}>
    <img src={photo(lot.photos[0])} alt=""/><span><b dir="auto">{lot.title}</b><small>{t('View auction')}</small></span><ArrowUpRight size={17}/>
   </button>}
   {data&&lot?<>
    {lot.seller===me&&data.contacts.length>1&&<div className="peer-list">{data.contacts.map(c=>
     <button key={c.id} type="button" aria-pressed={c.id===thread.peer} disabled={busy} onClick={()=>select({lot:lot.id,peer:c.id})}>
     {member(c.id)}{c.id===lot.leader&&closed?' · '+t('Winner'):''}{data.messages.some(m=>m.sender===c.id&&!m.seen)?' •':''}
     </button>)}</div>}
    <Conversation key={thread.lot+':'+thread.peer} peer={thread.peer} me={me} data={data} act={act} busy={busy}
     active={live(lot,now)} final={closed} drafts={drafts.current} relay={relay} refresh={refresh}/>
   </>:<div className="bubble-empty">{pending&&!offline?<Spinner/>:t('Chat unavailable.')}</div>}
  </>:inbox.length?<div className="bubble-list">{inbox.map(chat=>{
   const item=byId.get(chat.lot)
   return item?<button type="button" key={chat.lot+':'+chat.peer} className="bubble-row" onClick={()=>select({lot:chat.lot,peer:chat.peer})}>
     <img src={photo(item.photos[0])} loading="lazy" alt=""/>
     <span><b dir="auto">{item.title}</b><strong>{member(chat.peer)} · {t(live(item,now)?'Live':'Ended')}</strong><small>{when(chat.sent)}</small></span>
     {chat.unread>0?<b className="unread-count" aria-label={t('{0} unread',chat.unread)}>{chat.unread}</b>:<ChevronRight size={17}/>}
   </button>:null
  })}</div>:<div className="bubble-empty"><span><MessageCircleMore size={28}/></span><b>{t('No messages yet')}</b>
   <p>{t('Open an item and select Ask seller to start a chat.')}</p><button className="btn primary" onClick={minimize}>{t('Explore auctions')}</button>
  </div>}
 </aside>
}
