import nacl from 'tweetnacl'
const encode=(a:Uint8Array)=>btoa(String.fromCharCode(...a))
const decode=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const utf8=(s:string)=>new TextEncoder().encode(s)
export async function credentials(name:string,password:string){
 const material=await crypto.subtle.importKey('raw',utf8(password),'PBKDF2',false,['deriveBits'])
 const raw=await crypto.subtle.deriveBits({name:'PBKDF2',iterations:600000,hash:'SHA-256',salt:utf8('bidly:v1:'+name)},material,256)
 const base=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveBits'])
 const derive=async(label:string)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',info:utf8(label),salt:utf8('bidly:v1')},base,256))
 const pair=nacl.box.keyPair.fromSecretKey(await derive('private chat'))
 return {pub:encode(pair.publicKey),secret:encode(pair.secretKey),proof:encode(await derive('member login'))}
}
export function seal(body:string,lot:string,sender:number,recipient:number,pub:string,secret:string){
 const nonce=nacl.randomBytes(nacl.box.nonceLength)
 const plain=utf8(JSON.stringify([lot,sender,recipient,body]))
 return 'v1.'+encode(nonce)+'.'+encode(nacl.box(plain,nonce,decode(pub),decode(secret)))
}
export function unseal(box:string,lot:string,sender:number,recipient:number,pub:string,secret:string){
 try{
  const [version,nonce,bytes]=box.split('.')
  if(version!=='v1')return null
  const plain=nacl.box.open(decode(bytes),decode(nonce),decode(pub),decode(secret))
  if(!plain)return null
  const [id,from,to,text]=JSON.parse(new TextDecoder().decode(plain))
  return id===lot&&sender===from&&recipient===to&&typeof text==='string'?text:null
 }catch{return null}
}
export const sessionKey=(me:number)=>'bidly.chat.'+me
export function forgetChat(){
 try{
  for(const key of Object.keys(sessionStorage))if(key.startsWith('bidly.chat.'))sessionStorage.removeItem(key)
 }catch{/* Storage restrictions must not interrupt sign-out. */}
}

export type Pair={pub:string;secret:string}
export function fromSecret(secret:string):Pair{
 const pair=nacl.box.keyPair.fromSecretKey(decode(secret))
 return {pub:encode(pair.publicKey),secret:encode(pair.secretKey)}
}
export function newPair():Pair{
 const pair=nacl.box.keyPair()
 return {pub:encode(pair.publicKey),secret:encode(pair.secretKey)}
}

// Encrypt the body once, then box its fresh content key for each device.
// Only a participant's own device keys can open their copy.
export function sendBox(body:string,lot:string,sender:number,recipient:number,device:Pair,targets:string[]){
 const keys=[...new Set([device.pub,...targets])]
 if(keys.length<2||keys.length>16)throw Error('Invalid device list')
 const key=nacl.randomBytes(nacl.secretbox.keyLength)
 const nonce=nacl.randomBytes(nacl.secretbox.nonceLength)
 const payload=utf8(JSON.stringify([lot,sender,recipient,device.pub,body]))
 const ciphertext=nacl.secretbox(payload,nonce,key)
 const packs=keys.map(pub=>{
  const n=nacl.randomBytes(nacl.box.nonceLength)
  const dest=decode(pub)
  const packet=nacl.box(key,n,dest,decode(device.secret))
  return encode(Uint8Array.from([...dest,...n,...packet]))
 })
 return ['v2',device.pub,encode(nonce),encode(ciphertext),...packs].join('.')
}
export function readBox(box:string,lot:string,sender:number,recipient:number,device:Pair){
 try{
  const [version,source,nonce,cipher,...packs]=box.split('.')
  if(version!=='v2'||packs.length>16||packs.length<2)return null
  const pub=decode(device.pub)
  for(const packet of packs){
   const data=decode(packet)
   if(data.length!==104||!nacl.verify(pub,data.subarray(0,32)))continue
   const key=nacl.box.open(data.subarray(56),data.subarray(32,56),decode(source),decode(device.secret))
   if(!key)return null
   const raw=nacl.secretbox.open(decode(cipher),decode(nonce),key)
   if(!raw)return null
   const [id,from,to,author,text]=JSON.parse(new TextDecoder().decode(raw))
   return id===lot&&from===sender&&to===recipient&&author===source&&typeof text==='string'?text:null
  }
 }catch{/* Ignore malformed packets. */}
 return null
}

export function addressedTo(body:string,pub:string){
 try{
  if(body.startsWith('v1.'))return true
  return body.split('.').slice(4).some(item=>encode(decode(item).subarray(0,32))===pub)
 }catch{return false}
}
