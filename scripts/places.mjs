// Adapted from GeoNames via cities.json (CC BY 4.0). Partition public city centers and
// partition display names so a phone only downloads the relevant initial.
import cities from 'cities.json' with {type:'json'}
import regions from 'cities.json/admin1' with {type:'json'}
import districts from 'cities.json/admin2' with {type:'json'}
import {placeKey,placeBucket} from '../app/places.ts'
import {square} from '../app/geography.ts'
import {mkdirSync,writeFileSync} from 'node:fs'
const countries=new Intl.DisplayNames(['en'],{type:'region'})
const region=new Map(regions.map(v=>[v.code,v.name]))
const district=new Map(districts.map(v=>[v.code,v.name]))
const buckets=new Map(),names=new Set(),centers=new Map(),grids=new Map()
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
 const display=label.length<=80?label:name+', '+country
 if(display.length>80)continue
 buckets.get(bucket).add(display)
 const lat=+Number(city.lat).toFixed(4),lng=+Number(city.lng).toFixed(4)
 if(!centers.has(bucket))centers.set(bucket,new Map())
 centers.get(bucket).set(display,[lat,lng])
 // Include neighbors along a grid edge for reverse searches within 20 km.
 const edges=new Set()
 for(const dy of [-.19,.19])for(const dx of [-.19/Math.cos(lat*Math.PI/180),.19/Math.cos(lat*Math.PI/180)]){
  edges.add(square({lat:lat+dy,lng:lng+dx}))
 }
 for(const cell of edges){
  if(!grids.has(cell))grids.set(cell,[])
  grids.get(cell).push([lat,lng,display])
 }
}
const dir='public/places/'
mkdirSync(dir,{recursive:true})
for(const [key,list] of [...buckets,['countries',names]]){
 writeFileSync(dir+key+'.json',JSON.stringify([...list].filter(s=>s.length<=80).sort()))
}
for(const [key,rows] of centers)writeFileSync(dir+'centers-'+key+'.json',JSON.stringify(Object.fromEntries(rows)))
for(const [cell,rows] of grids)writeFileSync(dir+'grid-'+cell+'.json',JSON.stringify(rows))
console.log('Built location index for '+names.size+' countries and territories')
