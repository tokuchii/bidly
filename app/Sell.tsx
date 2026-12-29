'use client'
import {listingArea} from './distance'
import {MapPicker} from './MapPicker'
import {displayPlace,type PinChoice} from './geography'
import {Photos,usePhotoViewer} from './Photos'
import {CurrencyOptions,useLanguage} from './language'
import {useState,useEffect,useRef} from 'react'
import { Camera, Star, X, Info, Gavel, MapPin, ChevronRight } from 'lucide-react'
import {categories,conditions,deliveries,durations,maxBid} from './models'
import {Select,Spinner,type Action} from './ui'

type Preview={url:string;file:Blob}
class PhotoError extends Error {}
async function prepare(file:File):Promise<Preview>{
 if(file.size>20000000||!file.type.startsWith('image/')) throw new PhotoError('Select an image smaller than 20 MB.')
 const pic=await createImageBitmap(file)
 const scale=Math.min(1,2048/Math.max(pic.width,pic.height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.round(scale*pic.width);canvas.height=Math.round(scale*pic.height)
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(pic,0,0,canvas.width,canvas.height)
 pic.close()
 const encode=(quality:number)=>new Promise<Blob>((yes,no)=>canvas.toBlob(blob=>blob?yes(blob):no(new PhotoError('Cannot process this photo.')),'image/jpeg',quality))
 let result=await encode(.88)
 if(result.size>990000)result=await encode(.74)
 if(result.size>990000)result=await encode(.58)
 if(result.size>990000) throw new PhotoError('Photo too large. Try a smaller photo.')
 return {file:result,url:URL.createObjectURL(result)}
}
export default function Sell({act,busy,category}:{act:Action;busy:boolean;category:string}){
 const {t,currency,money}=useLanguage()
 const showPhoto=usePhotoViewer()
 const [code,setCode]=useState(currency)
 const [delivery,ship]=useState(deliveries[0])
 const [photos,set]=useState<Preview[]>([])
 const [location,setLocation]=useState<PinChoice|null>(null)
 const [useArea,shareArea]=useState(true)
 const [pin,setPin]=useState(false)
 const [warning,warn]=useState('')
 const [working,work]=useState(false)
 const [review,setReview]=useState<FormData|null>(null)
 const picker=useRef<HTMLInputElement>(null)
 const form=useRef<HTMLFormElement>(null)
 const urls=useRef<string[]>([])
 useEffect(()=>()=>{urls.current.forEach(url=>URL.revokeObjectURL(url))},[])
 async function add(files:File[]){
   if(files.length+photos.length>4) return warn('You can add up to four photos.')
   warn('');work(true)
   try{
    for(const f of files){
      const p=await prepare(f);urls.current.push(p.url);set(prev=>[...prev,p])
    }
   }catch(e){warn(e instanceof PhotoError?e.message:'Could not open this image. Try a JPEG or PNG.')}
   finally{work(false)}
 }
 function scroll(){form.current?.closest('.sheet')?.scrollTo(0,0)}
 return <div className="pad">
  <form ref={form} hidden={!!review} onSubmit={e=>{
   e.preventDefault()
   if(!photos.length){warn('Add at least one photo of the item.');scroll();return}
   if(!location){setPin(true);return}
   const data=new FormData(e.currentTarget)
   if(useArea&&location.point){
    const area=listingArea({...location.point,cityOnly:!!location.cityOnly})
    if(area)data.set('area',JSON.stringify(area))
   }
   photos.forEach((p,i)=>data.append('photo',p.file,'item-'+i+'.jpg'))
   setReview(data);scroll()
  }}>
   <div className="field-label">{t('Item photos')}<small>{photos.length}/4</small></div>
   <div className="uploads">{photos.map((p,i)=><div key={p.url} className="upload-item"><button className="upload-view" type="button" aria-haspopup="dialog" onClick={()=>showPhoto(photos.map(p=>p.url),t('Item photos'),i)}><img src={p.url} alt={t('Photo {0}',i+1)}/></button>
    <div className="upload-tools"><button type="button" className="icon choose-cover" aria-pressed={!i} title={t(i?'Set as cover':'Cover photo')} aria-label={t(i?'Set as cover':'Cover photo')} onClick={()=>set([p,...photos.filter(o=>o!==p)])}><Star size={14} fill={i?'none':'currentColor'}/></button><button type="button" className="icon" aria-label={t('Remove photo')} onClick={()=>set(photos.filter(o=>o!==p))}><X size={15}/></button></div></div>)}
    {photos.length<4&&<button type="button" className="drop" onClick={()=>picker.current?.click()} disabled={working}>{working?<Spinner/>:<><Camera size={19}/>{t('Add photos')}</>}</button>}
   </div>
   <input hidden type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple ref={picker} onChange={e=>{add(Array.from(e.target.files||[]));e.target.value=''}}/>
   {warning?<p className="error">{t(warning)}</p>:<small>{t('Use your own photos. The first is your cover.')}</small>}
   <label>{t('Item title')}<input required name="title" placeholder={t('e.g. Fujifilm X100V, silver')} minLength={3} maxLength={80} pattern=".*\S.*"/></label>
   <div className="split">
    <label>{t('Category')}<Select name="category" required defaultValue={category}><option value="" disabled>{t('Select…')}</option>{categories.map(v=><option key={v} value={v}>{t(v)}</option>)}</Select></label>
    <label>{t('Condition')}<Select name="condition" required defaultValue=""><option value="" disabled>{t('Select…')}</option>{conditions.map(v=><option key={v} value={v}>{t(v)}</option>)}</Select></label>
   </div>
   <label>{t('Description')}<textarea required name="description" rows={3} minLength={10} maxLength={2000} placeholder={t('Describe the item, any flaws, and what’s included.')}/></label>
   <div className="split">
    <div className="pin-field">
     <label htmlFor="item-location">{t('Location')}</label>
     <button type="button" id="item-location" className="pin-trigger" aria-haspopup="dialog" onClick={()=>setPin(true)}>
      <MapPin size={18}/><span dir="auto">{location?displayPlace(location.address):t('Choose on map')}</span><ChevronRight size={16}/>
     </button>
     <input type="hidden" name="location" value={location?displayPlace(location.address):''}/>
    </div>
    <label>{t('Delivery')}<Select name="delivery" value={delivery} onChange={e=>ship(e.target.value)}>{deliveries.map(x=><option key={x} value={x}>{t(x)}</option>)}</Select></label>
   </div>
   {location?.point&&!location.cityOnly&&<label className="near-permission"><input type="checkbox" checked={useArea} onChange={e=>shareArea(e.target.checked)}/><span>{t('Use my approximate area for Nearby')}<small>{t('Members can see a rounded area. Turn off to use only the city.')}</small></span></label>}
   {delivery==='International shipping'&&<label>{t('Shipping terms')}<textarea name="shippingTerms" required minLength={10} maxLength={500} rows={3} placeholder={t('Destinations, shipping fees, timing and returns')}/></label>}
   <label>{t('Auction currency')}<Select name="currency" value={code} onChange={e=>setCode(e.target.value)}><CurrencyOptions/></Select></label>
   <small>{t('Bids and payment stay in {0}. Enter whole units.',code)}</small>
   <div className="split">
    <label>{t('Starting price ({0})',code)}<input name="opening" required type="number" min="1" max={maxBid} step="1" placeholder="1,000" inputMode="numeric"/></label>
    <label>{t('Min. increment ({0})',code)}<input name="step" required type="number" min="1" max={maxBid} step="1" defaultValue={50} inputMode="numeric"/></label>
   </div>
   <label>{t('Auction duration')}<Select name="duration" defaultValue="1440">{durations.map(([v,l])=><option key={v} value={v}>{t(l)}</option>)}</Select></label>
   <button disabled={working} className="btn primary block">{t('Review auction')}</button>
  </form>
  {pin&&<MapPicker initial={location} close={()=>setPin(false)} save={value=>{setLocation(value);setPin(false)}}/>}
  {review&&<div className="review">
    <Photos urls={photos.map(p=>p.url)} title={String(review.get('title'))}/>
    <h3>{String(review.get('title'))}</h3>
    <p className="longtext">{String(review.get('description'))}</p>
    {!!review.get('shippingTerms')&&<p className="longtext">{String(review.get('shippingTerms'))}</p>}
    <div className="facts"><div><span>{t('Auction currency')}</span><b>{code}</b></div>
     {['category','condition','location','delivery','opening','step','duration'].map((k,i)=><div key={k}><span>{t(['Category','Condition','Location','Delivery','Starting price','Min. increment','Duration'][i])}</span><b>{i===6?t(durations.find(([v])=>v===Number(review.get(k)))?.[1]||''):i>3?money(Number(review.get(k)),code):k==='location'?String(review.get(k)):t(String(review.get(k)))}</b></div>)}
    </div>
    <p className="notice"><Info/>{t('Your auction starts immediately. Once the first bid is placed, you can’t cancel. Arrange payment and delivery with the winner in private chat.')}</p>
    <div className="actions"><button type="button" className="btn outline" disabled={busy} onClick={()=>{setReview(null);scroll()}}>{t('Edit')}</button><button disabled={busy} className="btn primary grow" onClick={()=>act(review,'Your auction is live')}>{busy?<Spinner/>:<Gavel/>}{t('Start auction')}</button></div>
  </div>}
 </div>
}
