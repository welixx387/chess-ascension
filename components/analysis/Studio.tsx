"use client";

import { useState } from "react";
import { ChartNoAxesCombined, CircleUserRound } from "lucide-react";
import type { Platform, PublicGame } from "@/lib/platforms";
import GameReview from "./GameReview";
import ProfileAnalysis from "./ProfileAnalysis";

export function Studio({ initialMode, initialUser, initialPlatform }: { initialMode: "profile" | "game"; initialUser: string; initialPlatform?: Platform }) {
  const [mode, setMode] = useState(initialMode);
  const [selection, setSelection] = useState<{ game: PublicGame; revision: number }>();
  function open(game: PublicGame) {
    setSelection(previous => ({ game, revision: (previous?.revision ?? 0) + 1 }));
    setMode("game");
    document.getElementById("analysis-switch")?.scrollIntoView({block:"start",behavior:"instant"});
  }

  return <>
    <div className="analysis-switch segmented" id="analysis-switch" aria-label="Режим анализа">
      <button type="button" aria-pressed={mode === "profile"} onClick={() => setMode("profile")}><CircleUserRound size={19}/> Анализ профиля</button>
      <button type="button" aria-pressed={mode === "game"} onClick={() => setMode("game")}><ChartNoAxesCombined size={19}/> Разбор партии</button>
    </div>
    <div hidden={mode !== "profile"}><ProfileAnalysis initialUser={initialUser} initialPlatform={initialPlatform} onReview={open}/></div>
    <div hidden={mode !== "game"}><GameReview key={selection?.revision ?? 0} initial={selection?.game} backToProfile={() => setMode("profile")}/></div>
  </>;
}
