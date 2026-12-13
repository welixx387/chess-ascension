import { getPuzzles, puzzleStart } from "@/lib/catalog";
import { json, body, sameOrigin } from "@/lib/http";
import { session } from "@/lib/supabase";
import { learnerWrite, learnerWritesReady } from "@/lib/account-gateway";
import { playUci, uci } from "@/lib/chess";
import { createHash, randomInt } from "node:crypto";
import { z } from "zod";
export const dynamic="force-dynamic";
export async function GET(req:Request) {
  const q=new URL(req.url).searchParams;
  const daily=q.get("daily")==="1";
  const tag=daily?"":(q.get("tag")||"").slice(0,50);
  const raw=daily?1200:Number(q.get("rating")||1200);
  const rating=Number.isFinite(raw)?Math.max(650,Math.min(2900,raw)):1200;
  const excluded=new Set(daily?[]:(q.get("exclude")||"").slice(0,500).split(","));
  const puzzles=getPuzzles().filter(p=>(!tag||p.tags.includes(tag))&&!excluded.has(p.id));
  const nearest=puzzles.filter(p=>Math.abs(p.rating-rating)<=220);
  const eligible=nearest.length?nearest:puzzles.sort((a,b)=>Math.abs(a.rating-rating)-Math.abs(b.rating-rating)).slice(0,30);
  if(!eligible.length) return json({error:"Задач для этого фильтра пока нет."},404);
  const day=new Date().toLocaleDateString("en-CA",{timeZone:"Europe/Moscow"});
  const p=eligible[daily?createHash("sha256").update(day).digest().readUInt32LE(0)%eligible.length:randomInt(eligible.length)];
  const account=await session();
  if(account && learnerWritesReady()) {
    const {data,error}=await learnerWrite("claim_puzzle",account.user.id,{puzzle:p.id,day_limit:account.plan==="free"&&!account.admin?10:1000});
    if(error) return json({error:"Не удалось открыть задачу."},503);
    if(!data) return json({error:"Лимит задач на сегодня исчерпан."},429);
  }
  const {game,moves}=puzzleStart(p);
  return json({id:p.id,fen:game.fen(),moves,rating:p.rating,tags:p.tags,url:p.url});
}
const attempt=z.object({id:z.string().regex(/^[A-Za-z0-9]{5}$/),played:z.array(z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)).max(20),hint:z.boolean(),seconds:z.number().int().min(0).max(3600)});
export async function POST(req:Request) {
  if(!sameOrigin(req)) return json({error:"Недопустимый источник запроса."},403);
  const account=await session();
  if(!account || !learnerWritesReady()) return json({saved:false});
  let input;
  try {input=attempt.parse(await body(req,4000));} catch {return json({error:"Некорректная попытка."},400);}
  const puzzle=getPuzzles().find(p=>p.id===input.id);
  if(!puzzle) return json({error:"Задача не найдена."},404);
  const {game,moves}=puzzleStart(puzzle);
  const solution=moves.filter((_,i)=>i%2===0);
  let solved=false;
  try {
    const first=input.played[0];
    if(first) {
      const move=playUci(game,first);
      solved=game.isCheckmate()&&puzzle.tags.includes("mateIn1")||(
        uci(move)===solution[0]&&input.played.length===solution.length&&input.played.every((m,i)=>m===solution[i])
      );
    }
  } catch { solved=false; }
  const {data,error}=await learnerWrite("record_puzzle",account.user.id,{puzzle:puzzle.id,puzzle_rating:puzzle.rating,motifs:puzzle.tags,success:solved&&!input.hint,elapsed:input.seconds});
  return !error&&data?json({saved:true}):json({error:"Эта попытка уже сохранена или задача не была выдана."},409);
}
