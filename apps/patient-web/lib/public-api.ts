import { verifiedOrigin } from '@fisher/auth';
export type TestPreview={id:string;code:string;name:string;specimen_type:string;starting_from_kobo:number};
export type LabPreview={id:string;name:string;active_offerings:number};
export type ZonePreview={id:string;code:string;name:string};
export type SlotPreview={id:string;startsAt:string;endsAt:string;remaining:number};
export type QuotedPrice={quoteId:string;expiresAt:string;items:{testId:string;name:string;priceKobo:number}[];
 testsTotalKobo:number;logisticsFeeKobo:number;totalKobo:number;currency:'NGN'};
function record(v:unknown):v is Record<string,unknown>{return !!v && typeof v==='object' && !Array.isArray(v);}
async function request(path:string):Promise<unknown>{
 const base=process.env.FISHER_API_SERVER_URL;
 if(!base)return null;
 let url:URL;
 try{
  const target=verifiedOrigin(base,process.env.NODE_ENV!=='production');
  if(!target)return null;
  url=new URL('/'+path.replace(/^\/+/,''),target);
  if(url.origin!==target.origin)return null;
 }catch{return null;}
 try{
  const r=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!r.ok)return null;
  return await r.json() as unknown;
 }catch{return null;}
}
export type CatalogueResult<T> = { available: boolean; items: T[] };
async function list(path:string):Promise<CatalogueResult<Record<string,unknown>>>{
 const response=await request(path);
 if(!record(response)||!Array.isArray(response.data))return {available:false,items:[]};
 return {available:true,items:response.data.filter(record)};
}
export function scalarQuery(value:unknown,max=100){
 return typeof value==='string'?value.trim().slice(0,max):'';
}
export function uuidQuery(value:unknown):string{
 return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)?value:'';
}
export async function testCatalogue(search=''):Promise<CatalogueResult<TestPreview>>{
 const result=await list('api/v1/catalog/tests?search='+encodeURIComponent(scalarQuery(search)));
 return {available:result.available,items:result.items.filter(v=>typeof v.id==='string' && typeof v.name==='string' &&
   typeof v.code==='string' && typeof v.specimen_type==='string' &&
   typeof v.starting_from_kobo==='number' && Number.isSafeInteger(v.starting_from_kobo) && v.starting_from_kobo>=0).map(v=>({
    id:v.id as string,code:v.code as string,name:v.name as string,
    specimen_type:v.specimen_type as string,starting_from_kobo:v.starting_from_kobo as number
   }))};
}
export async function tests(search=''):Promise<TestPreview[]>{return (await testCatalogue(search)).items;}
export async function labCatalogue():Promise<CatalogueResult<LabPreview>>{
 const result=await list('api/v1/catalog/labs');
 return {available:result.available,items:result.items.filter(v=>typeof v.id==='string' && typeof v.name==='string')
 .map(v=>({id:v.id as string,name:v.name as string,active_offerings:Number(v.active_offerings??0)}))};
}
export async function labs():Promise<LabPreview[]>{return (await labCatalogue()).items;}
export async function zoneCatalogue():Promise<CatalogueResult<ZonePreview>>{
 const result=await list('api/v1/service-zones');
 return {available:result.available,items:result.items.filter(v=>typeof v.id==='string' && typeof v.name==='string' && typeof v.code==='string')
 .map(v=>({id:v.id as string,name:v.name as string,code:v.code as string}))};
}
export async function zones():Promise<ZonePreview[]>{return (await zoneCatalogue()).items;}
export async function testDetail(id:string){
 if(!/^[0-9a-f-]{36}$/i.test(id))return null;
 const result=await request('api/v1/catalog/tests/'+encodeURIComponent(id));
 if(!record(result)||!record(result.data)||typeof result.data.name!=='string')return null;
 return result.data;
}
export function naira(kobo:number){
 return new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:2}).format(kobo/100);
}

export type QuoteDetail={id:string;zone_id:string;expires_at:string;total_kobo:number;tier:string};
export async function quoteDetail(id:string):Promise<QuoteDetail|null>{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return null;
 const response=await request('api/v1/quotes/'+id);
 if(!record(response)||!record(response.data))return null;
 const data=response.data;
 if(typeof data.id!=='string'||typeof data.zone_id!=='string'||
  typeof data.total_kobo!=='number'||typeof data.expires_at!=='string'||typeof data.tier!=='string')return null;
 return {id:data.id,zone_id:data.zone_id,total_kobo:data.total_kobo,
  tier:data.tier,expires_at:data.expires_at};
}
