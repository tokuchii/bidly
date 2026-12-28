import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {credentials} from '../app/messenger.ts'
import {typingChannel,createTypingTimer} from '../app/typing.ts'

test('Typing is authenticated, scoped to a peer and auction, and carries no draft',async()=>{
 const [a,b,c]=await Promise.all([1,2,3].map(()=>credentials(randomUUID(),randomUUID())))
 const lot=randomUUID()
 const from=typingChannel(lot,1,2,b.pub,a.secret)
 const to=typingChannel(lot,2,1,a.pub,b.secret)
 const wrong=typingChannel(lot,3,1,a.pub,c.secret)
 const other=typingChannel(randomUUID(),2,1,a.pub,b.secret)
 assert.equal(from.topic,to.topic)
 assert.ok(!from.topic.includes(lot))
 assert.notEqual(from.topic,wrong.topic)
 assert.notEqual(other.topic,to.topic)
 const data=from.seal('typing')
 assert.equal(wrong.open(data),null)
 assert.equal(other.open(data),null)
 assert.equal(from.open(data),null)
 assert.equal(to.open(data.slice(0,18)+'!'+data.slice(19)),null)
 assert.equal(to.open(data),'typing')
 assert.equal(to.open(data),null)
 assert.equal(to.open(from.seal('idle',Date.now()-61000)),null)
 assert.equal(from.open(to.seal('idle')),'idle')
 assert.equal(from.open(to.seal('refresh')),'refresh')
})

test('Typing rate limit, pause, reconnect, lost stop event and cleanup',t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:5000})
 const events=[],view=[]
 const controller=createTypingTimer(signal=>events.push(signal),show=>view.push(show))
 controller.change(true);controller.change(true);controller.change(true)
 assert.deepEqual(events,['typing'])
 t.mock.timers.tick(1400);controller.change(true)
 t.mock.timers.tick(2399)
 assert.deepEqual(events,['typing','typing'])
 t.mock.timers.tick(1)
 assert.equal(events.at(-1),'idle')
 controller.receive('typing')
 t.mock.timers.tick(3910)
 assert.deepEqual(view,[true,false])
 controller.change(true);controller.reconnect();controller.change(false)
 assert.deepEqual(events.slice(-3),['typing','typing','idle'])
 controller.receive('typing');controller.receive('refresh')
 assert.equal(view.at(-1),false)
 controller.change(true);controller.close()
 assert.equal(events.at(-1),'idle')
 const end=events.length
 t.mock.timers.tick(10000)
 assert.equal(events.length,end)
})
