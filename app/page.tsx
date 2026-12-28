import {redirect} from 'next/navigation'
import {currentAccount,providers} from './cloud'
import {validCode} from './pass-data'
import {LoginScreen} from './AuctionPass'
import {projectUrl,publishable} from './settings'
import Marketplace from './Marketplace'
export const dynamic='force-dynamic'
export default async function Home({searchParams}:{searchParams:Promise<{auction?:string}>}) {
 const id=(await searchParams)?.auction
 const initialId=validCode(id)?id:''
 const account=await currentAccount()
 if(!account)return <LoginScreen auction={initialId} options={await providers()}/>
 if(!account.profile?.username)redirect('/login'+(initialId?'?auction='+initialId:''))
 const relay=publishable.startsWith('sb_publishable_')?{url:projectUrl,key:publishable}:undefined
 return <Marketplace relay={relay} initialId={initialId} signIn="/login" signOut="/api/auth?logout=1"/>
}
