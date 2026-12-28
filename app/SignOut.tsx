'use client'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {LogOut} from 'lucide-react'
import {useLanguage} from './language'
import {Spinner} from './ui'
import {forgetChat} from './messenger'
import {logoutPath,logoutNotice,requestLogout} from './logout'

function leave(){
 forgetChat()
 window.location.replace('/login')
}

// Session cookies are shared between tabs, but each tab has its own chat key.
export function useSignedInTab(active=true){
 useEffect(()=>{
  if(!active)return
  const signedOut=(event:StorageEvent)=>{if(event.key===logoutNotice&&event.newValue)leave()}
  const restored=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload()}
  window.addEventListener('storage',signedOut)
  window.addEventListener('pageshow',restored)
  return ()=>{
   window.removeEventListener('storage',signedOut)
   window.removeEventListener('pageshow',restored)
  }
 },[active])
}

export default function SignOut({row=false,disabled=false}:{row?:boolean;disabled?:boolean}){
 const {t}=useLanguage()
 const working=useRef(false)
 const [pending,setPending]=useState(false)
 const [failed,fail]=useState(false)
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  if(working.current||disabled)return
  working.current=true;setPending(true);fail(false)
  try{
   await requestLogout()
   try{localStorage.setItem(logoutNotice,String(Date.now()))}catch{}
   leave()
  }catch{
   fail(true);setPending(false);working.current=false
  }
 }
 return <form action={logoutPath} method="post" onSubmit={submit}>
  <button type="submit" className={row?'row':'auth-link auth-return'} aria-busy={pending} disabled={disabled||pending}>
   {pending?<Spinner/>:<LogOut size={17}/>}{t(pending?'Signing out…':'Sign out')}
  </button>
  {failed&&<p role="alert" className="auth-error">{t('Couldn’t sign out. Check your connection and try again.')}</p>}
 </form>
}
