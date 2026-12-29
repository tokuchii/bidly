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
