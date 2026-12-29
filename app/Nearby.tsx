'use client'
import {useState,useMemo,useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {LocateFixed,MapPin,Navigation,Compass,X,ArrowRight} from 'lucide-react'
import {useLanguage} from './language'
import {cityCenter,distanceFrom,radii,type Area,type Distance,type SearchArea} from './distance'
import {pointOf,fromCity,displayPlace,type Point} from './geography'
import {placeKey,placeBucket} from './places'
import {live,type Lot} from './models'
import {StreetMap,type View} from './StreetMap'
import {LocationPicker} from './LocationPicker'
import {Spinner} from './ui'

const centers=new Map<string,Promise<Record<string,[number,number]>>>()
async function loadCities(key:string){
 const timeout=new AbortController()
 const timer=window.setTimeout(()=>timeout.abort(),10000)
 try{
  const r=await fetch('/places/centers-'+key+'.json',{signal:timeout.signal})
  if(!r.ok)throw Error()
  return await r.json() as Record<string,[number,number]>
 }finally{window.clearTimeout(timer)}
}
function cities(label:string,legacy=false){
 const name=placeKey(label)
 const key=placeBucket(legacy?name.replace(/^city of /,''):name)
 let request=centers.get(key)
 if(!request){
  request=loadCities(key)
  centers.set(key,request)
  request.catch(()=>centers.delete(key))
 }
 return request
}
export function useDistances(origin:SearchArea|null,lots:Lot[],asOf:number){
 const [known,remember]=useState<Record<string,Area|null>>({})
 const missing=useMemo(()=>origin?JSON.stringify([...new Set(lots.filter(l=>live(l,asOf)&&!l.area&&!Object.hasOwn(known,l.location)).map(l=>l.location))].sort()):'[]',[origin,lots,known,asOf])
 useEffect(()=>{
  const labels=JSON.parse(missing) as string[]
  if(!labels.length)return
  let active=true
  void Promise.all(labels.map(async name=>{
   try{return [name,cityCenter(name,await cities(name,true))] as const}catch{return [name,null] as const}
  })).then(entries=>{if(active)remember(prev=>({...prev,...Object.fromEntries(entries)}))})
  return ()=>{active=false}
 },[missing])
 const {areas,distances}=useMemo(()=>{
  const areas=new Map<string,Area>()
  const measured=new Map<string,Distance>()
  if(origin)for(const l of lots){
   const area=l.area??(Object.hasOwn(known,l.location)?known[l.location]:null)
   if(area){areas.set(l.id,area);measured.set(l.id,distanceFrom(origin.point,area))}
  }
  return {areas,distances:measured}
 },[origin,lots,known])
 return {areas,distances,loading:missing!=='[]'}
}
export function DistanceBadge({distance}:{distance?:Distance}){
 const {t,language}=useLanguage()
 if(!distance)return null
 const km=Math.round(distance.km).toLocaleString(language)
 return <span className="away"><Navigation size={14}/>{distance.km<1?t('Under 1 km'):t('About {0} km away',km)}{distance.cityOnly&&<span> · {t('City estimate')}</span>}</span>
}

export function Radii({radius,change}:{radius:number;change:(r:number)=>void}){
 const {t}=useLanguage()
 return <div className="radii" role="group" aria-label={t('Search radius')}>
  {radii.map(r=><button type="button" key={r} aria-pressed={radius===r} onClick={()=>change(r)}>{r?t('{0} km',r):t('Any distance')}</button>)}
 </div>
}
export function NearbyBar({zone,change,edit,clear}:{zone:SearchArea;change:(value:number)=>void;edit:()=>void;clear:()=>void}){
 const {t}=useLanguage()
 return <div className="near-strip">
  <div><span className="near-icon"><Navigation size={19}/></span><div><b>{zone.name||t('Map pin')}</b><small>{t('Estimated straight-line distances')}</small></div>
   <button className="text" onClick={edit}>{t('Change location')}</button>
   <button className="icon" aria-label={t('Exit Nearby')} onClick={clear}><X size={18}/></button>
  </div>
  <Radii radius={zone.radius} change={change}/>
 </div>
}
export function NearbyDialog({initial,save,close}:{initial:SearchArea|null;save:(value:SearchArea)=>void;close:()=>void}){
 const {t}=useLanguage()
 const ref=useRef<HTMLDialogElement>(null)
 const seq=useRef(0)
 const [view,move]=useState<View|null>(initial?{point:initial.point,zoom:13,accuracy:initial.accuracy}:null)
 const [name,rename]=useState(initial?.name??'')
 const [radius,change]=useState(initial?.radius??25)
 const [busy,wait]=useState(false)
 const [error,fail]=useState('')
 useEffect(()=>{
  const dialog=ref.current!
  const from=document.activeElement
  dialog.showModal()
  return ()=>{
   seq.current++;dialog.close()
   if(from instanceof HTMLElement&&from.isConnected)from.focus({preventScroll:true})
  }
 },[])
 function point(p:Point,label='',accuracy?:number){
  seq.current++;wait(false);fail('');rename(label)
  move({point:p,zoom:accuracy?15:undefined,accuracy})
 }
 async function city(label:string){
  const action=++seq.current
  wait(true);fail('')
  let p=null
  try{
   const [lat,lng]=(await cities(label))[label]
   p=pointOf({lat,lng})
  }catch{}
  if(action!==seq.current)return
  wait(false)
  if(p){point(p,displayPlace(fromCity(label)));move({point:p,zoom:13})}
  else fail('Location unavailable. Tap the map to place a pin.')
 }
 function gps(){
  const action=++seq.current
  wait(true);fail('')
  const denied=()=>{if(action===seq.current){wait(false);fail('Location unavailable. Tap the map to place a pin.')}}
  try{
   if(!navigator.geolocation)return denied()
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(action!==seq.current)return
    const p=pointOf({lat:coords.latitude,lng:coords.longitude},6)
    if(p)point(p,t('My location'),coords.accuracy)
    else denied()
   },denied,{enableHighAccuracy:true,timeout:12000,maximumAge:30000})
  }catch{denied()}
 }
 return createPortal(<dialog ref={ref} className="pin-dialog near-dialog" aria-label={t('Nearby')} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="pin-shell">
   <div className="pin-head"><span><Compass size={21}/></span><h2>{t('Nearby')}</h2>
    <button type="button" className="icon" aria-label={t('Close')} onClick={close}><X size={18}/></button>
   </div>
   <div className="pin-scroll">
    <div className="pin-tools"><LocationPicker onCity={city}/><button type="button" className="pin-gps" disabled={busy} onClick={gps} aria-label={t('Use my location')} title={t('Use my location')}><LocateFixed size={18}/><span>{t('Use my location')}</span></button></div>
    <StreetMap view={view} drop={p=>point(p)}/>
    <div className="pin-hint" role="status">{busy?<Spinner/>:<MapPin size={16}/>}{busy?t('Finding your location…'):error?t(error):view?(name||t('Map pin')):t('Tap the map or drag the pin.')}</div>
    <Radii radius={radius} change={change}/>
    <small>{t('Distances are straight-line estimates. Your search point stays in this tab.')}</small>
   </div>
   <div className="pin-foot"><button className="btn outline" onClick={close}>{t('Cancel')}</button>
    <button className="btn primary" disabled={!view||busy||!!error} onClick={()=>{if(view)save({point:view.point,name,radius,accuracy:view.accuracy})}}>{t('Show nearby items')}<ArrowRight size={16}/></button>
   </div>
  </div>
 </dialog>,document.body)
}
