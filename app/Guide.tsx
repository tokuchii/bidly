'use client'
import {MapIcon,Camera,Globe2,Gavel,MessageCircle,Search} from 'lucide-react'
import {useLanguage} from './language'

export default function Guide({hasLots,proceed}:{hasLots:boolean;proceed:()=>void}){
 const {language,t}=useLanguage()
 const steps=[
   [Search,t('Pick an item'),t('Check the photos, condition, location and delivery options. Tap the heart to save it to your Watchlist.')],
   [MapIcon,t('Nearby')+' · '+t('Map view'),t('Tap a pin to preview an item.')+' '+t('Pins show approximate item locations.')],
   [Gavel,t('Review your bid'),t('If the highest bid is ₱450 and the minimum increase is ₱50, you can bid ₱500 or more. Check the amount before confirming. Bids can’t be withdrawn.')],
   [Globe2,t('International shipping'),t('Conversions are estimates. Bid and pay in the currency of the listing.')+' '+t('Check destinations, delivery costs and returns before bidding.')],
   [MessageCircle,t('If you win'),t('The highest bid accepted before the deadline wins. Open the item in My bids to chat privately with the seller and arrange payment and delivery. Bidly doesn’t hold funds.')],
   [Camera,t('Want to sell?'),t('Select Sell and upload your own photos. Set a starting price, minimum increase and duration. You can’t bid on your own item or cancel after the first bid.')]
 ] as const
 return <div className="pad guide-content">
   <div className="guide" key={language}>
    {steps.map(([Icon,title,copy],i)=><div key={i}><span><Icon size={21}/></span><div><h3>{title}</h3><p>{copy}</p></div></div>)}
   </div>
   <button className="btn primary block" onClick={proceed}>{t(hasLots?'Browse auctions':'Sell an item')}</button>
 </div>
}
