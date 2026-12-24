'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** A short, gentle, decorative movement on entry into view. No control or
 * continuous motion is needed; reduced-motion stays fully still. */
export function FloatingHeroCards({children}:{children:ReactNode}){
  const layer=useRef<HTMLDivElement>(null);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    if(!layer.current||typeof IntersectionObserver==='undefined')return;
    const observer=new IntersectionObserver(([entry])=>{if(entry)setVisible(entry.isIntersecting);},{threshold:.05});
    observer.observe(layer.current);
    return ()=>observer.disconnect();
  },[]);
  return <div ref={layer} className="fisher-floating-layer" data-motion-visible={visible}>{children}</div>;
}
