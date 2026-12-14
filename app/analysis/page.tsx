import { Suspense } from "react";
import { Studio, StudioFromUrl } from "@/components/analysis/Studio";

export const metadata = { title: "Анализ профиля и партии" };

export default function Page() {
  return <section className="wrap subpage analysis-page">
    <div className="workspace-heading">
      <h1>Анализ игры</h1>
      <p>Посмотри, что происходит с твоими результатами, и найди ходы, которые изменили партию.</p>
    </div>
    <Suspense fallback={<Studio initialMode="profile" initialUser=""/>}>
      <StudioFromUrl/>
    </Suspense>
  </section>;
}
