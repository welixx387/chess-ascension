import {lineFrom} from "./chess";

// Independent public opening landmarks. Protected lesson data stays server-side.
export const starts:Record<number,string>={
 78:"c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2",
 79:"e4 e5 Nc3 Nf6 f4",
 80:"e4 d5 exd5 Qxd5 Nc3 Qa5",
 81:"e4 e5 Nf3 Nc6 Bc4",
 82:"e4 e5 Nf3 Nc6 Bb5",
 83:"d4 d5 Nf3 Nf6 Bf4",
 84:"d4 d5 c4",
 85:"d4 Nf6 c4 e6 g3 d5 Bg2",
 86:"e4 e5 Nf3 Nc6 d4",
 87:"e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6",
 88:"e4 c6 d4 d5",
 89:"e4 e6 d4 d5 e5 c5",
 90:"d4 d5 c4 c6",
 91:"d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O",
 92:"d4 Nf6 c4 e6 Nc3 Bb4",
 93:"e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7",
 94:"e4 e5 d4 exd4 c3 dxc3 Bc4",
 95:"e4 e5 f4",
 96:"e4 e5 Nf3 Nc6 Bc4 Bc5 b4",
 97:"e4 c5 d4 cxd4 c3",
 98:"d4 Nf6 c4 e5",
 99:"d4 Nf6 c4 c5 d5 b5"
};
export function snapshot(lesson:{line:string;fen:string;ply?:number}){
 const moves=lesson.line.trim().split(/\s+/);
 const n=Math.min(lesson.ply??Math.floor(moves.length/2),moves.length-1);
 return {fen:lineFrom(lesson.fen,moves.slice(0,n).join(" ")).at(-1)!.fen,line:moves[n]||""};
}
export function illustration(module:number,i:number){
 if(module===21)return {fen:"6k1/5pp1/7p/8/8/4R3/5PPP/6K1 w - - 0 1",line:["Re8+","Re7","Ra3","Rd3"][i%4]};
 const course=({2:81,6:93,11:82,16:96,26:95} as Record<number,number>)[module]??84;
 const line=starts[course]+" "+({81:"Bc5 O-O Nf6 d3",93:"Kxf7 Nf3",82:"a6 Ba4 Nf6 O-O",96:"Bxb4 c3 Ba5 d4",95:"exf4 Nf3 g5 h4"} as Record<number,string>)[course];
 return {fen:"start",line:line.split(" ").slice(0,3+i%Math.max(1,line.split(" ").length-2)).join(" ")};
}
