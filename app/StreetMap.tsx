'use client'
import {useEffect,useRef,useState} from 'react'
import {Minus,Plus,Maximize2,Minimize2,LocateFixed,MapPinPlus,Crosshair} from 'lucide-react'
import type {Map as LeafletMap,Marker,Circle} from 'leaflet'
import {pointOf,type Point} from './geography'
import {useLanguage} from './language'

export type View={point:Point;zoom?:number;accuracy?:number}
export function StreetMap({view,drop}:{view:View|null;drop:(point:Point)=>void}){
 const {t}=useLanguage()
 const element=useRef<HTMLDivElement>(null)
 const map=useRef<LeafletMap|null>(null)
 const handler=useRef(drop)
 const paint=useRef<((target:View|null)=>void)|null>(null)
 const latest=useRef(view)
 const [expanded,expand]=useState(false)
 const [offset,showTarget]=useState(!view)
 const centerPin=()=>{
  const instance=map.current
  if(!instance)return
  const p=pointOf(instance.getCenter().wrap(),6)
  if(!p)return
  if(instance.getZoom()<16)instance.setView(p,17,{animate:false})
  handler.current(p)
 }
 const [failed,fail]=useState(false)
 const [attempt,retry]=useState(0)
 useEffect(()=>{handler.current=drop},[drop])
 useEffect(()=>{latest.current=view;paint.current?.(view)},[view])
 useEffect(()=>{
  const host=element.current!
  let gone=false,observer:ResizeObserver|undefined
  async function mount(){
   const L=await import('leaflet')
   if(gone)return
   const instance=L.map(host,{zoomControl:false,minZoom:2,maxZoom:19,worldCopyJump:true,doubleClickZoom:false,
    fadeAnimation:false,zoomAnimation:false,markerZoomAnimation:false})
   map.current=instance
   instance.attributionControl.setPrefix(false)
   L.control.scale({imperial:false,maxWidth:74}).addTo(instance)
   const target=()=>{
    const p=latest.current?.point
    if(!gone)showTarget(!p||instance.latLngToLayerPoint(p).distanceTo(instance.latLngToLayerPoint(instance.getCenter()))>3)
   }
   instance.on('moveend',target)
   instance.on('movestart',()=>{if(!gone)showTarget(true)})
   const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,referrerPolicy:'origin',updateWhenIdle:true,keepBuffer:1,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'
   })
   let loaded=0
   tiles.on('loading',()=>{loaded=0})
   tiles.on('tileload',()=>{loaded++;if(!gone)fail(false)})
   tiles.on('load',()=>{if(!gone&&!loaded)fail(true)})
   tiles.addTo(instance)
   const place=(p:Point)=>{
    const point=pointOf(L.latLng(p).wrap(),6)
    if(!point||gone)return
    if(instance.getZoom()<16)instance.setView(point,17,{animate:false})
    handler.current(point)
   }
   instance.on('click',e=>place(e.latlng))
   instance.on('keydown',e=>{
    if(e.originalEvent.key==='Enter'){e.originalEvent.preventDefault();place(instance.getCenter())}
   })
   const icon=L.divIcon({className:'bidly-marker',iconSize:[44,52],iconAnchor:[22,47],html:'<i></i>'})
   let marker:Marker|undefined
   let accuracyRing:Circle|undefined
   paint.current=selection=>{
    accuracyRing?.remove();accuracyRing=undefined
    if(!selection){marker?.remove();marker=undefined;showTarget(true);return}
    const {point,zoom,accuracy}=selection
    if(accuracy&&accuracy>0&&Number.isFinite(accuracy)&&(L.Browser.svg||L.Browser.canvas)){
     accuracyRing=L.circle(point,{radius:accuracy,interactive:false,color:'#5c35db',weight:1.5,fillOpacity:.1}).addTo(instance)
    }
    if(!marker){
     marker=L.marker(point,{icon,draggable:true,autoPan:true,keyboard:false,title:t('Drag the pin')}).addTo(instance)
     marker.on('dragend',()=>place(marker!.getLatLng()))
    }
    marker.setLatLng(point)
    if(zoom)instance.setView(point,zoom,{animate:false})
    else instance.panInside(point,{paddingTopLeft:[48,64],paddingBottomRight:[60,66],animate:false})
    target()
   }
   instance.setView(latest.current?.point??[14.5995,120.9842],latest.current?.zoom??11,{animate:false})
   paint.current(latest.current)
   if(typeof ResizeObserver!=='undefined'){
    observer=new ResizeObserver(()=>{if(!gone)instance.invalidateSize({animate:false})})
    observer.observe(host)
   }
  }
  fail(false)
  void mount().catch(()=>{if(!gone)fail(true)})
  return ()=>{gone=true;observer?.disconnect();paint.current=null;map.current?.remove();map.current=null}
 },[attempt])
 return <div className={'pin-map'+(expanded?' enlarged':'')}>
  <div className="pin-tiles" ref={element} tabIndex={0} role="region" aria-label={t('Location map')}/>
  <div className="pin-view">
   <button type="button" aria-label={t(expanded?'Reduce map':'Expand map')} aria-pressed={expanded} onClick={()=>expand(v=>!v)}>{expanded?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button>
   {view&&<button type="button" aria-label={t('Return to pin')} onClick={()=>map.current?.setView(view.point,Math.max(17,map.current.getZoom()),{animate:false})}><LocateFixed size={19}/></button>}
  </div>
  {offset&&!failed&&<><Crosshair size={28} className="pin-cross" aria-hidden="true"/><button type="button" className="pin-here" onClick={centerPin}><MapPinPlus size={16}/>{t('Pin here')}</button></>}
  {expanded&&<button type="button" className="pin-done" onClick={()=>expand(false)}>{t('Done')}</button>}
  <div className="pin-zoom">
   <button type="button" aria-label={t('Zoom in')} onClick={()=>map.current?.zoomIn()}><Plus size={18}/></button>
   <button type="button" aria-label={t('Zoom out')} onClick={()=>map.current?.zoomOut()}><Minus size={18}/></button>
  </div>
  {view&&!failed&&<output className="pin-coords">{view.point.lat.toFixed(5)}, {view.point.lng.toFixed(5)}{view.accuracy?<> · ±{Math.ceil(view.accuracy)}{' m'}</>:null}</output>}
  {failed&&<div className="pin-map-error" role="status">{t('Map unavailable. Search for a city or enter your address.')} <button type="button" className="auth-link" onClick={()=>retry(n=>n+1)}>{t('Retry')}</button></div>}
 </div>
}
