import nacl from 'tweetnacl'
import {fromSecret,newPair,sessionKey,type Pair} from './messenger.ts'

type RecordKey={key:CryptoKey;iv:Uint8Array<ArrayBuffer>;sealed:ArrayBuffer}
const bytes=(value:string)=>new TextEncoder().encode(value)

// Persist a local device identity across sign-ins. The server supplies the
// account-specific binding only after authentication and never gets the key.
async function wrap(pair:Pair,tag:string):Promise<RecordKey>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(tag)},key,bytes(pair.secret))
 return {key,iv,sealed}
}
async function open(record:RecordKey,tag:string){
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:bytes(tag)},record.key,record.sealed)
 return fromSecret(new TextDecoder().decode(plain))
}
function database():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('bidly.devices',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('keys')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>resolve(req.result)
 })
}
// A read/write transaction decides which first tab wins. Never overwrite a key.
async function stored(id:string,add?:RecordKey):Promise<RecordKey|undefined>{
 const db=await database()
 try{
  return await new Promise<RecordKey|undefined>((resolve,reject)=>{
   const tx=db.transaction('keys',add?'readwrite':'readonly')
   const store=tx.objectStore('keys')
   const request=store.get(id)
   request.onsuccess=()=>{if(!request.result&&add)store.add(add,id)}
   tx.oncomplete=()=>resolve(request.result||add)
   tx.onabort=()=>reject(tx.error)
  })
 }finally{db.close()}
}
export function previousKey(me:number,primary:string){
 try{
  const secret=sessionStorage.getItem(sessionKey(me))
  const pair=secret?fromSecret(secret):null
  return pair?.pub===primary?pair:null
 }catch{return null}
}
export async function deviceKeys(tag:string,existing?:Pair|null){
 if(!tag)throw Error('Missing account binding')
 const digest=nacl.hash(bytes(tag))
 const id=Array.from(digest.subarray(0,24),x=>x.toString(16).padStart(2,'0')).join('')
 const temp='bidly.chat.temp.'+id
 let temporary:Pair|null=null
 try{const s=sessionStorage.getItem(temp);if(s)temporary=fromSecret(s)}catch{}
 const next=existing||temporary||newPair()
 try{
  const row=await stored(id)??await stored(id,await wrap(next,tag))
  if(row)return await open(row,tag)
 }catch{/* Restricted storage can still support an encrypted conversation in this tab. */}
 try{sessionStorage.setItem(temp,next.secret)}catch{/* Memory-only device. */}
 return next
}
