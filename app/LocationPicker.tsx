'use client'
import {useState,useMemo,useRef,useEffect,useId} from 'react'
import {MapPin,X,ChevronDown,Check} from 'lucide-react'
import {useLanguage} from './language'
import {placeBucket,placeKey,placeResults,matchesPlace,popular} from './places'

const files=new Map<string,Promise<string[]>>()
function list(file:string){
 let promise=files.get(file)
 if(!promise){
  promise=fetch('/places/'+file+'.json').then(async r=>{
   if(!r.ok)throw Error()
   return await r.json() as string[]
  })
  files.set(file,promise)
  promise.catch(()=>files.delete(file))
 }
 return promise
}
const none:string[]=[]
export function LocationPicker({required=false,initial='',existing=none,onCity}:{required?:boolean;initial?:string;existing?:string[];onCity?:(city:string)=>void}){
 const {t}=useLanguage()
 const id=useId()
 const input=useRef<HTMLInputElement>(null)
 const [text,edit]=useState(initial)
 const [selected,select]=useState(initial)
 const [open,toggle]=useState(false)
 const [active,focus]=useState(-1)
 const [records,show]=useState<{file:string;cities:string[];countries:string[]}|null>(null)
 const [error,fail]=useState(false)
 const search=placeKey(selected===text?'':text)
 const file=search.length>1?placeBucket(search):''
 useEffect(()=>{
  if(!open||!file)return
  let stopped=false
  fail(false)
  const timer=window.setTimeout(()=>{
   Promise.all([list(file),onCity?Promise.resolve([]):list('countries')]).then(([cities,countries])=>{
    if(!stopped)show({file,cities,countries})
   }).catch(()=>{if(!stopped)fail(true)})
  },100)
  return ()=>{stopped=true;window.clearTimeout(timer)}
 },[file,open])
 const pending=!!file&&records?.file!==file&&!error
 const options=useMemo(()=>{
   if(!open)return []
   const local=existing.filter(v=>matchesPlace(v,search))
   const cities=file&&records?.file===file?records.cities:popular
   const countries=onCity?[]:records?.countries.filter(name=>placeKey(name).startsWith(search)).slice(0,4)??[]
   return [...new Set([...(selected?[selected]:[]),...local.slice(0,6),...(file?countries.filter(v=>placeKey(v)===search):[]),...(search?placeResults(cities,search):cities),...(file?countries:[])])].slice(0,18)
 },[open,search,existing,file,records,selected,onCity])
 const invalid=required&&!!text&&text!==selected
 useEffect(()=>{input.current?.setCustomValidity(invalid?t('Choose a place from the list.'): '')},[invalid,t])
 useEffect(()=>{
   if(active>=0)document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'})
 },[active,id])
 function choose(value:string){
  if(onCity){onCity(value);toggle(false);focus(-1);edit('');input.current?.blur();return}
  input.current?.focus();edit(value);select(value);focus(-1);toggle(false);input.current?.setCustomValidity('')
 }
 function change(value:string){
  select('');edit(value);focus(-1);toggle(true)
  if(required)input.current?.setCustomValidity(value?t('Choose a place from the list.'):'')
 }
 return <div className="place-field" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){toggle(false);focus(-1)}}}>
  <label htmlFor={id}>{t(onCity?'Search for a city':'City and country')}</label>
  <div className="place-input">
   <MapPin size={17} aria-hidden="true"/>
   <input data-place ref={input} id={id} type="text" name={onCity?undefined:"location"} required={required} maxLength={80} value={text} autoComplete="off" spellCheck={false}
    placeholder={t(onCity?'Search for a city':required?'Search city or country':'Any location')} role="combobox" aria-expanded={open} aria-autocomplete="list" aria-controls={id+'-list'}
    aria-activedescendant={open&&options[active]?id+'-'+active:undefined}
    onFocus={e=>{toggle(true);if(selected)e.currentTarget.select()}} onClick={()=>toggle(true)}
    onInvalid={()=>{toggle(true);focus(-1)}}
    onChange={e=>change(e.currentTarget.value)}
    onKeyDown={e=>{
     if(e.nativeEvent.isComposing)return
     if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();toggle(false);focus(-1)}
     else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();toggle(true)
      focus(e.key==='ArrowDown'?Math.min(active+1,options.length-1):Math.max(0,active-1))
     }else if(e.key==='Enter'&&open&&options.length&&(active>=0||(required||onCity)&&text&&!selected)){
      e.preventDefault();choose(options[active]||options[0])
     }
    }}/>
   {text?<button type="button" aria-label={t('Clear search')} onClick={()=>{change('');input.current?.focus()}}><X size={16}/></button>:<ChevronDown size={16} aria-hidden="true"/>}
  </div>
  {open&&<div className="place-menu">
   <div id={id+'-list'} role="listbox" aria-label={t('Location')} aria-busy={pending}>
    {options.map((label,i)=>{
     const [city,...area]=label.split(', ')
     return <div id={id+'-'+i} role="option" key={label} aria-selected={text===label} data-highlight={active===i} tabIndex={-1} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(label)}>
      <span><b>{city}</b>{area.length>0&&<small>{area.join(', ')}</small>}</span>{selected===label&&<Check size={16}/>}
     </div>
    })}
   </div>
   {!options.length&&<small role="status">{t(pending?'Loading':error?'Please try again.':onCity?'Search for a city':file?'Try a nearby city or your country.':'Search city or country')}</small>}
  </div>}
 </div>
}
