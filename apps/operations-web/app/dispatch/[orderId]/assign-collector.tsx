'use client';
import type {FormEvent} from 'react';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';

interface Shift {shiftId:string;staffId:string;zone:string;start:string;end:string;plannedCount:number|null}
function lagos(raw:string){const d=new Date(raw);return Number.isFinite(d.getTime())?d.toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'}):'Unavailable';}
export function AssignCollector({orderId,shifts}:{orderId:string;shifts:Shift[]}){
  const [selected,setSelected]=useState('');
  const [labels,setLabels]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const pending=useRef(false);
  const router=useRouter();
  const shift=shifts.find(item=>item.shiftId===selected);
  const missingPlan=shift?.plannedCount===0;
  const labelList=labels.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  const validLabels=labelList.length>=1&&labelList.length<=30&&new Set(labelList).size===labelList.length&&
    labelList.every(label=>/^syn-[A-Za-z0-9._-]{1,96}$/.test(label));
  const canSubmit=Boolean(shift&&shift.plannedCount!==null&&(!missingPlan||(validLabels&&confirmed)));
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(pending.current||!canSubmit||!shift)return;
    pending.current=true;setBusy(true);setMessage('');
    try{
      const result=await fetch('/api/phase3/ops/assignments',{
        method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({orderId,staffId:shift.staffId,shiftId:shift.shiftId,
          ...(missingPlan?{specimenLabels:labelList}:{})})
      });
      if(!result.ok){
        setMessage(result.status===409?'Assignment or labels changed. Refresh the available shifts and review the plan.':
          'Assignment was rejected. Check access, payment and staff availability.');
        router.refresh();return;
      }
      setMessage('Collector assignment accepted.');
      setLabels('');setConfirmed(false);router.push('/dispatch');router.refresh();
    }catch{setMessage('Dispatch service unreachable. Check the queue before retrying.');}
    finally{pending.current=false;setBusy(false);}
  }
  return <form className="fisher-card fisher-workflow-form" onSubmit={event=>void submit(event)}>
    <h2>Eligible collector shifts</h2>
    {!shifts.length?<p role="status">No available collector shift currently matches this booking.</p>:
      <>
        <label htmlFor="eligible-shift">Collector shift</label>
        <select id="eligible-shift" required disabled={busy} value={selected}
          onChange={event=>{setSelected(event.target.value);setConfirmed(false);setMessage('');}}>
          <option value="">Select a shift</option>
          {shifts.map(item=><option key={item.shiftId} value={item.shiftId}>
            {item.zone} · Staff {item.staffId.slice(0,8)}
          </option>)}
        </select>
        {shift&&<div className="fisher-workflow-review">
          <h3>Assignment details</h3>
          <p><strong>Shift:</strong> {lagos(shift.start)} – {lagos(shift.end)} (Lagos time)</p>
          <p><strong>Specimen plan:</strong> {shift.plannedCount===null?'Unavailable':shift.plannedCount===0?'Required before dispatch':shift.plannedCount+' planned labels'}</p>
          {missingPlan&&<>
            <label htmlFor="specimen-labels">Approved synthetic kit label IDs (one per line)</label>
            <textarea id="specimen-labels" rows={4} maxLength={3000} disabled={busy} value={labels}
              onChange={event=>{setLabels(event.target.value);setConfirmed(false);}} placeholder="syn-kit-001"/>
            <p>Enter only the unique labels already prepared for this controlled test. The system does not decide specimen quantities or collection requirements.</p>
            <p role="status">{labelList.length} {labelList.length===1?'label':'labels'} entered. {labels&&!validLabels?'Use distinct IDs beginning with syn-. Maximum 30.':''}</p>
            <label className="fisher-workflow-check"><input type="checkbox" checked={confirmed} disabled={busy||!validLabels}
              onChange={e=>setConfirmed(e.target.checked)}/> I verified these IDs against the approved synthetic kit.</label>
          </>}
        </div>}
        <button type="submit" className="fisher-button fisher-button--primary" disabled={busy||!canSubmit}>
          {busy?'Assigning…':'Confirm collector assignment'}
        </button>
      </>}
    {message&&<p role="status" aria-live="polite">{message}</p>}
    <p>Payment, eligibility, label uniqueness and capacity are checked again before the assignment is recorded.</p>
  </form>;
}
