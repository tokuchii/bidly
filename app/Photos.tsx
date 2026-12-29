'use client'
import {HyperTransition} from './HyperTransition'
import {createContext,useContext,useRef,useState,useEffect,useCallback,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Images,Maximize2,RotateCw,ZoomIn,ZoomOut,X,ImageOff,LoaderCircle} from 'lucide-react'
import type PhotoSwipe from 'photoswipe'
import {useLanguage} from './language'

type Props={urls:string[];title:string}
type Request=Props&{index:number;select?:(index:number)=>void;details?:()=>void}
type Open=(urls:string[],title:string,index:number,select?:Request['select'],details?:Request['details'])=>void
const ViewerContext=createContext<Open>(()=>{})
export function usePhotoViewer(){return useContext(ViewerContext)}

export function PhotoViewerProvider({children}:{children:ReactNode}){
 const [request,set]=useState<Request|null>(null)
 const open=useCallback<Open>((urls,title,index,select,details)=>{
   if(urls[index])set({urls,title,index,select,details})
 },[])
 const close=useCallback(()=>set(null),[])
 return <ViewerContext.Provider value={open}>
   {children}
   {request&&<Viewer request={request} close={close}/>}
 </ViewerContext.Provider>
}

// Use the same controls on the listing, in the seller review and in fullscreen.
// A thumbnail never sits on top of the photo being inspected.
export function PhotoRail({urls,index,change}:{urls:string[];index:number;change:(n:number)=>void}){
 const {t}=useLanguage()
 if(urls.length<2)return null
 return <div className="photo-rail">
  <button type="button" className="photo-action" aria-label={t('Previous photo')} onClick={()=>change((index+urls.length-1)%urls.length)}><ChevronLeft size={20}/></button>
  {urls.map((url,i)=><button type="button" className="photo-thumb" key={url} aria-label={t('Photo {0}',i+1)} aria-pressed={i===index} onClick={()=>change(i)}>
    <img src={url} alt="" decoding="async" fetchPriority="low" draggable={false}/>
  </button>)}
  <button type="button" className="photo-action" aria-label={t('Next photo')} onClick={()=>change((index+1)%urls.length)}><ChevronRight size={20}/></button>
 </div>
}

function Viewer({request,close}:{request:Request;close:()=>void}){
 const {urls,title,details}=request
 const {t}=useLanguage()
 const dialog=useRef<HTMLDialogElement>(null)
 const stage=useRef<HTMLDivElement>(null)
 const bar=useRef<HTMLDivElement>(null)
 const strip=useRef<HTMLDivElement>(null)
 const instance=useRef<PhotoSwipe|null>(null)
 const [index,position]=useState(request.index)
 const selected=useRef(request.index)
 const [mode,setMode]=useState<'loading'|'ready'|'fallback'>('loading')
 const [zoomed,zoom]=useState(false)
 const [broken,fail]=useState(false)
 const [retry,refresh]=useState(0)
 const errorMessage=t('Could not load photo.')
 useEffect(()=>{
   const modal=dialog.current!, mount=stage.current!
   const trigger=document.activeElement
   const overflow=document.body.style.overflow
   let done=false
   modal.showModal()
   document.body.style.overflow='hidden'
   window.addEventListener('popstate',close)
   async function start(){
     const {default:Viewer}=await import('photoswipe')
     if(done)return
     // Reuse dimensions from loaded cards and thumbnails. A slow secondary
     // photo must never delay opening the selected one.
     const sizes=new Map<string,{width:number;height:number}>()
     for(const img of Array.from(document.images)){
       const src=img.getAttribute('src')
       if(src&&urls.includes(src)&&img.naturalWidth&&img.naturalHeight)sizes.set(src,{width:img.naturalWidth,height:img.naturalHeight})
     }
     const data=urls.map((src,i)=>({src,alt:title+' · '+(i+1)+' / '+urls.length,...(sizes.get(src)||{width:1200,height:1200})}))
     const gallery=new Viewer({
       dataSource:data,index:selected.current,appendToEl:mount,showHideAnimationType:'none',
       zoomAnimationDuration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:185,
       preload:[0,1],preloaderDelay:260,loop:true,returnFocus:false,trapFocus:false,
       counter:false,arrowPrev:false,arrowNext:false,zoom:false,close:false,
       wheelToZoom:true,closeOnVerticalDrag:true,imageClickAction:'zoom',doubleTapAction:'zoom',
       getViewportSizeFn:()=>({x:modal.clientWidth,y:modal.clientHeight}),
       paddingFn:({x})=>{
         const gutter=x<640?6:20
         return {top:bar.current?.offsetHeight||0,bottom:strip.current?.offsetHeight||0,left:gutter,right:gutter}
       },
       initialZoomLevel:'fit',secondaryZoomLevel:z=>z.fit*2.25,
       maxZoomLevel:z=>Math.max(1,z.fit*5),errorMsg:errorMessage
     })
     instance.current=gallery
     // Images not yet loaded get their real geometry before the next paint.
     function sizeSlide(slide:NonNullable<PhotoSwipe['currSlide']>){
       const image=slide.content.element
       if(!(image instanceof HTMLImageElement)||!image.naturalWidth||!image.naturalHeight)return false
       if(slide.width===image.naturalWidth&&slide.height===image.naturalHeight)return false
       slide.width=slide.content.width=data[slide.index].width=image.naturalWidth
       slide.height=slide.content.height=data[slide.index].height=image.naturalHeight
       return true
     }
     gallery.on('slideInit',({slide})=>{sizeSlide(slide)})
     gallery.on('loadComplete',({slide,isError})=>{
       if(done)return
       if(!isError&&sizeSlide(slide))slide.resize()
       if(slide===gallery.currSlide)fail(Boolean(isError))
     })
     gallery.on('change',()=>{
       if(done)return
       position(gallery.currIndex)
       fail(!!gallery.currSlide?.content.isError())
       request.select?.(gallery.currIndex)
     })
     gallery.on('zoomPanUpdate',({slide})=>{
       if(!done&&slide===gallery.currSlide)zoom(slide.currZoomLevel>slide.zoomLevels.initial+.001)
     })
     gallery.on('keydown',e=>{if(e.originalEvent.key==='Tab')e.preventDefault()})
     gallery.on('destroy',()=>{instance.current=null;if(!done)close()})
     if(!gallery.init())throw Error()
     if(gallery.element){
       gallery.element.setAttribute('role','group')
       gallery.element.removeAttribute('aria-modal')
       gallery.element.setAttribute('aria-label',title)
     }
     if(!done)setMode('ready')
   }
   start().catch(()=>{if(!done)setMode('fallback')})
   return ()=>{
     done=true
     window.removeEventListener('popstate',close)
     instance.current?.destroy()
     instance.current=null
     modal.close()
     document.body.style.overflow=overflow
     if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus({preventScroll:true})
   }
 },[request,close,urls,title,errorMessage])
 function change(i:number){
   if(mode==='ready')instance.current?.goTo(i)
   else{selected.current=i;fail(false);position(i);request.select?.(i)}
 }
 return <dialog ref={dialog} className="image-viewer" aria-label={title} onCancel={e=>{e.preventDefault();close()}}>
  <div className="viewer-bar" ref={bar}>
    {details?<button type="button" className="viewer-title" aria-label={t('Auction details')+' · '+title} onClick={()=>{close();details()}}><span>{title}</span><ChevronRight size={16}/></button>:<strong className="viewer-title"><span>{title}</span></strong>}
    <span className="viewer-count" aria-live="polite">{index+1} / {urls.length}</span>
    {mode==='ready'&&!broken&&<button type="button" className="photo-action" aria-pressed={zoomed} aria-label={t('Zoom')} onClick={()=>instance.current?.toggleZoom()}>{zoomed?<ZoomOut size={19}/>:<ZoomIn size={19}/>}</button>}
    <button type="button" className="photo-action" aria-label={t('Close')} onClick={close}><X size={20}/></button>
  </div>
  <div ref={stage} className="viewer-stage" hidden={mode==='fallback'}/>
  {mode!=='ready'&&<div className="viewer-poster">
    <img key={urls[index]+retry} src={urls[index]} alt={title} fetchPriority="high" onError={()=>fail(true)}/>
    {mode==='loading'&&<LoaderCircle className="spin" size={20} aria-label={t('Loading')}/>}
  </div>}
  {broken&&<button type="button" className="viewer-retry" onClick={()=>{
    fail(false)
    if(mode==='ready')instance.current?.refreshSlideContent(index)
    else refresh(n=>n+1)
  }}><RotateCw size={16}/>{t('Retry')}</button>}
  <div className="viewer-strip" ref={strip}>
    <PhotoRail urls={urls} index={index} change={change}/>
  </div>
 </dialog>
}

export function QuickPhotos({urls,title,details}:Props&{details:()=>void}){
 const show=usePhotoViewer()
 const {t}=useLanguage()
 const [failed,fail]=useState(false)
 return <button type="button" className="quick-photos" aria-haspopup="dialog" aria-label={t('Preview {0}',title)} onClick={()=>show(urls,title,0,undefined,details)}>
   {failed?<ImageOff size={22}/>:<img loading="lazy" decoding="async" src={urls[0]} alt={title} onError={()=>fail(true)}/>}
   <span className={urls.length>1?'quick-count multiple':'quick-count'} aria-hidden="true">{urls.length>1?<><Images size={15}/>{urls.length}</>:<Maximize2 size={15}/>}</span>
 </button>
}
export function Photos({urls,title}:Props){
 const {t}=useLanguage()
 const show=usePhotoViewer()
 const [index,select]=useState(0)
 const [failed,fail]=useState(false)
 const [retry,refresh]=useState(0)
 const start=useRef<{x:number;y:number}|null>(null)
 const ignoreClick=useRef(0)
 const count=urls.length
 const change=(i:number)=>{fail(false);select((i+count)%count)}
 function move(by:number){change(index+by)}
 if(!count)return null
 return <div className="photo-group" onKeyDown={e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
 }}>
   <div className="main-photo">
    {failed?<button className="picture broken" type="button" onClick={()=>{fail(false);refresh(retry+1)}}><RotateCw/>{t('Retry')}</button>:
    <button className="picture" aria-haspopup="dialog" type="button" aria-label={t('Enlarge photo')} onClick={e=>{
      if(e.detail&&performance.now()<ignoreClick.current)return
      show(urls,title,index,change)
    }} onPointerDown={e=>{if(e.isPrimary){start.current={x:e.clientX,y:e.clientY};ignoreClick.current=0;e.currentTarget.setPointerCapture(e.pointerId)}}}
    onPointerCancel={()=>{start.current=null}} onPointerUp={e=>{
     const p=start.current
     if(!p||!e.isPrimary)return
     start.current=null
     const dx=e.clientX-p.x
     if(count>1&&Math.abs(dx)>40&&Math.abs(dx)>Math.abs(e.clientY-p.y)*1.3){
       ignoreClick.current=performance.now()+450
       move(dx<0?1:-1)
     }
    }}>
     <img key={index+'-'+retry} src={urls[index]} fetchPriority="high" decoding="async" draggable={false} onError={()=>fail(true)} alt={title}/>
     {count>1&&<HyperTransition scene={urls[index]} photo/>}
     <span className="enlarge"><Maximize2 size={16}/></span>
    </button>}
    {count>1&&<span className="pic-count" aria-live="polite">{index+1} / {count}</span>}
   </div>
   <PhotoRail urls={urls} index={index} change={change}/>
 </div>
}
