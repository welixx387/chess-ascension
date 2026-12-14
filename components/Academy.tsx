"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { BookOpen, Lock, ChevronDown, Search } from "lucide-react";
import { LEVELS } from "@/lib/levels";
import type {Module} from "@/lib/types";
export function FilteredAcademy({modules}:{modules:Module[]}) {
  const values = useSearchParams().getAll("level");
  const index = values.length === 1 && /^\d+$/.test(values[0]) ? Number(values[0]) : -1;
  const level = index < LEVELS.length ? index : -1;
  return <Academy key={level} modules={modules} initialLevel={level}/>;
}

export default function Academy({modules,initialLevel=-1}:{modules:Module[];initialLevel?:number}) {
  const [level,setLevel]=useState(initialLevel);
  const [q,setQ]=useState("");
  const query=q.trim().toLowerCase();
  const visible=modules.filter(m=>(level<0||m.level===level)&&(!query||m.title.toLowerCase().includes(query)||m.lessons.some(l=>l.title.toLowerCase().includes(query))));
  return <>
    <div className="catalog-tools"><label className="search"><Search size={17}/><input aria-label="Поиск по программе" placeholder="Найди тему или урок" value={q} onChange={e=>setQ(e.target.value)}/></label>
      <select aria-label="Уровень" value={level} onChange={e=>setLevel(+e.target.value)}><option value="-1">Все уровни</option>{LEVELS.map(([name,range],i)=><option value={i} key={name}>{name} · {range}</option>)}</select>
    </div>
    <div className="modules">
      {visible.map(m=><details key={m.id} open={m.id===1||undefined} className="module">
        <summary><span className="module-no">{String(m.id).padStart(2,"0")}</span><span><strong>{m.title}</strong><small>{LEVELS[m.level][0]} · {m.lessons.length?m.lessons.length+" уроков":"в учебном плане"}</small></span><ChevronDown size={18}/></summary>
        {m.lessons.length?<div className="module-lessons">{m.lessons.filter(l=>!query||m.title.toLowerCase().includes(query)||l.title.toLowerCase().includes(query)).map(l=>
          <Link prefetch={false} key={l.id} href={"/academy/"+l.id}>{l.free?<BookOpen size={16}/>:<Lock size={15}/>}<span>{l.title}</span><small>{l.free?"Бесплатно":"PRO / LIFETIME"}</small></Link>)}</div>:<p className="muted module-note">Материал для этого модуля ещё готовится.</p>}
      </details>)}
      {!visible.length&&<p className="muted">По запросу ничего не найдено.</p>}
    </div>
  </>;
}
