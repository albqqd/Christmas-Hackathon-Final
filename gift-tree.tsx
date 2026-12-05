'use client';
import { useId } from 'react';
import { Gift, Check } from 'lucide-react';
import { ShinyButton } from './shiny-button';
import { t } from '@/lib/i18n';
const colors=['#af4546','#366d76','#d09a48','#7f598d','#52805c','#b86b40'];
const slots=[[67,244],[178,244],[104,258],[216,259],[38,260],[147,252],[80,275],[190,277],[123,281],[234,280],[16,278],[159,287]];
type Props={bought:number;total:number;ready:boolean;busy?:boolean;onToggle?:(value:boolean)=>void};
export function GiftTree({bought,total,ready,busy,onToggle}:Props){
 const label=useId();const count=Math.min(Math.max(0,bought),slots.length);
 return <section className="gift-tree" aria-labelledby={label}>
  <div className="tree-heading"><div><h3 id={label}>{t('Подарки под ёлкой')}</h3></div><strong aria-live="polite">{bought} / {total}</strong></div>
  <div className="tree-stage">
   <svg viewBox="0 0 280 310" role="img" aria-label={t('Под ёлкой {n} из {total} подарков',{n:bought,total})} shapeRendering="crispEdges">
    <rect width="280" height="310" fill="#2c2529"/><rect x="8" y="8" width="264" height="294" fill="#48302e"/>
    {Array.from({length:12},(_,i)=><path key={i} d={`M8 ${i*22+8}H272`} stroke="#352326" strokeWidth="2"/>)}
    <rect x="184" y="20" width="68" height="96" fill="#201e27"/><rect x="190" y="26" width="56" height="84" fill="#193953"/><path d="M190 96l17-13 16 10 23-19v36h-56z" fill="#b4c8dc"/><rect x="228" y="32" width="12" height="12" fill="#f6e4ae"/><path d="M218 26v84M190 68h56" stroke="#4e3530" strokeWidth="5"/>
    <path d="M8 233h264v69H8z" fill="#694438"/><path d="M8 250h264M8 276h264M8 295h264M68 250l-20 52M210 250l22 52" stroke="#4e332e" strokeWidth="2"/>
    <ellipse cx="140" cy="267" rx="115" ry="30" fill="#8f3e3f"/><ellipse cx="140" cy="267" rx="107" ry="24" fill="none" stroke="#c79260" strokeWidth="3"/>
    <path d="M129 218h22v45h-22z" fill="#85513c"/><path d="M140 35l-38 53h18l-50 49h24l-52 53h29l-39 47h216l-39-47h29l-52-53h24l-50-49h18z" fill="#163f3a"/>
    <path d="M140 35l-25 46h20l-43 48h28l-49 51h29l-36 46h80V35z" fill="#326752"/><path d="M141 52l29 42h-18l45 49h-29l49 51h-28l32 34h-76z" fill="#245548"/>
    <path d="M140 13v12h-13v8h9v13h8V33h9v-8h-13z" fill="#f4c86c"/>
    {[ [119,80],[151,88],[107,121],[162,131],[80,174],[130,166],[186,179],[101,213],[161,211],[208,219],[64,224] ].map(([x,y],i)=><g key={i}><rect x={x} y={y} width="7" height="7" fill={colors[i%colors.length]}/><rect className="tree-light" x={x+1} y={y+1} width="3" height="3" fill="#ffe4a0" style={{animationDelay:`${i*.31}s`}}/></g>)}
    <path d="M111 94l48 14m-70 36l96 22m-122 28l151 30" stroke="#d1a25b" strokeWidth="3" strokeDasharray="5 3" fill="none"/>
    {slots.slice(0,count).map(([x,y],i)=>{const w=25+(i%3)*5,h=20+(i%2)*6;return <g key={i} className="tree-present" style={{transformBox:'fill-box',transformOrigin:'center bottom'}}><rect x={x} y={y-h} width={w} height={h} fill={colors[i%colors.length]}/><rect x={x-2} y={y-h} width={w+4} height="5" fill={colors[i%colors.length]}/><path d={`M${x+w/2-2} ${y-h}h4v${h}h-4z M${x} ${y-h+8}h${w}v3h-${w}z`} fill="#f2d58b"/><path d={`M${x+w/2} ${y-h}l-7-6h5l2 4 2-4h5z`} fill="#f2d58b"/><path d={`M${x} ${y-3}h${w}v3h-${w}z`} fill="#302323" opacity=".25"/></g>})}
   </svg>
   {bought>slots.length&&<span className="extra-gifts">{t('+{n} подарков',{n:bought-slots.length})}</span>}
  </div>
  <div className="tree-footer"><p>{bought===0?t('Пока под ёлкой пусто.'):bought===total?t('Все подарки готовы!'):t('С каждым готовым подарком ёлка становится праздничнее.')} {t('Имена дарителей не раскрываются.')}</p>
  {onToggle&&<ShinyButton type="button" disabled={busy} aria-pressed={ready} onClick={()=>onToggle(!ready)}>{ready?<><Check size={18}/> {t('Подарок под ёлкой · отменить')}</>:<><Gift size={18}/> {t('Готов — положить подарок')}</>}</ShinyButton>}</div>
 </section>;
}
