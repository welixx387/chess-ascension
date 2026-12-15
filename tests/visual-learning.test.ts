import test from "node:test";
import assert from "node:assert/strict";
import {catalog,getLesson} from "../lib/catalog";
import {openingCourses,openingData} from "../lib/openings";
import {illustration,starts,snapshot} from "../lib/illustrations";
import {guideFrames} from "../lib/position-guide";
import {diagnostic} from "../lib/diagnostic";
import {fromFen} from "../lib/chess";

test("academy visual previews replay as legal moves for either orientation",()=>{
 assert.equal(Object.keys(starts).length,22);
 for(const course of openingCourses){
   assert(guideFrames("start",starts[course.id],"").length>1);
   for(const lesson of openingData(course.id)?.lessons??[]){
     const p=snapshot(lesson);
     assert.equal(guideFrames(p.fen,p.line,"").length,2);
   }
 }
 for(const m of catalog())for(const [i,l] of m.lessons.entries()){
   const p=l.free?snapshot(getLesson(l.id)!.lesson):illustration(m.id,i);
   assert(guideFrames(p.fen,p.line,"").length>=1);
 }
 for(const q of diagnostic)if(q.fen)assert.doesNotThrow(()=>fromFen(q.fen!));
});
test("attacks, pins and check are derived from the actual position",()=>{
 const pin=guideFrames("start",starts[92],"").at(-1)!;
 assert.deepEqual(pin.pin,{front:"c3",behind:"e1"});
 const fork=guideFrames("start",starts[93],"").at(-1)!;
 assert.deepEqual(fork.targets.map(t=>t.square),["d8","h8"]);
 const mate=guideFrames("start","e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#","").at(-1)!;
 assert.equal(mate.checked,"e8");
 assert.equal(mate.label,"Мат");
});
