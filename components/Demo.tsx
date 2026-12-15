"use client";

import { useState } from "react";
import { Check, Lightbulb, RotateCcw } from "lucide-react";
import {Movie} from "./Diagrams";
import Link from "next/link";
import { Board } from "./Board";
import { fromFen, playUci } from "@/lib/chess";

const position = "r2q1bnr/ppp1kBpp/2np4/4N3/4P3/2N4P/PPPP1PP1/R1BbK2R w KQ - 1 8";

export default function Demo() {
  const [fen, setFen] = useState(position);
  const [move, setMove] = useState("");
  const [status, setStatus] = useState("");
  return <section className="hero-challenge" aria-label="Попробуй интерактивную доску">
    <div className="challenge-head">
      <div><p>Задача на доске</p><h2>Мат в один ход</h2></div>
      <span className="challenge-turn" data-solved={Boolean(move)}>{move ? <Check size={13} aria-hidden/> : <i aria-hidden/>}{move ? "Решено" : "Ход белых"}</span>
    </div>
    <Board fen={fen} marked={move} theme="silver" flat onMove={move ? undefined : value => {
      const chess = fromFen(position);
      const played = playUci(chess, value);
      if (!chess.isCheckmate()) {
        setStatus(played.san + " оставляет чёрным ответ. Попробуй ещё.");
        return false;
      }
      setFen(chess.fen()); setMove(value); setStatus(played.san + " — мат.");
      return true;
    }}/>
    <div className="challenge-controls">
      <p key={status} className={move ? "challenge-success" : ""} aria-live="polite">{move && <Check size={17} aria-hidden/>}{status || "Выбери фигуру и клетку."}</p>
      <div>
        <button type="button" className="iconbtn" title="Подсказка" aria-label="Подсказка" disabled={Boolean(move)} onClick={() => setStatus("Конь на c3 может дать мат с d5.")}><Lightbulb size={18}/></button>
        <button type="button" className="iconbtn" title="Сбросить позицию" aria-label="Сбросить позицию" onClick={() => { setFen(position); setMove(""); setStatus(""); }}><RotateCcw size={17}/></button>
      </div>
    </div>
  </section>;
}

const samples=[
 {title:"Вилка на f7",name:"Вилка",text:"Проследи за конём. Какие две фигуры он атакует после жертвы?",line:"e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Nf3",id:"93-01",start:9,link:"Открыть Элиен-гамбит"},
 {title:"Мат на f7",name:"Мат",text:"Слон поддерживает ферзя. Найди момент, когда чёрные ещё могут защититься.",line:"e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#",id:"01-05",start:3,link:"Перейти к уроку о мате"},
 {title:"Испанская партия",name:"Дебют",text:"Почему слон идёт именно на b5? Посмотри, кто защищает пешку e5.",line:"e4 e5 Nf3 Nc6 Bb5 a6 Ba4",id:"82-01",start:3,link:"Изучить Испанскую партию"}
];
export function Showcase(){
 const [i,set]=useState(0),s=samples[i];
 return <div className="asc-sample">
  <div><span className="kicker">ФРАГМЕНТ УРОКА</span>
   <div className="asc-switch">{samples.map((sample,j)=><button key={sample.id} aria-pressed={i===j} onClick={()=>set(j)}>{sample.name}</button>)}</div>
   <h2>{s.title}</h2><p>{s.text}</p>
   <Link className="plain gold" href={"/academy/"+s.id}>{s.link} →</Link></div>
  <Movie key={i} line={s.line} id={s.id} auto start={s.start}/>
 </div>
}
