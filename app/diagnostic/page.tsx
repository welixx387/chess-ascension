import Diagnostic from "@/components/Diagnostic";
import {diagnostic} from "@/lib/diagnostic";
export const metadata={title:"Диагностика"};
export default function Page(){return <section className="wrap subpage"><div className="page-title"><div className="kicker">ВСТУПИТЕЛЬНАЯ ПРОВЕРКА</div><h1>Узнай, с чего начать</h1><p>Десять вопросов по основным навыкам. Результат подскажет учебный маршрут.</p></div><Diagnostic items={diagnostic.map(({answer,why,...item})=>item)}/></section>}
