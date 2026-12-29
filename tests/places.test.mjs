import {test} from 'node:test'
import assert from 'node:assert/strict'
import {placeKey,placeBucket,placeResults,matchesPlace,popular} from '../app/places.ts'

test('International city search supports accents, numeric names, country suffixes and distinct provinces',()=>{
 const labels=[...popular,'San Fernando, Pampanga, Philippines','San Fernando, Cebu, Philippines','São Paulo, Brazil','東京, Japan']
 assert.equal(placeKey('  PARAÑAQUE '),'paranaque')
 assert.equal(placeBucket(placeKey('São Paulo')),'s')
 assert.equal(placeBucket(placeKey('東京')),'world')
 assert.deepEqual(placeResults(labels,'san fernando pamp'),['San Fernando, Pampanga, Philippines'])
 assert.equal(placeResults(labels,'san fernando').length,2)
 assert.deepEqual(placeResults(labels,'sao paulo'),['São Paulo, Brazil'])
 assert.deepEqual(placeResults(labels,'東京'),['東京, Japan'])
 assert.ok(matchesPlace('Makati City, Metro Manila, Philippines','makati philippines'))
 assert.ok(!matchesPlace('Manila, Philippines','Cebu'))
})

import {pointOf,photonAddress,displayPlace,nearby,fromCity,square} from '../app/geography.ts'

test('Only bounded coordinates are forwarded, rounded before leaving the browser',()=>{
 for(const value of [{lat:91,lng:120},{lat:NaN,lng:0},{lat:1,lng:-181},{lat:'10',lng:122},null,[],{}]){
  assert.equal(pointOf(value),null)
 }
 assert.deepEqual(pointOf({lat:14.599536,lng:120.984198,other:'private'}),{lat:14.5995,lng:120.9842})
 assert.deepEqual(pointOf({lat:0,lng:0}),{lat:0,lng:0})
})
test('Only city and country appear on a listing or filter, never the private address or pin',()=>{
 const feature={properties:{country:'Philippines',city:'Manila',state:'Metro Manila',postcode:'1001',locality:'Barangay 383',district:'Quiapo',name:'Nearby shop',street:'Quezon Boulevard',housenumber:'123',type:'house'}}
 const address=photonAddress({features:[feature]})
 assert.deepEqual(address,{city:'Manila',region:'Metro Manila',postal:'1001',district:'Barangay 383, Quiapo',country:'Philippines',street:'Quezon Boulevard'})
 assert.equal(displayPlace(address),'Manila, Philippines')
 assert.equal(displayPlace({...address,city:''}),'')
 assert.equal(displayPlace({...address,city:'Singapore',country:'Singapore'}),'Singapore')
 assert.equal(photonAddress({features:[]}),null)
 assert.equal(photonAddress({features:[{properties:{country:'Philippines',type:'house',name:'Store'}}]}).city,'')
 assert.equal(photonAddress({features:[{properties:{type:'street',name:'Calle Mayor',city:'Madrid',country:'Spain'}}]}).street,'Calle Mayor')
})
test('City fallback can suggest a nearby place and refuses distant or missing matches',()=>{
 const point={lat:14.5995,lng:120.9842}
 assert.equal(square(point),'10-30')
 const local=nearby(point,[[14.65,121.06,'Quezon City, Metro Manila, Philippines'],[14.6,120.98,'Manila, Metro Manila, Philippines']])
 assert.deepEqual(local,fromCity('Manila, Metro Manila, Philippines'))
 assert.equal(displayPlace(local),'Manila, Philippines')
 assert.equal(nearby(point,[[10.31,123.88,'Cebu City, Philippines']]),null)
 assert.equal(nearby(point,[]),null)
 assert.ok(matchesPlace('Manila, Philippines','Manila, Metro Manila, Philippines'))
 assert.ok(matchesPlace('Manila, Metro Manila, Philippines','Manila, Philippines'))
})
