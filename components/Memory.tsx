"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import {ArrowUpRight,Clock3,Brain,Scan,Swords,Repeat2} from "lucide-react";
import {lineFrom,fromFen} from "@/lib/chess";
import {Mini} from "./Diagrams";

const positions=[
 "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7",
 "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3",
 "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nf3 Be7 Bc4 O-O",
 "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3",
 "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7",
 "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3"
];
export const memoryBoards=positions.map(line=>lineFrom("start",line).at(-1)!.fen);
const drills=[
 {label:"Кони",types:"n",time:5},
 {label:"Кони и слоны",types:"nb",time:7},
 {label:"Все фигуры, кроме пешек и короля",types:"nbrq",time:10}
];
type Phase="off"|"look"|"recall"|"result";
export default function Memory(){
 const [phase,set]=useState<Phase>("off"),[index,pick]=useState(0),[black,side]=useState(false),[flip,turn]=useState(false);
 const [level,choose]=useState(0),[seconds,tick]=useState(5);
 const [marks,mark]=useState<string[]>([]);
 const stage=useRef<HTMLDivElement>(null);
 const drill=drills[level];
 const pieces=useMemo(()=>fromFen(memoryBoards[index]).board().flat(),[index]);
 const cells=flip?pieces.slice().reverse():pieces;
 const targets:string[]=pieces.filter(p=>p&&p.color===(black?"b":"w")&&drill.types.includes(p.type)).map(p=>p!.square);
 const score=marks.filter(s=>targets.includes(s)).length;
 function start(){
  const next=(index+1+Math.floor(Math.random()*(positions.length-1)))%positions.length;
  pick(next);side(Math.random()<.5);tick(drill.time);mark([]);set("look");
  requestAnimationFrame(()=>stage.current?.scrollIntoView({block:"start",behavior:"instant"}));
 }
 useEffect(()=>{
  if(phase!=="look")return;
  const timer=setTimeout(()=>{if(seconds<=1)set("recall");else tick(seconds-1)},1000);
  return ()=>clearTimeout(timer);
 },[seconds,phase]);
 return <section className="arena-extra" ref={stage}>
  <h2>Ещё способы тренироваться</h2>
  <div className="memory-launch">
    <div><span className="arena-label"><Brain size={16}/> Зрительная память</span>
      <h3>Где стояли фигуры?</h3>
      <p>Посмотри на позицию несколько секунд. Когда фигуры исчезнут, отметь поля по памяти.</p>
      {phase==="off"&&<><label>Что запоминать<select value={level} onChange={e=>choose(+e.target.value)}>{drills.map((d,i)=><option key={i} value={i}>{d.label} · {d.time} с</option>)}</select></label>
       <button className="button secondary" onClick={start}>Тренировать память</button></>}
    </div>
    {phase==="off"?<div className="memory-tease" aria-hidden="true"><Mini line={positions[0]}/><Mini line={positions[1]}/></div>:
     <div className="memory-game">
      <div className="memory-prompt"><strong>{black?"Чёрные":"Белые"} · {drill.label.toLowerCase()}</strong>
       <button className="arena-icon" title="Перевернуть доску" disabled={phase!=="result"} onClick={()=>turn(!flip)}><Repeat2 size={16}/></button>
      </div>
      <div className="memory-grid">
       {cells.map((p,i)=>{
        const j=flip?63-i:i,s="abcdefgh"[j%8]+(8-Math.floor(j/8));
        const active=marks.includes(s),correct=targets.includes(s);
        return <button key={s} disabled={phase!=="recall"} aria-label={phase==="result"&&(active||correct)?s+" · "+(correct?active?"верно":"пропущено":"ошибка"):s} aria-pressed={active}
         data-mark={phase==="result"?correct?active?"hit":"missed":active?"wrong":"":active?"picked":""}
         onClick={()=>mark(active?marks.filter(x=>x!==s):marks.length<targets.length?[...marks,s]:marks)}>
         {phase!=="recall"&&p&&<svg viewBox="0 0 45 45" aria-hidden="true"><use href={"#asc"+p.color+p.type.toUpperCase()}/></svg>}
         {phase==="recall"&&active&&<i/>}
        </button>
       })}
      </div>
      <div className="memory-footer">
       {phase==="look"?<strong><Clock3 size={16}/> Запоминай · {seconds} с</strong>:phase==="recall"?
        <button className="button small" onClick={()=>set("result")} disabled={marks.length!==targets.length}>Проверить · {marks.length} / {targets.length}</button>:
        <><strong role="status">Найдено {score} из {targets.length}</strong><button className="button small" onClick={start}>Ещё раз</button></>}
       <button className="plain" onClick={()=>set("off")}>Закрыть</button>
      </div>
      {phase==="result"&&score<targets.length&&<p>Галочка отмечает верный ответ, крестик — ошибку. Пропущенные фигуры обведены пунктиром.</p>}
     </div>}
  </div>
  <div className="arena-links">
    <Link href="/coordinates"><Scan/><span><b>Координаты</b>Сколько полей найдёшь за 30 секунд?</span><ArrowUpRight/></Link>
    <Link href="/play"><Swords/><span><b>Сыграть с движком</b>Партия, подсказки и разбор ошибок</span><ArrowUpRight/></Link>
  </div>
 </section>
}
