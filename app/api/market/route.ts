import {member,rpc} from '../../cloud'
import {validCode} from '../../pass-data'
import {listing,price,MarketError} from '../../market'
export const dynamic='force-dynamic'
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
function failed(error:unknown){
 if(error instanceof MarketError) return response({error:error.message},error.status)
 console.error('Auction operation failed',error instanceof Error?error.message:'Unexpected error')
 return response({error:'Unable to reach the marketplace. Please try again.'},503)
}
export async function GET(request:Request){
 try {
  const user=await member()
  if(!user)return response({error:'Sign in to continue.'},401)
  const id=new URL(request.url).searchParams.get('auction')
  const state=await rpc('bidly_feed',{p_lot:validCode(id)?id:null})
  return response({...state,signedIn:!!user,name:user.name||''})
 } catch(err){return failed(err)}
}
async function uploadPhotos(form:FormData,id:string){
 const files=form.getAll('photo')
 if(files.length<1||files.length>4) throw new MarketError('Add one to four photos.')
 const photos: ArrayBuffer[]=[]
 for(const file of files){
   if(typeof file==='string'||file.size>1800000||file.size<50||file.type!=='image/jpeg') throw new MarketError('Add a valid photo under 1.8 MB.')
   const buf=await file.arrayBuffer()
   const bytes=new Uint8Array(buf)
   if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217) throw new MarketError('Could not read a photo.')
   photos.push(buf)
 }
 return {photos:photos.map((_,i)=>id+'-'+i+'.jpg'),images:photos.map(buf=>Buffer.from(buf).toString('base64'))}
}
export async function POST(request:Request){
 try{
  if(request.headers.get('x-bidly')!=='member'||request.headers.get('sec-fetch-site')==='cross-site') throw new MarketError('Invalid request.',403)
  const user=await member()
  if(!user) throw new MarketError('Sign in to continue.',401)
  const multipart=request.headers.get('content-type')?.startsWith('multipart/form-data')
  if(Number(request.headers.get('content-length'))>(multipart?4150000:16384)) throw new MarketError('Upload too large.')
  if(multipart){
    const form=await request.formData()
    const values=listing(Object.fromEntries(form.entries()))
    const id=crypto.randomUUID()
    const {images}=await uploadPhotos(form,id)
    await rpc('bidly_write',{p_lot:id,p_payload:{action:'create',...values,images}})
    return response({id})
  }
  const body=await request.json() as Record<string,unknown>
  if(!validCode(body.id)||!['bid','watch','cancel','handover','message','read','mute'].includes(String(body.action))||typeof body.action!=='string')throw new MarketError('Invalid request.')
  if(body.action==='bid')price(body.amount)
  if((['message','read','mute'].includes(body.action)&&!Number.isSafeInteger(body.peer))||(body.action==='read'&&!Number.isSafeInteger(body.through)))throw new MarketError('Invalid request.')
  if(body.action==='message'){
   const value=body.body
   if(typeof value!=='string'||value.length>12288)throw new MarketError('Invalid request.')
   const legacy=value.length<=6400&&/^v1\.[A-Za-z0-9+/]{32}\.[A-Za-z0-9+/]{60,}={0,2}$/.test(value)
   if(!legacy&&!/^v2\.[A-Za-z0-9+/]{43}=\.[A-Za-z0-9+/]{32}\.[A-Za-z0-9+/]{100,}={0,2}(\.[A-Za-z0-9+/]{139}=){2,16}$/.test(value))throw new MarketError('Invalid request.')
  }
  return response(await rpc('bidly_write',{p_lot:body.id,p_payload:body}))
 }catch(err){return failed(err)}
}
