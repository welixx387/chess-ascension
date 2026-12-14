"use client";
import {useState} from "react";
import type {OpeningLine} from "@/lib/openings";
import {Replay} from "./Lesson";

const named:Record<string,string>={
 "Mortimer Trap":"Ловушка Мортимера",
 "Tarrasch Trap":"Ловушка Тарраша",
 "Noah's Ark Trap":"Ноев ковчег",
 "Lasker Trap":"Ловушка Ласкера",
 "Magnus Smith Trap":"Ловушка Магнуса Смита",
 "Siberian Trap":"Сибирская ловушка"
};
function label(line:OpeningLine) {
  const key=Object.keys(named).find(k=>line.name.endsWith(k));
  return line.eco+" · "+(key?named[key]+" · ":"")+line.name;
}
export default function VariationBook({lines,custom=false}:{lines:OpeningLine[];custom?:boolean}) {
  const [query,setQuery]=useState("");
  const [selection,setSelection]=useState(0);
  const [traps,setTraps]=useState(false);
  const items=lines.map((line,i)=>({line,i})).filter(({line})=>
    (!traps||line.name.includes("Trap")) && (label(line)+" "+line.line).toLowerCase().includes(query.trim().toLowerCase()));
  const chosen=items.find(it=>it.i===selection)??items[0];
  return <section id="variations" className="variation-book">
    <div><h2>Справочник вариантов</h2>
      <p>Выбери линию и пройди её по ходам. Для поиска подойдут код ECO, название или ходы в латинской нотации.</p>
      <input type="search" aria-label="Найти вариант" placeholder="Название, ECO или ходы" value={query} onChange={e=>setQuery(e.target.value)}/>
      {lines.some(l=>l.name.includes("Trap")) && <button className="button secondary small" aria-pressed={traps} onClick={()=>setTraps(!traps)}>{traps?"Все варианты":"Именные ловушки"}</button>}
      <p role="status">{items.length ? "Найдено линий — "+items.length : "Совпадений нет. Измени запрос."}</p>
      <div className="line-choices">{items.map(({line,i})=><button key={i} type="button" aria-pressed={chosen?.i===i} onClick={()=>setSelection(i)}>
        <strong>{label(line)}</strong><span>{line.line}</span></button>)}</div>
      {!custom&&<p><a href="https://github.com/lichess-org/chess-openings" target="_blank" rel="noreferrer">Дебютный справочник Lichess · CC0</a></p>}
    </div>
    {chosen && <aside className="panel"><h3>{label(chosen.line)}</h3><Replay key={chosen.i} fen="start" line={chosen.line.line}/></aside>}
  </section>;
}
