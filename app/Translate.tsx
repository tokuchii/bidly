'use client'
import {useEffect,useState,useRef} from 'react'
import {Languages} from 'lucide-react'
import {useLanguage} from './language'

type Detector={detect:(s:string)=>Promise<Array<{detectedLanguage:string;confidence:number}>>;destroy:()=>void}
type Translator={translate:(s:string)=>Promise<string>;destroy:()=>void}
type Pair={sourceLanguage:string;targetLanguage:string}
type BrowserAI={
 LanguageDetector?:{availability:()=>Promise<string>;create:(o:{signal:AbortSignal})=>Promise<Detector>}
 Translator?:{availability:(o:Pair)=>Promise<string>;create:(o:Pair&{signal:AbortSignal})=>Promise<Translator>}
}

// This enhancement is local to the viewer. Retain the original seller text.
export function Translate({text}:{text:string}){
 const {language,t}=useLanguage()
 const [available,setAvailable]=useState(false)
 const [busy,setBusy]=useState(false)
 const [answer,setAnswer]=useState('')
 const [error,setError]=useState('')
 const job=useRef<AbortController|null>(null)
 useEffect(()=>{
  const api=window as unknown as BrowserAI
  setAvailable(!!(api.Translator&&api.LanguageDetector))
  return ()=>job.current?.abort()
 },[])
 if(!available)return null
 async function translate(){
   if(answer){setAnswer('');return}
   const api=window as unknown as BrowserAI
   const controller=new AbortController()
   job.current=controller
   const signal=controller.signal
   let detector:Detector|undefined, translator:Translator|undefined
   setBusy(true);setError('')
   try{
    if(!api.LanguageDetector||!api.Translator||await api.LanguageDetector.availability()==='unavailable')throw Error()
    detector=await api.LanguageDetector.create({signal})
    const [best]=await detector.detect(text)
    if(!best||best.confidence<.5||best.detectedLanguage==='und')throw Error()
    if(best.detectedLanguage.split('-')[0]===language){setError('Already in your language.');return}
    const pair={sourceLanguage:best.detectedLanguage,targetLanguage:language}
    if(await api.Translator.availability(pair)==='unavailable')throw Error()
    translator=await api.Translator.create({...pair,signal})
    const result=await translator.translate(text)
    if(!signal.aborted)setAnswer(result)
   }catch{if(!signal.aborted)setError('Translation unavailable on this device.')}
   finally{detector?.destroy();translator?.destroy();if(!signal.aborted)setBusy(false)}
 }
 return <div className="translate">
  <button type="button" className="text" onClick={translate} disabled={busy}><Languages size={16}/>{t(busy?'Loading':answer?'Hide translation':'Translate description')}</button>
  <div aria-live="polite">{answer&&<><small>{t('Automatic translation')}</small><p className="longtext" dir="auto">{answer}</p></>}{error&&<small>{t(error)}</small>}</div>
 </div>
}
