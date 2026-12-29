import http from 'node:http'
import https from 'node:https'

// Node fetch always overwrites Sec-Fetch-Mode with "cors". Send an actual navigation header.
export const formHeaders={'Content-Type':'application/x-www-form-urlencoded',Origin:'null','Sec-Fetch-Site':'same-origin','Sec-Fetch-Mode':'navigate'}
export function postForm(url,headers=formHeaders,body=''){
 return new Promise((resolve,reject)=>{
  const transport=url.protocol==='https:'?https:http
  const request=transport.request(url,{method:'POST',headers,signal:AbortSignal.timeout(18000)},res=>{
   const chunks=[]
   res.on('data',chunk=>chunks.push(chunk))
   res.on('error',reject)
   res.on('end',()=>{
    const fields=new Headers()
    for(let i=0;i<res.rawHeaders.length;i+=2)fields.append(res.rawHeaders[i],res.rawHeaders[i+1])
    resolve(new Response(Buffer.concat(chunks),{status:res.statusCode,headers:fields}))
   })
  })
  request.on('error',reject)
  request.end(body)
 })
}
