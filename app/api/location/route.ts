import {member} from '../../cloud'
import {photonAddress,pointOf} from '../../geography'

const headers={'Cache-Control':'private, no-store'}
const reply=(status:number,address:unknown=null)=>Response.json({address},{headers,status})
let nextLookup=0

// A pin is a transient lookup, never part of an auction record. Keep user
// coordinates out of our URL, analytics, database and server logs.
export async function POST(request:Request){
 if(request.headers.get('x-bidly')!=='member'||request.headers.get('sec-fetch-site')==='cross-site')return reply(403)
 if(!request.headers.get('content-type')?.startsWith('application/json')||Number(request.headers.get('content-length'))>256)return reply(400)
 try{
  if(!await member())return reply(401)
  const point=pointOf(await request.json().catch(()=>null))
  if(!point)return reply(400)
  if(Date.now()<nextLookup)return reply(429)
  nextLookup=Date.now()+1000
  const base=process.env.BIDLY_GEOCODER_URL||'https://photon.komoot.io'
  const url=new URL('reverse',base.replace(/\/?$/,'/'))
  url.search=new URLSearchParams({lat:String(point.lat),lon:String(point.lng),lang:'en',limit:'1',radius:'1'}).toString()
  const r=await fetch(url,{headers:{Accept:'application/json','User-Agent':'Bidly/1.0 (https://bidly-market-ph.vercel.app/privacy)'},cache:'no-store',signal:AbortSignal.timeout(5500)})
  if(!r.ok)return reply(503)
  const address=photonAddress(await r.json())
  return address?reply(200,address):reply(404)
 }catch{return reply(503)}
}
