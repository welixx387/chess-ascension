"use client";
import {useEffect,useState} from "react";
import {Board} from "./Board";
const square=()=>"abcdefgh"[Math.floor(Math.random()*8)]+(1+Math.floor(Math.random()*8));
export default function Coordinates(){
 const [mistakes,mark]=useState<Record<string,number>>({});
 const [active,setActive]=useState(false),[target,setTarget]=useState(""),[end,setEnd]=useState(0),[time,setTime]=useState(30);
 const [hits,setHits]=useState(0),[attempts,setAttempts]=useState(0),[flipped,setFlip]=useState(false),[note,setNote]=useState("");
 useEffect(()=>{if(!active)return;const tick=setInterval(()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));setTime(left);if(!left)setActive(false);},125);return()=>clearInterval(tick);},[active,end]);
 return <div className="workbench"><div className="coordinates"><Board fen="8/8/8/8/8/8/4k3/K7 w - - 0 1" flipped={flipped} onSquare={active?s=>{
  if(Date.now()>=end)return;
  setAttempts(a=>a+1);
  if(s===target){setHits(x=>x+1);setNote("Верно");let next=square();while(next===s)next=square();setTarget(next);}
  else {mark(m=>({...m,[target]:(m[target]||0)+1}));setNote("Выбрано "+s+". Найди "+target+".");}
 }:undefined}/></div><div className="panel sidebar-panel"><span className="kicker">ОРИЕНТАЦИЯ НА ДОСКЕ</span><h2>{active?target:"Тренажёр координат"}</h2><p>За 30 секунд найди как можно больше полей.</p><p>{time} с · {hits} верно из {attempts}</p><progress aria-label="Осталось секунд" max={30} value={time}/>
 {!active&&attempts>0&&<div className="asc-coords">
 <strong>{Object.keys(mistakes).length?"Поля для повторения":"Все поля найдены без ошибок"}</strong>
 {!!Object.keys(mistakes).length&&<div>{Array.from({length:64},(_,i)=>{
 const j=flipped?63-i:i,s="abcdefgh"[j%8]+(8-Math.floor(j/8));
 return <span key={s} data-missed={!!mistakes[s]} title={s+" · ошибок "+(mistakes[s]??0)}>{mistakes[s]?s:""}</span>
 })}</div>}</div>}
 <p aria-live="polite">{note}</p><div className="row"><button className="button" disabled={active} onClick={()=>{mark({});setTime(30);setEnd(Date.now()+30000);setTarget(square());setHits(0);setAttempts(0);setActive(true);setNote("");}}>Начать</button><button className="button secondary" disabled={active} onClick={()=>setFlip(x=>!x)}>{flipped?"Вид за белых":"Вид за чёрных"}</button></div></div></div>;
}
