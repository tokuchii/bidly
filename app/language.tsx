'use client'
import {createContext,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {Globe2,ChevronDown,X,Check} from 'lucide-react'
import {languages,translator,isLanguage,preferredLanguage,type Language} from './translations'
import {currencies,supportedCurrency,convert,knownRates,type Rates} from './currency'
import snapshot from './rates-snapshot.json'

const preference='bidly.language'
const currencyKey='bidly.display-currency'
type SetLocale=(l:Language,c:string)=>void
function makeValue(language:Language,currency:string,choose:SetLocale,rates:Rates,now:number){
 const t=translator(language)
 const locale=language==='en'?'en-PH':language
 const dates=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})
 const when=(time:number)=>dates.format(time)

 const amounts=new Intl.NumberFormat(locale,{maximumFractionDigits:0})
 const converted=new Intl.NumberFormat(locale,{style:'currency',currency,currencyDisplay:'code',maximumSignificantDigits:6})
 const money=(value:number,code=currency)=>(code==='PHP'?'₱':code+' ')+amounts.format(value)
 function exchange(value:number,from:string){return convert(value,from,currency,rates,now)}
 function estimate(value:number,from:string){
   if(from===currency)return ''
   const result=exchange(value,from)
   return result===null?t('Exchange rate unavailable'):'≈ '+converted.format(result)
 }
 function remaining(ms:number){
   const s=Math.max(0,Math.ceil(ms/1000)), days=Math.floor(s/86400)
   const clock=[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')
   return (days?t('{0}d',days)+' ':'')+clock
 }
 const member=(id:number)=>t('Member #{0}',String(id).padStart(4,'0'))
 const datesAvailable=Object.values(rates).map(r=>r.date).sort()
 const range=[...new Set([datesAvailable[0],datesAvailable.at(-1)])].filter(Boolean).join(' – ')
 const scale=currency==='PHP'?500:Math.pow(10,Math.max(0,Math.round(Math.log10(exchange(500,'PHP')||10))))
 return {language,currency,choose,t,when,remaining,member,range,money,estimate,exchange,scale}
}
const Locale=createContext(makeValue('en','PHP',()=>{},{},0))
export function useLanguage(){return useContext(Locale)}
export function LanguageProvider({children,initial='en'}:{children:ReactNode;initial?:Language}){
 const [language,setLanguage]=useState(initial)
 const [currency,setCurrency]=useState('PHP')
 const [prices,update]=useState<{rates:Rates;now:number}>({rates:{},now:0})
 useEffect(()=>{
   function sync(){
    try{
     const saved=localStorage.getItem(preference)
     setLanguage(preferredLanguage(saved,navigator.language))
     if(saved&&!isLanguage(saved))localStorage.removeItem(preference)
     const code=localStorage.getItem(currencyKey)
     if(supportedCurrency(code))setCurrency(code)
    }catch{}
   }
   sync()
   window.addEventListener('storage',sync)
   const controller=new AbortController()
   let current:Rates={...snapshot}
   function display(){
    const now=Date.now()
    update({now,rates:knownRates(current,now)})
   }
   async function load(){
    display()
    try{
     const response=await fetch('/api/rates',{signal:controller.signal})
     if(!response.ok)return
     const data=await response.json() as {rates:Rates}
     current={...current,...knownRates(data.rates,Date.now())}
     if(!controller.signal.aborted)display()
    }catch{/* The snapshot expires even when offline. */}
   }
   void load()
   const timer=window.setInterval(load,3600000)
   const visible=()=>{if(!document.hidden)display()}
   document.addEventListener('visibilitychange',visible)
   return ()=>{controller.abort();clearInterval(timer);window.removeEventListener('storage',sync);document.removeEventListener('visibilitychange',visible)}
 },[])
 const value=useMemo(()=>makeValue(language,currency,(l,c)=>{
   setLanguage(l);setCurrency(c)
   try{localStorage.setItem(preference,l);localStorage.setItem(currencyKey,c)}catch{}
 },prices.rates,prices.now),[language,currency,prices])
 useEffect(()=>{
   if(document.querySelector('.notice-page'))return
   document.documentElement.lang=language
   const itemTitle=document.querySelector('.pass-copy h1')?.textContent
   const heading=document.querySelector('.pass-login')?'Sign in to Bidly':document.querySelector('.pass-holder')?'Auction ID':'Live auctions'
   document.title='Bidly — '+(itemTitle||value.t(heading))
   document.querySelector('meta[name="description"]')?.setAttribute('content',value.t('Browse items, place bids or start your own auction.'))
 },[language,value])
 // Native validation follows the device language by default. Use the site's
 // language for our own fields and keep the same browser constraint checks.
 useEffect(()=>{
   const {t}=value
   const field=(el:EventTarget|null)=>el instanceof HTMLInputElement||el instanceof HTMLSelectElement||el instanceof HTMLTextAreaElement
   function clear(e:Event){
     if(field(e.target)&&!e.target.matches('[data-place]'))e.target.setCustomValidity('')
   }
   function invalid(e:Event){
     const el=e.target
     if(!field(el)||el.matches('[data-place]'))return
     el.setCustomValidity('')
     const v=el.validity
     if(v.valid)return
     el.setCustomValidity(v.valueMissing?t('Complete this field.'):
      v.rangeUnderflow?t('Enter at least {0}.',el.getAttribute('min')||''):
      v.rangeOverflow?t('Enter at most {0}.',el.getAttribute('max')||''):
      v.tooShort?t('Use at least {0} characters.',el.getAttribute('minlength')||''):t('Enter a valid value.'))
   }
   document.addEventListener('invalid',invalid,true)
   document.addEventListener('input',clear,true)
   document.addEventListener('change',clear,true)
   return ()=>{
     document.removeEventListener('invalid',invalid,true)
     document.removeEventListener('input',clear,true)
     document.removeEventListener('change',clear,true)
     document.querySelectorAll('input,select,textarea').forEach(el=>{if(field(el)&&!el.matches('[data-place]'))el.setCustomValidity('')})
   }
 },[value])
 return <Locale.Provider value={value}>{children}</Locale.Provider>
}
export function CurrencyOptions({locale}:{locale?:Language}){
 const {language}=useLanguage()
 const names=useMemo(()=>new Intl.DisplayNames([locale||language],{type:'currency'}),[locale,language])
 return <>{currencies.map(c=><option value={c} key={c}>{c} · {names.of(c)||c}</option>)}</>
}
export function LanguagePicker(){
 const {language,currency,choose,t,range}=useLanguage()
 const dialog=useRef<HTMLDialogElement>(null)
 const [draft,edit]=useState(language)
 const [code,editCode]=useState(currency)
 const tr=translator(draft)
 return <>
  <button type="button" className="language" aria-label={t('Language and currency')} title={t('Language and currency')} onClick={()=>{
    edit(language);editCode(currency);dialog.current?.showModal()
  }}>
   <Globe2 size={17}/><span>{language.toUpperCase()} · {currency}</span><ChevronDown size={13}/>
  </button>
  <dialog ref={dialog} className="region" lang={draft} aria-label={tr('Language and currency')}
    onCancel={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(e.target===dialog.current)dialog.current.close()}}>
   <div className="sheet pad">
    <div className="region-title"><Globe2/><h2>{tr('Language and currency')}</h2><button type="button" className="icon" aria-label={tr('Close')} onClick={()=>dialog.current?.close()}><X/></button></div>
    <label>{tr('Language')}<span className="select"><select value={draft} onChange={e=>{if(isLanguage(e.target.value))edit(e.target.value)}}>
     {Object.entries(languages).map(([key,label])=><option value={key} key={key} lang={key}>{label}</option>)}
    </select><ChevronDown size={17}/></span></label>
    <label>{tr('Display currency')}<span className="select"><select value={code} onChange={e=>editCode(e.target.value)}><CurrencyOptions locale={draft}/></select><ChevronDown size={17}/></span></label>
    <p>{tr('Conversions are estimates. Bid and pay in the currency of the listing.')}</p>
    <small><a href="https://frankfurter.dev/" target="_blank" rel="noreferrer">Frankfurter ↗</a> · {range||tr('Exchange rate unavailable')}</small>
    <button type="button" className="btn primary block" onClick={()=>{choose(draft,code);dialog.current?.close()}}><Check/>{tr('Save preferences')}</button>
   </div>
  </dialog>
 </>
}
