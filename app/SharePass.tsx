'use client'
import {useEffect,useRef,useState} from 'react'
import {Check,Copy,ExternalLink,Share,X} from 'lucide-react'
import {useLanguage} from './language'
import {passPath,reference,validCode} from './pass-data'
import {photo,Spinner} from './ui'
import type {Lot} from './models'

export function SharePass({lot}:{lot:Lot}){
 const {t}=useLanguage()
 const sheet=useRef<HTMLDialogElement>(null)
 const [url,setUrl]=useState('')
 const [failed,fail]=useState(false)
 const [copied,copy]=useState(false)
 const [native,enable]=useState(false)
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>()=>controller.current?.abort(),[])
 async function prepare(){
   controller.current?.abort()
   const job=new AbortController()
   controller.current=job
   setUrl('');fail(false);copy(false);enable(typeof navigator.share==='function')
   if(!sheet.current?.open)sheet.current?.showModal()
   try{
     const response=await fetch('/api/pass',{method:'POST',headers:{'X-Bidly':'member','Content-Type':'application/json'},body:JSON.stringify({id:lot.id}),signal:job.signal})
     const result=await response.json() as {code?:unknown}
     if(!response.ok||!validCode(result.code))throw Error()
     if(!job.signal.aborted)setUrl(new URL(passPath(result.code),location.origin).href)
   }catch{if(!job.signal.aborted)fail(true)}
 }
 async function copyLink(){
   if(!url)return
   try{await navigator.clipboard.writeText(url);copy(true)}
   catch{window.prompt(t('Copy this auction link'),url)}
 }
 async function send(){
   if(!url)return
   try{await navigator.share({title:lot.title+' · Bidly',text:lot.title+' · '+t('Auction ID')+' '+reference(lot.id),url})}
   catch(error){if(!(error instanceof Error&&error.name==='AbortError'))await copyLink()}
 }
 return <>
   <button type="button" className="btn outline grow" aria-haspopup="dialog" onClick={prepare}><Share/>{t('Share')}</button>
   <dialog ref={sheet} className="share-pass" aria-label={t('Share auction pass')} onCancel={e=>e.stopPropagation()}
    onClose={()=>controller.current?.abort()} onClick={e=>{e.stopPropagation();if(e.target===sheet.current)sheet.current.close()}}>
    <div className="sheet pad">
      <div className="share-title"><h2>{t('Share auction pass')}</h2><button className="icon soft" type="button" aria-label={t('Close')} onClick={()=>sheet.current?.close()}><X/></button></div>
      <div className="pass-summary"><img src={photo(lot.photos[0])} alt=""/><div><b dir="auto">{lot.title}</b><small>{t('Auction ID')} · {reference(lot.id)}</small></div></div>
      <p>{t('Anyone with this link can see the auction card. Signing in is required to bid.')}</p>
      {failed?<button type="button" className="btn outline block" onClick={prepare}>{t('Retry')}</button>:!url?<div className="pass-wait"><Spinner/></div>:<>
        <a className="pass-preview text" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16}/>{t('Preview auction pass')}</a>
        <div className="actions">
          <button type="button" className={'btn grow '+(native?'outline':'primary')} onClick={copyLink}>{copied?<Check/>:<Copy/>}{t(copied?'Link copied':'Copy link')}</button>
          {native&&<button className="btn primary grow" type="button" onClick={send}><Share/>{t('Share')}</button>}
        </div>
      </>}
    </div>
   </dialog>
 </>
}
