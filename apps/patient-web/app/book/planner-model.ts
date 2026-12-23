import type { QuotedPrice, SlotPreview } from '../../lib/public-api';
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function validInstant(v:unknown):v is string{return typeof v==='string'&&Number.isFinite(Date.parse(v));}
function kobo(v:unknown):v is number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;}
export function parseSlots(v:unknown):SlotPreview[]{
 if(!object(v)||!Array.isArray(v.data))throw new Error('The collection service returned an invalid response.');
 return v.data.map(slot=>{
  if(!object(slot)||typeof slot.id!=='string'||!validInstant(slot.startsAt)||!validInstant(slot.endsAt)||
   Date.parse(slot.startsAt)>=Date.parse(slot.endsAt)||!Number.isSafeInteger(slot.remaining)||Number(slot.remaining)<1)
   throw new Error('The collection service returned an invalid window.');
  return {id:slot.id,startsAt:slot.startsAt,endsAt:slot.endsAt,remaining:Number(slot.remaining)};
 });
}
export function parseQuote(v:unknown):QuotedPrice{
 if(!object(v)||typeof v.quoteId!=='string'||!validInstant(v.expiresAt)||Date.parse(v.expiresAt)<=Date.now()||
  !Array.isArray(v.items)||!v.items.length||!kobo(v.testsTotalKobo)||!kobo(v.logisticsFeeKobo)||
  !kobo(v.totalKobo)||v.currency!=='NGN'||v.totalKobo!==v.testsTotalKobo+v.logisticsFeeKobo)
  throw new Error('This quotation is unavailable or expired. Request a fresh quotation.');
 const items=v.items.map(item=>{
  if(!object(item)||typeof item.testId!=='string'||typeof item.name!=='string'||!kobo(item.priceKobo))
   throw new Error('This quotation contains invalid test information.');
  return {testId:item.testId,name:item.name,priceKobo:item.priceKobo};
 });
 if(items.reduce((sum,item)=>sum+item.priceKobo,0)!==v.testsTotalKobo)
  throw new Error('Quotation totals could not be verified.');
 return {quoteId:v.quoteId,expiresAt:v.expiresAt,items,testsTotalKobo:v.testsTotalKobo,
  logisticsFeeKobo:v.logisticsFeeKobo,totalKobo:v.totalKobo,currency:'NGN'};
}
export function formatLagosWindow(slot:Pick<SlotPreview,'startsAt'|'endsAt'>){
 const date=new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeZone:'Africa/Lagos'});
 const clock=new Intl.DateTimeFormat('en-NG',{timeStyle:'short',timeZone:'Africa/Lagos'});
 const start=new Date(slot.startsAt),end=new Date(slot.endsAt);
 return date.format(start)===date.format(end)?
  {day:date.format(start),time:clock.format(start)+' – '+clock.format(end)+' (Lagos time)'}:
  {day:date.format(start)+' – '+date.format(end),time:clock.format(start)+' – '+clock.format(end)+' (Lagos time)'};
}
export function requestMessage(status:number,body:unknown){
 const code=object(body)?body.message:undefined;
 if(status===409&&code==='UNSUPPORTED_LAB_TESTS')return 'The selected laboratory does not offer every selected test. Choose another laboratory or adjust your tests.';
 if(status===409)return 'The selected window or test is no longer available. Check your selection and search again.';
 if(status===429)return 'Too many requests. Please wait briefly and try again.';
 if(status===503)return 'The collection service is temporarily unavailable. Try again shortly.';
 return 'This request could not be completed. Please check your selection and try again.';
}
