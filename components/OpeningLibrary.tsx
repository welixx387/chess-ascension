"use client";
import {useState} from "react";
import {Mini} from "./Diagrams";
import {starts} from "@/lib/illustrations";
import Link from "next/link";
import {ArrowRight,Search} from "lucide-react";

type Card={id:number;title:string;side:string;summary:string;free:boolean;count:number;variantCount:number};
const aliases:Record<number,string>={
  93:"alien gambit элиан элиен элиэн алиен алиан",94:"северный датский danish",
  95:"king's gambit",96:"evans",97:"smith morra смита морры морра",
  98:"budapest",99:"бенко benko",79:"венский гамбит vienna",78:"english",80:"scandinavian"
};
const clean=(s:string)=>s.toLowerCase().replaceAll("ё","е").replace(/[-—–]/g," ");
const tabs=["Все","Гамбиты","Бесплатные"] as const;
const forms=new Intl.PluralRules("ru");
function amount(n:number,one:string,few:string,many:string){
  const form=forms.select(n);
  return n+" "+(form==="one"?one:form==="few"?few:many);
}
export default function OpeningLibrary({courses}:{courses:Card[]}){
  const [tab,setTab]=useState<typeof tabs[number]>("Все");
  const [query,setQuery]=useState("");
  const words=clean(query).trim().split(/\s+/);
  const items=courses.filter(c=>{
    const hay=clean(c.title+" "+c.summary+" "+(aliases[c.id]??""));
    return (tab!=="Бесплатные"||c.free)&&(tab!=="Гамбиты"||hay.includes("гамбит"))&&words.every(w=>hay.includes(w));
  });
  return <section className="opening-library" id="openings" aria-labelledby="openings-title">
    <h2 id="openings-title">Курсы по дебютам</h2>
    <p>{amount(courses.length,"курс","курса","курсов")} с интерактивной доской. Элиен-гамбит и Испанская партия открыты бесплатно.</p>
    <div className="book-tools">
      <label className="search"><Search size={17} aria-hidden/><input type="search" aria-label="Поиск дебюта" placeholder="Дебют или гамбит" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div role="group" aria-label="Показать курсы">{tabs.map(t=><button type="button" aria-pressed={tab===t} key={t} onClick={()=>setTab(t)}>{t}</button>)}</div>
    </div>
    {!items.length&&<p role="status">Такого дебюта в этой подборке нет. <button className="plain highlight" onClick={()=>{setTab("Все");setQuery("")}}>Сбросить фильтры</button></p>}
    {(["white","black"] as const).map(side=>{
      const cards=items.filter(c=>c.side===side);
      return cards.length>0&&<section key={side} aria-labelledby={"openings-"+side} className="opening-side">
        <h3 id={"openings-"+side}>{side==="white"?"За белых":"За чёрных"} <small>{cards.length}</small></h3>
        <div className="opening-grid">{cards.map(c=><article className="opening-card" key={c.id} data-featured={c.id===93||undefined}>
          <div className="asc-opening"><Mini line={starts[c.id]} flip={side==="black"}/><div><h4>{c.title}</h4><span>{starts[c.id].split(" ").slice(-3).join(" · ")}</span></div></div>
          <p>{c.summary}</p>
          <small>{amount(c.count,"урок","урока","уроков")} · {amount(c.variantCount,"линия","линии","линий")} на доске</small>
          <Link prefetch={false} href={"/academy/openings/"+c.id}><span>{c.free?"Открыть бесплатно":"Программа · PRO / LIFETIME"}</span><ArrowRight size={16} aria-hidden/></Link>
        </article>)}</div>
      </section>
    })}
  </section>;
}
