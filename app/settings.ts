import 'server-only'
export const siteOrigin=()=>{
 const value=process.env.SITE_URL||(process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'')
 if(!value)throw new Error('Missing SITE_URL')
 const url=new URL(value)
 if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname))throw new Error('Invalid origin')
 return url.origin
}
export const authCookies={httpOnly:true,sameSite:'lax' as const,secure:process.env.VERCEL==='1'||process.env.SITE_URL?.startsWith('https:')===true,path:'/'}
export const projectUrl=process.env.SUPABASE_URL||''
export const publishable=process.env.SUPABASE_PUBLISHABLE_KEY||''
