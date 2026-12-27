import test from "node:test";
import assert from "node:assert/strict";
import {classify,isBookMove,qualities,lossGrade} from "../lib/move-quality";
import {START,MATE,fromFen,playUci} from "../lib/chess";
import {reviewedMoves,terminalReading,reading,readPgn,EXAMPLE,type Reading} from "../lib/review";

const point=(value:number,best="",second?:number):Reading=>({value,depth:13,pv:best?[best]:[],second});
test("one scale with eleven distinct grades and stable loss boundaries",()=>{
 assert.equal(new Set(qualities.map(q=>q.code)).size,11);
 assert.deepEqual([.2,.21,.64,.65,1.49,1.5,2.99,3,7].map(lossGrade),
  ["excellent","good","good","inaccuracy","inaccuracy","mistake","mistake","blunder","blunder"]);
 assert.equal(isBookMove(START,"e2e4"),true);
 assert.equal(isBookMove(START,"e2e3"),false);
 assert.equal(classify(START,"e2e4",point(.2,"e2e4"),point(.15)).code,"book");
 assert.equal(classify(START,"e2e4",point(.2,"d2d4"),point(-1.4)).code,"mistake");
});
test("an offered pawn uncovers an attack even with two close defensive options",()=>{
 const fen="r1bqk2r/pp2bppp/2n4n/4P3/2B5/5N1P/PB3PP1/RN1Q1RK1 w kq - 0 12";
 const before=point(2.02,"d1e2",1.91),after=point(1.08,"d8d1",1.59);
 assert.deepEqual(classify(fen,"e5e6",before,after),{code:"tricky",loss:.94});
 assert.equal(classify(fen,"e5e6",before,point(1.08,"f7e6",1.59)).code,"inaccuracy");
 assert.equal(classify(fen,"e5e6",before,{...after,depth:7}).code,"inaccuracy");
 assert.equal(classify(fen,"e5e6",before,point(1.08,"d8d1")).code,"inaccuracy");
 assert.equal(classify(fen,"e5e6",before,point(.52,"d8d1",2)).code,"mistake");
 assert.equal(classify(fen,"e5e6",point(1.28,"d1e2"),after).code,"excellent");
});
test("only a difficult reply earns !? for either side, never a routine recapture",()=>{
 const before=point(.4,"e2e4");
 assert.equal(classify(START,"e2e3",before,point(.1,"e7e5",1.09)).code,"good");
 assert.equal(classify(START,"e2e3",before,point(.1,"e7e5",1.1)).code,"tricky");
 assert.equal(classify(START,"e2e4",before,point(.1,"e7e5",1.1)).code,"book");
 const g=fromFen(START);g.move("e4");
 assert.deepEqual(classify(g.fen(),"a7a5",point(.1,"e7e5"),point(.4,"d2d4",-.6)),{code:"tricky",loss:.3});
 g.move("d5");
 assert.equal(classify(g.fen(),"e4d5",point(1.1,"b1c3"),point(.3,"d8d5",2)).code,"inaccuracy");
});
test("lost win, missed mate and blunder use the moving side",()=>{
 const g=fromFen(START);g.move("e4");
 assert.equal(classify(g.fen(),"a7a5",point(-3.1,"e7e5"),point(-.75)).code,"missed");
 assert.equal(classify(g.fen(),"a7a5",point(0,"e7e5"),point(3.2)).code,"blunder");
 assert.equal(classify(MATE,"e1e3",{...point(15,"e1e8"),mate:1},point(0)).code,"missed");
 const board=fromFen(MATE);playUci(board,"e1e8");
 assert.equal(classify(MATE,"e1e8",point(15,"e1e8"),terminalReading(board.fen())!).code,"best");
});
test("a legal queen sacrifice, strong alternative and forced replies are distinct",()=>{
 const fen="5r1k/6pp/4Q2N/8/8/8/8/6K1 w - - 0 1";
 const board=fromFen(fen);
 for(const uci of ["e6g8","f8g8","h6f7"])playUci(board,uci);
 assert.ok(board.isCheckmate());
 const before=point(15,"e6g8",.1),after=point(15,"f8g8");
 assert.equal(classify(fen,"e6g8",before,after).code,"brilliant");
 assert.equal(classify(fen,"e6g8",{...before,depth:5},after).code,"best");
 assert.equal(classify(fen,"e6g8",point(15,"e6g8"),after).code,"best");
 const {frames}=readPgn(EXAMPLE);
 assert.equal(classify(frames[12].fen,"c4f7",point(15,"c4f7",-.5),point(15)).code,"great");
 assert.equal(classify(frames[12].fen,"c4f7",point(15,"c4f7",15),point(15)).code,"best");
});
test("a second line needs matching depth and missing evaluations stay uncounted",()=>{
 const {frames}=readPgn(EXAMPLE);
 const a={depth:11,index:1,cp:30,pv:["e7e5"]},b={depth:10,index:2,cp:-140,pv:["g7g6"]};
 assert.equal(reading(a,frames[1].fen,b).second,undefined);
 assert.equal(reading(a,frames[1].fen,{...b,depth:11}).second,1.4);
 const rows=reviewedMoves(frames,[point(.2),null,point(.3),point(.4)]);
 assert.deepEqual(rows.map(m=>[m.ply,m.code,m.side]),[[3,"book","w"]]);
});
