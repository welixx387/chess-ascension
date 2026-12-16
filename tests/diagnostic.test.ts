import test from "node:test";
import assert from "node:assert/strict";
import {fromFen,playUci} from "../lib/chess";
import {diagnose,placement,poolFor,selectProblem,stages,type Review} from "../lib/diagnostic";
import {LEVELS} from "../lib/levels";

test("the assessment bank is legal and has no solver move left unanswered",()=>{
 for(let i=0;i<stages.length;i++)for(let tier=0;tier<=(i===0?1:6);tier++){
   for(const p of poolFor(i,tier)){
     const g=fromFen(p.fen);
     assert.equal(p.line.length%2,1);
     assert.ok(p.line.length<=7);
     assert.equal(g.turn(),i%2?"b":"w");
     for(const move of p.line)playUci(g,move);
     if(p.tag.startsWith("mateIn"))assert.ok(g.isCheckmate());
   }
 }
});

test("questions omit answers and each reply follows a confirmed move",()=>{
 const seed=42;
 const answers:string[][]=[];
 const used:Review[]=[];
 for(let i=0;i<10;i++){
  const res=diagnose(seed,answers);
  assert.equal(res.kind,"next");
  assert.deepEqual(Object.keys(res.task).sort(),["fen","previous","prompt","skill","tier"]);
  if(res.last)used.push(res.last);
  const p=selectProblem(seed,i,Math.min(6,i+1),used);
  assert.equal(p.fen,res.task.fen);
  assert.ok(!used.some(row=>row.fen===p.fen));
  const own:string[]=[];
  answers.push(own);
  for(let n=0;n<p.line.length;n+=2){
    own.push(p.line[n]);
    if(p.line[n+1])assert.deepEqual(diagnose(seed,answers),{kind:"reply",move:p.line[n+1]});
  }
 }
 const result=diagnose(seed,answers);
 assert.equal(result.kind,"done");
 assert.equal(result.level,"Elite");
 assert.equal(result.correct,10);
 assert.equal(result.attempted,10);
});
test("skips lower difficulty, illegal and excess moves cannot raise the grade",()=>{
 const res=diagnose(22,[[""]]);
 assert.equal(res.kind,"next");
 assert.equal(res.task.tier,0);
 assert.equal(res.last?.skipped,true);
 assert.throws(()=>diagnose(22,[["a1a1"]]));
 assert.throws(()=>diagnose(22,[["","a1b1"]]));
 const skipped=diagnose(22,Array.from({length:10},()=>[""]));
 assert.equal(skipped.kind,"done");
 assert.equal(skipped.attempted,0);
 assert.equal(skipped.skipped,10);
});
test("all seven levels are reachable and two hard solves outweigh two basic ones",()=>{
 const base=poolFor(0,1)[0];
 const row=(tier:number)=>({...base,correct:true,matched:1,tier,skipped:false,played:base.line});
 for(let i=0;i<=6;i++){
   const rows=Array.from({length:Math.max(i+1,2)},()=>row(i));
   assert.equal(placement(rows).level,LEVELS[i][0]);
 }
 assert.ok(placement([row(4),row(5),row(1)]).index>placement([row(1),row(1),row(1)]).index);
});
test("partial calculations retain the first move and are not scored as a complete solution",()=>{
 let seed=0;
 while(seed<32&&selectProblem(seed,1,2,[]).line.length<=1)seed++;
 const first=selectProblem(seed,0,1,[]);
 const answers=[first.line];
 const res=diagnose(seed,answers);
 assert.equal(res.kind,"next");
 const second=selectProblem(seed,1,2,[res.last!]);
 assert.ok(second.line.length>1);
 const reply=diagnose(seed,[...answers,[second.line[0]]]);
 assert.equal(reply.kind,"reply");
 const partial=diagnose(seed,[...answers,[second.line[0],""]]);
 assert.equal(partial.kind,"next");
 assert.equal(partial.last?.correct,false);
 assert.equal(partial.last?.matched,1);
 assert.equal(partial.task.tier,1);
});
