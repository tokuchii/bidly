export const categories = ["Electronics","Fashion","Watches","Sneakers","Collectibles","Home & living","Other"]
export const conditions = ["New","Like new","Good","Fair","For parts"]
export const deliveries = ["Meetup or shipping","Meetup only","Shipping only","International shipping"]
export const durations = [[5,"5 minutes"],[30,"30 minutes"],[60,"1 hour"],[180,"3 hours"],[360,"6 hours"],[720,"12 hours"],[1440,"1 day"],[4320,"3 days"],[10080,"7 days"]] as const
export const maxBid = 999999999
export type Lot = {
 id:string; seller:number; title:string; category:string; condition:string; description:string;
 area?:import('./distance').Area|null; location:string; delivery:string; currency:string; shippingTerms:string; opening:number; step:number; created:number; ends:number;
 photos:string[]; cancelled:number|null; received:number|null; handed:number|null;
 top:number|null; leader:number|null; count:number; bidAt:number|null; myBid:number|null;
 saved:number; lastMessage:number|null;
}
export type Bid = {bidder:number; amount:number; placed:number}
export type Message = {id:number; sender:number; recipient:number;seen:number|null;body:string; sent:number}
export type Detail = {legacy?:boolean;devices?:Record<number,string[]>;lot:Lot; bids:Bid[]; messages:Message[];contacts:{id:number;pub:string;blocked:boolean}[]}
export type Feed = {lots:Lot[]; me:number; name:string; signedIn:boolean; now:number; detail:Detail|null;inbox:{lot:string;peer:number;sent:number;unread:number}[]}
export const nextBid = (l:Lot) => l.top===null ? l.opening : l.top+l.step
export const member = (n:number) => 'Member #'+String(n).padStart(4,'0')
export const live = (lot:Lot,now:number)=> !lot.cancelled && lot.ends>now
export const party = (lot:Lot,me:number)=>!!lot.leader && (lot.seller===me || lot.leader===me)
// Live budget searches use the lowest amount the buyer would actually need to bid.
export function filterPrice(l:Lot,me:number,now:number) {
 return live(l,now)&&l.leader!==me&&l.seller!==me ? nextBid(l) : l.top??l.opening
}
