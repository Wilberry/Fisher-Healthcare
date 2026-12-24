'use client';
import { useEffect } from 'react';
const channelName='fisher-patient-session';
// Share the document's channel between the sign-out signal and its boundary.
// BroadcastChannel intentionally does not deliver a message to its sender:
// other tabs must clear immediately, but the signing-out tab must not redirect
// itself again and interrupt its next navigation.
let sessionChannel:BroadcastChannel|null=null;
function getSessionChannel(){
  if(typeof BroadcastChannel==='undefined')return null;
  return sessionChannel??=new BroadcastChannel(channelName);
}
export function PatientSignOutSignal(){
  useEffect(()=>{
    getSessionChannel()?.postMessage('signed-out');
  },[]);
  return null;
}
/** An already-open patient tab must discard rendered records after browser logout. */
export function PatientSessionBoundary({children}:{children:React.ReactNode}){
  useEffect(()=>{
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload();};
    window.addEventListener('pageshow',restore);
    const channel=getSessionChannel();
    const signedOut=(event:MessageEvent)=>{
      if(event.data==='signed-out')window.location.replace('/account');
    };
    channel?.addEventListener('message',signedOut);
    return ()=>{
      window.removeEventListener('pageshow',restore);
      channel?.removeEventListener('message',signedOut);
      if(channel&&sessionChannel===channel){channel.close();sessionChannel=null;}
    };
  },[]);
  return <>{children}</>;
}
