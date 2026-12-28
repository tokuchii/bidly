export const currencies='PHP USD EUR GBP JPY AUD CAD CNY SGD HKD AED ARS BDT BHD BND BRL CHF CLP COP CZK DKK DOP EGP GHS HUF IDR ILS INR ISK JOD KES KHR KRW KWD KZT LKR MAD MOP MXN MYR NGN NOK NPR NZD OMR PEN PKR PLN QAR RON SAR SEK THB TRY TWD UAH VND ZAR BOB CRC FJD GEL IQD JMD LAK MUR PYG RSD TND TZS UGX UYU UZS XAF XOF ZMW'.split(' ')
export const supportedCurrency=(s:unknown):s is string=>typeof s==='string'&&currencies.includes(s)
export type Rates=Record<string,{rate:number;date:string}>
const day=86400000
export function isFresh(row:Rates[string]|undefined,now:number){
 if(!row||typeof row.rate!=='number'||!Number.isFinite(row.rate)||row.rate<=0||row.rate>1e6||!/^\d{4}-\d\d-\d\d$/.test(row.date))return false
 const age=now-Date.parse(row.date+'T00:00:00Z')
 return age>=-day && age<7*day
}
export function parseRates(rows:unknown,now:number):Rates{
 const result:Rates={}
 if(Array.isArray(rows))for(const item of rows){
  if(item?.base==='PHP'&&supportedCurrency(item.quote)&&isFresh(item,now)&&
     (item.quote!=='PHP'||item.rate===1))result[item.quote]={date:item.date,rate:item.rate}
 }
 return result
}
export function convert(amount:number,from:string,to:string,rates:Rates,now:number){
 if(from===to)return amount
 if(!isFresh(rates[from],now)||!isFresh(rates[to],now))return null
 return amount*(rates[to].rate/rates[from].rate)
}
export function knownRates(rows:Rates,now:number){
 return Object.fromEntries(currencies.filter(c=>isFresh(rows[c],now)).map(c=>[c,rows[c]])) as Rates
}
