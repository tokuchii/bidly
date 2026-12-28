import {test} from 'node:test'
import assert from 'node:assert/strict'
import {currencies,convert,parseRates,knownRates} from '../app/currency.ts'
import {readFileSync} from 'node:fs'
const day=86400000
const date='2026-12-27'
const now=Date.parse(date)
const rows=['PHP','USD','JPY'].map((quote,i)=>({base:'PHP',quote,date,rate:[1,.02,2][i]}))
test('Reference conversions work in both directions without changing listing values',()=>{
 const rates=parseRates(rows,now)
 assert.equal(convert(100,'USD','JPY',rates,now),10000)
 assert.equal(convert(10000,'JPY','USD',rates,now),100)
 assert.equal(convert(100,'PHP','USD',rates,now),2)
 assert.equal(convert(95,'PHP','PHP',{},now),95)
 assert.equal(convert(95,'USD','EUR',rates,now),null)
})
test('Reject invalid, missing and expired exchange rates',()=>{
 const malformed=[{rate:Infinity},{rate:0},{base:'USD'},{date:'bad'},{quote:'USD',rate:'1.4'},{quote:'BTC'},{quote:'PHP',rate:1.4},{date:'2099-01-01'}]
 assert.deepEqual(parseRates(malformed.map(v=>({...rows[1],...v})),now),{})
 const rates=parseRates(rows,now)
 assert.equal(convert(1,'USD','JPY',rates,now+day*7),null)
 assert.equal(convert(1,'JPY','JPY',rates,now+day*8),1)
})
test('Every supported currency was present in the reference snapshot',()=>{
 const snapshot=JSON.parse(readFileSync('app/rates-snapshot.json'))
 const observed=Math.max(...Object.values(snapshot).map(r=>Date.parse(r.date)))
 assert.equal(new Set(currencies).size,76)
 assert.equal(Object.keys(knownRates(snapshot,observed)).length,76)
 for(const code of currencies)assert.ok(new Intl.NumberFormat('en',{style:'currency',currency:code}).format(500))
})
