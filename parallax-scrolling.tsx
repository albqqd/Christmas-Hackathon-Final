'use client';
import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from '@studio-freight/lenis';

type Props = { children: React.ReactNode; compact?: boolean };
export function ParallaxComponent({children,compact=false}: Props) {
 const parallaxRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   const root=parallaxRef.current;
   if(!root) return;
   gsap.registerPlugin(ScrollTrigger);
   const mm=gsap.matchMedia();
   mm.add('(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)',()=>{
     const trigger=root.querySelector('[data-parallax-layers]');
     if(!trigger) return;
     const tl=gsap.timeline({scrollTrigger:{trigger,start:'top top',end:'bottom top',scrub:true}});
     [{layer:'1',yPercent:28},{layer:'2',yPercent:20},{layer:'3',yPercent:12},{layer:'4',yPercent:5}].forEach((l,i)=>tl.to(trigger.querySelectorAll(`[data-parallax-layer="${l.layer}"]`),{yPercent:l.yPercent,ease:'none'},i===0?0:'<'));
     const lenis=new Lenis({smoothWheel:true});
     lenis.on('scroll',ScrollTrigger.update);
     const tick=(time:number)=>lenis.raf(time*1000);
     gsap.ticker.add(tick);
     return ()=>{gsap.ticker.remove(tick);lenis.destroy();tl.scrollTrigger?.kill();tl.kill();};
   });
   return ()=>mm.revert();
 },[]);
 return <section className={`holiday-hero ${compact?'holiday-compact':''}`} ref={parallaxRef}>
   <div data-parallax-layers className="holiday-layers">
     <img data-parallax-layer="1" className="holiday-cabin" src="/holiday/cabin.webp" alt="Заснеженный дом Санты с тёплым светом в окнах" fetchPriority="high"/>
     <div data-parallax-layer="2" className="holiday-snow" aria-hidden="true"/>
     <div data-parallax-layer="3" className="holiday-veil" aria-hidden="true"/>
     <div data-parallax-layer="4" className="holiday-lights" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:`${4+i*7}%`,animationDelay:`${i%4*.65}s`}}/>)}</div>
   </div>
   <div className="holiday-copy">{children}</div>
 </section>;
}
