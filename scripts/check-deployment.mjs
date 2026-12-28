import assert from 'node:assert/strict'
const base=new URL(process.argv[2]||process.env.SITE_URL)
async function check(path,status,options={}){
 const res=await fetch(new URL(path,base),{redirect:'manual',...options})
 assert.equal(res.status,status,path+' returned '+res.status)
 console.log(status,path)
 return res
}
for (const path of ['/','/login']){
 const page=await (await check(path,200)).text()
 assert.match(page,/Sign in to Bidly/)
 assert.doesNotMatch(page,/class="bar"|class="bid-form"/)
}
await check('/api/market',401)
await check('/api/market',401,{method:'POST',headers:{'X-Bidly':'member','Content-Type':'application/json'},body:'{}'})
await check('/api/pass',401,{method:'POST',headers:{'X-Bidly':'member'}})
await check('/api/pass?code=invalid',404)
await check('/api/photo?key=private.jpg',401)
await check('/api/auth',403,{method:'POST',headers:{Origin:'https://invalid.example'}})
if(!process.argv.includes('--offline')){
 assert.equal((await (await check('/api/health',200)).json()).ok,true)
 await check('/api/pass?code=00000000-0000-0000-0000-000000000000',404)
}
