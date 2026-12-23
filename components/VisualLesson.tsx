"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {useLineGrades} from "./LineGrades";
import {QualityIcon} from "./MoveQuality";
import {LineCheck} from "./LineCheck";
import {Diagram,Marks,Compare} from "./Diagrams";
import {ArrowRight,ChevronLeft,ChevronRight,Eye,EyeOff,Pause,Play,Repeat2,RotateCcw,BookOpen,TriangleAlert,Target} from "lucide-react";
import {Board} from "./Board";
import {fromFen,playUci,side} from "@/lib/chess";
import {guideFrames,landmarks,type GuideFrame} from "@/lib/position-guide";
import type {Lesson} from "@/lib/types";
import "./visual-lesson.css";

function notation(frames:GuideFrame[],i:number){
 if(i===0)return "Старт";
 const parts=frames[i-1].fen.split(" ");
 return parts[5]+(parts[1]==="b"?"…":". ")+frames[i].san;
}
type Props={lesson:Omit<Lesson,"quiz">;id:string;active:boolean;exam:()=>void};
export default function VisualLesson({lesson,id,active,exam}:Props){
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
 const [attempt,record]=useState("");
 const [variation,setVariation]=useState<string>();
 const [training,setTraining]=useState(false);
 const [solo,playSide]=useState<"w"|"b"|null>(null);
 const [firstTry,tally]=useState(0);
 const [wrong,setWrong]=useState(false);
 const f=frames[at]??frames[0];
 function jump(i:number){
   setPlaying(false);setVariation(undefined);record("");setAt(Math.min(end,Math.max(0,i)));setWrong(false);setTraining(false);playSide(null);tally(0);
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
 const autoReply=!!solo&&at<end&&f.fen.split(" ")[1]!==solo;
 const startColor=frames[base].fen.split(" ")[1];
 const required=Math.floor((end-base+Number(solo===startColor))/2);
 const passed=Math.floor((at-base+Number(solo===startColor))/2);
 function practise(color:"w"|"b"|null){
   jump(base);setTraining(true);playSide(color);if(color)setFlip(color==="b");focusBoard();
 }
 useEffect(()=>{
   if(!active||!autoReply)return;
   const timer=setTimeout(()=>setAt(at+1),650);
   return ()=>clearTimeout(timer);
 },[active,at,autoReply,branch]);
 function tryMove(move:string){
   if(training){
     if(autoReply||at===end)return false;
     if(move!==frames[at+1]?.move){setWrong(true);return false;}
     if(solo&&!wrong)tally(n=>n+1);
     setAt(at+1);setWrong(false);return true;
   }
   try{
     const game=fromFen(variation||f.fen);playUci(game,move);
     setPlaying(false);
     if(!variation&&move===frames[at+1]?.move)setAt(at+1);
     else {if(!variation)record(move);setVariation(game.fen())}
     return true;
   }catch{return false;}
 }
 const show=marks&&!training&&!variation;
 const done=training&&at===end;
 const grades=useLineGrades(!training&&!variation?frames:undefined,at,i=>{jump(i);focusBoard()},()=>setPlaying(false));
 const turns=side(variation||f.fen);
 return <div className="visual-lesson">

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
    <Board flat quality={grades.at(at)} fen={variation||f.fen} flipped={flip} marked={variation?undefined:f.move} onMove={autoReply||done?undefined:tryMove}/>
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
    {variation?<><h2>Проверь свой вариант</h2><button className="plain highlight" onClick={()=>jump(at)}>Вернуться к примеру</button></>:
    training?<><h2>{done?"Линия пройдена":autoReply?"Ответ соперника":turns+" ходят"}</h2>
      <p>{done?"Ты воспроизвёл продолжение из урока.":autoReply?"Соперник играет по выбранной линии.":wrong?"В разборе был другой ход. Попробуй ещё раз." :solo?"Вспомни ход из урока. Соперник ответит сам.":"Повтори продолжение за обе стороны без подсказок."}</p>
      {solo&&<div className="vl-solo-score">Свои ходы · {passed} / {required} · С первой попытки {firstTry}
        <progress value={passed} max={required} aria-label="Ходы по памяти"/></div>}
      <button className="plain highlight" onClick={()=>jump(at)}>{done?"К разбору":"Показать разбор"}</button></>:
    <><h2>{f.title}</h2><p>{f.text}</p>
      {show&&f.move&&<div className="vl-legend">
        <span><i/>{f.from} → {f.to}</span>
        {!!f.targets.length&&<span><i/>Под ударом {f.targets.map(t=>t.square).join(", ")}</span>}
      </div>}
    </>}
   </div>
   {!training&&<>
    {variation&&attempt&&<LineCheck key={attempt+f.fen} fen={f.fen} move={attempt} flip={flip} label="Первый ход"/>}
    <div className="vl-head"><h3>Ключевые позиции</h3><button className="vl-origin" onClick={()=>{jump(base);focusBoard()}}>К исходной</button></div>
    <div className="vl-stops">{stops.map(i=><button type="button" key={i} aria-pressed={i===at&&!variation} onClick={()=>{jump(i);focusBoard()}} aria-label={"Позиция "+notation(frames,i)}>
      <Diagram f={frames[i]} flip={flip}/><b>{notation(frames,i)}</b>
    </button>)}</div>
    <div className="move-list vl-moves" aria-label="Ходы примера">{frames.slice(1).map((_,i)=>
     <button key={i} aria-pressed={at===i+1} className={at===i+1?"selected":""} onClick={()=>{jump(i+1);focusBoard()}}>{notation(frames,i+1)} {grades.at(i+1)&&<QualityIcon code={grades.at(i+1)!}/>}</button>)}</div>
    {grades.panel}
   </>}
   {!training&&end>base&&<div className="vl-solo">
    <span>Сыграть по памяти</span>
    {(["w","b"] as const).filter(color=>color===startColor||end-base>1).map(color=>
      <button key={color} onClick={()=>practise(color)}><i/>{color==="w"?"За белых":"За чёрных"}</button>)}
   </div>}
   <div className="vl-actions">
    {!!end&&<button className="button secondary small" onClick={()=>practise(solo)}><Target size={17}/>{training?"Заново":"Повторить на доске"}</button>}
    <button className="button small" onClick={()=>{setPlaying(false);exam()}}>Перейти к тесту <ArrowRight size={16}/></button>
   </div>
   <div className="vl-reading">
    <details><summary><BookOpen size={17}/>Теория урока</summary>
     <p><strong>{lesson.need}</strong></p>
     {lesson.theory.map((p,i)=><p key={i}>{p}</p>)}
     {lesson.ply===undefined&&<p>{lesson.note}</p>}
    </details>
    {!training&&<details><summary>Развилки и проверка хода</summary>
      {lesson.branches?.map((other,i)=><Fork key={i} main={lesson.line} other={other} index={i} fen={lesson.fen} flip={flip} choose={()=>{select(i+1);focusBoard()}}/>)}
      {!!at&&<LineCheck key={line+at} fen={frames[at-1].fen} move={f.move} flip={flip} label={f.san}/>}
      <p>Чтобы сравнить свой ход с выбором движка, сделай его на доске.</p>
    </details>}
    <details><summary><TriangleAlert size={17}/>Типичная ошибка</summary><p>{lesson.mistake}</p></details>
    <details><summary><Target size={17}/>Самостоятельная практика</summary><p>{lesson.drill}</p></details>
    {lesson.source&&(lesson.url?<a className="highlight" href={lesson.url} target="_blank" rel="noreferrer">{lesson.source}</a>:<p>{lesson.source}</p>)}
   </div>
  </div>
 </div>;
}

function Fork({main,other,index,fen,flip,choose}:{main:string;other:string;index:number;fen:string;flip:boolean;choose:()=>void}){
 const fork=useMemo(()=>{
   const a=main.trim().split(/\s+/),b=other.trim().split(/\s+/);
   let i=0;while(i<a.length&&a[i]===b[i])i++;
   if(!a[i]||!b[i])return null;
   const g=fromFen(fen);
   for(const m of a.slice(0,i))g.move(m);
   return {fen:g.fen(),a:a.slice(i,i+6),b:b.slice(i,i+6)};
 },[main,other,fen]);
 if(!fork)return null;
 return <div><button className="plain highlight" onClick={choose}>Перейти к развилке {index+1} →</button>
 <Compare fen={fork.fen} left={fork.a} right={fork.b} labels={["Основная","Вариант "+(index+1)]} flip={flip}/></div>
}
