import {member,rpc} from '../../cloud'
import {validCode} from '../../pass-data'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 const params=new URL(request.url).searchParams
 const shared=params.has('pass')
 if(!shared&&!await member())return new Response(null,{status:401})
 const code=params.get('pass'),key=params.get('key')
 if(shared?!validCode(code):!key||!/^[0-9a-f-]{36}-[0-3]\.jpg$/.test(key))return new Response(null,{status:404})
 const data=await rpc('bidly_photo',{p_code:shared?code:null,p_key:shared?null:key})
 if(!data)return new Response(null,{status:404})
 return new Response(Buffer.from(data,'base64'),{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private,no-store','Content-Security-Policy':"default-src 'none'",'X-Robots-Tag':'noindex'}})
}
