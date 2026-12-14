import Link from "next/link";
import { Suspense } from "react";
import Arena, { TrainingFromUrl } from "@/components/Arena";
import { trainingOptions } from "@/lib/training";
export const metadata={title:"Тренировки"};
export default function Page() {
  return <section className="wrap subpage"><div className="page-title spread heading-row"><div><div className="kicker">TRAINING ARENA</div><h1>Тактика на доске</h1><p>Выбирай тему, решай позиции и следи за точностью.</p></div><div className="row"><Link href="/coordinates" className="button secondary small">Координаты</Link><Link href="/play" className="button secondary small">Сыграть с движком</Link></div></div>
    <Suspense fallback={<Arena initial={trainingOptions({})}/>}>
      <TrainingFromUrl/>
    </Suspense>
  </section>}
