import {test} from "node:test";
import assert from "node:assert/strict";
import {fromFen,playUci,MATE,gameFromPgn,lineFrom} from "../lib/chess";
import {catalog,getLesson,getPuzzles,lessonExam,checkAnswer} from "../lib/catalog";
import {grade} from "../lib/review";
import {parseInfo,whiteValue} from "../lib/engine";
import {sameOrigin} from "../lib/http";
test("Chess.js handles castle, promotion, en passant, stalemate and mate",()=>{
 const c=fromFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
 assert.equal(playUci(c,"e1g1").san,"O-O");
 assert.equal(c.get("f1")?.type,"r");
 const p=fromFen("8/P7/7k/8/8/8/8/K7 w - - 0 1");
 assert.equal(playUci(p,"a7a8n").promotion,"n");
 const ep=fromFen(lineFrom("start","e4 Nf6 e5 d5").at(-1)!.fen);
 assert.equal(playUci(ep,"e5d6").isEnPassant(),true);
 assert.equal(fromFen("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1").isStalemate(),true);
 assert.equal(playUci(fromFen(MATE),"e1e8").san,"Re8#");
});
test("PGN loader rejects broken and empty games",()=>{
 assert.throws(()=>gameFromPgn(""));
 assert.throws(()=>gameFromPgn("1. Qh7 *"));
 assert.equal(gameFromPgn("1. e4 e5 2. Nf3 Nc6 *").history().length,4);
});
test("academy keeps premium lessons gated and grades every lesson",()=>{
 const modules=catalog();
 assert.equal(modules.length,30);
 const all=modules.flatMap(m=>m.lessons);
 const premium=[2,6,11,16,21,26];
 for(const m of modules) {
   if(!premium.includes(m.id)||m.lessons.length||process.env.VERCEL_ENV==="production"){
     assert.equal(m.lessons.length,11,m.title);
     for(const [index,l] of m.lessons.entries()){
       assert.equal(getLesson(l.id)?.next,m.lessons[index+1]?.id??null);
     }
   }
   for(const l of m.lessons){
     assert.equal(l.free,!premium.includes(m.id),l.id);
     assert.equal(getLesson(l.id)?.free,l.free);
   }
 }
 assert.equal(all.filter(l=>l.free).length,264);
 assert.equal(getLesson("12-12"),null);
 assert.equal(getLesson("12-05")?.free,true);
 assert.equal(getLesson("18-01")?.next,"18-02");
 assert.equal(getLesson("01-11")?.free,true);
 assert.equal(getLesson("30-11")?.next,null);
 assert(getPuzzles().length>=10000);
 for(const l of all){
  const q=lessonExam(l.id);
  assert(q.length>=10,l.id+" has only "+q.length);
  assert.equal(new Set(q.map(x=>x.id)).size,q.length);
  for(const item of q)assert(checkAnswer(item,item.answer),l.id+" "+item.id);
 }
});
test("engine info parser and loss classes",()=>{
 const line=parseInfo("info depth 14 seldepth 18 multipv 2 score cp -58 nodes 212 pv e2e4 e7e5");
 assert.equal(line?.index,2);
 assert.equal(whiteValue(line!,MATE),-.58);
 assert.equal(grade(3).title,"Зевок");
 assert.equal(parseInfo("info nodes 120"),null);
});
test("same-origin accepts the public host and rejects unrelated origins",()=>{
 const origin="http://127.0.0.1:3100";
 assert(sameOrigin(new Request("http://localhost:3100/api/diagnostic",{headers:{origin,host:"127.0.0.1:3100"}})));
 assert(!sameOrigin(new Request("http://localhost:3100/api/diagnostic",{headers:{origin:"https://other.example",host:"localhost:3100"}})));
 assert(!sameOrigin(new Request("http://localhost:3100/api/diagnostic")));
});
