'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Card,Notice} from '@fisher/ui';
export function CourierAcknowledge({id,specimenIds}:{
  id:string;specimenIds:string[]
}){
  const [confirmed,setConfirmed]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [ambiguous,setAmbiguous]=useState(false),[submitted,setSubmitted]=useState(false);
  const key=useRef<string|null>(null);
  const router=useRouter();
  async function send(){
    if(specimenIds.length===0||specimenIds.some(id=>!confirmed.includes(id))||busy||submitted)return;
    if(!key.current)key.current=crypto.randomUUID();
    setBusy(true);setMessage('');
    try{
      const result=await fetch('/api/phase3/field/handoff-offers/'+id+'/ack',{
        method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({receiptKey:key.current})
      });
      if(!result.ok){
        if(result.status>=500){
          setAmbiguous(true);
          setMessage('Handoff outcome unknown. Retry the same acknowledgment or refresh to verify the status.');
          return;
        }
        key.current=null;setAmbiguous(false);setConfirmed([]);
        setMessage(result.status===409?'Handoff or specimen state changed. Review before resubmitting.':
          'Acknowledgment denied. Confirm your assigned courier identity and MFA.');
        router.refresh();return;
      }
      key.current=null;setSubmitted(true);setAmbiguous(false);
      setMessage('Courier receipt accepted; custody updated atomically.');
      router.refresh();
    }catch{
      setAmbiguous(true);
      setMessage('The response is unknown; retry this acknowledgment with the same receipt key.');
    }finally{setBusy(false);}
  }
  return <Card aria-label="Courier acknowledgment">
    <p>Check each specimen identifier against the label on the physically received package.</p>
    <p role="status">{confirmed.length} of {specimenIds.length} physically confirmed</p>
    <div style={{display:'grid',gap:8}}>{specimenIds.map(specimenId=><div key={specimenId} style={{minWidth:0}}>
      <label style={{display:'flex',alignItems:'center',gap:10,minHeight:44,overflowWrap:'anywhere'}}>
        <input type="checkbox" checked={confirmed.includes(specimenId)} disabled={busy||ambiguous||submitted}
          onChange={event=>setConfirmed(current=>event.target.checked ?
            [...current,specimenId] : current.filter(item=>item!==specimenId))}/>
        <span>Physically received specimen {specimenId}</span>
      </label>
    </div>)}</div>
    {ambiguous&&<Notice title="Acknowledgment pending" tone="warning">The submitted checks are locked until this receipt is confirmed.</Notice>}
    <div style={{marginTop:10}}>
      <button type="button" className="fisher-button fisher-button--primary"
        disabled={!specimenIds.length||specimenIds.some(id=>!confirmed.includes(id))||busy||submitted} onClick={()=>void send()}>
        {busy?'Recording acknowledgment…':submitted?'Receipt recorded':ambiguous?'Retry same acknowledgment':'Acknowledge as receiving courier'}
      </button>
    </div>
    <p role="status" aria-live="polite">{message}</p>
  </Card>;
}
