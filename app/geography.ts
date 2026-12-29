import {placeKey} from './places.ts'

export type Point={lat:number;lng:number}
export type Address={city:string;region:string;country:string;district:string;street:string;postal:string}
export type PinChoice={point:Point|null;address:Address;cityOnly?:boolean;accuracy?:number}
export const blankAddress:Address={city:'',country:'',region:'',street:'',district:'',postal:''}

export function pointOf(value:unknown,precision=4):Point|null{
 if(!value||typeof value!=='object')return null
 const {lat,lng}=value as Point
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85.0511||Math.abs(lng)>180)return null
 return {lat:+lat.toFixed(precision),lng:+lng.toFixed(precision)}
}
// The sole location string passed to a listing or the market filter.
export function displayPlace(address:Address){
 const city=address.city.trim(),country=address.country.trim()
 if(!city||!country)return ''
 return placeKey(city)===placeKey(country)?city:city+', '+country
}
export function fromCity(label:string):Address{
 const fields=label.split(', ')
 return {...blankAddress,city:fields[0],region:fields.slice(1,-1).join(', '),country:fields.at(-1)||''}
}
export function square(point:Point){
 return Math.floor((point.lat+90)/10)+'-'+Math.floor((point.lng+180)/10)
}
export type CityRow=[number,number,string]
// Local fallback for a busy geocoder. Reject distant cities, especially at sea.
export function nearby(point:Point,rows:CityRow[]){
 const dx=Math.cos(point.lat*Math.PI/180)
 let nearest='',distance=20
 for(const [lat,lng,label] of rows){
  const km=111.2*Math.hypot(lat-point.lat,dx*(lng-point.lng))
  if(km<distance){nearest=label;distance=km}
 }
 return nearest?fromCity(nearest):null
}

function clean(text:unknown){
 return typeof text==='string'?text.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,100):''
}
// Only use an address from the closest feature. A nearby business or house
// name must never be treated as the user's street, city or house number.
export function photonAddress(result:unknown):Address|null{
 const obj=result as {features?:{properties?:Record<string,unknown>}[]}
 const p=obj?.features?.[0]?.properties
 if(!p)return null
 const get=(key:string)=>clean(p[key])
 const country=get('country')
 const type=get('type')
 const city=get('city')||get('town')||get('village')||get('municipality')||
  (['city','village','town','municipality'].includes(type)?get('name'):'')
 const region=get('state')||get('province')||get('county')
 const street=get('street')||(type==='street'?get('name'):'')
 const district=[...new Set([get('locality'),get('district'),get('suburb')])].filter(v=>v&&v!==city).join(', ')
 if(!country)return null
 return {street,district,city,region,country,postal:get('postcode')}
}
