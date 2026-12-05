import {json} from "@/lib/http";
import {Chess} from "chess.js";
export async function GET(req:Request) {
  const name=new URL(req.url).searchParams.get("user")?.trim()||"";
  if(!/^[a-zA-Z0-9_-]{2,30}$/.test(name))return json({error:"Введи корректное имя Lichess."},400);
  const url="https://lichess.org/api/games/user/"+encodeURIComponent(name)+"?max=8&ongoing=false&finished=true&clocks=false&opening=true";
  try{
    const response=await fetch(url,{headers:{Accept:"application/x-ndjson"},signal:AbortSignal.timeout(8500),next:{revalidate:300}});
    if(response.status===404)return json({error:"Пользователь не найден."},404);
    if(!response.ok)return json({error:"Lichess временно не может выполнить запрос."},503);
    const raw=await response.text();
    if(raw.length>200000)return json({error:"Ответ Lichess слишком большой."},503);
    const rows=raw.trim().split("\n").filter(Boolean).map(line=>JSON.parse(line));
    const games=[];
    for(const row of rows){
      if(row.variant!=="standard"||["created","started","aborted","noStart","unknownFinish"].includes(row.status)||typeof row.moves!=="string")continue;
      try{
        const g=new Chess();
        for(const m of row.moves.split(" ").filter(Boolean))g.move(m);
        if(!g.history().length)continue;
        const w=row.players.white.user?.name||"Белые", b=row.players.black.user?.name||"Чёрные";
        const result=row.winner==="white"?"1-0":row.winner==="black"?"0-1":row.status==="draw"||row.status==="stalemate"?"1/2-1/2":"*";
        if(result==="*")continue;
        g.setHeader("White",w);g.setHeader("Black",b);g.setHeader("Result",result);
        games.push({id:String(row.id),title:w+" — "+b+" · "+result,pgn:g.pgn()});
      } catch {continue;}
    }
    return json({games});
  }catch{return json({error:"Не удалось связаться с Lichess."},503);}
}
