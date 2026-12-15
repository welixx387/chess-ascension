"use client";
import {useEffect,useRef,useState} from "react";
import {QualityLabel} from "./MoveQuality";
import {classify,qualityByCode} from "@/lib/move-quality";
import {engine} from "@/lib/engine";
import {fromFen,playUci} from "@/lib/chess";
import {reading,terminalReading,evaluationText,type Reading} from "@/lib/review";
import {Compare} from "./Diagrams";

export function LineCheck({fen,move,flip=false,label="Твой ход"}:{fen:string;move:string;flip?:boolean;label?:string}){
 const [state,set]=useState<{before:Reading;after:Reading}|string>();
 const current=useRef<ReturnType<typeof engine>|null>(null);
 useEffect(()=>()=>{current.current?.close();current.current=null},[]);
 async function check(){
  if(current.current)return;
  set("Считаем ответ…");
  let sf:ReturnType<typeof engine>|undefined;
  try{
   sf=engine();current.current=sf;
   const g=fromFen(fen);
   playUci(g,move);
   const evaluate=async(position:string)=>{
    const end=terminalReading(position);if(end)return end;
    const [line,alternative]=(await sf!.go(position,2,15,1350)).lines;
    if(!line?.pv.length||line.depth<8)throw Error();
    return reading(line,position,alternative);
   };
   const before=await evaluate(fen),after=await evaluate(g.fen());
   if(current.current===sf)set({before,after});
  }catch{if(current.current===sf)set("Недостаточно данных. Повторить расчёт")}
  finally{sf?.close();if(current.current===sf)current.current=null}
 }
 if(!state||typeof state==="string")return <button className="plain asc-check" disabled={state==="Считаем ответ…"} onClick={check}>{state||"Проверить ход в Stockfish →"}</button>;
 const {before,after}=state;
 const {code,loss}=classify(fen,move,before,after);
 return <div className="asc-check">
  <QualityLabel code={code}/>
  <p>{qualityByCode[code].hint}</p>
  <p>Оценка за белых · {evaluationText(before)} → {evaluationText(after)}. Глубина {before.depth}{after.depth?" / "+after.depth:""}.</p>
  <Compare fen={fen} left={[move,...after.pv.slice(0,5)]} right={before.pv.slice(0,6)} flip={flip} bad={loss>=.65} labels={[label,"Stockfish"]}/>
 </div>
}
