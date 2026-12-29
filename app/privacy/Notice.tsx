import {ArrowLeft,ArrowRight,Mail,ShieldCheck,Trash2} from 'lucide-react'
import {Logo} from '../ui'
import type {ReactNode} from 'react'
import './notice.css'

export const address='kdrakenn@gmail.com'
export function Notice({deletion=false,children}:{deletion?:boolean;children:ReactNode}){
 const Icon=deletion?Trash2:ShieldCheck
 return <main className="notice-page" lang="en">
  <div className="notice-nav"><a href="/login"><Logo/></a><a href="/login"><ArrowLeft size={16}/> Back to sign in</a></div>
  <div className="notice-paper">
   <div className="notice-stamp"><Icon size={25}/></div>
   <h1>{deletion?'Data deletion instructions':'Privacy policy'}</h1>
   <small>Bidly App · Updated <time dateTime="2026-12-29">29 December 2026</time></small>
   {children}
   <div className="notice-contact">
    <div><strong>{deletion?'Request data deletion':'Contact Bidly'}</strong><span>{address}</span></div>
    <a className="btn primary" href={'mailto:'+address+'?subject='+encodeURIComponent(deletion?'Bidly data deletion request':'Bidly privacy request')}><Mail size={17}/> Write an email</a>
   </div>
   <a className="notice-next" href={deletion?'/privacy':'/data-deletion'}>{deletion?'Read the privacy policy':'How to request data deletion'} <ArrowRight size={16}/></a>
  </div>
 </main>
}
