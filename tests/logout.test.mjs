import test from 'node:test'
import assert from 'node:assert/strict'
import {requestLogout,sameOriginLogoutForm,sessionCookie} from '../app/logout.ts'
import {forgetChat} from '../app/messenger.ts'

test('The logout form fallback only allows native same-origin form submissions',()=>{
 const headers={origin:'null','sec-fetch-mode':'navigate','sec-fetch-site':'same-origin','content-type':'application/x-www-form-urlencoded'}
 const accepted=changes=>sameOriginLogoutForm(new Headers({...headers,...changes}))
 assert.equal(accepted({}),true)
 for(const value of ['same-site','cross-site','none',''])assert.equal(accepted({'sec-fetch-site':value}),false)
 assert.equal(accepted({'content-type':'application/json'}),false)
 assert.equal(accepted({'sec-fetch-mode':'cors'}),false)
 assert.equal(accepted({origin:'https://example.invalid'}),false)
 assert.equal(sameOriginLogoutForm(new Headers({origin:'null'})),false)
})

test('Logout expires only Bidly session cookies, including split sessions and pending sign-in',()=>{
 const owned=name=>sessionCookie(name,'https://example.supabase.co')
 for(const suffix of ['','.0','.1','-code-verifier','-flow-abc12345-code-verifier','-flows-code-verifier','-user'])assert.ok(owned('sb-example-auth-token'+suffix))
 assert.ok(owned('bidly-flow'))
 for(const name of ['sb-other-auth-token','sb-example-auth-tokens','bidly.locale','currency'])assert.equal(owned(name),false)
})

test('The sign-out button requests a server confirmation and can retry after a failure',async()=>{
 const request=async(url,options)=>{
   assert.equal(url,'/api/auth?logout=1')
   assert.equal(options.credentials,'same-origin')
   assert.equal(options.method,'POST')
   assert.equal(options.headers['X-Bidly'],'logout')
   assert.equal(options.redirect,'error')
   return Response.json({state:'signed-out'})
 }
 await requestLogout(request)
 await assert.rejects(requestLogout(async()=>Response.json({state:'forbidden'},{status:403})))
 await assert.rejects(requestLogout(async()=>Response.json({state:'retry'})))
 await assert.rejects(requestLogout(async()=>{throw Error('Offline')}))
 await requestLogout(request)
})

test('Clearing chat keys keeps other storage intact and tolerates unavailable storage',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
 try{
  const store={'bidly.chat.42':'test','bidly.chat.1':'test',language:'fil',removeItem(key){delete this[key]}}
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:store})
  forgetChat()
  assert.deepEqual(Object.keys(store),['language','removeItem'])
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get(){throw Error('Storage disabled')}})
  assert.doesNotThrow(forgetChat)
 }finally{
  if(previous)Object.defineProperty(globalThis,'sessionStorage',previous)
  else delete globalThis.sessionStorage
 }
})
