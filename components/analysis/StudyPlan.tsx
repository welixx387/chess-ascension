"use client";
import {useMemo} from "react";
import Link from "next/link";
import {ArrowUpRight,BookOpen} from "lucide-react";
import {gameFromPgn} from "@/lib/chess";
import {Mini} from "../Diagrams";
import {recommendations} from "@/lib/recommendations";
import {opponentOf,type PublicGame} from "@/lib/platforms";
import "./study-plan.css";

function Evidence({game,count,review}:{game:PublicGame;count:number;review:()=>void}){
 const frame=useMemo(()=>{
   try{
    const moves=gameFromPgn(game.pgn).history({verbose:true});
    return moves[Math.min(count,moves.length)-1];
   }catch{return null}
 },[game,count]);
 if(!frame)return null;
 return <button className="asc-evidence" onClick={review}>
  <Mini fen={frame.before} line={frame.san} flip={game.userSide==="black"}/>
  <span>Из партии с {opponentOf(game)}<br/><strong>{frame.before.split(" ")[5]}{frame.color==="w"?". ":"…"}{frame.san} ↗</strong></span>
 </button>
}
export default function StudyPlan({games,onReview}:{games:PublicGame[];onReview:(g:PublicGame)=>void}){
  const plan=useMemo(()=>recommendations(games),[games]);
  const hasCourse=plan.items.some(x=>x.sequence);
  return <section className="study-plan studio-pane" aria-label="Рекомендации по партиям">
    <div className="study-heading"><BookOpen size={20} aria-hidden/><h3>Что изучить дальше</h3></div>
    <p className="study-caption">Разобрано дебютов в партиях — {plan.count} из {games.length}. Выборка зависит от контроля времени.</p>
    {!hasCourse&&<p className="study-caption">{plan.count<3?
      "Для выбора дебюта нужны хотя бы три партии одним цветом с доступными ходами.":
      "Пока нет повторяющейся линии для уверенного выбора курса. Нужны три партии одним цветом и хотя бы два совпадения с одной линией."}</p>}
    {!!plan.items.length&&<div className="study-cards">
      {plan.items.map(item=><article key={item.href}>
        <div className="study-meta"><span>{item.label}</span><span>{item.free?"Бесплатно":"PRO / LIFETIME"}</span></div>
        <h4><Link prefetch={false} href={item.href}>{item.title} <ArrowUpRight size={16} aria-hidden/></Link></h4>
        <Evidence game={item.example} count={item.sequence?.split(" ").length??(item.href.endsWith("17-01")?24:item.href.endsWith("10-01")?16:8)} review={()=>onReview(item.example)}/>
        {item.sequence&&<div className="study-line">{item.sequence}</div>}
        <p>{item.text}</p>
        <div className="study-actions">
          <Link className="button small secondary" prefetch={false} href={item.href}>{item.sequence?"К программе":"Открыть урок"}</Link>
          <button type="button" className="plain" onClick={()=>onReview(item.example)}>Партия с {opponentOf(item.example)}</button>
        </div>
      </article>)}
    </div>}
    {plan.items.length>0&&<p className="study-caption">Подбор по ходам и результатам. Причину поражения проверь в разборе конкретной партии.</p>}
    {!hasCourse&&<Link className="plain highlight" href="/academy#openings">Посмотреть все дебюты →</Link>}
  </section>;
}
