'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ConnectionScreen } from './connection-screen';

function subscribe(notify:()=>void){
  window.addEventListener('online',notify);
  window.addEventListener('offline',notify);
  return ()=>{window.removeEventListener('online',notify);window.removeEventListener('offline',notify);};
}
const browserOnline=()=>navigator.onLine;
const serverOnline=()=>true;

/** Keep the current page mounted but hidden during disconnection. Retry only
 * verifies reachability; it never replays a form or clinical transaction. */
export function ConnectionBoundary({children}:{children:React.ReactNode}){
  const online=useSyncExternalStore(subscribe,browserOnline,serverOnline);
  const [hold,setHold]=useState(false);
  const [check,setCheck]=useState<'idle'|'checking'|'failed'>('idle');
  const request=useRef<AbortController|null>(null);
  const content=useRef<HTMLDivElement>(null);
  const previousFocus=useRef<HTMLElement|null>(null);

  const verify=useCallback(async()=>{
    if(request.current)return;
    const controller=new AbortController();
    request.current=controller;
    setHold(true);
    setCheck('checking');
    const timer=setTimeout(()=>controller.abort(),5000);
    try{
      const response=await fetch('/api/connectivity',{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
      if(response.status!==204||!navigator.onLine)throw new Error('Connection not verified');
      if(request.current!==controller)return;
      setCheck('idle');
      setHold(false);
    }catch{
      if(request.current===controller)setCheck('failed');
    }finally{
      clearTimeout(timer);
      if(request.current===controller)request.current=null;
    }
  },[]);

  useEffect(()=>{
    const lost=()=>{
      const focused=document.activeElement;
      if(focused instanceof HTMLElement&&content.current?.contains(focused))previousFocus.current=focused;
      request.current?.abort();request.current=null;
      setHold(true);setCheck('idle');
    };
    const restored=()=>{void verify();};
    window.addEventListener('offline',lost);
    window.addEventListener('online',restored);
    return ()=>{
      window.removeEventListener('offline',lost);
      window.removeEventListener('online',restored);
      request.current?.abort();request.current=null;
    };
  },[verify]);

  const blocked=!online||hold;
  const screen=useRef<HTMLElement>(null);
  useEffect(()=>{
    if(blocked)screen.current?.focus({preventScroll:true});
    else if(previousFocus.current?.isConnected){previousFocus.current.focus({preventScroll:true});previousFocus.current=null;}
  },[blocked]);
  return <>
    <div ref={content} hidden={blocked} inert={blocked}>{children}</div>
    {blocked&&<main className="fisher-connection-main" ref={screen} tabIndex={-1} aria-label="Connection status"><ConnectionScreen kind={online?'service':'offline'} onRetry={()=>void verify()} checking={check==='checking'} failed={check==='failed'}/></main>}
  </>;
}
