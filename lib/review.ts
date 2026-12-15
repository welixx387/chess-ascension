import { fromFen, gameFromPgn, playUci, START, uci } from "./chess";
import {classify,qualityByCode,lossGrade,type Quality} from "./move-quality";
import type { engine, EvalLine } from "./engine";

export type ReviewFrame = {
  fen: string;
  san: string;
  uci: string;
  number: number;
  color: "w" | "b" | null;
};
export type ReviewGame = { frames: ReviewFrame[]; white: string; black: string; result: string; opening: string };
export type Reading = { value: number; second?:number; mate?: number; depth: number; pv: string[] };
export type MoveReview = { code:Quality; ply: number; label: string; side: "w" | "b"; loss: number; before: number; after: number; best: string };

export const EXAMPLE = [
  '[Event "Учебная партия"]',
  '[White "Белые"]',
  '[Black "Чёрные"]',
  '[Result "1-0"]',
  "",
  "1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. Nc3 Bg4 5. h3 Bh5 6. Nxe5 Bxd1 7. Bxf7+ Ke7 8. Nd5# 1-0",
].join("\n");

export function emptyReview(fen = START): ReviewGame {
  const pos = fromFen(fen).fen();
  return { frames: [{ fen: pos, san: "", uci: "", number: 0, color: null }], white: "Белые", black: "Чёрные", result: "", opening: "" };
}

export function readPgn(raw: string): ReviewGame {
  const chess = gameFromPgn(raw.replace(/^\uFEFF/, "").trim());
  const history = chess.history({ verbose: true });
  if (history.length > 280) throw new Error("Анализ поддерживает партии до 140 полных ходов.");
  const meta = chess.getHeaders();
  return {
    frames: [
      ...emptyReview(history[0].before).frames,
      ...history.map(move => ({
        fen: move.after, san: move.san, uci: uci(move), number: Number(move.before.split(" ")[5] || 1), color: move.color,
      })),
    ],
    white: meta.White && meta.White !== "?" ? meta.White : "Белые",
    black: meta.Black && meta.Black !== "?" ? meta.Black : "Чёрные",
    result: meta.Result === "*" ? "" : meta.Result ?? "",
    opening: meta.Opening ?? "",
  };
}

export function reading(line: EvalLine, fen: string, alternative?:EvalLine): Reading {
  const sign = fen.split(" ")[1] === "w" ? 1 : -1;
  const mate = line.mate === undefined ? undefined : sign * line.mate;
  const value = mate !== undefined ? Math.sign(mate) * 15 : sign * Math.max(-13, Math.min(13, (line.cp ?? 0) / 100));
  const second=alternative&&alternative.depth===line.depth&&alternative.pv[0]!==line.pv[0]
    ? reading(alternative,fen).value : undefined;
  return { value, mate, depth: line.depth, pv: line.pv, second };
}

export function terminalReading(fen: string): Reading | null {
  const board = fromFen(fen);
  if (board.isCheckmate()) return { value: board.turn() === "w" ? -15 : 15, mate: 0, depth: 0, pv: [] };
  return board.isDraw() ? { value: 0, depth: 0, pv: [] } : null;
}

export function sanVariation(fen: string, moves: string[], max = 6) {
  const board = fromFen(fen);
  const san: string[] = [];
  for (const move of moves.slice(0, max)) {
    try { san.push(playUci(board, move).san); } catch { break; }
  }
  return san.join(" ");
}

export function scoreText(value: number) {
  return (value > 0 ? "+" : "") + value.toFixed(2);
}

export function evaluationText(value: Reading) {
  if (value.mate === 0) return "Мат";
  return value.mate !== undefined ? (value.mate > 0 ? "+" : "−") + "M" + Math.abs(value.mate) : scoreText(value.value);
}

export function grade(loss:number) {
  return qualityByCode[lossGrade(loss)];
}
export function frameLabel(frame: ReviewFrame) {
  return frame.color ? frame.number + (frame.color === "w" ? ". " : "… ") + frame.san : "Старт";
}

export function reviewedMoves(frames: ReviewFrame[], scores: (Reading | null)[], first=1) {
  const moves: MoveReview[] = [];
  for (let ply = first; ply < Math.min(frames.length,scores.length); ply++) {
    const before = scores[ply - 1], after = scores[ply], frame = frames[ply];
    if (!before || !after || !frame.color) continue;
    const {loss,code}=classify(frames[ply-1].fen,frame.uci,before,after);
    moves.push({
      ply, label: frameLabel(frame), side: frame.color,
      code, loss, before: before.value, after: after.value,
      best: sanVariation(frames[ply - 1].fen, before.pv, 1),
    });
  }
  return moves;
}

export function phaseLabel(frame: ReviewFrame) {
  if (frame.number <= 1) return "Начальная позиция";
  const board = fromFen(frame.fen);
  const remaining = board.board().flat().filter(p => p !== null && p.type !== "p" && p.type !== "k").length;
  return remaining <= 5 ? "Эндшпиль" : frame.number <= 10 ? "Дебют" : "Миттельшпиль";
}

export async function analyzeFrames(
 sf:ReturnType<typeof engine>,frames:ReviewFrame[],settings:{depth:number;time:number},
 update:(scores:(Reading|null)[],moves:MoveReview[])=>void
){
 const scores:(Reading|null)[]=[],moves:MoveReview[]=[];
 for(let i=0;i<frames.length;i++){
   const {fen}=frames[i];
   const end=terminalReading(fen);
   const lines=end?[]:(await sf.go(fen,2,settings.depth,settings.time)).lines;
   scores.push(end??(lines[0]?reading(lines[0],fen,lines[1]):null));
   if(i)moves.push(...reviewedMoves(frames,scores,i));
   if((i+1)%4===0||i===frames.length-1)update([...scores],[...moves]);
 }
 return moves;
}
