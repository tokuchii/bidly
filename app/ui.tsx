'use client'
import {LanguagePicker,useLanguage} from './language'
import { useEffect,useRef } from 'react'
import type { ReactNode,SelectHTMLAttributes } from 'react'
import { X,ChevronDown,LoaderCircle } from 'lucide-react'
import {live,type Lot} from './models'
export function Modal({title,children,close,wide=false}:{title:string,children:ReactNode,close:()=>void,wide?:boolean}) {
 const {t}=useLanguage()
 const ref=useRef<HTMLDialogElement>(null)
 const closing=useRef<number|undefined>(undefined)
 function dismiss(){
   const d=ref.current
   if(!d||closing.current!==undefined)return
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){close();return}
   d.classList.add('leaving')
   closing.current=window.setTimeout(()=>{
    closing.current=undefined
    close()
    d.classList.remove('leaving')
   },matchMedia('(max-width:720px)').matches?175:135)
 }
 useEffect(()=>{
   const d=ref.current!
   d.showModal()
   const old=document.body.style.overflow
   document.body.style.overflow='hidden'
   return ()=>{clearTimeout(closing.current);d.close();document.body.style.overflow=old}
 },[])
 return <dialog ref={ref} className={wide?'wide':''} onCancel={e=>{e.preventDefault();dismiss()}} aria-label={title}
 onClick={e=>{if(e.target===ref.current)dismiss()}}>
   <div className="sheet"><div className="dialog-head"><h2>{title}</h2><LanguagePicker/><button type="button" aria-label={t("Close")} className="icon soft" onClick={dismiss}><X/></button></div>
   {children}</div>
 </dialog>
}
export function Select({children,...props}:SelectHTMLAttributes<HTMLSelectElement>){
 return <span className="select"><select {...props}>{children}</select><ChevronDown size={17}/></span>
}
export function Spinner(){const {t}=useLanguage();return <LoaderCircle className="spin" aria-label={t("Loading")}/>}
export function photo(key:string){return '/api/photo?key='+encodeURIComponent(key)}
export function status(l:Lot,me:number,now:number){
 if(l.cancelled) return 'Cancelled'
 if(!live(l,now)){
   if(!l.leader) return 'No bids'
   if(l.leader===me) return 'Won'
   if(l.seller===me) return 'Sold'
   if(l.myBid) return 'Lost'
   return 'Ended'
 }
 if(l.seller===me) return 'Your listing'
 if(l.leader===me) return 'Leading'
 if(l.myBid) return 'Outbid'
 return ''
}
export type Action=(data:Record<string,unknown>|FormData,success?:string)=>Promise<boolean>

export function Logo(){return <span className="brand"><svg width="40" height="40" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><g transform="rotate(-42 19 16)"><rect width="6.7" height="24" x="5" y="4" rx="2.5"/><rect width="6.7" height="24" x="23" y="4" rx="2.5"/><rect x="13.1" y="7" width="8.6" height="18" rx="1"/><path d="M14.5 24h5.8l.7 15a3.6 3.6 0 0 1-7.2 0z"/></g><rect x="1" y="33" width="19" height="4.7" rx="2.35"/></svg>Bidly</span>}
