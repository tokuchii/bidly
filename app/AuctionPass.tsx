'use client'
import {useEffect,useState,type ReactNode} from 'react'
import {ArrowLeft,BadgeCheck,ChevronDown,Clock3,Gavel,ImageOff,LockKeyhole,Maximize2,ShieldAlert,Volume2,VolumeX} from 'lucide-react'
import {useLanguage,LanguagePicker} from './language'
import {AccountForm,type AccountProps} from './AccountForm'
import {Logo} from './ui'
import {useSounds} from './sound'
import {usePhotoViewer} from './Photos'
import {auctionPath,bidState,loginPath,passPath,passPhoto,reference,type PassData} from './pass-data'

export function Stage({children}:{children:ReactNode}){
 const {t}=useLanguage()
 const audio=useSounds()
 return <main className="pass-stage">
   <div className="pass-tools">
     <button type="button" className="icon" data-sound-toggle aria-pressed={audio.on} aria-label={t(audio.on?'Mute sound effects':'Enable sound effects')} onClick={audio.toggle}>{audio.on?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
     <LanguagePicker/>
   </div>
   {children}
 </main>
}
function Holder({children}:{children:ReactNode}){
 return <section className="pass-holder">
   <div className="pass-strap" aria-hidden="true"><i/></div>
   <div className="pass-sleeve">
     <div className="pass-slot" aria-hidden="true"/>
     <div className="pass-insert">{children}</div>
   </div>
 </section>
}

export function LoginScreen(props:AccountProps){
 return <Stage><AccountForm {...props}/></Stage>
}

export function PassScreen({initial}:{initial:PassData|null}){
 const {t,money,remaining,when,member,estimate,currency}=useLanguage()
 const open=usePhotoViewer()
 const [data,setData]=useState(initial)
 const [now,setNow]=useState(initial?.now??0)
 const [offline,setOffline]=useState(false)
 const [failed,fail]=useState(false)
 const code=initial?.code
 useEffect(()=>{
   if(!initial||!code||bidState(initial.item,initial.now)!=='Live')return
   let clock=initial.now, start=performance.now(), end=initial.item.ends
   let stopped=false,loading=false
   const controller=new AbortController()
   const time=()=>clock+performance.now()-start
   async function refresh(){
     if(stopped||loading||document.hidden)return
     loading=true
     try{
       const response=await fetch('/api/pass?code='+encodeURIComponent(code!),{signal:controller.signal,cache:'no-store'})
       if(stopped)return
       if(response.status===404){setData(null);stopped=true;return}
       if(!response.ok)throw Error()
       const next=await response.json() as PassData
       if(stopped||next.code!==code)return
       clock=next.now;start=performance.now();end=next.item.ends
       setNow(clock);setData(next);setOffline(false)
       stopped=bidState(next.item,clock)!=='Live'
     }catch{if(!stopped)setOffline(true)}
     finally{loading=false}
   }
   const tick=setInterval(()=>{if(!stopped&&!document.hidden){const n=time();setNow(n);if(n>=end&&n<end+1000)void refresh()}},500)
   const poll=setInterval(refresh,6500)
   document.addEventListener('visibilitychange',refresh)
   window.addEventListener('pageshow',refresh)
   window.addEventListener('online',refresh)
   void refresh()
   return ()=>{stopped=true;controller.abort();clearInterval(tick);clearInterval(poll)
     document.removeEventListener('visibilitychange',refresh)
     window.removeEventListener('pageshow',refresh)
     window.removeEventListener('online',refresh)}
 },[initial,code])
 if(!data||data.item.cancelled!==null)return <Stage><Holder>
   <div className="pass-bar"><Logo/></div>
   <div className="pass-empty"><ShieldAlert size={32}/><h1>{t(data?'Auction cancelled':'This auction is unavailable.')}</h1>
    <p>{t(data?'This pass is no longer active.':'Check the link or ask the sender for a new one.')}</p>
   </div>
 </Holder></Stage>
 const {item:l,role}=data
 const state=bidState(l,now)
 const active=state==='Live'
 const closed=state==='Ended'
 const status=active?'Live':closed?'Ended':'Bid limit reached'
 const value=l.top??l.opening
 const canBid=active&&role!=='seller'&&role!=='leader'
 const src=passPhoto(data.code)
 return <Stage><Holder>
   <div className="pass-bar"><Logo/><span className={'pass-state'+(active?' active':'')}>{t(status)}</span></div>
   <details className="pass-record">
     <summary className="pass-identity">
       <span><BadgeCheck size={17}/>{t('Auction ID')}</span>
       <code>{reference(l.id)}</code><ChevronDown size={15}/>
     </summary>
     <div><code>{l.id}</code><p>{t('This ID matches an auction on Bidly. It does not verify the seller’s identity.')}</p></div>
   </details>
   <button type="button" className="pass-image" aria-label={t('Enlarge photo')} aria-haspopup="dialog" disabled={failed} onClick={()=>open([src],l.title,0)}>
     {failed?<><ImageOff size={21}/>{t('Could not load photo.')}</>:<><img src={src} alt={l.title} fetchPriority="high" onError={()=>fail(true)}/><span><Maximize2 size={16}/></span></>}
   </button>
   <div className="pass-copy">
     <small>{t(l.category)} · {t(l.condition)}</small>
     <h1 dir="auto">{l.title}</h1>
     <p>{t('Seller')} · {member(l.seller)}</p>
   </div>
   <div className="pass-stats">
     <div><small>{t(l.top!==null?(closed?'Winning bid':'Current bid'):'Starting price')}</small>
       <strong>{money(value,l.currency)}</strong>
       {l.currency!==currency&&<small className="estimate">{estimate(value,l.currency)}</small>}
     </div>
     <div><small>{t(active?'Time left':'Status')}</small>
       <b>{active?<><Clock3 size={16}/>{remaining(l.ends-now)}</>:t(status)}</b>
       <small>{t(l.count===1?'{0} bid':'{0} bids',l.count)}</small>
     </div>
   </div>
   <p className="pass-end" suppressHydrationWarning>{t(closed?'Ended {0}':'Ends {0}',when(l.ends))}</p>
   {offline&&<small role="status" className="pass-warning">{t('Live updates paused. Check your connection.')}</small>}
   {canBid?<a className="pass-cta btn primary" href={role==='guest'?loginPath(data.code):auctionPath(l.id)}>
     <Gavel/>{t('Make a bid')}
   </a>:role!=='guest'?<a className="pass-cta btn primary" href={auctionPath(l.id)}>{t('Auction details')}</a>:
   <div className="pass-closed">{t(closed?'Auction ended':state)}</div>}
   {canBid&&role==='guest'&&<small className="pass-note"><LockKeyhole size={14}/>{t('Sign in to bid')}</small>}
   {active&&role==='seller'&&<small className="pass-note">{t('This is your auction. You can’t bid on your own item.')}</small>}
   {active&&role==='leader'&&<small className="pass-note">{t('You’re in the lead at {0}.',money(value,l.currency))}</small>}
 </Holder></Stage>
}
