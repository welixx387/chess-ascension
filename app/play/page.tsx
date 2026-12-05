import Analysis from "@/components/Analysis";
export const metadata={title:"Игра против Stockfish"};
export default function Page(){return <section className="wrap subpage"><div className="page-title"><div className="kicker">ИГРА С КОМПЬЮТЕРОМ</div><h1>Партия со Stockfish</h1><p>Сделай первый ход или начни с собственной позиции FEN.</p></div><Analysis gameMode/></section>}
