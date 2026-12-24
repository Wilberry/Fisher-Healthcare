'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Card,Notice} from '@fisher/ui';
import {manifestReview,reasons,type Disposition,type Specimen} from './receipt-review';

type Receipt={receiptKey:string;acceptedIds:string[];rejectedIds:string[];rejectionCode?:string};
export function ReceiveManifest({id,status,specimens,canReceive}:{
  id:string;status:string;specimens:Specimen[];canReceive:boolean
}){
  const [selections,setSelections]=useState<Record<string,Disposition>>({});
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const [submitted,setSubmitted]=useState(false),[ambiguous,setAmbiguous]=useState(false);
  const pending=useRef<Receipt|null>(null);
  const router=useRouter();
  const editable=canReceive&&status==='prepared'&&!submitted&&!busy&&!ambiguous;
  const review=manifestReview(specimens,selections,reason);
  async function receive(){
    if(busy||submitted||!canReceive||status!=='prepared')return;
    // An unknown outcome retains the exact submitted receipt key AND payload.
    // No new disposition can be signed until this receipt is resolved.
    const payload=pending.current??(review.payload?{receiptKey:crypto.randomUUID(),...review.payload}:null);
    if(!payload)return;
    pending.current=payload;
    setBusy(true);setMessage('');
    try{
      const result=await fetch('/api/phase3/ops/lab-manifests/'+id+'/receipt',{
        method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'content-type':'application/json'},
        body:JSON.stringify(payload)
      });
      if(!result.ok){
        if(result.status>=500){
          setAmbiguous(true);
          setMessage('Receipt outcome unknown. Retry the exact same receipt, or refresh to verify the manifest status.');
          return;
        }
        pending.current=null;setAmbiguous(false);
        setSelections({});setReason('');
        setMessage(result.status===409?'Manifest state has changed; review the latest specimen set before continuing.':
          'Lab receipt declined. Verify the active laboratory grant and review every specimen again.');
        router.refresh();return;
      }
      pending.current=null;setSubmitted(true);setAmbiguous(false);
      setMessage('Lab receipt and custody updates committed. Refreshing.');
      router.refresh();
    }catch{
      setAmbiguous(true);
      setMessage('Network response unknown. Retry the same receipt; its signed choices remain unchanged.');
    }finally{setBusy(false);}
  }
  return <section aria-labelledby="manifest-checklist">
    <h2 id="manifest-checklist">Review the full specimen set</h2>
    <p>Every specimen must be physically checked before this receipt is signed.
      Accepted here means received at the laboratory, not clinically accepted or released.</p>
    {status==='prepared'&&canReceive&&!submitted?<p role="status">{review.checked} of {specimens.length} checked · {review.accepted} accepted · {review.rejected} rejected</p>:null}
    <div style={{display:'grid',gap:12,marginBlock:16}}>
      {specimens.map((s,index)=><Card key={s.id} style={{padding:'16px'}}>
        <h3>Specimen {index+1} · <span style={{overflowWrap:'anywhere'}}>{s.id}</span></h3>
        <p>Custody: {s.status.replaceAll('_',' ')} · Version {s.custodyVersion}</p>
        {status==='prepared'&&canReceive&&!submitted&&
          <fieldset disabled={!editable} style={{border:0,padding:0,margin:0,minWidth:0}}>
            <legend>Physical disposition for specimen {index+1}</legend>
            <div style={{display:'flex',flexWrap:'wrap',gap:12,marginTop:8}}>
              {(['accept','reject'] as const).map(choice=><label key={choice}
                style={{display:'inline-flex',alignItems:'center',minHeight:44,gap:8,border:'1px solid var(--fisher-border)',borderRadius:12,padding:'8px 14px'}}>
                <input type="radio" name={'disposition-'+s.id} value={choice}
                  checked={selections[s.id]===choice}
                  onChange={()=>setSelections(previous=>({...previous,[s.id]:choice}))}/>
                {choice==='accept'?'Physically accepted':'Physically rejected'}
              </label>)}
            </div>
          </fieldset>}
      </Card>)}
    </div>
    {status==='prepared'&&canReceive&&!submitted&&review.rejected>0&&<label htmlFor="rejection-reason" className="fisher-field">Reason for physical rejection
      <select id="rejection-reason" value={reason} disabled={!editable}
        onChange={event=>setReason(event.target.value)}
        style={{padding:10,width:'100%',maxWidth:420,border:'1px solid var(--fisher-border)',borderRadius:12,minHeight:44}}>
        <option value="">Select controlled reason</option>
        {reasons.map(x=><option key={x} value={x}>{x.replaceAll('_',' ')}</option>)}
      </select>
    </label>}
    {status==='prepared'&&canReceive&&!submitted?
      <>
        {!review.payload&&!ambiguous&&<p>Choose an explicit disposition for every in-transit specimen and a rejection reason if needed.</p>}
        {ambiguous&&<Notice title="Receipt not yet confirmed" tone="warning">Your submitted selections are locked to prevent a different receipt from being signed while the earlier outcome is unknown.</Notice>}
        <button type="button" className="fisher-button fisher-button--primary" style={{marginTop:12}}
          disabled={busy||(!ambiguous&&!review.payload)} onClick={()=>void receive()}>
          {busy?'Recording receipt…':ambiguous?'Retry same receipt':'Confirm laboratory receipt'}
        </button>
      </>:status==='prepared'&&!canReceive?
      <Notice title="View only">Only a currently granted coordinator of this receiving laboratory may record receipt.</Notice>:
      <p role="status">This manifest is already finalized; no new receipt may be submitted.</p>}
    <p role="status" aria-live="polite">{message}</p>
  </section>;
}
