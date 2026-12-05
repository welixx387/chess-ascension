import Academy from "@/components/Academy";
import { catalog } from "@/lib/catalog";
import { LEVELS } from "@/lib/levels";

export const metadata = { title: "Программа академии" };

export default async function Page({ searchParams }: { searchParams: Promise<{ level?: string | string[] }> }) {
  const { level } = await searchParams;
  const index = typeof level === "string" && /^\d+$/.test(level) ? Number(level) : -1;
  const initialLevel = index >= 0 && index < LEVELS.length ? index : -1;

  return <section className="wrap subpage">
    <div className="page-title">
      <div className="kicker">АКАДЕМИЯ</div>
      <h1>Программа обучения</h1>
      <p>Выбери уровень или найди урок по теме.</p>
    </div>
    <Academy key={initialLevel} modules={catalog()} initialLevel={initialLevel}/>
  </section>;
}
