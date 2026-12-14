"use client";
import {useEffect,useId,useMemo,useRef,useState} from "react";
import {defaultPieces} from "react-chessboard";
import {ArrowRight,ChevronLeft,ChevronRight,Eye,EyeOff,Pause,Play,Repeat2,RotateCcw,BookOpen,TriangleAlert,Target} from "lucide-react";
import {Board} from "./Board";
import {fromFen,playUci,side} from "@/lib/chess";
import {guideFrames,landmarks,type GuideFrame} from "@/lib/position-guide";
import type {Lesson} from "@/lib/types";
import "./visual-lesson.css";

const moveColor="#08775f",attackColor="#c53630";
function point(s:string,flip:boolean){
 const x=s.charCodeAt(0)-97,y=8-Number(s[1]);
 return [flip?7-x:x,flip?7-y:y];
}
function Ray({a,b,flip,danger=false}:{a:string;b:string;flip:boolean;danger?:boolean}){
 const [x,y]=point(a,flip),[u,v]=point(b,flip);
 const distance=Math.hypot(u-x,v-y);
 const end=distance-.26;
 const width=Math.min(.29,distance*.24);
 return <g transform={"translate("+(x+.5)+" "+(y+.5)+") rotate("+Math.atan2(v-y,u-x)*180/Math.PI+")"}>
   <path d={"M"+(danger ? .24 : 0)+" 0 H"+(end-width+.05)} fill="none" stroke={danger?attackColor:moveColor}
     strokeDasharray={danger?".105 .075":undefined} strokeWidth={danger ? .085 : .11} strokeLinecap="round"/>
   <path d={"M"+end+" 0 l-"+width+" -.18 v.36 Z"} fill={danger?attackColor:moveColor}/>
 </g>
}
function Marks({f,flip}:{f:GuideFrame;flip:boolean}){
 if(!f.move)return null;
 const [x,y]=point(f.to,flip);
 return <>
  <rect x={x+.04} y={y+.04} rx=".09" width=".92" height=".92" stroke={moveColor} fill="#28dfa633" strokeWidth=".065"/>
  <Ray a={f.from} b={f.to} flip={flip}/>
  {f.targets.map(t=><Ray key={t.square} a={f.to} b={t.square} flip={flip} danger/>)}
  {[...new Set([...f.targets.map(t=>t.square),...(f.checked?[f.checked]:[])])].map(s=>{
    const [u,v]=point(s,flip);
    return <circle key={s} cx={u+.5} cy={v+.5} r=".44" stroke={attackColor} strokeWidth=".07" fill="#ff292016"/>;
  })}
 </>;
}
function Diagram({f,flip,uid}:{f:GuideFrame;flip:boolean;uid:string}){
 return <svg viewBox="0 0 8 8" aria-hidden="true" className="vl-diagram">
  <rect width="8" height="8" fill={"url(#"+uid+"tiles)"}/>
  {f.pieces.map(p=>{
    const [x,y]=point(p.square,flip);
    return <use key={p.square} href={"#"+uid+p.color+p.type.toUpperCase()} x={x} y={y} width="1" height="1"/>;
  })}
  <Marks f={f} flip={flip}/>
 </svg>;
}
function notation(frames:GuideFrame[],i:number){
 if(i===0)return "Старт";
 const parts=frames[i-1].fen.split(" ");
 return parts[5]+(parts[1]==="b"?"…":". ")+frames[i].san;
}
type Props={lesson:Omit<Lesson,"quiz">;id:string;active:boolean;exam:()=>void};
export default function VisualLesson({lesson,id,active,exam}:Props){
 const uid="vl"+useId().replace(/[^a-z0-9]/gi,"");
 const stage=useRef<HTMLDivElement>(null);
 function focusBoard(){
   if(window.matchMedia("(max-width:850px)").matches)
     stage.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 }
 const [branch,setBranch]=useState(0);
 const line=branch?lesson.branches![branch-1]:lesson.line;
 const frames=useMemo(()=>guideFrames(lesson.fen,line,id),[lesson.fen,line,id]);
 const end=frames.length-1,base=Math.min(lesson.ply??0,Math.max(0,end-1));
 const stops=useMemo(()=>landmarks(frames,base),[frames,base]);
 const [at,setAt]=useState(Math.min(base+1,end));
 const [flip,setFlip]=useState(false);
 const [playing,setPlaying]=useState(false);
 const [marks,setMarks]=useState(true);
 const [variation,setVariation]=useState<string>();
 const [training,setTraining]=useState(false);
 const [wrong,setWrong]=useState(false);
 const f=frames[at]??frames[0];
 function jump(i:number){
   setPlaying(false);setVariation(undefined);setAt(Math.min(end,Math.max(0,i)));setWrong(false);setTraining(false);
 }
 function select(i:number){
   const next=i?lesson.branches![i-1]:lesson.line;
   const moves=next.trim().split(/\s+/),main=lesson.line.trim().split(/\s+/);
   let fork=0;
   while(fork<moves.length&&moves[fork]===main[fork])fork++;
   setBranch(i);jump(0);setAt(i?Math.min(fork+1,moves.length):Math.min((lesson.ply??0)+1,moves.length));
 }
 useEffect(()=>{
   if(!playing)return;
   if(!active||at>=end){setPlaying(false);return;}
   const timer=setTimeout(()=>setAt(at+1),1800);
   return ()=>clearTimeout(timer);
 },[at,playing,end,active]);
 function play(){
   if(playing){setPlaying(false);return;}
   jump(at>=end?base:at);setPlaying(true);
 }
 function tryMove(move:string){
   if(training){
     if(move!==frames[at+1]?.move){setWrong(true);return false;}
     setAt(at+1);setWrong(false);return true;
   }
   try{
     const game=fromFen(variation||f.fen);playUci(game,move);
     setPlaying(false);
     if(!variation&&move===frames[at+1]?.move)setAt(at+1);
     else setVariation(game.fen());
     return true;
   }catch{return false;}
 }
 const show=marks&&!training&&!variation;
 const done=training&&at===end;
 const turns=side(variation||f.fen);
 return <div className="visual-lesson">
  <svg width="0" height="0" className="vl-defs" aria-hidden="true"><defs>
    <pattern id={uid+"tiles"} width="2" height="2" patternUnits="userSpaceOnUse">
      <rect width="2" height="2" fill="#dadad9"/><path d="M1 0h1v1H1zM0 1h1v1H0z" fill="#828282"/>
    </pattern>
    {Object.entries(defaultPieces).map(([name,Piece])=><symbol id={uid+name} key={name} viewBox="0 0 45 45"><Piece/></symbol>)}
  </defs></svg>
  <div ref={stage} className="vl-stage">
   <div className="vl-head">
    {lesson.branches?.length?<select value={branch} aria-label="Линия" onChange={e=>select(Number(e.target.value))}>
     <option value="0">Основная линия</option>
     {lesson.branches.map((_,i)=><option value={i+1} key={i}>Вариант {i+1}</option>)}
    </select>:<strong>Разбор на доске</strong>}
    <button className="vl-hints" type="button" onClick={()=>setMarks(!marks)} disabled={!!variation||training} aria-pressed={show}>
      {show?<Eye size={16}/>:<EyeOff size={16}/>} Стрелки
    </button>
   </div>
   <div className="vl-board">
    <Board flat fen={variation||f.fen} flipped={flip} marked={variation?undefined:f.move} onMove={tryMove}/>
    {show&&<svg className="vl-layer" aria-hidden="true" viewBox="0 0 8 8"><Marks f={f} flip={flip}/></svg>}
   </div>
   <div className="vl-controls">
    <button title="К началу позиции" onClick={()=>jump(0)}><RotateCcw size={17}/></button>
    <button title="Предыдущий ход" disabled={at===0} onClick={()=>jump(at-1)}><ChevronLeft size={22}/></button>
    <button title={playing?"Пауза":"Воспроизвести линию"} className="vl-play" disabled={!end} onClick={play}>{playing?<Pause size={17} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}</button>
    <button title="Следующий ход" disabled={at>=end} onClick={()=>jump(at+1)}><ChevronRight size={22}/></button>
    <button title="Перевернуть доску" onClick={()=>setFlip(!flip)}><Repeat2 size={18}/></button>
   </div>
   <div className="vl-scrub"><input aria-label="Позиция в линии" type="range" min="0" max={end} value={at} onChange={e=>jump(+e.target.value)}/><span>{at} / {end}</span></div>
  </div>
  <div className="vl-story">
   <div className="vl-caption" aria-live="polite">
    <div className="vl-line"><span className="vl-san">{variation?"Своя линия":notation(frames,at)}</span>
      <span className="vl-side" data-dark={turns==="Чёрные"}>{turns}</span>
    </div>
    {variation?<><h2>Проверь свой вариант</h2><button className="plain gold" onClick={()=>jump(at)}>Вернуться к примеру</button></>:
    training?<><h2>{done?"Линия пройдена":turns+" ходят"}</h2>
      <p>{done?"Все ходы совпали с примером.":wrong?"В разборе был другой ход. Попробуй ещё раз.":"Повтори продолжение за обе стороны без подсказок."}</p>
      <button className="plain gold" onClick={()=>jump(at)}>{done?"К разбору":"Показать разбор"}</button></>:
    <><h2>{f.title}</h2><p>{f.text}</p>
      {show&&f.move&&<div className="vl-legend">
        <span><i/>{f.from} → {f.to}</span>
        {!!f.targets.length&&<span><i/>Под ударом {f.targets.map(t=>t.square).join(", ")}</span>}
      </div>}
    </>}
   </div>
   {!training&&<>
    <div className="vl-head"><h3>Ключевые позиции</h3><button className="vl-origin" onClick={()=>{jump(base);focusBoard()}}>К исходной</button></div>
    <div className="vl-stops">{stops.map(i=><button type="button" key={i} aria-pressed={i===at&&!variation} onClick={()=>{jump(i);focusBoard()}} aria-label={"Позиция "+notation(frames,i)}>
      <Diagram f={frames[i]} flip={flip} uid={uid}/><b>{notation(frames,i)}</b>
    </button>)}</div>
    <div className="move-list vl-moves" aria-label="Ходы примера">{frames.slice(1).map((_,i)=>
     <button key={i} aria-pressed={at===i+1} className={at===i+1?"selected":""} onClick={()=>{jump(i+1);focusBoard()}}>{notation(frames,i+1)}</button>)}</div>
   </>}
   <div className="vl-actions">
    {!!end&&<button className="button secondary small" onClick={()=>{jump(base);setTraining(true);focusBoard()}}><Target size={17}/>{training?"Заново":"Повторить на доске"}</button>}
    <button className="button small" onClick={()=>{setPlaying(false);exam()}}>Перейти к тесту <ArrowRight size={16}/></button>
   </div>
   <div className="vl-reading">
    <details><summary><BookOpen size={17}/>Теория урока</summary>
     <p><strong>{lesson.need}</strong></p>
     {lesson.theory.map((p,i)=><p key={i}>{p}</p>)}
     {lesson.ply===undefined&&<p>{lesson.note}</p>}
    </details>
    <details><summary><TriangleAlert size={17}/>Типичная ошибка</summary><p>{lesson.mistake}</p></details>
    <details><summary><Target size={17}/>Самостоятельная практика</summary><p>{lesson.drill}</p></details>
    {lesson.source&&(lesson.url?<a className="gold" href={lesson.url} target="_blank" rel="noreferrer">{lesson.source}</a>:<p>{lesson.source}</p>)}
   </div>
  </div>
 </div>;
}
