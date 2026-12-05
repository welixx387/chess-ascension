import Analysis from "@/components/Analysis";
export const metadata={title:"Анализ партий"};
export default function Page(){return <section className="wrap subpage"><div className="page-title"><div className="kicker">РАЗБОР ПАРТИЙ</div><h1>Найди переломный ход</h1><p>Загрузи завершённую партию или разбери позицию. Stockfish считает на твоём устройстве.</p></div><Analysis/></section>}
