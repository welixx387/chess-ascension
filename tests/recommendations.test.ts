import {test} from "node:test";
import assert from "node:assert/strict";
import {getLesson,checkAnswer,lessonExam} from "../lib/catalog";
import {firstMoves,recommendations} from "../lib/recommendations";
import type {PublicGame} from "../lib/platforms";
import {openingCourses,openingData} from "../lib/openings";
import {normalizeChessComGame,normalizeLichessGame} from "../lib/public-chess";
const line="1. e4 {[%clk 0:05:00]} 1... c6 2.d4 d5 (2... d6) 3.Nc3 dxe4 4.Nxe4 Nf6 0-1";
function game(id:string,pgn=line):PublicGame {
 return {id,pgn,platform:"chesscom",rating:null,opening:null,eco:null,date:1,url:"",control:"rapid",rated:true,
   white:"Student",black:"Other",result:"0-1",outcome:"loss",timeLoss:false,userSide:"white"};
}
test("academy: profile parser skips annotations, alternatives and invalid games",()=>{
 assert.deepEqual(firstMoves(line),["e4","c6","d4","d5","Nc3","dxe4","Nxe4","Nf6"]);
 assert.deepEqual(firstMoves("1.e4 e5 2.Qh9"),[]);
 assert.deepEqual(recommendations([]).items,[]);
 assert.equal(recommendations([game("1"),game("1"),game("2")]).items.length,0);
});
test("academy: both chess providers yield an Alien recommendation with evidence",()=>{
 for(const g of [
 normalizeChessComGame({url:"https://www.chess.com/game/live/123456",rules:"chess",end_time:1700000000,white:{username:"Student",result:"resigned"},black:{username:"Other",result:"win"},pgn:'[Result "0-1"]\n\n'+line},"Student"),
 normalizeLichessGame({id:"abcdefgh",status:"resign",winner:"black",variant:"standard",createdAt:1700000000,players:{white:{user:{name:"Student"}},black:{user:{name:"Other"}}},moves:"e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6"},"Student")
 ]){
   assert(g);
   const p=recommendations(["1","2","3"].map(id=>({...g,id})));
   assert.equal(p.count,3);
   assert.equal(p.items[0].href,"/academy/openings/93");
   assert(p.items[0].free);
   assert(p.items.some(i=>i.href==="/academy/12-03"));
   assert.equal(p.items[0].example.platform,g.platform);
 }
});
test("academy: advice distinguishes side and time trouble",()=>{
 const dark=["1","2","3"].map(id=>({...game(id,"1.d4 Nf6 2.c4 c5 3.d5 b5"),timeLoss:true,userSide:"black" as const,result:"1-0" as const}));
 const p=recommendations(dark);
 assert.equal(p.items[0].href,"/academy/openings/99");
 assert(p.items.some(i=>i.href==="/academy/24-01"));
 assert(!p.items.some(i=>i.label==="За белых"));
 const danish=["1","2","3"].map(id=>game(id,"1.e4 e5 2.d4 exd4 3.c3"));
 assert.equal(recommendations(danish).items[0].href,"/academy/openings/94");
});
test("academy: extended courses grade both variations and keep access consistent",()=>{
 assert.equal(openingCourses.length,22);
 assert.deepEqual(openingCourses.filter(c=>c.free).map(c=>c.id),[82,93]);
 for(const course of openingCourses.filter(c=>c.id<81||c.id>92)){
   if(!course.free && !openingData(course.id) && process.env.VERCEL_ENV!=="production")continue;
   for(const ch of course.chapters){
     const id=course.id+"-"+String(ch.number).padStart(2,"0");
     const item=getLesson(id);
     assert(item);
     assert.equal(item.free,course.id===93);
     const questions=lessonExam(id);
     assert.equal(questions.length,4);
     for(const q of questions)assert(checkAnswer(q,q.answer),id+" "+q.id);
   }
 }
});
