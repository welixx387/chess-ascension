"use client";
import {useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {defaultPieces} from "react-chessboard";
import {describe,guideFrames,type GuideFrame} from "@/lib/position-guide";
import {uci,fromFen,playUci} from "@/lib/chess";
export function Symbols(){
 const uid="asc";
 return <svg width="0" height="0" className="asc-defs" aria-hidden="true"><defs>
    <pattern id={uid+"tiles"} width="2" height="2" patternUnits="userSpaceOnUse">
      <rect width="2" height="2" fill="#dadada"/><path d="M1 0h1v1H1zM0 1h1v1H0z" fill="#828282"/>
    </pattern>
    {Object.entries(defaultPieces).map(([name,Piece])=><symbol id={uid+name} key={name} viewBox="0 0 45 45"><Piece/></symbol>)}
  </defs></svg>;
}
const moveColor="#fff",attackColor="#111";
function point(s:string,flip:boolean){
 const x=s.charCodeAt(0)-97,y=8-Number(s[1]);
 return [flip?7-x:x,flip?7-y:y];
}
export function Ray({a,b,flip,danger=false}:{a:string;b:string;flip:boolean;danger?:boolean}){
 const [x,y]=point(a,flip),[u,v]=point(b,flip);
 const distance=Math.hypot(u-x,v-y);
 const end=distance-.26;
 const width=Math.min(.29,distance*.24);
 const stroke=danger?attackColor:moveColor,edge=danger?moveColor:attackColor;
 const dash=danger?".115 .115":undefined;
 const shaft="M"+(danger ? .24 : 0)+" 0 H"+(end-width+.05);
 return <g transform={"translate("+(x+.5)+" "+(y+.5)+") rotate("+Math.atan2(v-y,u-x)*180/Math.PI+")"}>
   <path d={shaft} fill="none" stroke={edge} strokeDasharray={dash} strokeWidth={danger ? .145:.165} strokeLinecap="round"/>
   <path d={shaft} fill="none" stroke={stroke} strokeDasharray={dash} strokeWidth={danger ? .09:.10} strokeLinecap="round"/>
   <path d={"M"+end+" 0 l-"+width+" -.18 v.36 Z"} stroke={edge} strokeWidth=".055" strokeLinejoin="round" fill={stroke}/>
 </g>
}
export function Marks({f,flip}:{f:GuideFrame;flip:boolean}){
 if(!f.move)return null;
 const [x,y]=point(f.to,flip);
 return <>
  <rect x={x+.04} y={y+.04} rx=".09" width=".92" height=".92" stroke={attackColor} fill="none" strokeWidth=".125"/>
  <rect x={x+.04} y={y+.04} rx=".09" width=".92" height=".92" stroke={moveColor} fill="#ffffff40" strokeWidth=".065"/>
  <Ray a={f.from} b={f.to} flip={flip}/>
  {f.pin&&<Ray a={f.pin.front} b={f.pin.behind} flip={flip} danger/>}
  {f.targets.map(t=><Ray key={t.square} a={f.to} b={t.square} flip={flip} danger/>)}
  {[...new Set([...f.targets.map(t=>t.square),...(f.checked?[f.checked]:[]),...(f.pin?[f.pin.behind]:[])])].map(s=>{
    const [u,v]=point(s,flip);
    return <g key={s} fill="none">
      <circle cx={u+.5} cy={v+.5} r=".44" stroke={moveColor} strokeWidth=".12"/>
      <circle cx={u+.5} cy={v+.5} r=".44" stroke={attackColor} strokeWidth=".075"/>
    </g>;
  })}
 </>;
}
export function Diagram({f,flip,uid="asc",bad=false,animate=false}:{f:GuideFrame;flip:boolean;uid?:string;bad?:boolean;animate?:boolean}){
 return <svg viewBox="0 0 8 8" aria-hidden="true" className="asc-svg">
  <rect width="8" height="8" fill={"url(#"+uid+"tiles)"}/>
  {f.pieces.map(p=>{
    const [x,y]=point(p.square,flip);
    const [ox,oy]=animate&&p.square===f.to?point(f.from,flip):[x,y];
    return <use key={p.square+(p.square===f.to?f.from:"")} href={"#"+uid+p.color+p.type.toUpperCase()} x={x} y={y} width="1" height="1" style={ox!==x||oy!==y?{"--dx":(ox-x)+"px","--dy":(oy-y)+"px"} as React.CSSProperties:undefined} className={ox!==x||oy!==y?"asc-shift":undefined}/>;
  })}
  {bad?<Ray a={f.from} b={f.to} flip={flip} danger/>:<Marks f={f} flip={flip}/>}
 </svg>;
}

const observers=new Map<Element,()=>void>();
let shared:IntersectionObserver|undefined;
export function Near({children}:{children:ReactNode}){
 const ref=useRef<HTMLSpanElement>(null);
 const [visible,set]=useState(false);
 useEffect(()=>{
   if(!window.IntersectionObserver){set(true);return}
   shared??=new IntersectionObserver(entries=>{
     for(const e of entries)if(e.isIntersecting)observers.get(e.target)?.();
   },{rootMargin:"180px"});
   const element=ref.current!;
   function remove(){observers.delete(element);shared?.unobserve(element)}
   observers.set(element,()=>{set(true);remove()});
   shared.observe(element);
   return remove;
 },[]);
 return <span className="asc-near" ref={ref}>{visible&&children}</span>
}

function Still({fen,line,flip}:{fen:string;line:string;flip:boolean}){
 const f=useMemo(()=>{
   const g=fromFen(fen);
   let last;
   for(const san of line.trim().split(/\s+/).filter(Boolean))last=g.move(san,{strict:true});
   const frame={fen:g.fen(),san:last?.san??"",move:last?uci(last):""};
   return {...frame,...describe(frame,0,"")};
 },[fen,line]);
 return <span role="img" aria-label={f.title+". "+f.text}><Diagram f={f} flip={flip}/></span>
}
export function Mini({fen="start",line,flip=false}:{fen?:string;line:string;flip?:boolean}){
 return <Near><Still fen={fen} line={line} flip={flip}/></Near>
}
export function playLine(fen:string,moves:string[]){
 const g=fromFen(fen);
 const result:string[]=[];
 for(const m of moves){
   try{result.push((/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)?playUci(g,m):g.move(m)).san)}
   catch{break}
 }
 return guideFrames(fen,result.join(" "),"");
}

export function Compare({fen,left,right,flip=false,labels=["Сыграно","Stockfish"],bad=false}:{
 fen:string;left:string[];right:string[];flip?:boolean;labels?:string[];bad?:boolean
}){
 const a=useMemo(()=>playLine(fen,left),[fen,left.join(" ")]);
 const b=useMemo(()=>playLine(fen,right),[fen,right.join(" ")]);
 const [step,set]=useState(1);
 const max=Math.max(a.length,b.length)-1;
 if(!a[1]||!b[1])return null;
 return <div className="asc-compare">
  {[a,b].map((line,i)=>{
    const f=line[Math.min(step,line.length-1)];
    return <div key={i}>
      <strong data-bad={!i&&bad}>{labels[i]} · {f.san||"Старт"}</strong>
      <Diagram f={f} flip={flip} bad={!!f.move&&!i&&bad&&step===1}/>
      <small>{f.title} · {f.text}</small>
    </div>
  })}
  <div className="asc-nav">
    <button disabled={!step} onClick={()=>set(step-1)}>← Назад</button>
    <span>{step} / {max}</span>
    <button disabled={step>=max} onClick={()=>set(step+1)}>Дальше →</button>
  </div>
 </div>
}

export function Movie({fen="start",line,flip=false,auto=false,id="",start=1}:{fen?:string;line:string;flip?:boolean;auto?:boolean;id?:string;start?:number}){
 const frames=useMemo(()=>guideFrames(fen,line,id),[fen,line,id]);
 const end=frames.length-1;
 const [i,set]=useState(Math.min(start,end));
 const [run,play]=useState(false);
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!auto||matchMedia("(prefers-reduced-motion: reduce)").matches||!window.IntersectionObserver)return;
  const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){play(true);observer.disconnect()}});
  observer.observe(ref.current!);return ()=>observer.disconnect();
 },[auto]);
 useEffect(()=>{
   if(!run)return;
   if(i>=end){play(false);return}
   const timer=setTimeout(()=>set(i+1),1850);return ()=>clearTimeout(timer);
 },[run,i,end]);
 const f=frames[i]??frames[0];
 return <div className="asc-movie" ref={ref}>
   <Diagram f={f} flip={flip} animate={run}/>
   <div><strong>{f.san?f.san+" · ":""} {f.title}</strong><p>{f.text}</p>
   <div className="asc-nav">
     <button aria-label="На ход назад" disabled={!i} onClick={()=>{play(false);set(i-1)}}>←</button>
     <button onClick={()=>{if(i===end)set(0);play(!run)}}>{run?"Пауза":i===end?"Сначала":"Смотреть"}</button>
     <button aria-label="На ход вперёд" disabled={i>=end} onClick={()=>{play(false);set(i+1)}}>→</button>
   </div>
   <input type="range" min={0} max={end} aria-label="Ход примера" value={i} onChange={e=>{play(false);set(+e.target.value)}}/>
   </div>
 </div>
}

export function SkillBars({rows}:{rows:{skill:string;correct:boolean}[]}){
 return <div className="asc-skills">{[...new Set(rows.map(r=>r.skill))].map(skill=>{
  const items=rows.filter(r=>r.skill===skill),count=items.filter(r=>r.correct).length;
  return <div key={skill}>{skill}<progress aria-label={skill} value={count} max={items.length}/>{count} / {items.length}</div>
 })}</div>
}
