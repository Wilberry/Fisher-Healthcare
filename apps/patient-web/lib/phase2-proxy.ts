import { readJsonText, readBoundedText, bodyErrorStatus, bodyErrorMessage, verifiedOrigin } from '@fisher/auth';
import { NextResponse } from 'next/server';
const PATHS={availability:'availability/search',quotes:'quotes'} as const;
export async function phase2PublicPost(which:keyof typeof PATHS,req:Request){
 const base=process.env.FISHER_API_SERVER_URL;
 if(!base)return NextResponse.json({error:'Booking service not configured'},{status:503});
 let raw:string;
 try{raw=await readJsonText(req,12000); JSON.parse(raw);}
 catch(error){return NextResponse.json({error:bodyErrorMessage(error)},{status:bodyErrorStatus(error)});}
 try{
  const root=verifiedOrigin(base,process.env.NODE_ENV!=='production');
  if(!root)throw new Error('Invalid upstream origin');
  const path=new URL('/api/v1/'+PATHS[which],root);
  const upstream=await fetch(path,{
   method:'POST',headers:{'content-type':'application/json'},
   body:raw,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)
  });
  if(upstream.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')
    return NextResponse.json({error:'Invalid upstream response'},{status:502});
  const text=await readBoundedText(upstream,50000);
  const result:unknown=JSON.parse(text);
  return NextResponse.json(result,{status:upstream.status,headers:{'cache-control':'no-store'}});
 }catch{return NextResponse.json({error:'Booking service unavailable'},{status:503});}
}
