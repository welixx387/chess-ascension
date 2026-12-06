import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import Academy from "@/components/Academy";
import { catalog } from "@/lib/catalog";
import { LEVELS } from "@/lib/levels";
import { openingCourses } from "@/lib/openings";
import "./openings.css";

export const metadata = { title: "Программа академии" };

export default async function Page({ searchParams }: { searchParams: Promise<{ level?: string | string[] }> }) {
  const { level } = await searchParams;
  const index = typeof level === "string" && /^\d+$/.test(level) ? Number(level) : -1;
  const initialLevel = index >= 0 && index < LEVELS.length ? index : -1;

  return <section className="wrap subpage">
    <div className="page-title">
      <div className="kicker">АКАДЕМИЯ</div>
      <h1>Программа обучения</h1>
      <p>Выбери уровень или найди урок по теме.</p>
      <a className="opening-jump" href="#openings">Курсы по дебютам <ArrowDown size={16} aria-hidden/></a>
    </div>
    <Academy key={initialLevel} modules={catalog()} initialLevel={initialLevel}/>
    <section className="opening-library" id="openings" aria-labelledby="openings-title">
      <h2 id="openings-title">Курсы по дебютам</h2>
      <p>{openingCourses.length} курсов. В каждом есть основы, ловушки с защитой и справочник вариантов. Испанская партия открыта бесплатно.</p>
      {(["white", "black"] as const).map(side => <section key={side} aria-labelledby={"openings-"+side} className="opening-side">
        <h3 id={"openings-"+side}>{side === "white" ? "За белых" : "За чёрных"}</h3>
        <div className="opening-grid">
          {openingCourses.filter(course => course.side === side).map(course => <article className="opening-card" key={course.id}>
            <h4>{course.title}</h4>
            <p>{course.summary}</p>
            <small>{course.chapters.length} урока · Линии на доске — {course.variantCount}</small>
            <Link href={"/academy/openings/"+course.id}><span>{course.free ? "Открыть бесплатно" : "Программа · PRO / LIFETIME"}</span><ArrowRight size={16} aria-hidden/></Link>
          </article>)}
        </div>
      </section>)}
    </section>
  </section>;
}
