// A common normalization for the build, search suggestions and listing filters.
export function placeKey(text:string){
 return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[ł]/g,'l').replace(/ø/g,'o').replace(/đ/g,'d').replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
}
export function placeBucket(key:string){
 return /^[a-z]/.test(key)?key[0]:'world'
}
export function matchesPlace(label:string,filter:string){
 if(!filter.trim())return true
 // Existing city suggestions include a region. Map listings publish only the
 // city and country, so accept the same named place without the region.
 const parts=filter.split(', ')
 if(parts.length>2&&label.split(', ').length===2&&placeKey(label)===placeKey(parts[0]+' '+parts.at(-1)))return true
 const text=placeKey(label)
 return placeKey(filter).split(' ').every(part=>text.includes(part))
}
export function placeResults(values:string[],query:string){
 const key=placeKey(query)
 const first=key.split(' ')[0]
 const rest=key.slice(first.length).trim().split(' ')
 const ranked:{label:string;rank:number}[]=[]
 for(const label of new Set(values)){
  const name=placeKey(label.split(',')[0])
  if(!name.startsWith(first))continue
  const full=placeKey(label)
  if(!rest.every(s=>full.includes(s)))continue
  const rank=(full===key?-24:name===key?-16:name.startsWith(key)?-8:0)+(label.endsWith(', Philippines')?-3:0)
  ranked.push({label,rank})
 }
 return ranked.sort((a,b)=>a.rank-b.rank||a.label.length-b.label.length||a.label.localeCompare(b.label)).slice(0,14).map(v=>v.label)
}

export const popular=['Manila, Metro Manila, Philippines','Quezon City, Metro Manila, Philippines','Makati City, Metro Manila, Philippines','Cebu City, Cebu, Philippines','Davao City, Davao del Sur, Philippines','Baguio, Benguet, Philippines']
