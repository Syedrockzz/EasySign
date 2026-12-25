'use client';
import { useRef } from 'react';
import type { SigningField } from '@/lib/signing-types';

export function MovableField({field:f,onChange,label,onSelect}:{field:SigningField;onChange:(f:SigningField)=>void;label?:React.ReactNode;onSelect?:()=>void}) {
  const drag=useRef<{x:number;y:number;field:SigningField;resize:boolean;w:number;h:number}|null>(null);
  function start(e:React.PointerEvent<HTMLDivElement>,resize:boolean) {
    e.preventDefault();e.stopPropagation();onSelect?.();
    const rect=e.currentTarget.closest('.pdf-sheet')?.getBoundingClientRect();if(!rect)return;
    drag.current={x:e.clientX,y:e.clientY,field:f,resize,w:rect.width,h:rect.height};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e:React.PointerEvent<HTMLDivElement>) {
    const d=drag.current;if(!d)return;
    const dx=(e.clientX-d.x)/d.w,dy=(e.clientY-d.y)/d.h,b=d.field;
    if(d.resize)onChange({...b,width:Math.max(.01,Math.min(1-b.x,b.width+dx)),height:Math.max(.01,Math.min(1-b.y,b.height+dy))});
    else onChange({...b,x:Math.max(0,Math.min(1-b.width,b.x+dx)),y:Math.max(0,Math.min(1-b.height,b.y+dy))});
  }
  const stop=()=>{drag.current=null;};
  return <div className="placed-field movable-field" style={{left:f.x*100+'%',top:f.y*100+'%',width:f.width*100+'%',height:f.height*100+'%'}}
    onPointerDown={e=>start(e,false)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onClick={e=>e.stopPropagation()}>
    {label??f.kind}<div className="field-resize" title="Resize field" onPointerDown={e=>start(e,true)} onPointerMove={e=>{e.stopPropagation();move(e);}} onPointerUp={stop} onPointerCancel={stop}/>
  </div>;
}
