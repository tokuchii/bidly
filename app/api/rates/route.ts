import {parseRates,knownRates,currencies,type Rates} from '../../currency'
import snapshot from '../../rates-snapshot.json'
export const dynamic='force-dynamic'
let last:Rates={...snapshot}
let retryAfter=0

async function refresh(){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),4500)
 try{
   const response=await fetch('https://api.frankfurter.dev/v2/rates?base=PHP',{
    headers:{Accept:'application/json'},signal:controller.signal,redirect:'manual',cache:'no-store'
   })
   if(!response.ok)throw Error()
   const data=parseRates(await response.json(),Date.now())
   if(!data.USD||!data.EUR)throw Error()
   for(const c of currencies)if(data[c]&&(!last[c]||last[c].date<=data[c].date))last[c]=data[c]
   retryAfter=Date.now()+3600000
 }catch{retryAfter=Date.now()+300000}
 finally{clearTimeout(timeout)}
}
export async function GET(){
 if(Date.now()>=retryAfter){
   retryAfter=Date.now()+5000
   await refresh()
 }
 return Response.json({rates:knownRates(last,Date.now()),source:'Frankfurter'},{headers:{'Cache-Control':'public, max-age=300, s-maxage=1800'}})
}
