import {validCode,type PassData} from './pass-data'
import {MarketError} from './market'
import {rpc} from './cloud'
export async function issuePass(id:unknown){
 if(!validCode(id))throw new MarketError('This auction is unavailable.',404)
 const {code}=await rpc('bidly_write',{p_lot:id,p_payload:{action:'share'}})
 return code
}
export async function readPass(code:unknown):Promise<PassData|null>{
 if(!validCode(code))return null
 return rpc('bidly_pass',{p_code:code})
}
