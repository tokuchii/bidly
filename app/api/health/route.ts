import {rpc,providers} from '../../cloud'
export const dynamic='force-dynamic'
export async function GET(){
 const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex'}
 try{
  const [card,p]=await Promise.all([rpc('bidly_pass',{p_code:'00000000-0000-0000-0000-000000000000'}),providers()])
  const ok=card===null&&(p.email||p.github||p.google||p.facebook||p.x)
  return Response.json({ok},{status:ok?200:503,headers})
 }catch{return Response.json({ok:false},{status:503,headers})}
}
