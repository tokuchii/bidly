import type {Lot} from './models.ts'
import {maxBid} from './models.ts'
export type PassItem=Pick<Lot,'id'|'seller'|'title'|'category'|'condition'|'currency'|'opening'|'step'|'ends'|'cancelled'|'top'|'count'>
export type PassData={code:string; item:PassItem; now:number; role:'guest'|'bidder'|'leader'|'seller'}
export const validCode=(value:unknown):value is string=>typeof value==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/.test(value)
export const auctionPath=(id:string)=>'/?auction='+encodeURIComponent(id)
export const passPath=(code:string)=>'/pass/'+encodeURIComponent(code)
export const passPhoto=(code:string)=>'/api/photo?pass='+encodeURIComponent(code)
export const loginPath=(code:string)=>'/login?pass='+encodeURIComponent(code)
export const reference=(id:string)=>id.slice(0,13).toUpperCase()
export function bidState(item:PassItem,now:number){
 if(item.cancelled!==null)return 'Cancelled'
 if(item.ends<=now)return 'Ended'
 if(item.top!==null&&item.top+item.step>maxBid)return 'This auction has reached the bid limit.'
 return 'Live'
}
