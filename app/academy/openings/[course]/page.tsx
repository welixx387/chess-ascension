import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Lock } from "lucide-react";
import { session } from "@/lib/supabase";
import { openingCourses,openingData } from "@/lib/openings";
import { lessonId } from "@/lib/catalog";
import additions from "@/content/new-index.json";
import {Mini,Movie} from "@/components/Diagrams";
import {starts,snapshot} from "@/lib/illustrations";
import VariationBook from "@/components/VariationBook";
import "../../openings.css";

export default async function Course({params}:{params:Promise<{course:string}>}) {
  const {course}=await params;
  const item=openingCourses.find(c=>String(c.id)===course);
  if (!item) notFound();
  const custom=additions.some(c=>c.id===item.id);
  const me=await session();
  const unlocked=item.free || Boolean(me && (me.admin || me.plan!=="free"));
  const data=unlocked?openingData(item.id):undefined;
  const lines=data?.variants;
  const progress=me && unlocked ? await me.db.from("lesson_progress").select("lesson_id").eq("user_id",me.user.id).like("lesson_id",course+"-%").not("completed_at","is",null):null;
  const done=new Set(progress?.data?.map(row=>row.lesson_id));
  return <section className="wrap subpage course-outline">
    <Link href="/academy#openings" className="back"><ArrowLeft size={16}/> Все дебюты</Link>
    <div className="page-title">
      <span className="kicker">{item.side==="white"?"За белых":"За чёрных"} · {item.free?"Бесплатно":unlocked?"Доступ открыт":"PRO / LIFETIME"}</span>
      <h1>{item.title}</h1><p>{item.summary}</p>
      <div className="row course-links">
        {unlocked?<a className="button secondary small" href="#variations">Справочник вариантов · {item.variantCount}</a>
          :<><Link href="/pricing" className="button small"><Lock size={16}/> Тарифы</Link><Link className="plain" href="/academy/openings/82">Бесплатно · Испанская партия</Link></>}
      </div>
    </div>
    <Movie line={starts[item.id]} flip={item.side==="black"} start={starts[item.id].split(" ").length} id={item.id===93?"93-01":""}/>
    <h2>Программа курса</h2>
    {progress?.data&&<div className="asc-meter">Освоено {done.size} из {item.chapters.length}<progress value={done.size} max={item.chapters.length}/></div>}
    <ol className="course-steps">
      {item.chapters.map((chapter,i)=>{
        const id=lessonId(item.id,chapter.number);
        const lesson=data?.lessons.find(l=>l.number===chapter.number);
        const contents=<>{lesson&&<Mini {...snapshot(lesson)} flip={item.side==="black"}/>}<span>{String(i+1).padStart(2,"0")}</span><strong>{chapter.label}</strong>{unlocked?<>{done.has(id)&&<small>Освоен</small>}<ArrowUpRight size={17}/></>:<Lock size={15}/>}</>;
        return <li key={id}>{unlocked?<Link href={"/academy/"+id} className="course-step">{contents}</Link>:<div className="course-step">{contents}</div>}</li>;
      })}
    </ol>
    {custom ? <p className="opening-source">У каждого урока две линии. Сравни их на доске и проверь оба продолжения в тесте.</p> : <p className="opening-source">Позиции взяты из <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noreferrer">базы задач Lichess</a>. Варианты защиты проверены в Stockfish 19.</p>}
    {lines?.length ? <VariationBook lines={lines} custom={custom}/> : unlocked && <p>Справочник временно недоступен.</p>}
  </section>;
}
