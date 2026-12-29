'use client'
import {useEffect,useRef,useState} from 'react'
import {Minus,Plus} from 'lucide-react'
import type {Map as LeafletMap,Marker} from 'leaflet'
import {pointOf,type Point} from './geography'
import {useLanguage} from './language'

export type View={point:Point;zoom?:number}
export function StreetMap({view,drop}:{view:View|null;drop:(point:Point)=>void}){
 const {t}=useLanguage()
 const element=useRef<HTMLDivElement>(null)
 const map=useRef<LeafletMap|null>(null)
 const handler=useRef(drop)
 const paint=useRef<((target:View|null)=>void)|null>(null)
 const latest=useRef(view)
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
    const point=pointOf(L.latLng(p).wrap())
    if(!point||gone)return
    if(instance.getZoom()<14)instance.setView(point,15,{animate:false})
    handler.current(point)
   }
   instance.on('click',e=>place(e.latlng))
   instance.on('keydown',e=>{
    if(e.originalEvent.key==='Enter'){e.originalEvent.preventDefault();place(instance.getCenter())}
   })
   const icon=L.divIcon({className:'bidly-marker',iconSize:[44,52],iconAnchor:[22,48],html:'<i></i>'})
   let marker:Marker|undefined
   paint.current=target=>{
    if(!target){marker?.remove();marker=undefined;return}
    const {point,zoom}=target
    if(!marker){
     marker=L.marker(point,{icon,draggable:true,autoPan:true,keyboard:false,title:t('Drag the pin')}).addTo(instance)
     marker.on('dragend',()=>place(marker!.getLatLng()))
    }
    marker.setLatLng(point)
    if(zoom)instance.setView(point,zoom,{animate:false})
    else instance.panInside(point,{padding:[45,58],animate:false})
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
 return <div className="pin-map">
  <div className="pin-tiles" ref={element} tabIndex={0} role="region" aria-label={t('Location map')}/>
  <div className="pin-zoom">
   <button type="button" aria-label={t('Zoom in')} onClick={()=>map.current?.zoomIn()}><Plus size={18}/></button>
   <button type="button" aria-label={t('Zoom out')} onClick={()=>map.current?.zoomOut()}><Minus size={18}/></button>
  </div>
  {failed&&<div className="pin-map-error" role="status">{t('Map unavailable. Search for a city or enter your address.')} <button type="button" className="auth-link" onClick={()=>retry(n=>n+1)}>{t('Retry')}</button></div>}
 </div>
}
