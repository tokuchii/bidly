// Adapted from GeoNames via cities.json (CC BY 4.0). Discard coordinates and
// partition display names so a phone only downloads the relevant initial.
import cities from 'cities.json' with {type:'json'}
import regions from 'cities.json/admin1' with {type:'json'}
import districts from 'cities.json/admin2' with {type:'json'}
import {placeKey,placeBucket} from '../app/places.ts'
import {mkdirSync,writeFileSync} from 'node:fs'
const countries=new Intl.DisplayNames(['en'],{type:'region'})
const region=new Map(regions.map(v=>[v.code,v.name]))
const district=new Map(districts.map(v=>[v.code,v.name]))
const buckets=new Map(),names=new Set()
for(const city of cities){
 const code=city.country
 const country=countries.of(code)
 names.add(country)
 let area=region.get(code+'.'+city.admin1)
 let name=city.name
 if(code==='PH'){
  const province=district.get(code+'.'+city.admin1+'.'+city.admin2)?.replace(/^Province of /,'')
  area=city.admin1==='NCR'?'Metro Manila':province||area
  if(name==='Davao'||name==='Iloilo'||name==='General Santos')name+=' City'
  if(name==='Paranaque City')name='Parañaque City'
  if(name==='Muntinlupa')area='Metro Manila'
 }
 const key=placeKey(name)
 if(!key)continue
 const label=[name,area&&placeKey(area)!==key?area:null,country].filter(Boolean).join(', ')
 const bucket=placeBucket(key)
 if(!buckets.has(bucket))buckets.set(bucket,new Set())
 buckets.get(bucket).add(label.length<=80?label:name+', '+country)
}
const dir='public/places/'
mkdirSync(dir,{recursive:true})
for(const [key,list] of [...buckets,['countries',names]]){
 writeFileSync(dir+key+'.json',JSON.stringify([...list].filter(s=>s.length<=80).sort()))
}
console.log('Built location index for '+names.size+' countries and territories')
