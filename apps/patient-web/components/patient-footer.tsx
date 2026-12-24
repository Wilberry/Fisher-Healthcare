'use client';

import Link from 'next/link';
import { BrandMark } from '@fisher/ui';
import { useEffect, useRef } from 'react';

const groups = [
  {title:'Explore', links:[
    {href:'/', label:'Home'},
    {href:'/#how-it-works', label:'How it works'},
    {href:'/#services', label:'Our services'},
    {href:'/tests', label:'Tests & pricing'},
  ]},
  {title:'Patient resources', links:[
    {href:'/book', label:'Plan a collection'},
    {href:'/#safety', label:'Safety & care'},
    {href:'/policies/booking', label:'Booking policy'},
    {href:'/account', label:'My account'},
  ]},
  {title:'Contact & support', links:[
    {href:'/support', label:'Customer care'},
    {href:'/forgot-password', label:'Reset password'},
  ]},
] as const;

/** The real brand paths draw only when the mark enters view. The static logo
 * is always present without JS, with reduced motion, or if observation fails. */
export function PatientFooter(){
  const mark=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const node=mark.current;
    if(!node||typeof IntersectionObserver==='undefined')return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let observer:IntersectionObserver|undefined;
    function configure(){
      observer?.disconnect();
      node?.removeAttribute('data-drawing');
      if(motion.matches||!node)return;
      observer=new IntersectionObserver(entries=>{
        for(const entry of entries){
          // Hysteresis prevents repeated restarts at the viewport boundary.
          if(!entry.isIntersecting)node.removeAttribute('data-drawing');
          else if(entry.intersectionRatio>=.4)node.setAttribute('data-drawing','true');
        }
      },{threshold:[0,.4]});
      observer.observe(node);
    }
    configure();
    motion.addEventListener('change',configure);
    return()=>{observer?.disconnect();motion.removeEventListener('change',configure);node.removeAttribute('data-drawing');};
  },[]);
  return <footer className="fisher-footer fisher-patient-footer">
    <div className="fisher-container fisher-patient-footer-inner">
      <div className="fisher-patient-footer-grid">
        <div className="fisher-footer-identity">
          <Link href="/" prefetch={false} className="fisher-footer-brand" aria-label="Fisher Clinical Care home">
            <span className="fisher-footer-draw" ref={mark} aria-hidden="true"><BrandMark/></span>
            <span className="fisher-footer-wordmark"><strong>Fisher</strong><small>Clinical Care</small></span>
          </Link>
          <p>Professional sample collection, coordinated laboratory testing and private access to your results.</p>
          <span className="fisher-footer-location"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>Lagos, Nigeria</span>
        </div>
        <nav className="fisher-footer-directory" aria-label="Footer navigation">
          {groups.map(group=><div className="fisher-footer-group" key={group.title}>
            <h2>{group.title}</h2>
            <ul>{group.links.map(link=><li key={link.href}><Link href={link.href} prefetch={false}>{link.label}</Link></li>)}</ul>
          </div>)}
        </nav>
      </div>
      <div className="fisher-footer-bottom">
        <small>© {new Date().getFullYear()} Fisher Clinical Care. All rights reserved.</small>
        <a href="#main-content" className="fisher-footer-top">Back to top <span aria-hidden="true">↑</span></a>
      </div>
    </div>
  </footer>;
}
