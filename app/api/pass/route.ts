import {member} from '../../cloud'
import {MarketError} from '../../market'
import {issuePass,readPass} from '../../pass-server'
export const dynamic='force-dynamic'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}})
export async function GET(request:Request){
 try{
 const card=await readPass(new URL(request.url).searchParams.get('code'))
 return card?reply(card):reply({error:'This auction is unavailable.'},404)
 }catch{return reply({error:'Please try again.'},503)}
}
export async function POST(request:Request){
 if(request.headers.get('x-bidly')!=='member'||request.headers.get('sec-fetch-site')==='cross-site')return reply({error:'Invalid request.'},403)
 const actor=await member()
 if(!actor)return reply({error:'Sign in to continue.'},401)
 try{
  const input=await request.json() as {id?:unknown}
  const code=await issuePass(input?.id)
  return reply({code})
 }catch(e){
  if(e instanceof MarketError)return reply({error:e.message},e.status)
  if(e instanceof SyntaxError)return reply({error:'Invalid request.'},400)
  return reply({error:'Please try again.'},503)
 }
}
