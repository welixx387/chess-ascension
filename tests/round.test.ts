import test from "node:test";
import assert from "node:assert/strict";
import {climb, pickMode, reviewTheme, streak, type Attempt} from "../lib/round";
import {memoryBoards} from "../components/Memory";
import {fromFen} from "../lib/chess";

const row=(clean:boolean,...tags:string[]):Attempt=>({
 clean,elapsed:1,solved:true,puzzle:{id:"abc01",rating:1200,moves:[],fen:"",tags,url:""}
});
test("ladder adjusts within bounds, unknown links open practice",()=>{
 assert.equal(climb(1200,true),1400);
 assert.equal(climb(1400,false),1200);
 assert.equal(climb(800,false),800);
 assert.equal(climb(2500,true),2600);
 assert.equal(pickMode("ladder"),"ladder");
 assert.equal(pickMode("__proto__"),"practice");
});
test("only clean runs count, review focuses on repeated mistakes",()=>{
 const rows=[row(true,"pin"),row(true,"pin"),row(false,"middlegame","fork"),row(false,"pin"),row(false,"fork"),row(true,"pin")];
 assert.deepEqual(streak(rows),{current:1,best:2});
 assert.equal(reviewTheme(rows),"fork");
 assert.equal(reviewTheme([row(true,"pin"),row(false,"opening")]),undefined);
});
test("all memory positions have the right number of targets for either side",()=>{
 assert.equal(new Set(memoryBoards).size,6);
 for(const fen of memoryBoards){
  const board=fromFen(fen).board().flat();
  for(const color of ["w","b"]){
   assert.deepEqual(["n","nb","nbrq"].map(types=>board.filter(p=>p?.color===color&&types.includes(p.type)).length),[2,4,7]);
  }
 }
});
