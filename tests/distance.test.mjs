import {test} from 'node:test'
import assert from 'node:assert/strict'
import {kmBetween,cityCenter,distanceFrom,distanceOrder,inRange,listingArea} from '../app/distance.ts'
import {listing} from '../app/market.ts'

test('Nearby uses straight-line kilometers and sorts nearest first, including across the date line',()=>{
 const manila={lat:14.5995,lng:120.9842}
 const cebu={lat:10.3157,lng:123.8854}
 assert.equal(kmBetween(manila,manila),0)
 assert.ok(Math.abs(kmBetween(manila,cebu)-571)<2)
 assert.ok(Math.abs(kmBetween({lat:0,lng:179.9},{lat:0,lng:-179.9})-22.239)<.01)
 const close=distanceFrom(manila,{lat:14.6,lng:121,cityOnly:false})
 const far=distanceFrom(manila,{...cebu,cityOnly:true})
 assert.equal(close.cityOnly,false)
 assert.equal(far.cityOnly,true)
 assert.equal(inRange(close,5),true)
 assert.equal(inRange({km:5},5),true)
 assert.equal(inRange(far,100),false)
 assert.equal(inRange(far,0),true)
 assert.equal(inRange(undefined,0),false)
 assert.deepEqual([far,close].sort(distanceOrder),[close,far])
})
test('Legacy city estimates require an unambiguous city or matching country',()=>{
 const cities={'Manila, Metro Manila, Philippines':[14.59951,120.9842],'Manila, Arkansas, United States':[35.88,-90.17]}
 assert.equal(cityCenter('Manila',cities),null)
 assert.equal(cityCenter('Manila, Japan',cities),null)
 assert.equal(cityCenter('Unknown',cities),null)
 assert.deepEqual(cityCenter('Manila City, Philippines',cities),{lat:14.6,lng:120.98,cityOnly:true})
 assert.equal(cityCenter('Manila, Arkansas, United States',cities).lng,-90.17)
})
test('Listing input discards extra details, rounds independently on the server and permits city-only listings',()=>{
 const lot={title:'Headphones',condition:'New',description:'Black headphones',duration:60,location:'Manila, Philippines',opening:200,step:20,delivery:'Meetup only',category:'Electronics'}
 assert.equal(listing(lot).area,undefined)
 const point={lat:14.599512,lng:120.984231,street:'Private',district:'Private',accuracy:1}
 assert.deepEqual(listing({...lot,area:JSON.stringify(point)}).area,{lat:14.6,lng:120.98,cityOnly:false})
 for(const input of [{lat:86,lng:0},{lat:0,lng:-181},{lat:'0',lng:12},{lng:1},null]){
  assert.equal(listingArea(input),null)
  assert.throws(()=>listing({...lot,area:JSON.stringify(input)}),/Invalid request/)
 }
})
