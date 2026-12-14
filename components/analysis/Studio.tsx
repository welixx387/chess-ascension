"use client";

import { useState } from "react";
import { ChartNoAxesCombined, CircleUserRound } from "lucide-react";
import { isPlatform, type Platform, type PublicGame } from "@/lib/platforms";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import ProfileAnalysis from "./ProfileAnalysis";

const GameReview = dynamic(() => import("./GameReview"), {
  loading: () => <p role="status">Открываем разбор…</p>,
});

export function StudioFromUrl() {
  const query = useSearchParams();
  const single = (key:string) => {
    const values = query.getAll(key);
    return values.length === 1 ? values[0] : undefined;
  };
  const user = single("user")?.slice(0,240) ?? "";
  const platform = single("platform");
  const mode = single("mode") === "game" ? "game" : "profile";
  return <Studio key={JSON.stringify([mode, user, platform])} initialMode={mode}
    initialUser={user} initialPlatform={isPlatform(platform) ? platform : undefined}/>;
}

export function Studio({ initialMode, initialUser, initialPlatform }: { initialMode: "profile" | "game"; initialUser: string; initialPlatform?: Platform }) {
  const [mode, setMode] = useState(initialMode);
  // Keep the board and any analysis in progress when switching tabs.
  const [reviewOpened, setReviewOpened] = useState(initialMode === "game");
  function showReview() {
    setReviewOpened(true);
    setMode("game");
  }
  const [selection, setSelection] = useState<{ game: PublicGame; revision: number }>();
  function open(game: PublicGame) {
    setSelection(previous => ({ game, revision: (previous?.revision ?? 0) + 1 }));
    showReview();
    document.getElementById("analysis-switch")?.scrollIntoView({block:"start",behavior:"instant"});
  }

  return <>
    <div className="analysis-switch segmented" id="analysis-switch" aria-label="Режим анализа">
      <button type="button" aria-pressed={mode === "profile"} onClick={() => setMode("profile")}><CircleUserRound size={19}/> Анализ профиля</button>
      <button type="button" aria-pressed={mode === "game"} onClick={showReview}><ChartNoAxesCombined size={19}/> Разбор партии</button>
    </div>
    <div hidden={mode !== "profile"}><ProfileAnalysis initialUser={initialUser} initialPlatform={initialPlatform} onReview={open}/></div>
    {reviewOpened && <div hidden={mode !== "game"}><GameReview key={selection?.revision ?? 0} initial={selection?.game} backToProfile={() => setMode("profile")}/></div>}
  </>;
}
