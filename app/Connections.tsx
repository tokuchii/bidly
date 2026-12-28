'use client'
import {useState} from 'react'
import {ArrowLeft,CheckCircle2,KeyRound,ChevronRight} from 'lucide-react'
import {useLanguage} from './language'
import SignOut,{useSignedInTab} from './SignOut'
import {Stage} from './AuctionPass'
import {Spinner} from './ui'
import {safeProviderURL,social,type Providers,type Platform} from './social'

type Details={username:string;email:string;linked:Platform[];options:Providers;failed:boolean}
const failure='Couldn’t connect this account. Please try again.'
export default function Connections({username,email,linked,options,failed}:Details){
 useSignedInTab()
 const {t}=useLanguage()
 const [error,fail]=useState(failed?failure:'')
 const [busy,working]=useState<Platform|null>(null)
 async function connect(provider:Platform){
  if(busy)return
  working(provider);fail('')
  try{
   const res=await fetch('/api/auth',{method:'POST',headers:{'X-Bidly':'member','Content-Type':'application/json'},body:JSON.stringify({action:'link',provider}),cache:'no-store'})
   const result=await res.json()
   if(res.ok&&result.state==='oauth'&&safeProviderURL(provider,result.url)){window.location.assign(result.url);return}
   if(result.state==='signin'){window.location.replace('/login');return}
   if(result.state==='manual')fail('Direct linking is off. Sign in with the same verified email instead.')
   else if(result.state==='configuration'||result.state==='redirect')fail('This provider needs setup. Your current sign-in method still works.')
   else if(result.state==='linked')fail('This account is already linked.')
   else fail(failure)
  }catch{fail(failure)}finally{working(null)}
 }
 return <Stage><section className="auth-frame connections">
  <div className="auth-inner">
   <a className="auth-link conn-back" href="/"><ArrowLeft size={17}/>{t('Back')}</a>
   <h1>{t('Connected accounts')}</h1>
   <div className="conn-owner"><strong dir="auto">@{username}</strong><span dir="auto">{email}</span></div>
   <ul className="conn-list">{social.map(([key,label])=><li key={key}>
    <img src={'/'+key+'.svg'} width={19} height={19} alt=""/><strong>{label}</strong>
    {linked.includes(key)?<span><CheckCircle2 size={16}/>{t('Connected')}</span>:
      <button type="button" className="auth-link" disabled={!!busy||!options[key]} aria-label={t('Connect {0}',label)} onClick={()=>connect(key)}>
       {busy===key?<Spinner/>:t(options[key]?'Connect':'Unavailable')}
      </button>}
   </li>)}</ul>
   {error&&<p className="auth-error" role="alert">{t(error)}</p>}
   {options.email&&<a href="/login?reset=1" className="auth-link conn-password"><KeyRound size={18}/>{t('Set or change password')}<ChevronRight size={17}/></a>}
   <SignOut disabled={!!busy}/>
  </div>
 </section></Stage>
}
