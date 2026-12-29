import {listingArea} from './distance.ts'
import {currencies} from './currency.ts'
import { categories, conditions, deliveries, durations, maxBid } from './models.ts'

export class MarketError extends Error {
  status:number
  constructor(message:string,status=400){super(message);this.status=status}
}
export function clean(input:unknown,min:number,max:number,field:string) {
  if(typeof input!=='string'||input.trim().length<min||input.trim().length>max)
    throw new MarketError(field+' must be '+min+'–'+max+' characters.')
  return input.trim()
}
function choice(input:unknown,options:string[]){
  if (typeof input!=='string'||!options.includes(input)) throw new MarketError('Please select a valid option.')
  return input
}
export function price(input:unknown){
  if(!Number.isSafeInteger(input)||Number(input)<1||Number(input)>maxBid)
    throw new MarketError('Use a whole amount from 1 to 999,999,999.')
  return Number(input)
}
export function listing(data:Record<string,unknown>){
  const duration = Number(data.duration)
  if(!durations.some(d=>d[0]===duration)) throw new MarketError('Choose an auction duration.')
  const currency=choice(data.currency??'PHP',currencies)
  const shippingTerms=data.delivery==='International shipping'?clean(data.shippingTerms,10,500,'Shipping terms'):''
  let area=null
  if(data.area!==undefined){
   try{area=listingArea(JSON.parse(String(data.area)))}catch{}
   if(!area)throw new MarketError('Invalid request.')
  }
  return {...(area?{area}:{}),currency,shippingTerms,title:clean(data.title,3,80,'Title'),category:choice(data.category,categories),
    condition:choice(data.condition,conditions), description:clean(data.description,10,2000,'Description'),
    location:clean(data.location,2,80,'City or province'), delivery:choice(data.delivery,deliveries),
    opening:price(Number(data.opening)), step:price(Number(data.step)), duration}
}
