'use client'
import {HyperTransition} from './HyperTransition'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,ArrowRight,Eye,EyeOff,LockKeyhole,Mail,MailCheck,UserRound} from 'lucide-react'
import SignOut,{useSignedInTab} from './SignOut'
import {social,none,type Providers} from './social'
import {useLanguage} from './language'
import {forgetChat} from './messenger'
import {deviceKeys} from './device-keys'
import {Logo,Spinner} from './ui'
import {auctionPath,passPath,passPhoto,reference,type PassData} from './pass-data'

type Mode='signin'|'register'|'forgot'|'update'|'setup'|'check'|'name'
export type AccountProps={data?:PassData|null;auction?:string;options?:Providers;suggestion?:string;mode?:Mode;failed?:boolean|'social';chatTag?:string}
const titles={name:'Choose a username',signin:'Sign in to Bidly',register:'Create an account',forgot:'Reset password',update:'Choose a new password',setup:'Choose a username',check:'Check your email'}
const messages:Record<string,string>={
 configuration:'This sign-in option needs setup. Use your email for now.',
 redirect:'Google has not approved the return address for Bidly. Use your email for now.',
 username:'Use 3–30 letters, numbers or underscores.',taken:'Username taken.',
 credentials:'Check your username or email and password.',email:'Enter a valid email address.',unconfirmed:'Confirm your email before signing in.',
 rate:'Too many attempts. Try again later.',retry:'Please try again.',password:'Choose a new password with at least 12 characters.',
 provider:'This option is not available yet.',delivery:'We couldn’t send an email to that address.',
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

export function AccountForm({data,auction,options=none,mode='signin',failed,chatTag,suggestion=''}:AccountProps){
 const {t,language}=useLanguage()
 useSignedInTab(!!chatTag)
 useEffect(()=>{if(!chatTag)forgetChat()},[chatTag])
 const [state,view]=useState<Mode>(mode)
 const [busy,working]=useState('')
 const [error,fail]=useState(failed==='social'?messages.provider:failed?messages.expired:'')
 const leaving=useRef(false)
 useEffect(()=>{
  const reset=()=>{leaving.current=false}
  window.addEventListener('pageshow',reset)
  return ()=>window.removeEventListener('pageshow',reset)
 },[])
 const [identifier,setIdentifier]=useState('')
 const [username,setUsername]=useState(suggestion)
 const [email,setEmail]=useState('')
 const [recovery,setRecovery]=useState(false)
 const id=data?.item.id||auction
 const target=id?auctionPath(id):'/'
 const login='/login'+(id?'?auction='+id:'')
 const profile=state==='setup'||state==='name'
 const regular=state==='signin'||state==='register'
 const emailEntry=state==='register'||state==='forgot'
 const accountEntry=regular||state==='forgot'
 const chooseName=state==='register'||profile
 const confirm=state==='register'||state==='update'
 const go=(next:Mode)=>{
  if(state==='signin'&&identifier.includes('@'))setEmail(identifier.trim())
  if(next==='signin'&&email)setIdentifier(email.trim())
  fail('');view(next)
 }
 const hint=state==='forgot'?'We’ll send a password reset link to your email.':
  state==='register'?'Verify your email to start bidding and selling.':state==='signin'?(data?'Sign in to return to this auction. You can review your bid before confirming.':'Bid, ask a seller, or start an auction.'):''
 async function send(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  if(busy)return
  fail('');working(state)
  try{
   const form=new FormData(event.currentTarget)
   const password=String(form.get('password')||'')
   if(confirm&&password!==form.get('repeat')){fail('Passwords do not match.');return}
   const action=state==='setup'?'join':state
   const body:Record<string,unknown>={action,auction:id}
   if(chooseName)body.username=String(form.get('username')||'').trim()
   if(profile){
     if(state==='setup'&&chatTag)body.pub=(await deviceKeys(chatTag)).pub
   }else{
    if(emailEntry)body.email=String(form.get('email')||'').trim()
    if(state==='signin')body.identifier=String(form.get('identifier')||'').trim()
    if(state!=='forgot')body.password=password
   }
   const res=await fetch('/api/auth',{method:'POST',headers:{'X-Bidly':'member','Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'})
   const result=await res.json()
   if(!res.ok){fail(messages[result.state]||messages.retry);return}
   if(result.state==='check'){setRecovery(state==='forgot');go('check');return}
   if(result.state!=='ok'){fail(messages.retry);return}
   window.location.replace(profile?target:login)
  }catch{fail(messages.retry)}finally{working('')}
 }
 const providerError=[messages.configuration,messages.redirect,messages.provider].includes(error)
 const disabledProviders=social.filter(([key])=>!options[key]).map(([,name])=>name).join(' / ')
 return <section className="auth-frame" data-locale={language}>
  <HyperTransition scene={state}/>
  <div className="auth-feature">
   <Logo/>
   <div className="auth-intro"><h2>{t('Going once.')}<br/><em>{t('Going twice.')}</em></h2>
    <p>{t('Find a deal that fits your budget.')}</p>
   </div>
   <div className="auth-art" aria-hidden="true"><img src="/glass.webp" alt="" fetchPriority="high"/></div>
  </div>
  <div className="auth-body">
   <div key={state} className="auth-inner">
    {state==='check'?<div className="auth-mark"><MailCheck size={26}/></div>:null}
    <h1>{t(titles[state])}</h1>
    {hint&&<p className="auth-hint">{t(hint)}</p>}
    {data&&<div className="pass-summary"><img alt="" src={passPhoto(data.code)}/><div><b dir="auto">{data.item.title}</b><small>{t('Auction ID')} · {reference(data.item.id)}</small></div></div>}
    {state==='check'?<div className="auth-check" role="status">
      <p>{t(recovery?'If an account exists, open the reset link in this browser.':'Open the confirmation link in this browser, then sign in.')}</p>
      <strong dir="auto">{email}</strong>
      <button type="button" className="btn primary block" onClick={()=>go('signin')}>{t('Back to sign in')}</button>
    </div>:<>
      {regular&&<>
        <form className="auth-providers" action="/auth/start" method="post" target="_self"
         onSubmit={e=>{
          if(leaving.current){e.preventDefault();return}
          leaving.current=true
          window.setTimeout(()=>{leaving.current=false},7000)
         }}>
         <input type="hidden" name="auction" value={id||''}/>
         {social.map(([key,name])=><button type="submit" name="provider" value={key} key={key}
         disabled={!!busy||!options[key]} aria-label={t('Continue with {0}',name)} title={!options[key]?t('This option is not available yet.'):undefined}><img src={'/'+key+'.svg'} alt="" width={19} height={19}/>{name}</button>)}
        </form>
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
       {!profile&&state!=='forgot'&&<Password name="password" label={t(state==='update'?'New password':'Password')} auto={confirm?'new-password':'current-password'} min={confirm?12:1}/>}
       {confirm&&<Password name="repeat" label={t('Confirm password')} auto={'new-password'} min={12}/>}
       {state==='signin'&&<button type="button" className="auth-link forgot-link" disabled={!!busy} onClick={()=>go('forgot')}>{t('Forgot password?')}</button>}
       {accountEntry&&!options.email&&<p className="auth-error" role="alert">{t('Sign-in is temporarily unavailable.')}</p>}
       {error&&(!regular||!providerError)&&<p className="auth-error" role="alert">{t(error)}</p>}
       <button type="submit" className="btn primary auth-submit" disabled={!!busy||(accountEntry&&!options.email)}>{busy?<Spinner/>:<>{t(state==='signin'?'Sign in':state==='register'?'Create an account':state==='forgot'?'Send reset link':state==='update'?'Save password':'Continue')}<ArrowRight size={17}/></>}</button>
      </form>
      {regular&&(options.signup||state==='register')&&<div className="auth-switch">{t(state==='signin'?'New to Bidly?':'Already have an account?')} <button type="button" disabled={!!busy} className="auth-link" onClick={()=>go(state==='signin'?'register':'signin')}>{t(state==='signin'?'Create an account':'Sign in')}</button></div>}
      {state==='forgot'&&<button type="button" disabled={!!busy} className="auth-link auth-return" onClick={()=>go('signin')}><ArrowLeft size={15}/>{t('Back to sign in')}</button>}
      {(profile||state==='update')&&<SignOut disabled={!!busy}/>}
     </>}
     {regular&&<div className="policy-links"><a href="/privacy">{t('Privacy policy')}</a><a href="/data-deletion">{t('Data deletion')}</a></div>}
     {data&&<a className="auth-return auth-link" href={passPath(data.code)}><ArrowLeft size={15}/>{t('Back to auction pass')}</a>}
   </div>
  </div>
 </section>
}
