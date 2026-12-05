import { Studio } from "@/components/analysis/Studio";
import { isPlatform } from "@/lib/platforms";

export const metadata = { title: "Анализ профиля и партии" };

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; user?: string; platform?: string }> }) {
  const params = await searchParams;
  const user = typeof params.user === "string" ? params.user.slice(0, 240) : "";
  return <section className="wrap subpage analysis-page">
    <div className="workspace-heading">
      <h1>Анализ игры</h1>
      <p>Посмотри, что происходит с твоими результатами, и найди ходы, которые изменили партию.</p>
    </div>
    <Studio
      key={JSON.stringify([params.mode, user, params.platform])}
      initialMode={params.mode === "game" ? "game" : "profile"}
      initialUser={user}
      initialPlatform={isPlatform(params.platform) ? params.platform : undefined}
    />
  </section>;
}
