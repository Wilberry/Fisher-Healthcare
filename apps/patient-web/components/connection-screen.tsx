'use client';

import { useId } from 'react';
import Link from 'next/link';
import { BrandMark } from '@fisher/ui';

type Problem = 'offline' | 'service' | 'unexpected';
type Props = {
  kind: Problem;
  compact?: boolean;
  title?: string;
  description?: string;
  retryHref?: string;
  onRetry?: () => void;
  checking?: boolean;
  failed?: boolean;
};

const copy: Record<Problem, {title:string; description:string; label:string}> = {
  offline: {title:"You're offline",description:'Check your internet connection, then try again. You can return to this page when you’re connected.',label:'Connection lost'},
  service: {title:'Connection interrupted',description:'We could not reach Fisher Clinical Care right now. Please try again shortly.',label:'Connection unavailable'},
  unexpected: {title:'We couldn’t load this page',description:'Something interrupted the page. Try again, or return to the homepage.',label:'Page unavailable'}
};

export function ConnectionScreen({kind,compact=false,title,description,retryHref,onRetry,checking=false,failed=false}:Props){
  const id=useId();
  const message=copy[kind];
  const Heading=compact?'h2':'h1';
  return <section className={compact?'fisher-connection fisher-connection--compact':'fisher-connection'} aria-labelledby={id}>
    <div className="fisher-connection-card">
      {!compact&&<div className="fisher-connection-brand"><BrandMark/><span><strong>Fisher</strong><small>Clinical Care</small></span></div>}
      <div className="fisher-connection-art" aria-hidden="true">
        <span className="fisher-connection-orbit fisher-connection-orbit--outer"/><span className="fisher-connection-orbit fisher-connection-orbit--inner"/>
        <svg viewBox="0 0 80 80" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 30a42 42 0 0 1 54 0M22 42a29 29 0 0 1 36 0M32 54a13 13 0 0 1 16 0" stroke="#0a8d80" strokeWidth="4.5" strokeDasharray="1" pathLength="1" className="fisher-connection-wave"/>
          <circle cx="40" cy="65" r="3.8" fill="#211953"/>
          <path d="m15 13 51 54" stroke="white" strokeWidth="10"/>
          <path d="m15 13 51 54" stroke="#211953" strokeWidth="4.5"/>
        </svg>
      </div>
      <p className="fisher-connection-eyebrow"><span/>{message.label}</p>
      <Heading id={id}>{title??message.title}</Heading>
      <p className="fisher-connection-description">{description??message.description}</p>
      <div className="fisher-connection-actions">
        {retryHref?<a href={retryHref} className="fisher-button fisher-button--primary">Try again</a>:<button type="button" className="fisher-button fisher-button--primary" onClick={onRetry} disabled={checking} aria-busy={checking}>
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 1-2.1-5.4L20 8M20 3v5h-5"/></svg>{checking?'Checking connection…':'Try again'}
        </button>}
        {kind!=='offline'&&<Link className="fisher-button fisher-button--secondary" href="/">Back to home</Link>}
      </div>
      {(checking||failed)&&<p className="fisher-connection-feedback" role="status">{checking?'Checking your connection.':'Still unable to connect. Please try again when you’re ready.'}</p>}
    </div>
  </section>;
}
