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
