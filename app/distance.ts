import {pointOf,type Point} from './geography.ts'
import {placeKey} from './places.ts'

export type Area=Point&{cityOnly:boolean}
export type Distance={km:number;cityOnly:boolean}
export type SearchArea={point:Point;name:string;radius:number;accuracy?:number}
export const radii=[5,10,25,50,100,0]

// The precision of an individual pin is local to the picker. Publish only
// hundredths of a degree, never a device fix or a street-level position.
export function listingArea(value:unknown):Area|null{
 if(!value||typeof value!=='object')return null
 const p=pointOf(value,6)
 if(!p)return null
 return {lat:+p.lat.toFixed(2),lng:+p.lng.toFixed(2),cityOnly:(value as Area).cityOnly===true}
}
export function kmBetween(a:Point,b:Point){
 const rad=Math.PI/180
 const sinLat=Math.sin((b.lat-a.lat)*rad/2)
 const sinLng=Math.sin((b.lng-a.lng)*rad/2)
 const h=sinLat*sinLat+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*sinLng*sinLng
 return 12742.0176*Math.asin(Math.sqrt(Math.min(1,h)))
}
export function distanceFrom(origin:Point,area:Area):Distance{
 return {km:kmBetween(origin,area),cityOnly:area.cityOnly}
}
export function inRange(distance:Distance|undefined,radius:number){
 return !!distance&&(radius===0||distance.km<=radius)
}
export function distanceOrder(a?:Distance,b?:Distance){
 return a&&b?a.km-b.km:a?-1:b?1:0
}
// Match a pre-map listing only when the city can be identified unambiguously.
export type Centers=Record<string,[number,number]>
export function cityCenter(location:string,centers:Centers):Area|null{
 const direct=Object.hasOwn(centers,location)?centers[location]:null
 if(direct)return listingArea({lat:direct[0],lng:direct[1],cityOnly:true})
 const tokens=location.split(',').map(placeKey)
 const city=(s:string)=>s.replace(/^city of | city$/g,'')
 if(!tokens[0])return null
 let result:Area|null=null
 for(const [label,[lat,lng]] of Object.entries(centers)){
  const fields=label.split(',').map(placeKey)
  if(city(fields[0])!==city(tokens[0])||!tokens.slice(1).every(t=>fields.slice(1).includes(t)))continue
  const found=listingArea({lat,lng,cityOnly:true})
  if(!found)continue
  if(result&&kmBetween(found,result)>2)return null
  result=found
 }
 return result
}
