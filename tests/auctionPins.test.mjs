import {test} from 'node:test'
import assert from 'node:assert/strict'
import {around,groupPins} from '../app/auctionPins.ts'

const project=({lat,lng})=>({x:lng,y:lat})
const p=(id,lng,lat=0)=>({id,lng,lat})
test('Auction pins remain in the world copy closest to the search across the date line',()=>{
 assert.equal(around(-179,179),181)
 assert.equal(around(179,-179),-181)
 assert.equal(around(120.9,121),120.9)
})
test('Overlapping auction markers include every listing and split when zoomed in',()=>{
 const a=p('A',106),b=p('B',110),c=p('C',106),d=p('D',110,56)
 const groups=groupPins([a,b,c,d],project)
 assert.deepEqual(groups,[{anchor:a,ids:['A','B','C']},{anchor:d,ids:['D']}])
 const zoomed=groupPins([a,b,c,d],p=>({x:p.lng*50,y:p.lat*50}))
 assert.deepEqual(zoomed.map(g=>g.ids),[['A','C'],['B'],['D']])
 assert.deepEqual(groupPins([],project),[])
})
test('Stack anchors never overlap or lose lots across negative projection boundaries',()=>{
 const lots=Array.from({length:400},(_,i)=>p(String(i),(i%20-10)*29,(Math.floor(i/20)-10)*16))
 const groups=groupPins(lots,project)
 assert.deepEqual(groups.flatMap(g=>g.ids).sort(),lots.map(p=>p.id).sort())
 for(const [i,{anchor:a}] of groups.entries())for(const {anchor:b} of groups.slice(i+1)){
  assert.ok(Math.abs(a.lat-b.lat)>=54||Math.abs(a.lng-b.lng)>=108)
 }
})
