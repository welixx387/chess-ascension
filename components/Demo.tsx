"use client";

import { useState } from "react";
import { Check, Lightbulb, RotateCcw } from "lucide-react";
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
