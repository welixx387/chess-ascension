import Link from "next/link";
import Arena from "@/components/Arena";
import { trainingOptions } from "@/lib/training";
export const metadata={title:"Тренировки"};
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const initial = trainingOptions(await searchParams);
  return <section className="wrap subpage"><div className="page-title spread heading-row"><div><div className="kicker">TRAINING ARENA</div><h1>Тактика на доске</h1><p>Выбирай тему, решай позиции и следи за точностью.</p></div><div className="row"><Link href="/coordinates" className="button secondary small">Координаты</Link><Link href="/play" className="button secondary small">Сыграть с движком</Link></div></div><Arena key={JSON.stringify(initial)} initial={initial}/></section>}
