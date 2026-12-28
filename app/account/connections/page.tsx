import {redirect} from 'next/navigation'
import {currentAccount,providers} from '../../cloud'
import Connections from '../../Connections'

export const dynamic='force-dynamic'
export const metadata={title:'Bidly · Connected accounts',robots:{index:false,follow:false},referrer:'no-referrer'}
export default async function Page({searchParams}:{searchParams:Promise<{failed?:string;linked?:string}>}){
 const account=await currentAccount()
 if(!account?.profile?.username)redirect('/login')
 const {failed,linked}=await searchParams
 const unsuccessful=failed==='1'||!!linked&&!account.linked.some(provider=>provider===linked)
 return <Connections username={account.profile.username} email={account.email} options={await providers()} linked={account.linked} failed={unsuccessful}/>
}
