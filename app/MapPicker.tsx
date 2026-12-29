'use client'
import {useEffect,useState,useRef,useId} from 'react'
import {createPortal} from 'react-dom'
import {Check,LocateFixed,MapPin,ShieldCheck,X} from 'lucide-react'
import {useLanguage} from './language'
import {LocationPicker} from './LocationPicker'
import {StreetMap,type View} from './StreetMap'
import {blankAddress,displayPlace,fromCity,nearby,pointOf,square,type Address,type Point,type PinChoice} from './geography'
import {placeBucket,placeKey} from './places'
import {Spinner} from './ui'

const fields=[
 ['city','City or municipality'],['country','Country'],['region','Province or state'],
 ['postal','Postal code'],['district','Barangay or district'],['street','Street']
] as const
type Props={initial:PinChoice|null;close:()=>void;save:(result:PinChoice)=>void;filter?:boolean}
type Status='idle'|'locating'|'looking'|'denied'|'approximate'|'manual'|'found'
export function MapPicker({initial,close,save,filter=false}:Props){
 const {t}=useLanguage()
 const title=useId()
 const modal=useRef<HTMLDialogElement>(null)
 const [view,move]=useState<View|null>(initial?.point?{point:initial.point,zoom:initial.cityOnly?13:17,accuracy:initial.accuracy}:null)
 const [address,fill]=useState<Address>(initial?.address??blankAddress)
 const [cityOnly,setCityOnly]=useState(initial?.cityOnly??false)
 const [status,setStatus]=useState<Status>('idle')
 const job=useRef<AbortController|null>(null)
 const cache=useRef(new Map<string,Address>())
 const last=useRef(0)
 const pending=status==='locating'||status==='looking'
 const label=displayPlace(address)
 function begin(){
  job.current?.abort()
  job.current=new AbortController()
  return job.current.signal
 }
 useEffect(()=>{
  const dialog=modal.current!
  const trigger=document.activeElement
  dialog.showModal()
  return ()=>{
   job.current?.abort()
   dialog.close()
   if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus({preventScroll:true})
  }
 },[])
 async function searchCity(label:string){
  const signal=begin()
  const data=fromCity(label)
  setCityOnly(true);fill(data);setStatus('looking');move(null)
  try{
   const res=await fetch('/places/centers-'+placeBucket(placeKey(label))+'.json',{signal})
   const [lat,lng]=(await res.json())[label]
   const point=pointOf({lat,lng})
   if(!point)throw Error()
   if(!signal.aborted){move({point,zoom:13});setStatus('approximate')}
  }catch{if(!signal.aborted)setStatus('approximate')}
 }
 function drop(point:Point,zoom?:number,accuracy?:number){
  const signal=begin()
  setCityOnly(false)
  move({point,zoom,accuracy})
  const id=JSON.stringify(pointOf(point))
  const saved=cache.current.get(id)
  if(saved){fill(saved);setStatus('found');return}
  fill(blankAddress);setStatus('looking')
  // Resolve only the settled pin. Drag, zoom and pan frames do not send requests.
  const delay=Math.max(350,1100-(Date.now()-last.current))
  const timer=window.setTimeout(async()=>{
   last.current=Date.now()
   let result:Address|null=null
   try{
    const response=await fetch('/api/location',{method:'POST',signal,cache:'no-store',
     headers:{'Content-Type':'application/json','X-Bidly':'member'},body:id})
    if(response.ok)result=(await response.json()).address
   }catch{}
   if(signal.aborted)return
   if(result?.city&&result.country){
    cache.current.set(id,result);fill(result);setStatus('found');return
   }
   // No third-party fallback. Consult only the local public city-center grid.
   try{
    const response=await fetch('/places/grid-'+square(point)+'.json',{signal})
    const local=response.ok?nearby(point,await response.json()):null
    if(signal.aborted)return
    if(local&&(!result?.country||result.country===local.country)){
     fill({...local,...result,city:local.city,region:result?.region||local.region})
     setStatus('approximate');return
    }
   }catch{}
   if(!signal.aborted){fill(result??blankAddress);setStatus('manual')}
  },delay)
  signal.addEventListener('abort',()=>window.clearTimeout(timer),{once:true})
 }
 function locate(){
  const signal=begin()
  setStatus('locating')
  const denied=()=>{if(!signal.aborted)setStatus('denied')}
  try{
   if(!navigator.geolocation)return denied()
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(signal.aborted)return
    const point=pointOf({lat:coords.latitude,lng:coords.longitude},6)
    if(point)drop(point,coords.accuracy>120?15:18,coords.accuracy);else denied()
   },denied,{enableHighAccuracy:true,maximumAge:30000,timeout:10000})
  }catch{denied()}
 }
 const message=status==='denied'?'Location unavailable. Tap the map to place a pin.':
  status==='manual'?'Address unavailable. Enter the city and country.':
  status==='approximate'?'Approximate city. Move the pin to refine the address.':
  status==='locating'?'Finding your location…':status==='looking'?'Finding the address…':
  status==='found'?'Check the address and edit any missing details.':'Tap the map or drag the pin.'
 return createPortal(<dialog ref={modal} className="pin-dialog" aria-labelledby={title}
  onCancel={e=>{e.stopPropagation();e.preventDefault();close()}}
  onClick={e=>{e.stopPropagation();if(e.target===modal.current)close()}}>
   <div className="pin-shell">
    <div className="pin-head"><span><MapPin size={20}/></span><h2 id={title}>{t('Pin your location')}</h2>
     <button type="button" className="icon" aria-label={t('Close')} onClick={close}><X size={18}/></button>
    </div>
    <div className="pin-scroll">
     <div className="pin-left">
      <div className="pin-tools">
       <LocationPicker onCity={searchCity}/>
       <button className="pin-gps" type="button" onClick={locate} disabled={status==='locating'} aria-label={t('Use my location')} title={t('Use my location')}>
        <LocateFixed size={18}/><span>{t('Use my location')}</span>
       </button>
      </div>
      <StreetMap view={view} drop={drop}/>
      <div className="pin-hint" role="status" aria-live="polite">{pending&&<Spinner/>}{t(message)}</div>
     </div>
     <div className="pin-right">
      <div className="pin-fields">
       {fields.map(([field,name])=><label key={field} className={'pin-'+field}>{t(name)}
        <input type="text" autoComplete="off" dir="auto" value={address[field]} disabled={pending}
         required={field==='country'||field==='city'} maxLength={field==='postal'?20:100}
         onChange={e=>{
          if(cityOnly&&(field==='city'||field==='country'))move(null)
          fill({...address,[field]:e.currentTarget.value});setStatus('idle')
         }}/>
       </label>)}
      </div>
      {label.length>80&&<small role="alert">{t('Shorten the city or country name.')}</small>}
      <small className="pin-privacy"><ShieldCheck size={17}/>{t(filter?'Only the city and country are used to filter.':'Your exact pin and street stay off the listing.')}</small>
      <small className="pin-terms">{t('OpenStreetMap provides the map. Photon looks up the pin.')} <a href="/privacy" target="_blank" rel="noreferrer">{t('Privacy policy')}</a></small>
     </div>
    </div>
    <div className="pin-foot">
     <button type="button" className="btn outline" onClick={close}>{t('Cancel')}</button>
     <button type="button" className="btn primary" disabled={pending||label.length<2||label.length>80} onClick={()=>save({point:view?.point??null,address,cityOnly,accuracy:view?.accuracy})}><Check size={17}/>{t('Use this location')}</button>
    </div>
   </div>
 </dialog>,document.body)
}

export function FilterLocation({initial,existing}:{initial:string;existing:string[]}){
 const {t}=useLanguage()
 const [open,toggle]=useState(false)
 const [value,set]=useState<PinChoice|null>(null)
 const [version,bump]=useState(0)
 return <div className="pin-filter">
  <LocationPicker key={version} initial={value?displayPlace(value.address):initial} existing={existing}/>
  <button type="button" className="text" aria-haspopup="dialog" onClick={()=>toggle(true)}><MapPin size={15}/>{t('Choose on map')}</button>
  {open&&<MapPicker filter initial={value} close={()=>toggle(false)} save={v=>{set(v);bump(n=>n+1);toggle(false)}}/>}
 </div>
}
