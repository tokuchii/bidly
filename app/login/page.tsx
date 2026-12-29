import {chatTag} from '../handles'
import {redirect} from 'next/navigation'
import {currentAccount,providers} from '../cloud'
import {auctionPath,validCode} from '../pass-data'
import {readPass} from '../pass-server'
import {LoginScreen,PassScreen} from '../AuctionPass'
export const dynamic='force-dynamic'
export const metadata={title:'Bidly · Sign in',robots:{index:false,follow:false},referrer:'strict-origin'}
type Params={pass?:string;auction?:string;reset?:string;failed?:string;register?:string}
export default async function Login({searchParams}:{searchParams:Promise<Params>}){
 const {pass:code,auction,reset,failed,register}=await searchParams
 const data=code===undefined?null:await readPass(code)
 if(code!==undefined&&!data)return <PassScreen initial={null}/>
 if(data&&(data.item.cancelled!==null||data.item.ends<=data.now))return <PassScreen initial={data}/>
 const id=data?.item.id||(validCode(auction)?auction:'')
 const account=await currentAccount()
 if(account?.profile?.username&&reset!=='1')redirect(id?auctionPath(id):'/')
 const options=account?undefined:await providers()
 const mode=account?(reset==='1'?'update':account.profile?'name':'setup'):(register==='1'&&options?.signup?'register':'signin')
 return <LoginScreen data={data} auction={id} mode={mode} failed={failed==='social'?'social':failed==='1'} chatTag={account?chatTag(account.uid):undefined} suggestion={account?.suggestion} options={options}/>
}
