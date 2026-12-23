import OpeningLibrary from "@/components/OpeningLibrary";
import { ArrowDown } from "lucide-react";
import { Suspense } from "react";
import Academy, { FilteredAcademy } from "@/components/Academy";
import {session} from "@/lib/supabase";
import {illustration,snapshot} from "@/lib/illustrations";
import { catalog,getLesson } from "@/lib/catalog";
import { openingCourses } from "@/lib/openings";
import "./openings.css";

export const metadata = { title: "Программа академии" };

export default async function Page() {
  const me=await session();
  const result=me?await me.db.from("lesson_progress").select("lesson_id").eq("user_id",me.user.id).not("completed_at","is",null):null;
  const done=new Set(result?.data?.map(x=>x.lesson_id));
  const modules=catalog().map(m=>({...m,lessons:m.lessons.map((l,i)=>{
    const unlocked=l.free||Boolean(me&&(me.admin||me.plan!=="free"));
    const lesson=unlocked?getLesson(l.id)?.lesson:null;
    return {...l,preview:lesson?snapshot(lesson):illustration(m.id,i),done:result?.data?done.has(l.id):undefined,unlocked};
  })}));
  return <section className="wrap subpage">
    <div className="page-title">
      <div className="kicker">АКАДЕМИЯ</div>
      <h1>Программа обучения</h1>
      <p>{modules.reduce((sum,m)=>sum+m.lessons.length,0)} уроков в {modules.filter(m=>m.lessons.length).length} главах. В каждой главе есть теория, разборы на доске и тесты. Выбери уровень или найди тему.</p>
      <a className="opening-jump" href="#openings">Курсы по дебютам <ArrowDown size={16} aria-hidden/></a>
    </div>
    <Suspense fallback={<Academy modules={modules}/>}>
      <FilteredAcademy modules={modules}/>
    </Suspense>
    <OpeningLibrary courses={openingCourses.map(({chapters,...card})=>({...card,count:chapters.length}))
      .sort((a,b)=>Number(b.id===93)-Number(a.id===93)||Number(b.free)-Number(a.free)||Number(b.id===94)-Number(a.id===94))}/>
  </section>;
}
