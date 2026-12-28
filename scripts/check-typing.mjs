// Exercise the actual encrypted signal transport using two isolated, temporary chat keys.
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {credentials} from '../app/messenger.ts'
import {typingChannel,subscribeTyping} from '../app/typing.ts'
const relay={url:process.env.SUPABASE_URL,key:process.env.SUPABASE_PUBLISHABLE_KEY}
assert.ok(relay.key?.startsWith('sb_publishable_')&&relay.url?.startsWith('https://'))
const [a,b]=await Promise.all([0,1].map(()=>credentials(randomUUID(),randomUUID())))
const lot=randomUUID()
const events=[]
async function join(me,peer,pub,secret){
 const ready=Promise.withResolvers()
 const connection=await subscribeTyping(relay,typingChannel(lot,me,peer,pub,secret),s=>events.push([me,s]),ok=>{if(ok)ready.resolve()})
 await ready.promise
 return connection
}
const timeout=setTimeout(()=>{console.error('Timed out waiting for Realtime');process.exit(1)},28000)
const [first,second]=await Promise.all([join(1,2,b.pub,a.secret),join(2,1,a.pub,b.secret)])
async function check(sender,peer,signal){
 sender.send(signal)
 while(!events.length)await new Promise(done=>setTimeout(done,25))
 assert.deepEqual(events.shift(),[peer,signal])
}
try{
 await check(first,2,'typing')
 await check(first,2,'idle')
 await check(second,1,'typing')
 await check(second,1,'refresh')
 console.log('Two Realtime clients exchanged encrypted typing, idle and message-refresh signals in both directions.')
}finally{
 clearTimeout(timeout);first.close();second.close()
}
