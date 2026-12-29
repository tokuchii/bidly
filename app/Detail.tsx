'use client'
import {DistanceBadge} from './Nearby'
import type {Distance} from './distance'
import {SharePass} from './SharePass'
import {reference} from './pass-data'
import {Translate} from './Translate'
import {Photos} from './Photos'
import {useLanguage} from './language'
import {useState,useEffect,useRef} from 'react'
import {Heart,Clock3,MapPin,Gavel,Check,LockKeyhole,ChevronDown,Plus,Minus,Info,MessagesSquare,ChevronRight} from 'lucide-react'
import {live,party,nextBid,maxBid,type Detail} from './models'
import {photo,status,Spinner,type Action} from './ui'

type Props={distance?:Distance;onChat?:(peer:number)=>void;login?:(()=>void);data:Detail;me:number;now:number;serverTime:number;act:Action;busy:boolean;notify:(s:string)=>void}
export default function LotDetail({distance,onChat,login,data,me,now,serverTime,act,busy,notify}:Props){
 const {t,member,when,remaining,language,currency,money:format,estimate,range}=useLanguage()
 const {lot:l,bids}=data
 const money=(value:number)=>format(value,l.currency)
 const [input,setInput]=useState<string|null>(null)
 const [confirming,confirm]=useState<'bid'|'cancel'|'handover'|''>('')
 const [allBids,setAllBids]=useState(false)
 const amount=useRef<HTMLInputElement>(null)
 const minimum=nextBid(l)
 const bid=Number(input??minimum)
 useEffect(()=>{amount.current?.setCustomValidity('')},[input,minimum])
 const st=status(l,me,now)
 const active=live(l,now)
 const final=serverTime>=l.ends||!!l.cancelled
 const seller=l.seller===me
 const chatPeer=seller?(final&&l.leader?l.leader:data.contacts?.[0]?.id):l.seller
 const transaction=final&&party(l,me)
 const watch=()=>act({id:l.id,action:'watch',save:!l.saved},l.saved?'Removed from watchlist':'Added to watchlist')
 useEffect(()=>{confirm('');setInput(null)},[l.top,l.cancelled])
 async function submit(){
  if(await act({action:confirming,id:l.id,amount:bid,currency:l.currency,role:seller?'seller':'buyer'},confirming==='bid'?'Bid accepted':confirming==='cancel'?'Auction cancelled':'Handover updated')) confirm('')
 }
 const confirmation=(label:string,text:string)=><div className="confirm">
  <p>{text}</p>
  {confirming==='bid'&&<b className="bid-total">{l.currency==='PHP'?'PHP · ':''}{money(bid)} {currency!==l.currency&&<small>{estimate(bid,l.currency)}</small>}</b>}
  <div className="actions"><button className="btn outline" onClick={()=>confirm('')} disabled={busy}>{t('Back')}</button>
  <button className={'btn grow '+(confirming==='cancel'?'danger':'primary')} disabled={busy} onClick={submit}>{busy?<Spinner/>:null}{label}</button></div></div>
 return <div className="details">
  <div className="gallery">
   <Photos urls={l.photos.map(photo)} title={l.title}/>
   <div className="actions gallery-actions">
    <button disabled={busy} className="btn outline grow" onClick={watch}><Heart fill={l.saved?'currentColor':'none'}/>{t(l.saved?'Watching':'Watch')}</button>
    {active&&<SharePass lot={l}/>}
   </div>
  </div>
  <div className="info">
   <div className="eyebrow">{t(l.category)} · {t(l.condition)}</div><h2>{l.title}</h2>
   <p className="muted flex"><MapPin size={16}/>{l.location} · {t(l.delivery)}</p>
   <DistanceBadge distance={distance}/>
   {l.shippingTerms&&<div className="shipping-terms"><b>{t('Shipping terms')}</b><p className="longtext" dir="auto">{l.shippingTerms}</p></div>}
   <div className="price-box">
    <div><small>{t(l.top?(final?'Winning bid':'Current bid'):'Starting price')}</small><strong key={l.top}>{money(l.top??l.opening)}</strong>{currency!==l.currency&&<small className="estimate">{estimate(l.top??l.opening,l.currency)}</small>}</div>
    <div><small>{t(active?'Time left':'Status')}</small><b className={active&&l.ends-now<300000?'red':''}>{active?<><Clock3 size={16}/>{remaining(l.ends-now)}</>:final?t(st):t('Closing…')}</b></div>
   </div>
   {currency!==l.currency&&<small className="fx-source">{t('Conversions are estimates. Bid and pay in the currency of the listing.')} <a href="https://frankfurter.dev/" target="_blank" rel="noreferrer">Frankfurter ↗ {range}</a></small>}
   <small className="ending">{l.cancelled?t('Cancelled {0}',when(l.cancelled)):t(active?'Ends {0}':'Ended {0}',when(l.ends))}</small>
   {active&&(seller||l.leader===me)?<p className="notice"><Check/>{seller?t('This is your auction. You can’t bid on your own item.'):t('You’re in the lead at {0}.',money(l.top!))}</p>:null}
   {active&&seller&&!l.count&&(confirming==='cancel'?confirmation(t('Cancel auction'),t('Cancel this auction? The listing will close immediately.')):
    <button onClick={()=>confirm('cancel')} className="text danger-text">{t('Cancel auction')}</button>)}
   {active&&!seller&&l.leader!==me&&(login?<button className="btn primary block" onClick={login}>{t('Sign in to bid')}</button>:minimum>maxBid?<p className="notice">{t('This auction has reached the bid limit.')}</p>:
    confirming==='bid'?confirmation(t('Confirm {0}',money(bid)),t('If you win, you agree to pay the seller {0}. Bids can’t be withdrawn.',money(bid))):
    <form className="bid-form" onSubmit={e=>{e.preventDefault();if(bid>=minimum){setInput(String(bid));confirm('bid')}}}>
     {l.myBid&&<p className="red">{t('You were outbid. Your last bid was {0}.',money(l.myBid))}</p>}
     <label htmlFor="amount">{t('Your bid')}</label>
     <div className="stepper"><button type="button" aria-label={t('Decrease bid')} className="icon" onClick={()=>{setInput(String(Math.max(minimum,bid-l.step)))}} disabled={bid<=minimum}><Minus/></button>
      <div><span>{l.currency}</span><input value={input??minimum} min={minimum} max={maxBid} required step="1" ref={amount} id="amount" type="number" inputMode="numeric" onChange={e=>setInput(e.target.value)}/></div>
      <button className="icon" aria-label={t('Increase bid')} type="button" onClick={()=>{setInput(String(Math.min(maxBid,Math.max(minimum,bid+l.step))))}} disabled={bid>=maxBid}><Plus/></button></div>
     {currency!==l.currency&&bid>0&&<small className="estimate">{estimate(bid,l.currency)}</small>}
     <small>{t('Minimum {0} · Raise by at least {1}',money(minimum),money(l.step))}</small>
     <button className="btn primary block" disabled={busy}><Gavel/>{t('Review bid')}</button>
    </form>)}
   {!!chatPeer&&(active||transaction||data.messages.length>0)&&<button className="open-thread" type="button" disabled={busy} onClick={()=>onChat?.(chatPeer)}>
    <MessagesSquare size={19}/>{t(seller?'Buyer inquiries':active?'Ask seller':'Private chat')}<ChevronRight size={16}/>
   </button>}
   {transaction&&<div className="transaction">
    <h3><LockKeyhole size={17}/>{t('Handover')}</h3>
    <p>{seller?t('You sold this item to {0}. Arrange payment and delivery with the buyer here.',member(l.leader!)):t('You won this auction. Arrange payment and delivery with the seller here.')} {t('Bidly doesn’t handle payments.')}</p>
    <ol className="delivery-line">{[[true,'Auction ended',l.ends],[!!l.handed,'Seller confirmed handover.',l.handed],[!!l.received,'Buyer confirmed receipt.',l.received]].map(([done,label,time])=><li className={done?'done':''} key={String(label)}><i>{done&&<Check size={12}/>}</i><span>{t(String(label))}{time&&<small>{when(Number(time))}</small>}</span></li>)}</ol>
    {(l.handed||l.received)&&<p className="success">{t(l.handed&&l.received?'Both members confirmed handover.':l.handed?'Seller confirmed handover.':'Buyer confirmed receipt.')}</p>}
    {(seller||l.handed!==null)&&!(seller?l.handed:l.received)&&(confirming==='handover'?confirmation(t('Confirm'),t(seller?'Have you handed the item to the buyer?':'Have you received the item?')):<button className="text" onClick={()=>confirm('handover')}>{t(seller?'Mark as handed over':'Confirm item received')}</button>)}
   </div>}
   {final&&!transaction&&l.myBid&&<p className="notice"><Info/>{t('Your bid of {0} was outbid.',money(l.myBid))}</p>}
   <div className="meta"><h3>{t('About this item')}</h3><p className="longtext">{l.description}</p><Translate key={language} text={l.description}/><small>{t('Seller')} · {member(l.seller)}</small><small>{t('Auction ID')} · {reference(l.id)}</small></div>
   <div className="meta"><h3>{t('Bid history ({0})',l.count)}</h3>
    {!bids.length?<p className="muted">{t(active?'No bids yet.':'No bids were placed.')}</p>:bids.slice(0,allBids?100:3).map(b=><div className="bid-line" key={b.amount}><div>{b.bidder===me?t('You'):member(b.bidder)}<small>{when(b.placed)}</small></div><b>{money(b.amount)}</b></div>)}
    {bids.length>3&&<button className="text" onClick={()=>setAllBids(!allBids)}>{allBids?t('Show less'):t('Show latest {0} bids',bids.length)} <ChevronDown size={16}/></button>}
   </div>
  </div>
 </div>
}
