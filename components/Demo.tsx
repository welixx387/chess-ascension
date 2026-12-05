"use client";
import { useState } from "react";
import { RotateCcw, Lightbulb, Check } from "lucide-react";
import { Board } from "./Board";
import { MATE,fromFen,playUci } from "@/lib/chess";

export default function Demo() {
  const [fen,setFen]=useState(MATE);
  const [move,setMove]=useState("");
  const [status,setStatus]=useState("");
  const win=fromFen(fen).isCheckmate();
  return <div className="demo">
    <div className="demo-board"><Board fen={fen} marked={move} onMove={win?undefined:v=>{
      const g=fromFen(MATE);
      const played=playUci(g,v);
      if(g.isCheckmate()){setFen(g.fen());setMove(v);setStatus(played.san+" — мат. Пешки отрезают путь королю.");return true;}
      setStatus(played.san+" легален. Есть ход, после которого у короля не останется ни одного ответа.");
      return false;
    }}/></div>
    <div className="demo-copy"><div className="kicker">ПРОВЕРЬ СЕБЯ</div><h2>Мат в один ход</h2>
      <p>Белые ходят. У чёрного короля есть три пешки перед собой. Найди, как использовать их расположение.</p>
      <div className="row"><button className="button secondary" onClick={()=>setStatus(win?"Позиция уже решена.":"Посмотри, может ли ладья занять последнюю горизонталь.")}><Lightbulb size={17}/> Подсказка</button>
        <button className="iconbtn" title="Сбросить позицию" onClick={()=>{setFen(MATE);setMove("");setStatus("");}}><RotateCcw size={17}/></button></div>
      <p aria-live="polite" className={win?"good":"status"}>{win&&<Check size={17}/>}{status}</p>
    </div>
  </div>;
}
