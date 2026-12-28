'use client'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,ArrowRight,Check,Copy,ExternalLink,Eye,EyeOff,LockKeyhole,Mail,MailCheck,ShieldCheck,UserRound,X} from 'lucide-react'
import {browserLogin,type BrowserLogin} from './mobile-login'
import SignOut,{useSignedInTab} from './SignOut'
import {social,none,type Providers,type Platform,isPlatform} from './social'
import {useLanguage} from './language'
import {credentials,sessionKey,forgetChat} from './messenger'
import {Logo,Spinner} from './ui'
import {auctionPath,passPath,passPhoto,reference,type PassData} from './pass-data'

type Mode='signin'|'register'|'forgot'|'update'|'setup'|'unlock'|'check'|'name'
export type AccountProps={data?:PassData|null;auction?:string;options?:Providers;suggestion?:string;mode?:Mode;failed?:boolean;uid?:string}
const titles={name:'Choose a username',signin:'Sign in to Bidly',register:'Create an account',forgot:'Reset password',update:'Choose a new password',setup:'Protect your chat',unlock:'Unlock chat',check:'Check your email'}
const messages:Record<string,string>={
 configuration:'This sign-in option needs setup. Use your email for now.',
 redirect:'Google has not approved the return address for Bidly. Use your email for now.',
 username:'Use 3–30 letters, numbers or underscores.',taken:'Username taken.',
 credentials:'Check your username or email and password.',email:'Enter a valid email address.',unconfirmed:'Confirm your email before signing in.',
 rate:'Too many attempts. Try again later.',retry:'Please try again.',password:'Choose a new password with at least 12 characters.',
 wrongchat:'Check your chat passphrase.',provider:'This option is not available yet.',delivery:'We couldn’t send an email to that address.',
 signin:'Sign in to continue.',expired:'That link is invalid or has expired. Please try again.'
}
function Password({label,name,auto,min}:{label:string;name:string;auto:string;min:number}){
 const {t}=useLanguage()
 const [show,reveal]=useState(false)
 return <div className="auth-field">
  <label htmlFor={name}>{label}</label>
  <div className="auth-input"><LockKeyhole size={17}/>
   <input id={name} name={name} type={show?'text':'password'} placeholder={min>1?t('At least 12 characters'):'••••••••••••'} autoComplete={auto} required minLength={min} maxLength={128}/>
   <button type="button" className="auth-reveal" aria-label={t(show?'Hide password':'Show password')} aria-pressed={show} onClick={()=>reveal(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button>
  </div>
 </div>
}

export function BrowserChoice({choice,close,proceed}:{choice:BrowserLogin;close:()=>void;proceed:()=>void}){
 const {t}=useLanguage()
 const dialog=useRef<HTMLDialogElement>(null)
 const [status,setStatus]=useState<'ready'|'copied'|'manual'>('ready')
 useEffect(()=>{
   const el=dialog.current
   if(el&&!el.open)el.showModal()
 },[])
 async function copy(){
   try{await navigator.clipboard.writeText(choice.link);setStatus('copied')}
   catch{setStatus('manual')}
 }
 const label=social.find(([key])=>key===choice.provider)![1]
 return <dialog className="browser-choice" ref={dialog} aria-labelledby="browser-title" aria-describedby="browser-info"
   onClose={close} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
   <div>
    <header>
     <img src={'/'+choice.provider+'.svg'} width={22} height={22} alt=""/>
     <h2 id="browser-title">{t('Continue with {0}',label)}</h2>
     <button type="button" className="icon" aria-label={t('Close')} onClick={()=>dialog.current?.close()}><X size={18}/></button>
    </header>
    <p id="browser-info">{t(choice.chrome?'This app may block sign-in. Open Bidly in Chrome or paste the link into your browser.':'This app may block sign-in. Copy the link and paste it into Safari.')}</p>
    {choice.chrome&&<a className="btn primary" href={choice.chrome} rel="noreferrer"><ExternalLink size={17}/>{t('Open in Chrome')}</a>}
    <button type="button" className={choice.chrome?'btn outline':'btn primary'} onClick={copy} aria-live="polite">
     {status==='copied'?<Check size={17}/>:<Copy size={17}/>}{t(status==='copied'?'Link copied':'Copy link')}
    </button>
    {status==='manual'&&<input readOnly autoFocus aria-label={t('Copy link')} value={choice.link} onFocus={e=>e.currentTarget.select()} onClick={e=>e.currentTarget.select()}/>}
    <button type="button" className="auth-link" onClick={()=>{dialog.current?.close();proceed()}}>{t('Continue here')}</button>
   </div>
 </dialog>
}

export function AccountForm({data,auction,options=none,mode='signin',failed,uid,suggestion=''}:AccountProps){
 const {t,language}=useLanguage()
 useSignedInTab(!!uid)
 useEffect(()=>{if(!uid)forgetChat()},[uid])
 const [state,view]=useState<Mode>(mode)
 const [busy,working]=useState('')
 const [choice,setChoice]=useState<BrowserLogin|null>(null)
 const [error,fail]=useState(failed?messages.expired:'')
 const [identifier,setIdentifier]=useState('')
 const [username,setUsername]=useState(suggestion)
 const [email,setEmail]=useState('')
 const [recovery,setRecovery]=useState(false)
 const id=data?.item.id||auction
 const target=id?auctionPath(id):'/'
 const login='/login'+(id?'?auction='+id:'')
 const chat=state==='setup'||state==='unlock'
 const regular=state==='signin'||state==='register'
 const emailEntry=state==='register'||state==='forgot'
 const accountEntry=regular||state==='forgot'
 const chooseName=state==='register'||state==='setup'||state==='name'
 const confirm=state==='register'||state==='update'||state==='setup'
 const go=(next:Mode)=>{
  if(state==='signin'&&identifier.includes('@'))setEmail(identifier.trim())
  if(next==='signin'&&email)setIdentifier(email.trim())
  fail('');view(next)
 }
 const hint=state==='setup'?'Choose a separate passphrase for encrypted messages. Keep it safe. Resetting your password won’t recover it.':
  state==='unlock'?'Enter your chat passphrase on this device.':state==='forgot'?'We’ll send a password reset link to your email.':
  state==='register'?'Verify your email to start bidding and selling.':state==='signin'?(data?'Sign in to return to this auction. You can review your bid before confirming.':'Bid, ask a seller, or start an auction.'):''
 function chooseProvider(provider:Platform){
   if(busy)return
   const next=typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function'&&
    browserLogin(navigator.userAgent,location.origin,provider,{pass:data?.code,auction:id,register:state==='register'})
   if(next)setChoice(next)
   else void send(undefined,provider)
 }
 async function send(event?:FormEvent<HTMLFormElement>,provider?:Platform){
  event?.preventDefault()
  if(busy)return
  fail('');working(provider||state)
  try{
   const form=event?new FormData(event.currentTarget):null
   const password=String(form?.get('password')||'')
   if(!provider&&confirm&&password!==form?.get('repeat')){fail(t(chat?'Passphrases do not match.':'Passwords do not match.'));return}
   const action=provider?'oauth':state==='setup'?'join':state==='unlock'?'chat':state
   const body:Record<string,unknown>={action,auction:id}
   let secret=''
   if(!provider&&chooseName)body.username=String(form?.get('username')||'').trim()
   if(provider)body.provider=provider
   else if(chat&&uid){
     const pair=await credentials(uid,password)
     body.pub=pair.pub;secret=pair.secret
     sessionStorage.setItem('bidly.test','1');sessionStorage.removeItem('bidly.test')
   }else{
    if(emailEntry)body.email=String(form?.get('email')||'').trim()
    if(state==='signin')body.identifier=String(form?.get('identifier')||'').trim()
    if(state!=='forgot'&&state!=='name')body.password=password
   }
   const res=await fetch('/api/auth',{method:'POST',headers:{'X-Bidly':'member','Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'})
   const result=await res.json()
   if(!res.ok){fail(messages[result.state]||messages.retry);return}
   if(result.state==='oauth'&&result.url){window.location.assign(result.url);return}
   if(result.state==='check'){setRecovery(state==='forgot');go('check');return}
   if(result.state!=='ok'){fail(messages.retry);return}
   if(chat&&secret&&result.me){
    forgetChat();sessionStorage.setItem(sessionKey(result.me),secret)
    window.location.replace(target)
   }else window.location.replace(login)
  }catch{fail(messages.retry)}finally{working('')}
 }
 const providerError=[messages.configuration,messages.redirect,messages.provider].includes(error)
 const disabledProviders=social.filter(([key])=>!options[key]).map(([,name])=>name).join(' / ')
 return <section className="auth-frame" data-locale={language}>
  <div className="auth-feature">
   <Logo/>
   <div className="auth-intro"><h2>{t('Going once.')}<br/><em>{t('Going twice.')}</em></h2>
    <p>{t('Find a deal that fits your budget.')}</p>
   </div>
   <div className="auth-art" aria-hidden="true"><img src="/glass.webp" alt="" fetchPriority="high"/></div>
  </div>
  <div className="auth-body">
   <div key={state} className="auth-inner">
    {state==='check'?<div className="auth-mark"><MailCheck size={26}/></div>:chat?<div className="auth-mark"><ShieldCheck size={25}/></div>:null}
    <h1>{t(titles[state])}</h1>
    {hint&&<p className="auth-hint">{t(hint)}</p>}
    {data&&<div className="pass-summary"><img alt="" src={passPhoto(data.code)}/><div><b dir="auto">{data.item.title}</b><small>{t('Auction ID')} · {reference(data.item.id)}</small></div></div>}
    {state==='check'?<div className="auth-check" role="status">
      <p>{t(recovery?'If an account exists, open the reset link in this browser.':'Open the confirmation link in this browser, then sign in.')}</p>
      <strong dir="auto">{email}</strong>
      <button type="button" className="btn primary block" onClick={()=>go('signin')}>{t('Back to sign in')}</button>
    </div>:<>
      {regular&&<>
        <div className="auth-providers">{social.map(([key,name])=><button type="button" key={key}
         disabled={!!busy||!options[key]} aria-label={t('Continue with {0}',name)} title={!options[key]?t('This option is not available yet.'):undefined}
         onClick={()=>chooseProvider(key)}>{busy===key?<Spinner/>:<img src={'/'+key+'.svg'} alt="" width={19} height={19}/>}{name}</button>)}</div>
        {choice&&<BrowserChoice choice={choice} close={()=>setChoice(null)} proceed={()=>void send(undefined,choice.provider)}/>}
        {error&&providerError&&regular&&<p className="auth-error provider-notice" role="alert">{t(error)}</p>}
        {!!disabledProviders&&<p className="auth-unavailable">{t('{0} not enabled yet.',disabledProviders)}</p>}
        <div className="auth-or">{state==='signin'?t('or sign in with a password'):t('or use email')}</div>
      </>}
      <form method="post" className="auth-form" onSubmit={e=>send(e)}>
       {state==='signin'&&<div className="auth-field">
        <label htmlFor="identifier">{t('Username or email')}</label>
        <div className="auth-input"><UserRound size={18}/><input type="text" id="identifier" name="identifier" placeholder={t('Username or email')} maxLength={254} value={identifier} onChange={e=>setIdentifier(e.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false}/></div>
       </div>}
       {chooseName&&<div className="auth-field">
        <label htmlFor="username">{t('Username')}</label>
        <div className="auth-input"><UserRound size={18}/><input type="text" id="username" name="username" placeholder="doy_21" aria-describedby="handle-hint" minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}" value={username} onChange={e=>setUsername(e.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false}/></div>
        <small id="handle-hint">{t('Use 3–30 letters, numbers or underscores.')}</small>
       </div>}
       {emailEntry&&<div className="auth-field">
        <label htmlFor="email">{t('Email address')}</label>
        <div className="auth-input"><Mail size={18}/><input type="email" id="email" name="email" placeholder="name@example.com" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" autoCapitalize="none" spellCheck={false}/></div>
       </div>}
       {state!=='forgot'&&state!=='name'&&<Password name="password" label={t(chat?'Chat passphrase':state==='update'?'New password':'Password')} auto={chat?'off':confirm?'new-password':'current-password'} min={confirm||chat?12:1}/>}
       {confirm&&<Password name="repeat" label={t(chat?'Repeat passphrase':'Confirm password')} auto={chat?'off':'new-password'} min={12}/>}
       {state==='signin'&&<button type="button" className="auth-link forgot-link" disabled={!!busy} onClick={()=>go('forgot')}>{t('Forgot password?')}</button>}
       {accountEntry&&!options.email&&<p className="auth-error" role="alert">{t('Sign-in is temporarily unavailable.')}</p>}
       {error&&(!regular||!providerError)&&<p className="auth-error" role="alert">{t(error)}</p>}
       <button type="submit" className="btn primary auth-submit" disabled={!!busy||(accountEntry&&!options.email)}>{busy&&!isPlatform(busy)?<Spinner/>:<>{t(state==='signin'?'Sign in':state==='register'?'Create an account':state==='forgot'?'Send reset link':state==='update'?'Save password':state==='setup'||state==='name'?'Continue':'Unlock chat')}<ArrowRight size={17}/></>}</button>
      </form>
      {regular&&(options.signup||state==='register')&&<div className="auth-switch">{t(state==='signin'?'New to Bidly?':'Already have an account?')} <button type="button" disabled={!!busy} className="auth-link" onClick={()=>go(state==='signin'?'register':'signin')}>{t(state==='signin'?'Create an account':'Sign in')}</button></div>}
      {state==='forgot'&&<button type="button" disabled={!!busy} className="auth-link auth-return" onClick={()=>go('signin')}><ArrowLeft size={15}/>{t('Back to sign in')}</button>}
      {state==='unlock'&&<a href={target} className="auth-link auth-return">{t('Back')}</a>}
      {(chat||state==='update'||state==='name')&&<SignOut disabled={!!busy}/>}
     </>}
     {data&&<a className="auth-return auth-link" href={passPath(data.code)}><ArrowLeft size={15}/>{t('Back to auction pass')}</a>}
   </div>
  </div>
 </section>
}
