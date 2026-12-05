import { Chess, type Square } from "chess.js";
export const START = new Chess().fen();
export const MATE = "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1";
export const NAMES: Record<string,string> = {p:"пешка",n:"конь",b:"слон",r:"ладья",q:"ферзь",k:"король"};
export function fromFen(fen: string) { return !fen || fen === "start" ? new Chess() : new Chess(fen); }
export function uci(m: {from:string,to:string,promotion?:string}) { return m.from + m.to + (m.promotion || ""); }
export function playUci(game:Chess, move:string) {
  return game.move({from:move.slice(0,2) as Square,to:move.slice(2,4) as Square,promotion:move.slice(4)||undefined});
}
export function lineFrom(fen:string,line:string) {
  const game=fromFen(fen);
  const frames=[{fen:game.fen(),san:"",move:""}];
  for (const san of line.trim().split(/\s+/).filter(Boolean)) {
    const m=game.move(san,{strict:true});
    frames.push({fen:game.fen(),san:m.san,move:uci(m)});
  }
  return frames;
}
export function gameFromPgn(pgn:string) {
  if (pgn.length>45000) throw new Error("Слишком большой PGN. Загрузи одну партию до 45 000 символов.");
  const game=new Chess();
  game.loadPgn(pgn);
  if (!game.history().length) throw new Error("В PGN нет ходов.");
  return game;
}
export function side(fen:string) { return fen.split(" ")[1]==="b" ? "Чёрные" : "Белые"; }
export function resultLabel(game:Chess) {
  if(game.isCheckmate()) return "Мат. " + (game.turn()==="b"?"Белые":"Чёрные")+" выиграли.";
  if(game.isStalemate()) return "Пат. Ничья.";
  if(game.isThreefoldRepetition()) return "Троекратное повторение. Ничья.";
  if(game.isDrawByFiftyMoves()) return "Правило пятидесяти ходов. Ничья.";
  if(game.isInsufficientMaterial()) return "Недостаточно материала. Ничья.";
  return game.inCheck() ? "Шах" : "";
}
