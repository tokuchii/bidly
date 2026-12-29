'use client'
import {AuctionMap,NearbyViews} from './AuctionMap'
import {NearbyDialog,NearbyBar,useDistances,DistanceBadge} from './Nearby'
import {distanceOrder,inRange,type SearchArea} from './distance'
import {matchesPlace} from './places'
import {FilterLocation} from './MapPicker'
import {HyperTransition} from './HyperTransition'
import ChatBubble,{type Thread} from './ChatBubble'
import type {Relay} from './typing'
import SignOut,{useSignedInTab} from './SignOut'
import {QuickPhotos} from './Photos'
import {useLanguage,LanguagePicker} from './language'
import type {Translate} from './translations'
import {useCallback,useEffect,useRef,useState} from 'react'
import {Navigation,Search,Plus,Bell,Heart,Gavel,X,SlidersHorizontal,Radio,LayoutGrid,Store,UserRound,CircleHelp,Clock3,Volume2,VolumeX,Tag,ChevronRight,Compass,Info,RefreshCw,Wallet,Link2} from 'lucide-react'
import {categories,conditions,live,filterPrice,type Feed,type Lot} from './models'
import {Logo,Modal,Select,Spinner,status,photo,type Action} from './ui'
import Sell from './Sell'
import Guide from './Guide'
import {incomingAlerts} from './feedback'
import {useSounds} from './sound'
import LotDetail from './Detail'

const pages=['Explore','My bids','Watchlist','My listings'] as const
type Page=typeof pages[number]
type Panel=''|'sell'|'guide'|'detail'|'categories'|'activity'|'account'|'filter'|'login'
const titles={sell:'Sell an item',guide:'How Bidly works',detail:'Auction details',categories:'All categories',activity:'Activity',account:'Your account',filter:'Filters',login:'Sign in to Bidly'}
const empty={category:'',condition:'',location:'',shipping:'',min:'',max:''}
const sortOptions=['Ending soon','Newly listed','Lowest price','Highest price','Most bids']
const covers=['#c0dbef','#f6cfc5','#cbe1cd','#c9cff2','#fae9b8','#fbC8ce']
const ICONS=[Compass,Gavel,Heart,Store]
function events(lots:Lot[],me:number,now:number,t:Translate,money:(n:number,code:string)=>string){
 const list:{lot:Lot;time:number;text:string}[]=[]
 for(const l of lots){
  const mine=l.seller===me
  if(l.lastMessage)list.push({lot:l,time:l.lastMessage,text:t(mine?'New message from the buyer':'New message from the seller')})
  if(l.cancelled){list.push({lot:l,time:l.cancelled,text:t('Auction cancelled')});continue}
  if(l.ends<=now){
    const text=mine?(l.leader?t('Sold for {0}',money(l.top!,l.currency)):t('Ended without bids')):l.leader===me?t('You won for {0}',money(l.top!,l.currency)):l.myBid?t('Another bidder won'):t('Auction ended')
    if(mine||l.myBid||l.saved)list.push({lot:l,time:l.ends,text})
    if(l.handed&&l.leader===me)list.push({lot:l,time:l.handed,text:t('Seller confirmed handover')})
    if(l.received&&mine)list.push({lot:l,time:l.received,text:t('Buyer confirmed receipt')})
  }else if(l.bidAt&&(l.myBid||mine)){
    list.push({lot:l,time:l.bidAt,text:t(mine?'New bid of {0}':l.leader===me?'You’re leading at {0}':'Outbid at {0}',money(l.top!,l.currency))})
  }else if(mine)list.push({lot:l,time:l.created,text:t('Your auction is live')})
 }
 return list.sort((a,b)=>b.time-a.time)
}
export default function Marketplace({initialId,signIn,relay}:{relay?:Relay;initialId:string;signIn:string}){
 useSignedInTab()
 const {t,member,when,remaining,currency,money,estimate,exchange,scale,range}=useLanguage()
 const sounds=useSounds(true)
 const hasIncoming=useRef(incomingAlerts())
 const {chatCue}=sounds
 const [feed,update]=useState<Feed|null>(null)
 const [now,setTime]=useState(0)
 const [page,setPage]=useState<Page>('Explore')
 const [panel,setPanel]=useState<Panel>(initialId?'detail':'')
 const [chatOpen,showChat]=useState(false)
 const [thread,setThread]=useState<Thread|null>(null)
 const [id,setId]=useState(initialId)
 const targetId=id||(!panel&&chatOpen&&thread?thread.lot:'')
 const [loadedId,got]=useState<string|null>(null)
 const [query,search]=useState('')
 const [filters,apply]=useState(empty)
 useEffect(()=>{apply(prev=>({...prev,min:'',max:''}))},[currency])
 const [zone,setZone]=useState<SearchArea|null>(null)
 const [onMap,setMap]=useState(false)
 const [pickArea,pick]=useState(false)
 const [sort,sortBy]=useState(sortOptions[0])
 const [view,changeView]=useState('All')
 const [error,fail]=useState('')
 const [busy,lock]=useState(false)
 const [toast,say]=useState('')
 const [offline,disconnect]=useState(false)
 const [seen,read]=useState(0)
 const [visible,show]=useState(12)
 const sequence=useRef(0)
 const clock=useRef({sent:0,received:0})
 const sending=useRef(false)
 const section=useRef<HTMLElement>(null)
 const me=feed?.me??0
 const mine=feed?.signedIn
 const lots=feed?.lots??[]
 const activity=events(lots,me,now,t,money)
 const notify=useCallback((str:string)=>say(str),[])
 const fetchFeed=useCallback(async(target:string)=>{
    const n=++sequence.current
    try{
      const r=await fetch('/api/market'+(target?'?auction='+encodeURIComponent(target):''),{cache:'no-store'})
      if(r.status===401){location.replace('/login');return}
      if(!r.ok)throw Error()
      const data=await r.json() as Feed
      if(n!==sequence.current)return
      clock.current={sent:data.now,received:performance.now()}
      if(hasIncoming.current(data.me,data.lots))chatCue('received')
      got(target);update(data);setTime(data.now);disconnect(false)
    }catch{if(n===sequence.current)disconnect(true)}
 },[chatCue])
 useEffect(()=>{
   fetchFeed(targetId)
   const refresh=()=>{if(!document.hidden)fetchFeed(targetId)}
   const timer=setInterval(refresh,targetId?2600:chatOpen?3800:6000)
   const tick=setInterval(()=>{const c=clock.current;if(c.sent)setTime(c.sent+performance.now()-c.received)},500)
   const back=()=>{const target=new URLSearchParams(location.search).get('auction')||'';setId(target);setPanel(target?'detail':'');fail('')}
   window.addEventListener('popstate',back);document.addEventListener('visibilitychange',refresh)
   return ()=>{clearInterval(timer);clearInterval(tick);window.removeEventListener('popstate',back);document.removeEventListener('visibilitychange',refresh)}
 },[targetId,chatOpen,fetchFeed])
 useEffect(()=>{
   if(!feed)return
   const expiry=[...feed.lots,...(feed.detail?[feed.detail.lot]:[])].filter(l=>live(l,feed.now)).map(l=>l.ends-feed.now)
   if(!expiry.length)return
   const timer=setTimeout(()=>fetchFeed(targetId),Math.min(...expiry)+50)
   return ()=>clearTimeout(timer)
 },[feed,targetId,fetchFeed])
 useEffect(()=>{
   if(feed&&!feed.signedIn&&(page!=='Explore'||['account','sell','activity'].includes(panel))){setPage('Explore');setPanel('login')}
 },[feed,page,panel])
 useEffect(()=>{if(toast){const timer=setTimeout(()=>say(''),3000);return ()=>clearTimeout(timer)}},[toast])
 useEffect(()=>{try{read(Number(localStorage.getItem('last-read:'+me)||0))}catch{}},[me])
 function open(p:Panel){
   if(sending.current)return
   fail('')
   if(p&&['sell','activity','account'].includes(p)&&feed&&!mine){setPanel('login');return}
   if(p==='activity'){read(now);try{localStorage.setItem('last-read:'+me,String(now))}catch{}}
   if(id&&p!=='detail'&&p!=='login'){setId('');history.replaceState(null,'','/')}
   setPanel(p)
 }
 function selectThread(next:Thread|null){
   if(sending.current)return
   if(id){setId('');history.replaceState(null,'','/')}
   fail('');setPanel('');setThread(next);showChat(true)
 }
 function detail(target:string){
   showChat(false)
   got(null)
   fail('');setId(target);setPanel('detail')
   if(location.search!=='?auction='+target)history.pushState(null,'','/?auction='+target)
 }
 const act:Action=async(data,success)=>{
   if(!feed){fail('Waiting for your account. Please try again.');return false}
   if(!mine){open('login');return false}
   if(sending.current)return false
   lock(true);sending.current=true;fail('')
   try{
     const form=data instanceof FormData
     const r=await fetch('/api/market',{method:'POST',headers:form?{'X-Bidly':'member'}:{'X-Bidly':'member','Content-Type':'application/json'},body:form?data:JSON.stringify(data)})
     const value=await r.json() as {error?:string;id?:string}
     if(!r.ok)throw new Error(value.error||'Please try again.')
     if(!(data instanceof FormData)&&data.action==='message')chatCue('sent')
     if(success)notify(success)
     if(value.id){clearNearby();detail(value.id);setPage('My listings');apply(empty);search('');changeView('All');window.scrollTo(0,0)}
     await fetchFeed(value.id||targetId)
     return true
   }catch(err){
     const text=err instanceof Error&&!(err instanceof TypeError)&&!(err instanceof SyntaxError)?err.message:'Unable to confirm your action. Check the latest status before retrying.'
     if(panel)fail(text);else notify(text)
     await fetchFeed(targetId);return false
   }finally{lock(false);sending.current=false}
 }
 const explore=page==='Explore'
 const near=explore?zone:null
 const {areas,distances,loading:measuring}=useDistances(near,lots,feed?.now??0)
 const clearNearby=()=>{setMap(false);setZone(null);show(12);if(sort==='Nearest first')sortBy(sortOptions[0])}
 function startNearby(value:SearchArea){
  setZone(value);sortBy('Nearest first');pick(false);show(12)
  if(!explore){setPage('Explore');search('');apply(empty)}else apply(prev=>({...prev,location:''}))
  window.scrollTo(0,0)
 }
 const head=explore&&!near&&!query&&!filters.category&&!filters.condition&&!filters.min&&!filters.max&&!filters.location&&!filters.shipping
 function go(p:Page){
   if(p!=='Explore'&&feed&&!mine){open('login');return}
   clearNearby();open('');setPage(p);apply(empty);search('');changeView('All');show(12);window.scrollTo(0,0)
 }
 function category(c:string){
  open('');apply({...empty,category:c});search('');setPage('Explore');show(12)
  window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 const activeFilters=Object.entries(filters).filter(([,v])=>v)
 const count=lots.filter(l=>live(l,now)).length
 const filtered=lots.filter(l=>{
   const active=live(l,now)
   if(explore?!active:page==='My bids'?!l.myBid:page==='Watchlist'?!l.saved:l.seller!==me)return false
   if(!explore&&((view==='Live'&&!active)||(view==='Ended'&&active)||(view==='Won'&&status(l,me,now)!=='Won'))) return false
   if(near&&!inRange(distances.get(l.id),near.radius))return false
   if(filters.shipping&&filters.shipping!==l.delivery)return false
   const converted=exchange(filterPrice(l,me,now),l.currency)
   if((filters.min||filters.max)&&converted===null)return false
   const price=converted??0
   if(filters.category&&filters.category!==l.category||filters.condition&&filters.condition!==l.condition||filters.min&&price<Number(filters.min)||filters.max&&price>Number(filters.max))return false
   return matchesPlace(l.location,filters.location)&&[l.title,l.category,t(l.category),l.location,l.currency,t(l.delivery)].join(' ').toLowerCase().includes(query.toLowerCase().trim())
 }).sort((a,b)=>{
   const difference=Number(live(b,now))-Number(live(a,now))
   if(difference)return difference
   if(near&&sort==='Nearest first')return distanceOrder(distances.get(a.id),distances.get(b.id))||a.ends-b.ends
   if(sort===sortOptions[1])return b.created-a.created
   if(sort===sortOptions[2]||sort===sortOptions[3]){
     const x=exchange(a.top??a.opening,a.currency),y=exchange(b.top??b.opening,b.currency)
     if(x===null||y===null)return Number(x===null)-Number(y===null)
     return (sort===sortOptions[2]?1:-1)*(x-y)
   }
   if(sort===sortOptions[4])return b.count-a.count
   return live(a,now)?a.ends-b.ends:b.ends-a.ends
 })
 const initials=feed?.name?.includes('@')?feed.name[0].toUpperCase():feed?.name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()
 const filterActive=!!(activeFilters.length||query)
 const sectionTitle=near?'Nearby':explore?(query?'Search results':filters.category||'Live auctions'):page
 const loginLink=id?signIn+'?auction='+encodeURIComponent(id):signIn
 const inbox=feed?.inbox||[]
 const [stream,setStream]=useState<'recent'|'ending'>('recent')
 const activeLots=lots.filter(l=>live(l,now))
 const pulse=(stream==='recent'?activeLots.filter(l=>l.bidAt).sort((a,b)=>b.bidAt!-a.bidAt!):activeLots.sort((a,b)=>a.ends-b.ends)).slice(0,10)
 const activeLot=feed?.detail?.lot.id===id?feed.detail:null
 return <>
  <HyperTransition scene={page+":"+filters.category}/>
  <header><div className="wrap bar">
    <button className="logo" aria-label={t('Bidly home')} onClick={()=>go('Explore')}><Logo/></button>
    <nav>{pages.slice(0,3).map((p,i)=>{const Icon=ICONS[i];return <button key={p} onClick={()=>go(p)} aria-current={page===p?'page':undefined} className={page===p?'selected':''}><Icon/>{t(p)}</button>})}</nav>
    <form className="search" role="search" onSubmit={e=>{e.preventDefault();section.current?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}}>
      <Search/><input type="search" value={query} onChange={e=>{search(e.target.value);show(12);window.scrollTo(0,0)}} placeholder={t(explore?'Search auctions':'Search')} aria-label={t('Search auctions')}/>
      {query&&<button type="button" aria-label={t('Clear search')} onClick={()=>search('')}><X size={16}/></button>}
    </form>
    <LanguagePicker/>
    <div className="header-actions">
      <button className="btn primary sell" onClick={()=>open('sell')}><Plus strokeWidth={2.3}/>{t('Sell')}</button>
      <button className="icon sound" data-sound-toggle aria-label={t('Sound effects')} title={t(sounds.on?'Mute sound effects':'Enable sound effects')} aria-pressed={sounds.on} onClick={()=>notify(sounds.toggle()?'Sound on':'Sound muted')}>{sounds.on?<Volume2/>:<VolumeX/>}</button>
      <button className="icon bell" aria-label={t('Activity')} onClick={()=>open('activity')}><Bell/>{activity.some(e=>e.time>seen)&&<i/>}</button>
      {feed&&!mine?<a className="login-link" href={loginLink} target="_top">{t('Sign in')}</a>:<button className="avatar" aria-label={t('Your account')} onClick={()=>open('account')}>{initials||<UserRound/>}</button>}
    </div>
  </div></header>
  <main className="wrap" key={page}>
   <div className="activity-dock">
    <button className="near-entry" aria-pressed={!!near} aria-haspopup="dialog" onClick={()=>pick(true)}><Navigation size={17}/>{t('Nearby')}</button>
    <button onClick={()=>go('My bids')}><Gavel size={17}/>{t('My bids')}<em>{lots.filter(l=>!!l.myBid).length}</em></button>
    <button onClick={()=>go('My listings')}><Store size={17}/>{t('My listings')}<em>{lots.filter(l=>l.seller===me).length}</em></button>
   </div>
   {pickArea&&<NearbyDialog initial={zone} save={startNearby} close={()=>pick(false)}/>}
   {near&&<NearbyBar zone={near} change={radius=>{setZone({...near,radius});show(12)}} edit={()=>pick(true)} clear={clearNearby}/>}
   {head&&<>
    {activeLots.length>0&&<section className="live-strip">
      <div className="live-switch"><Radio size={18}/>{(['recent','ending'] as const).map(mode=><button key={mode} aria-pressed={stream===mode} onClick={()=>setStream(mode)}>{t(mode==='recent'?'Latest bids':'Ending soon')}</button>)}</div>
      {pulse.length?<div className="pulse-row">{pulse.map(l=><button key={l.id} onClick={()=>detail(l.id)}><img alt="" src={photo(l.photos[0])}/><span><strong dir="auto">{l.title}</strong><small>{money(l.top??l.opening,l.currency)} · {remaining(l.ends-now)}</small></span></button>)}</div>:<div className="pulse-empty">{t('No bids yet.')} <button className="text" onClick={()=>setStream('ending')}>{t('Ending soon')}</button></div>}
    </section>}
    <section className="hero">
     <div className="hero-photo"><img src="/glass.webp" alt="" fetchPriority="high"/></div>
     <div className="copy"><h1>{t('Going once.')}<br/><span>{t('Going twice.')}</span></h1>
     <p>{t('Find a deal that fits your budget.')}</p>
     <div className="hero-actions"><button className="btn primary" onClick={()=>{if(count){section.current?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}else open('sell')}}>{count?<><Gavel/>{t('Browse auctions')}</>:<><Plus/>{t('Start selling')}</>}</button>
     <button className="btn outline" onClick={()=>open('guide')}><CircleHelp/>{t('How it works')}</button></div></div>
    </section>
    <section className="categories">
      <div className="section-title"><h2>{t('Browse by category')}</h2><button className="text allcat" onClick={()=>open('categories')}><LayoutGrid size={16}/>{t('All categories')}</button></div>
      <div className="tiles">{categories.slice(0,6).map((c,i)=><button key={c} className="tile" onClick={()=>category(c)} style={{backgroundColor:covers[i]}}>
       <span><img src={'/category-'+i+'.webp'} alt=""/></span><b>{t(c)}</b>
      </button>)}</div>
    </section>
   </>}
   <section ref={section} key={head?'live':page+filters.category+(query?'search':'')} className={'auctions'+(head?'':' separate')}>
    {!head&&<div className="crumbs"><button onClick={()=>go('Explore')}>{t('Explore')}</button><ChevronRight size={15}/>{t(sectionTitle)}</div>}
    <div className="section-title list-title">
     <h2>{explore&&!near&&!query&&!filters.category&&<Radio className="broadcast" size={26}/>}{t(sectionTitle)}{!head&&<small>{filtered.length}</small>}</h2>
     <div className="controls">{explore&&<button className="btn outline budget" aria-pressed={filters.max===String(scale)&&!filters.min} onClick={()=>{show(12);apply({...filters,min:'',max:filters.max===String(scale)&&!filters.min?'':String(scale)});window.scrollTo(0,0)}}><Wallet/>{t('{0} & under',money(scale))}</button>}<button className="btn outline" onClick={()=>open('filter')}><SlidersHorizontal/>{t('Filters')}{activeFilters.length>0?' ('+activeFilters.length+')':''}</button>
      <Select value={sort} aria-label={t('Sort auctions')} onChange={e=>{sortBy(e.target.value)}}>{near&&<option value="Nearest first">{t('Nearest first')}</option>}{sortOptions.map(s=><option key={s} value={s}>{t(s)}</option>)}</Select></div>
    </div>
    {!explore&&<div className="tabs">{(page==='My bids'?['All','Live','Won','Ended']:['All','Live','Ended']).map(tab=><button key={tab} className={view===tab?'on':''} onClick={()=>{changeView(tab)}}>{t(tab)}</button>)}</div>}
    {filterActive&&<div className="tokens">{activeFilters.map(([k,v])=><button key={k} onClick={()=>apply({...filters,[k]:''})}>{k==='min'?t('From {0}',money(+v)):k==='max'?t('Up to {0}',money(+v)):k==='location'?v:t(v)}<X size={15}/></button>)}{query&&<button onClick={()=>search('')}>“{query}”<X size={15}/></button>}<button className="text" onClick={()=>{apply(empty);search('')}}>{t('Clear all')}</button></div>}
    {lots.some(l=>currency!==l.currency&&exchange(1,l.currency)===null)&&<p className="notice"><Info/>{t('Some rates are unavailable. Budget filters exclude unconverted items.')}</p>}
    {offline&&<div className="notice" role="alert"><Info/>{t('Live updates paused. Check your connection.')}<button className="text" onClick={()=>fetchFeed(targetId)}><RefreshCw size={16}/>{t('Retry')}</button></div>}
    {near&&<NearbyViews map={onMap} change={setMap}/>}
    {(!feed||(measuring&&!filtered.length))?<div className="empty">{!offline&&<Spinner/>}</div>:near&&onMap?
      <AuctionMap zone={near} lots={filtered} areas={areas} distances={distances} now={now} detail={detail} list={()=>setMap(false)}/>:
     filtered.length?<div className="grid" key={view+sort}>
     {filtered.slice(0,visible).map(l=>{
       const st=status(l,me,now)
       return <article key={l.id}>
        <div className="cover">
         <QuickPhotos urls={l.photos.map(photo)} title={l.title} details={()=>detail(l.id)}/>
         {live(l,now)?<span className={'timer'+(l.ends-now<300000?' red':'')}><Clock3 size={15}/>{remaining(l.ends-now)}</span>:<span className="timer">{t(st)}</span>}
         <button disabled={busy} aria-label={t(l.saved?'Unwatch {0}':'Watch {0}',l.title)} className={'icon fav'+(l.saved?' liked':'')} onClick={()=>act({id:l.id,action:'watch',save:!l.saved},l.saved?'Removed from watchlist':'Added to watchlist')}><Heart fill={l.saved?'currentColor':'none'}/></button>
        </div>
        <button className="card" aria-haspopup="dialog" onClick={()=>detail(l.id)}>
         <div className="card-info"><DistanceBadge distance={distances.get(l.id)}/><small>{t(l.condition)} · {l.location}</small><div className="card-name"><h3>{l.title}</h3><ChevronRight size={16}/></div>
         <div className="card-price"><b key={l.top}>{money(l.top??l.opening,l.currency)}</b><span>{l.count?t(l.count===1?'{0} bid':'{0} bids',l.count):t('Starting price')}</span></div>
         {currency!==l.currency&&<small className="estimate">{estimate(l.top??l.opening,l.currency)}</small>}
         {l.delivery==='International shipping'&&<small className="ships">{t(l.delivery)}</small>}
         {explore&&live(l,now)&&l.top!==null&&l.seller!==me&&l.leader!==me&&<small className="next-offer">{t('Next bid from {0}',money(filterPrice(l,me,now),l.currency))}</small>}
         {st&&live(l,now)&&<span className={'status'+(st==='Outbid'?' red':'')}>{t(st)}</span>}</div>
        </button>
       </article>
     })}
    </div>:near?<div className="empty near-empty">
      <span className="empty-icon"><Navigation/></span>
      <h3>{t('No matching auctions nearby')}</h3>
      <p>{t('Try a wider radius or change your location. Items without a known location are excluded.')}</p>
      <div>{!!near.radius&&<button className="btn primary" onClick={()=>{setZone({...near,radius:0});show(12)}}>{t('Any distance')}</button>}
       {filterActive&&<button className="btn outline" onClick={()=>{apply(empty);search('')}}>{t('Clear filters')}</button>}
       <button className="btn outline" onClick={clearNearby}>{t('Exit Nearby')}</button></div>
    </div>:<div className="empty">
      <span className="empty-icon">{filterActive?<Search/>:page==='Watchlist'?<Heart/>:<Gavel/>}</span>
      <h3>{t(filterActive?'No matching auctions':explore?'No live auctions yet':view!=='All'?'No auctions here yet':page==='My bids'?'No bids yet':page==='My listings'?'You haven’t listed an item yet':'Your watchlist is empty')}</h3>
      <p>{t(filterActive?'Try a different search or clear your filters.':explore?'Have something to sell? Start the first auction.':page==='Watchlist'?'Tap the heart on an item to keep track of it here.':page==='My bids'?'Track your bids and wins here.':'Your auctions will appear here.')}</p>
      {filterActive?<button className="btn outline" onClick={()=>{apply(empty);search('')}}>{t('Clear filters')}</button>:explore||page==='My listings'?<button className="btn primary" onClick={()=>open('sell')}><Plus/>{t('Sell an item')}</button>:<button className="btn outline" onClick={()=>go('Explore')}>{t('Explore auctions')}</button>}
    </div>}
    {!(near&&onMap)&&visible<filtered.length&&<button className="btn outline more" onClick={()=>show(visible+12)}>{t('Show more')}</button>}
   </section>
  </main>
  <footer className="wrap"><span>{t('Bidly · {0}',currency)}</span><a href="/privacy">{t('Privacy policy')}</a><a href="/data-deletion">{t('Data deletion')}</a><a href="https://www.geonames.org/" rel="noreferrer" target="_blank">{t('Places by GeoNames')}</a><a href="https://frankfurter.dev/" target="_blank" rel="noreferrer">Frankfurter ↗ {range}</a><a href="https://elevenlabs.io/sound-effects" target="_blank" rel="noopener noreferrer">{t('Sounds by ElevenLabs')}</a><button onClick={()=>open('guide')}><CircleHelp size={16}/>{t('How it works')}</button></footer>
  {panel&&<Modal key={panel} title={t(titles[panel])} close={()=>open(panel==='login'&&id?'detail':'')} wide={panel==='detail'}>
    {error&&<p role="alert" className="error alert">{t(error)}</p>}
    {toast&&<div className="toast" role="status">{t(toast)}</div>}
    {panel==='sell'&&<Sell category={filters.category} act={act} busy={busy}/>}
    {panel==='detail'&&(activeLot?<LotDetail key={id} distance={distances.get(id)} onChat={peer=>selectThread({lot:id,peer})} login={mine?undefined:()=>open('login')} data={activeLot} me={me} now={now} serverTime={feed?.now||0} act={act} busy={busy} notify={notify}/>:<div className="empty">{offline?t('Unable to load this auction.'):!feed||loadedId!==id?<Spinner/>:t('This auction is unavailable.')}</div>)}
    {panel==='login'&&<div className="pad"><p>{t('Bid, ask a seller, or start an auction.')}</p><a href={loginLink} target="_top" className="btn primary block">{t('Sign in')}</a></div>}
    {panel==='guide'&&<Guide hasLots={!!count} proceed={()=>{if(count){open('');section.current?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}else open('sell')}}/>}
    {panel==='account'&&<div className="pad account">
     <div className="user"><span className="avatar">{initials||<UserRound/>}</span><div><strong>{feed?.name}</strong><small>{me?t('{0} · public bidder ID',member(me)):t('Your public ID is assigned on first use.')}</small></div></div>
     <a href="/account/connections"><Link2/>{t('Connected accounts')}<ChevronRight/></a>
     {pages.slice(1).map((p,i)=>{const Icon=ICONS[i+1];return <button key={p} onClick={()=>go(p)}><Icon/>{t(p)}<ChevronRight/></button>})}
     <button onClick={()=>open('guide')}><CircleHelp/>{t('How it works')}<ChevronRight/></button>
     <a href="https://bidly-market-ph.ed-spencer-8182.chatgpt.site/" target="_blank" rel="noopener noreferrer"><Gavel/>{t('Previous auctions')}</a>
     <SignOut row/>
    </div>}
    {panel==='activity'&&<div className="pad">{activity.length?activity.map((a,i)=><button className="row" key={i} onClick={()=>detail(a.lot.id)}><img src={photo(a.lot.photos[0])} alt=""/><span><b>{a.text}</b><span>{a.lot.title}</span><small>{when(a.time)}</small></span><ChevronRight/></button>):<div className="empty"><Bell/><h3>{t('No activity yet')}</h3><p>{t('Bid updates, auction results and new messages will appear here.')}</p></div>}</div>}
    {panel==='categories'&&<div className="pad">{categories.map((c,i)=><button className="row" key={c} onClick={()=>category(c)}>{i<6?<img src={'/category-'+i+'.webp'} alt=""/>:<Tag/>}<b>{t(c)}</b><ChevronRight/></button>)}</div>}
    {panel==='filter'&&<form className="pad" onSubmit={e=>{
     e.preventDefault()
     const f=Object.fromEntries(new FormData(e.currentTarget)) as typeof empty
     if(f.min&&f.max&&Number(f.min)>Number(f.max)){fail('Minimum price must not exceed maximum price.');return}
     if(f.location)clearNearby()
     apply(f);show(12);open('');window.scrollTo(0,0)
    }}>
     <label>{t('Category')}<Select name="category" defaultValue={filters.category}><option value="">{t('All categories')}</option>{categories.map(c=><option key={c} value={c}>{t(c)}</option>)}</Select></label>
     <label>{t('Condition')}<Select name="condition" defaultValue={filters.condition}><option value="">{t('Any condition')}</option>{conditions.map(c=><option key={c} value={c}>{t(c)}</option>)}</Select></label>
     <FilterLocation initial={filters.location} existing={lots.map(l=>l.location)}/>
     <label>{t('Delivery')}<Select name="shipping" defaultValue={filters.shipping}><option value="">{t('All options')}</option>
       <option value="International shipping">{t('International shipping')}</option>
       <option value="Shipping only">{t('Shipping only')}</option><option value="Meetup only">{t('Meetup only')}</option><option value="Meetup or shipping">{t('Meetup or shipping')}</option>
     </Select></label>
     <div className="price-presets"><b>{t('Budget')} · {currency}</b><div className="segment">
      {[scale,scale*2,scale*6,scale*10].map(v=><button key={v} type="button" onClick={e=>{
       const form=e.currentTarget.form!
       const min=form.elements.namedItem('min') as HTMLInputElement
       const max=form.elements.namedItem('max') as HTMLInputElement
       min.value='';max.value=String(v);min.setCustomValidity('');max.setCustomValidity('');fail('');max.focus()
      }}>{v.toLocaleString()}</button>)}
     </div><small>{t('For open auctions, your limit includes the next minimum bid.')}</small></div>
     <div key={currency} className="split"><label>{t('Minimum ({0})',currency)}<input type="number" name="min" defaultValue={filters.min} min="0" placeholder="0"/></label><label>{t('Maximum ({0})',currency)}<input name="max" defaultValue={filters.max} type="number" min="1" placeholder={t('Any')}/></label></div>
     <div className="actions bottom"><button type="button" className="btn outline" onClick={()=>{apply(empty);open('')}}>{t('Reset')}</button><button className="btn primary grow">{t('Apply filters')}</button></div>
    </form>}
  </Modal>}
  {mine&&<ChatBubble key={me} hidden={!!panel} opened={chatOpen} toggle={showChat} thread={thread} select={selectThread} inbox={inbox}
    me={me} lots={lots} now={now} serverTime={feed?.now||0} data={thread&&feed?.detail?.lot.id===thread.lot?feed.detail:null}
    pending={loadedId!==targetId} offline={offline} act={act} busy={busy} viewLot={detail} relay={relay} refresh={()=>fetchFeed(targetId)}/>}
  {!panel&&toast&&<div role="status" className="toast">{t(toast)}</div>}
 </>
}
