'use client';
import { useEffect } from 'react';
const channelName='fisher-patient-session';
export function PatientSignOutSignal(){
  useEffect(()=>{
    if(typeof BroadcastChannel==='undefined')return;
    const channel=new BroadcastChannel(channelName);
    channel.postMessage('signed-out');
    channel.close();
  },[]);
  return null;
}
/** An already-open patient tab must discard rendered records after browser logout. */
export function PatientSessionBoundary({children}:{children:React.ReactNode}){
  useEffect(()=>{
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload();};
    window.addEventListener('pageshow',restore);
    if(typeof BroadcastChannel==='undefined')return ()=>window.removeEventListener('pageshow',restore);
    const channel=new BroadcastChannel(channelName);
    channel.onmessage=event=>{
      if(event.data==='signed-out')window.location.replace('/account');
    };
    return ()=>{channel.close();window.removeEventListener('pageshow',restore);};
  },[]);
  return <>{children}</>;
}
