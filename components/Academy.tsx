"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { BookOpen, Lock, ChevronDown, Search } from "lucide-react";
import { LEVELS } from "@/lib/levels";
import type {Module as Base} from "@/lib/types";
import {Mini} from "./Diagrams";
type Module=Omit<Base,"lessons">&{lessons:(Base["lessons"][number]&{preview?:{fen:string;line:string};done?:boolean;unlocked?:boolean})[]};
export function FilteredAcademy({modules}:{modules:Module[]}) {
  const values = useSearchParams().getAll("level");
  const index = values.length === 1 && /^\d+$/.test(values[0]) ? Number(values[0]) : -1;
  const level = index < LEVELS.length ? index : -1;
  return <Academy key={level} modules={modules} initialLevel={level}/>;
}

const normalize=(value:string)=>value.toLowerCase().replaceAll("ё","е").replace(/[-–—]/g," ");
const plural=new Intl.PluralRules("ru");
function count(n:number){
  const form=plural.select(n);
  return n+" "+(form==="one"?"урок":form==="few"?"урока":"уроков");
}

function Section({module:m,expanded}:{module:Module;expanded:boolean}){
  const [open,setOpen]=useState(expanded);
  const completed=m.lessons.filter(l=>l.done).length;
  return <details className="module" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>
      {m.lessons[0]?.preview&&<Mini {...m.lessons[0].preview}/>}
      <span><strong>{String(m.id).padStart(2,"0")} · {m.title}</strong><small>{LEVELS[m.level][0]} · {count(m.lessons.length)}{m.lessons[0]?.done!==undefined&&" · Освоено "+completed+" из "+m.lessons.length}</small>
      {m.lessons[0]?.done!==undefined&&<span className="asc-segments">{m.lessons.map(l=><i key={l.id} data-complete={l.done}/>)}</span>}</span>
      <ChevronDown size={18} aria-hidden/>
    </summary>
    {open&&<div className="module-lessons">{m.lessons.map(l=>
      <Link prefetch={false} key={l.id} href={"/academy/"+l.id}>
        {l.preview&&<Mini {...l.preview}/>}
        {l.unlocked?<BookOpen size={16} aria-hidden/>:<Lock size={15} aria-hidden/>}
        <span>{l.title}</span><small>{l.done?"✓ Освоен":l.free?"Бесплатно":l.unlocked?"Открыт":"PRO / LIFETIME · пример темы"}</small>
      </Link>)}</div>}
  </details>;
}
export default function Academy({modules,initialLevel=-1}:{modules:Module[];initialLevel?:number}) {
  const [level,setLevel]=useState(initialLevel);
  const [q,setQ]=useState("");
  const [free,setFree]=useState(false);
  const words=normalize(q).trim().split(/\s+/).filter(Boolean);
  const searching=words.length>0;
  const visible=modules.filter(m=>level<0||m.level===level).map(m=>{
    const prefix=String(m.id).padStart(2,"0")+" "+normalize(m.title);
    const lessons=m.lessons.filter(l=>{
      if(free&&!l.free)return false;
      if(!searching)return true;
      const title=prefix+" "+normalize(l.title);
      return words.every(w=>title.includes(w));
    });
    return {...m,lessons};
  }).filter(m=>m.lessons.length>0);
  return <>
    <div className="catalog-tools">
      <label className="search"><Search size={17}/><input type="search" aria-label="Поиск по программе" placeholder="Найди тему или урок" value={q} onChange={e=>setQ(e.target.value)}/></label>
      <select aria-label="Уровень" value={level} onChange={e=>setLevel(+e.target.value)}>
        <option value="-1">Все уровни</option>
        {LEVELS.map(([name,range],i)=><option value={i} key={name}>{name} · {range}</option>)}
      </select>
    </div>
    <div className="catalog-info">
      <label><input type="checkbox" checked={free} onChange={e=>setFree(e.target.checked)}/> Только бесплатные</label>
      <span role="status">{count(visible.reduce((sum,m)=>sum+m.lessons.length,0))}</span>
    </div>
    <div className="modules">
      {visible.map((m,i)=><Section key={[m.id,level,free,searching].join("-")} module={m} expanded={searching||i===0}/>)}
      {!visible.length&&<div className="muted">Уроков с такими условиями нет. <button type="button" className="plain highlight" onClick={()=>{setLevel(-1);setQ("");setFree(false)}}>Сбросить фильтры</button></div>}
    </div>
  </>;
}
