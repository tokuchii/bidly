import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {deviceKeys,previousKey} from '../app/device-keys.ts'
import {chatTag} from '../app/handles.ts'
import {newPair,sendBox,readBox,sessionKey,forgetChat,addressedTo} from '../app/messenger.ts'

test('A new message opens on all enrolled devices in the correct thread only',()=>{
 const lot=randomUUID()
 const [phone,laptop,buyer,other]=Array.from({length:4},newPair)
 const payload=sendBox('Kailan ang pickup?',lot,1,2,phone,[phone.pub,laptop.pub,buyer.pub,buyer.pub])
 assert.equal(payload.split('.').length,7)
 assert.ok(!payload.includes('pickup')&&!payload.includes(phone.secret))
 for(const user of [phone,laptop,buyer]){
   assert.equal(readBox(payload,lot,1,2,user),'Kailan ang pickup?')
   assert.equal(addressedTo(payload,user.pub),true)
 }
 assert.equal(addressedTo(payload,other.pub),false)
 assert.equal(readBox(payload,lot,1,2,other),null)
 assert.equal(readBox(payload,lot,2,1,phone),null)
 assert.equal(readBox(payload,randomUUID(),1,2,buyer),null)
 assert.throws(()=>sendBox('test',lot,1,2,phone,[]))
 const max=sendBox('漢'.repeat(1000),lot,1,2,phone,Array.from({length:11},()=>newPair().pub))
 assert.ok(max.length<=12288)
 assert.equal(readBox(max,lot,1,2,phone),'漢'.repeat(1000))
})
test('Tab fallback is bound to the active member, cleared on sign-out and can reuse an existing private key',async t=>{
 process.env.BIDLY_GATE_KEY=randomUUID()
 t.after(()=>{delete globalThis.sessionStorage;delete process.env.BIDLY_GATE_KEY})
 globalThis.sessionStorage={getItem(key){return this[key]},setItem(key,val){this[key]=val},removeItem(key){delete this[key]}}
 const user=randomUUID(),tag=chatTag(user),other=chatTag(randomUUID())
 assert.equal(tag,chatTag(user))
 const old=newPair()
 sessionStorage.setItem(sessionKey(42),old.secret)
 assert.equal(previousKey(42,newPair().pub),null)
 assert.equal(previousKey(43,old.pub),null)
 assert.deepEqual(await deviceKeys(tag,previousKey(42,old.pub)),old)
 assert.deepEqual(await deviceKeys(tag),old)
 assert.notEqual((await deviceKeys(other)).pub,old.pub)
 forgetChat()
 assert.equal(previousKey(42,old.pub),null)
 assert.notEqual((await deviceKeys(tag)).pub,old.pub)
})
