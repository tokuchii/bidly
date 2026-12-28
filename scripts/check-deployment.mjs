import {postForm,formHeaders} from './native-form.mjs'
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
// Anonymous requests only. Verify both ways of signing out without ending any member's session.
const exitPath='/api/auth?logout=1'
const nativeExit=await postForm(new URL(exitPath,base))
assert.equal(nativeExit.status,303)
assert.equal(new URL(nativeExit.headers.get('location'),base).pathname,'/login')
const exit=await check(exitPath,200,{method:'POST',headers:{Origin:base.origin,'X-Bidly':'logout','Content-Type':'application/json'},body:'{}'})
assert.equal((await exit.json()).state,'signed-out')
assert.equal((await postForm(new URL(exitPath,base),{...formHeaders,'Sec-Fetch-Site':'cross-site'})).status,403)
assert.equal((await postForm(new URL('/api/auth',base))).status,403)
console.log('Browser form and JSON sign-out accepted. Cross-site and unrelated form requests rejected.')
