"use client";
import {useEffect,useRef,useState} from "react";
import {engine} from "@/lib/engine";
import {analyzeFrames,evaluationText,type MoveReview,type Reading,type ReviewFrame} from "@/lib/review";
import {QualityLabel,QualityTable} from "./MoveQuality";

type Step={fen:string;san:string;move:string};
type Result={source:Step[];scores:(Reading|null)[];moves:MoveReview[]};
export function useLineGrades(steps:Step[]|undefined,cursor:number,jump:(ply:number)=>void,start?:()=>void){
 const worker=useRef<ReturnType<typeof engine>|null>(null);
 const [data,setData]=useState<Result>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const result=data&&data.source===steps?data:undefined;
 const moves=result?.moves??[];
 const at=(ply:number)=>moves.find(m=>m.ply===ply)?.code;
 const current=moves.find(m=>m.ply===cursor);
 useEffect(()=>{
  setBusy(false);setError(false);setData(undefined);
  return ()=>{worker.current?.close();worker.current=null};
 },[steps]);
 async function run(){
  if(!steps||worker.current)return;
  start?.();setBusy(true);setError(false);setData(undefined);
  let sf:ReturnType<typeof engine>|undefined;
  try{
   sf=engine();worker.current=sf;
   const frames:ReviewFrame[]=steps.map(({fen,san,move},i)=>{
    const fields=i?steps[i-1].fen.split(" "):[];
    return {fen,san,uci:move,color:i?(fields[1]==="b"?"b":"w"):null,number:i?Number(fields[5]):0};
   });
   const rows=await analyzeFrames(sf,frames,{depth:13,time:260},(scores,moves)=>{
    if(worker.current===sf)setData({source:steps,scores,moves});
   });
   if(worker.current===sf&&rows.length<steps.length-1)setError(true);
  }catch{if(worker.current===sf||!sf)setError(true)}
  finally{sf?.close();if(worker.current===sf||!sf){worker.current=null;setBusy(false)}}
 }
 const panel=steps&&steps.length>1?<div className="mq-wrap">
  {busy?<><progress aria-label="Расчёт ходов" max={steps.length} value={result?.scores.length??0}/>
    <button className="plain" onClick={()=>{worker.current?.close();worker.current=null;setBusy(false);setData(undefined)}}>Остановить расчёт</button></>:
   (!result||error)&&<button type="button" className="plain asc-check" onClick={run}>{error?"Недостаточно данных. Повторить расчёт":"Оценить ходы в Stockfish →"}</button>}
  {current&&result&&<div className="mq-current"><QualityLabel code={current.code}/><strong>{current.label}</strong>
    <span>{evaluationText(result.scores[cursor-1]!)} → {evaluationText(result.scores[cursor]!)}</span></div>}
  {moves.length>0&&<details open={steps.length>2||undefined}><summary>Качество ходов · обе стороны</summary>
   <QualityTable moves={moves} cursor={cursor} total={steps.length-1} jump={jump}/>
  </details>}
 </div>:null;
 return {at,panel};
}
