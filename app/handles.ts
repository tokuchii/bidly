import {createHmac} from 'node:crypto'
import nacl from 'tweetnacl'

export function normalizeHandle(value:unknown){
 if(typeof value!=='string')return null
 const name=value.trim()
 return /^[A-Za-z0-9_]{3,30}$/.test(name)?name.toLowerCase():null
}
function derive(label:string){
 const secret=process.env.BIDLY_GATE_KEY
 if(!secret||secret.length<32)throw Error('Missing sign-in key')
 return createHmac('sha256',secret).update('bidly.login.v1/'+label).digest()
}
// Only authenticated pages receive this account binding. It cannot create a device key.
export function chatTag(uid:string){
 return derive('device-binding/'+uid).toString('base64url')
}
export function ticket(name:string){
 return derive('lookup/'+name).toString('hex')
}
export function protectLogin(name:string,uid:string,email:string){
 const nonce=nacl.randomBytes(nacl.secretbox.nonceLength)
 const box=nacl.secretbox(Buffer.from(JSON.stringify([uid,email])),nonce,derive('seal/'+name))
 return Buffer.concat([nonce,box]).toString('base64url')
}
export function openLogin(name:string,value:unknown){
 if(typeof value!=='string'||value.length>1600||value.length<100)return null
 try{
   const bytes=Buffer.from(value,'base64url')
   const split=nacl.secretbox.nonceLength
   const plain=nacl.secretbox.open(bytes.subarray(split),bytes.subarray(0,split),derive('seal/'+name))
   if(!plain)return null
   const [uid,email]=JSON.parse(Buffer.from(plain).toString())
   return typeof uid==='string'&&typeof email==='string'?{uid,email}:null
 }catch{return null}
}
