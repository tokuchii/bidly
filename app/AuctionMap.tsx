'use client'
import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {ArrowRight,ChevronLeft,ChevronRight,Clock3,Layers3,LayoutGrid,MapIcon,Minus,Plus,Scan,X} from 'lucide-react'
import type {Map as LeafletMap} from 'leaflet'
import {around,groupPins,type ItemPoint} from './auctionPins'
import type {Area,Distance,SearchArea} from './distance'
import type {Lot} from './models'
import {useLanguage} from './language'
import {DistanceBadge} from './Nearby'
import {QuickPhotos} from './Photos'
import {photo,Spinner} from './ui'

type Scene={map:LeafletMap;L:typeof import('leaflet')}
type Props={zone:SearchArea;lots:Lot[];areas:Map<string,Area>;distances:Map<string,Distance>;now:number;detail:(id:string)=>void;list:()=>void}

export function NearbyViews({map,change}:{map:boolean;change:(map:boolean)=>void}){
 const {t}=useLanguage()
 return <div className="near-views">
  <div role="group" aria-label={t('Nearby')}>
   <button type="button" aria-pressed={!map} onClick={()=>change(false)}><LayoutGrid size={16}/>{t('List view')}</button>
   <button type="button" aria-pressed={map} onClick={e=>{
    const bar=e.currentTarget.closest('.near-views')
    change(true)
    if(window.innerWidth<760)bar?.scrollIntoView({block:'start'})
   }}><MapIcon size={17}/>{t('Map view')}</button>
  </div>
  {map&&<small>{t('Pins show approximate item locations.')}</small>}
 </div>
}

// Leaflet handles placement and panning. React owns the interactive content.
// No seller-supplied strings are inserted as HTML.
function PricePin({scene,point,active,children}:{scene:Scene;point:ItemPoint;active:boolean;children:ReactNode}){
 const [node]=useState(()=>document.createElement('div'))
 const {L,map}=scene
 const marker=useRef<import('leaflet').Marker|null>(null)
 useEffect(()=>{
  L.DomEvent.disableClickPropagation(node)
  const icon=L.divIcon({className:'item-anchor',html:node,iconSize:[104,46],iconAnchor:[52,46]})
  const pin=L.marker(point,{icon,interactive:false,keyboard:false}).addTo(map)
  marker.current=pin
  return ()=>{marker.current=null;pin.remove();L.DomEvent.off(node)}
 },[scene,node,point.lat,point.lng])
 useEffect(()=>{marker.current?.setZIndexOffset(active?10000:0)},[active,point.lat,point.lng])
 return createPortal(children,node)
}

export function AuctionMap({zone,lots,areas,distances,now,detail,list}:Props){
 const {t,language,money,currency,estimate,remaining}=useLanguage()
 const host=useRef<HTMLDivElement>(null)
 const preview=useRef<HTMLDivElement>(null)
 const previous=useRef<HTMLButtonElement|null>(null)
 const [scene,ready]=useState<Scene|null>(null)
 const [zoom,setZoom]=useState(0)
 const [failed,fail]=useState(false)
 const [attempt,retry]=useState(0)
 const [selected,choose]=useState('')
 const origin=zone.point
 // Feed updates and the countdown must not reset zoom, pan or keyboard focus.
 const geometry=JSON.stringify(lots.map(l=>{
  const {lat,lng}=areas.get(l.id)!
  return {id:l.id,lat,lng:around(lng,origin.lng)}
 }).sort((a,b)=>a.id.localeCompare(b.id)))
 const points=useMemo(()=>JSON.parse(geometry) as ItemPoint[],[geometry])
 const index=new Map(lots.map(l=>[l.id,l]))
 const groups=useMemo(()=>scene?groupPins(points,p=>scene.map.project(p,zoom)):[],[scene,zoom,points])
 const group=groups.find(g=>g.ids.includes(selected))
 const active=group?index.get(selected):undefined
 // Use the same sort order for browsing a stack as for the list.
 const rank=new Map(lots.map((lot,i)=>[lot.id,i]))
 const stackOrder=(ids:string[])=>[...ids].sort((a,b)=>rank.get(a)!-rank.get(b)!)
 const idsHere=group?stackOrder(group.ids):[]
 const pos=idsHere.indexOf(selected)
 const compact=useMemo(()=>new Intl.NumberFormat(language,{notation:'compact',maximumFractionDigits:1}),[language])
 const close=()=>{choose('');previous.current?.focus({preventScroll:true})}
 useEffect(()=>{
  if(selected&&!index.has(selected))choose('')
 },[geometry,selected])
 useEffect(()=>{
  const root=host.current!
  let gone=false,instance:LeafletMap|undefined,observer:ResizeObserver|undefined
  async function init(){
   const L=await import('leaflet')
   if(gone)return
   const map=L.map(root,{zoomControl:false,minZoom:0,maxZoom:18,scrollWheelZoom:false,
    fadeAnimation:false,zoomAnimation:false,markerZoomAnimation:false,keyboard:true})
   instance=map
   map.attributionControl.setPrefix(false)
   L.control.scale({imperial:false,maxWidth:72}).addTo(map)
   const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,
    referrerPolicy:'origin',updateWhenIdle:true,keepBuffer:1,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'})
   let count=0
   tiles.on('loading',()=>{count=0})
   tiles.on('tileload',()=>{count++;if(!gone)fail(false)})
   tiles.on('load',()=>{if(!gone&&!count)fail(true)})
   tiles.addTo(map)
   map.on('zoomend',()=>{if(!gone)setZoom(map.getZoom())})
   map.on('click',()=>choose(''))
   if(typeof ResizeObserver!=='undefined'){
    observer=new ResizeObserver(()=>{if(!gone)map.invalidateSize({animate:false})})
    observer.observe(root)
   }
   ready({map,L})
  }
  fail(false)
  void init().catch(()=>{if(!gone)fail(true)})
  return ()=>{gone=true;observer?.disconnect();instance?.remove()}
 },[attempt])
 const fit=useCallback(()=>{
  if(!scene)return
  const {map,L}=scene
  if(points.length){
   const bounds=L.latLngBounds([origin,...points])
   map.fitBounds(bounds,{paddingTopLeft:[60,108],paddingBottomRight:[106,88],maxZoom:15,animate:false})
  }else map.setView(origin,12,{animate:false})
  setZoom(map.getZoom())
 },[scene,origin,points])
 useEffect(()=>{fit()},[fit])
 useEffect(()=>{
  if(!scene)return
  const {map,L}=scene
  const icon=L.divIcon({className:'search-dot',iconSize:[18,18],iconAnchor:[9,9]})
  const dot=L.marker(origin,{icon,keyboard:false,interactive:false,zIndexOffset:-10000}).addTo(map)
  return ()=>{dot.remove()}
 },[scene,origin])
 useEffect(()=>{
  if(!scene||!group||!preview.current)return
  const {map}=scene
  const box=preview.current
  const reveal=()=>{
   const available=Math.max(160,map.getSize().y-box.offsetHeight-40)
   const center=map.project(group.anchor).add([0,(map.getSize().y-available)/2])
   map.panTo(map.unproject(center),{animate:false})
  }
  reveal()
  if(typeof ResizeObserver==='undefined')return
  const observer=new ResizeObserver(reveal)
  observer.observe(box)
  return ()=>observer.disconnect()
 },[scene,selected,group])
 return <div className="auction-map pin-map" onKeyDown={e=>{if(e.key==='Escape'&&active){e.preventDefault();close()}}}>
  <div ref={host} className="pin-tiles" tabIndex={0} role="region" aria-label={t('Map view')}/>
  {scene&&groups.map(({anchor,ids})=>{
   const lot=index.get(ids[0])!
   const stack=ids.length>1,chosen=ids.includes(selected)
   const price=lot.top??lot.opening
   const amount=money(price,lot.currency)
   const short=amount.length>10?(lot.currency==='PHP'?'₱':lot.currency+' ')+compact.format(price):amount
   const label=stack?t('{0} items',ids.length):lot.title+' · '+t(lot.top===null?'Starting price':'Current bid')+' '+amount
   return <PricePin key={anchor.id} scene={scene} point={anchor} active={chosen}>
    <button type="button" className="map-price" aria-label={label} aria-pressed={chosen} title={label} onClick={e=>{
     previous.current=e.currentTarget
     choose(chosen?'':stackOrder(ids)[0])
     if(!chosen&&e.detail===0)requestAnimationFrame(()=>preview.current?.focus({preventScroll:true}))
    }}>{stack?<><Layers3 size={15}/>{ids.length}</>:short}</button>
   </PricePin>
  })}
  <div className="map-origin"><i/>{t('Search point')}</div>
  <div className="pin-zoom">
   <button type="button" aria-label={t('Zoom in')} onClick={()=>scene?.map.zoomIn()}><Plus size={18}/></button>
   <button type="button" aria-label={t('Zoom out')} onClick={()=>scene?.map.zoomOut()}><Minus size={18}/></button>
   <button type="button" aria-label={t('Show all pins')} title={t('Show all pins')} onClick={()=>{choose('');fit()}}><Scan size={18}/></button>
  </div>
  {failed?<div className="map-tip" role="status">{t('Map unavailable.')}
   <button className="text" onClick={()=>{ready(null);retry(i=>i+1)}}>{t('Retry')}</button>
   <button className="text" onClick={list}>{t('List view')}</button>
  </div>:!scene?<div className="map-tip"><Spinner/></div>:active&&group?
   <div className="pin-preview" ref={preview} role="region" aria-label={t('Auction preview')} tabIndex={-1}>
    <button type="button" className="map-dismiss" aria-label={t('Close')} onClick={close}><X size={17}/></button>
    <div className="map-photo"><QuickPhotos key={active.id} urls={active.photos.map(photo)} title={active.title} details={()=>detail(active.id)}/></div>
    <div className="pin-summary" aria-live="polite">
     <h3 dir="auto">{active.title}</h3>
     <small dir="auto">{active.location}</small>
     <DistanceBadge distance={distances.get(active.id)}/>
     <div className="pin-bid"><span>{t(active.top===null?'Starting price':'Current bid')}</span><strong>{money(active.top??active.opening,active.currency)}</strong></div>
     {currency!==active.currency&&<small>{estimate(active.top??active.opening,active.currency)}</small>}
    </div>
    <div className="map-actions">
     {group.ids.length>1?<div className="stack-nav">
      <button type="button" aria-label={t('Previous item')} onClick={()=>choose(idsHere[(pos+idsHere.length-1)%idsHere.length])}><ChevronLeft size={18}/></button>
      <span>{pos+1} / {group.ids.length}</span>
      <button type="button" aria-label={t('Next item')} onClick={()=>choose(idsHere[(pos+1)%idsHere.length])}><ChevronRight size={18}/></button>
     </div>:<span className="map-time"><Clock3 size={15}/>{remaining(active.ends-now)}</span>}
     <button type="button" className="btn primary" aria-haspopup="dialog" onClick={()=>detail(active.id)}>{t('View auction')}<ArrowRight size={16}/></button>
    </div>
   </div>:<div className="map-tip" role="status">{lots.length?t('Tap a pin to preview an item.'):t('No matching auctions nearby')}</div>}
 </div>
}
