import OpeningLibrary from "@/components/OpeningLibrary";
import { ArrowDown } from "lucide-react";
import { Suspense } from "react";
import Academy, { FilteredAcademy } from "@/components/Academy";
import { catalog } from "@/lib/catalog";
import { openingCourses } from "@/lib/openings";
import "./openings.css";

export const metadata = { title: "Программа академии" };

export default function Page() {
  const modules = catalog();
  return <section className="wrap subpage">
    <div className="page-title">
      <div className="kicker">АКАДЕМИЯ</div>
      <h1>Программа обучения</h1>
      <p>{modules.filter(m=>m.lessons.length).length} модулей с теорией, разбором на доске и тестами. Выбери уровень или найди тему.</p>
      <a className="opening-jump" href="#openings">Курсы по дебютам <ArrowDown size={16} aria-hidden/></a>
    </div>
    <Suspense fallback={<Academy modules={modules}/>}>
      <FilteredAcademy modules={modules}/>
    </Suspense>
    <OpeningLibrary courses={openingCourses.map(({chapters,...card})=>({...card,count:chapters.length}))
      .sort((a,b)=>Number(b.id===93)-Number(a.id===93)||Number(b.free)-Number(a.free)||Number(b.id===94)-Number(a.id===94))}/>
  </section>;
}
