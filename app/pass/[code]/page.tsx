import {siteOrigin} from '../../settings'
import {cache} from 'react'
import type {Metadata} from 'next'
import {passPhoto,reference,passPath} from '../../pass-data'
import {readPass} from '../../pass-server'
import {PassScreen} from '../../AuctionPass'
export const dynamic='force-dynamic'
type Props={params:Promise<{code:string}>}
const resolvePass=cache(async(code:string)=>readPass(code))

export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {code}=await params
 const data=await resolvePass(code)
 const base:Metadata={robots:{index:false,follow:false},referrer:'no-referrer',title:'Bidly · Auction pass'}
 if(!data||data.item.cancelled!==null)return base
 const origin=siteOrigin()
 const title=data.item.title+' · Bidly'
 const description='Bidly · '+reference(data.item.id)+' · Open the auction pass to check the latest price and status.'
 const images=origin?[origin+passPhoto(code)]:[]
 return {...base,title,description,openGraph:{type:'website',siteName:'Bidly',title,description,images,url:origin+passPath(code)},twitter:{card:'summary_large_image',title,description,images}}
}
export default async function PassPage({params}:Props){
 return <PassScreen initial={await resolvePass((await params).code)}/>
}
