"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import type { PublicGame, Platform } from "@/lib/platforms";
import ProfileAnalysis from "./ProfileAnalysis";
const GameReview = dynamic(()=>import("./GameReview"),{loading:()=> <p role="status">Открываем разбор…</p>});

export default function AccountChessAnalysis({pinned}:{pinned:{platform:Platform;username:string}|null}) {
  const [game,setGame] = useState<PublicGame>();
  function review(next?:PublicGame) {
    setGame(next);
    document.getElementById("chess-profile")?.scrollIntoView({block:"start"});
  }
  return <section id="chess-profile" className="account-chess">
    <h2>{game?"Разбор партии":"Анализ шахматного профиля"}</h2>
    <div hidden={Boolean(game)}><ProfileAnalysis pinned={pinned} onReview={review}/></div>
    {game && <GameReview initial={game} backToProfile={()=>review()}/>}
  </section>;
}
