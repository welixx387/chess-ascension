import {fromFen,lineFrom,playUci,uci} from "./chess";
import {starts} from "./illustrations";
import type {Reading} from "./review";

export const qualities=[
 {code:"brilliant",title:"Блестящий ход",symbol:"!!",color:"#42dfd1",hint:"Первый выбор движка с предложением жертвы фигуры. Позиция остаётся примерно равной или лучше."},
 {code:"great",title:"Замечательный ход",symbol:"!",color:"#71bdff",hint:"Первый выбор движка. Вторая линия хуже минимум на 1,50 пешки и не даёт большого перевеса."},
 {code:"best",title:"Сильнейший ход",symbol:"★",color:"#bddf65",hint:"Первый ход Stockfish или немедленный мат."},
 {code:"excellent",title:"Отлично",symbol:"",color:"#9ed66c",hint:"Альтернатива с потерей не более 0,20 пешки."},
 {code:"good",title:"Хорошо",symbol:"✓",color:"#b0c9a5",hint:"Потеря больше 0,20 и меньше 0,65 пешки."},
 {code:"book",title:"Теоретический ход",symbol:"",color:"#dbbca0",hint:"Позиция и ход входят в подборку известных дебютных вариантов академии. Существенной потери нет."},
 {code:"inaccuracy",title:"Неточность",symbol:"?!",color:"#ffcf53",hint:"Потеря от 0,65 до 1,49 пешки."},
 {code:"mistake",title:"Ошибка",symbol:"?",color:"#ff994c",hint:"Потеря от 1,50 до 2,99 пешки."},
 {code:"blunder",title:"Зевок",symbol:"??",color:"#ff6467",hint:"Потеря от 3 пешек или допущенный форсированный мат."},
 {code:"missed",title:"Упущенная победа",symbol:"−",color:"#f6b934",hint:"Был мат или перевес от 3 пешек, осталось не больше 0,75 пешки или перевес перешёл к сопернику."}
] as const;
export type Quality=typeof qualities[number]["code"];
export const qualityByCode=Object.fromEntries(qualities.map(q=>[q.code,q])) as Record<Quality,typeof qualities[number]>;

const openingKey=(fen:string,move:string)=>fen.split(" ").slice(0,4).join(" ")+" "+move;
let book:Set<string>|undefined;
export function isBookMove(fen:string,move:string){
 if(+fen.split(" ")[5]>10)return false;
 if(!book){
  book=new Set();
  for(const line of [...Object.values(starts),
   "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+",
   "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O d6",
   "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6",
   "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6",
   "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4",
   "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O",
   "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6",
   "Nf3 d5 g3 Nf6 Bg2 g6 O-O Bg7"]){
    const frames=lineFrom("start",line);
    for(let i=1;i<frames.length;i++)book.add(openingKey(frames[i-1].fen,frames[i].move));
  }
 }
 return book.has(openingKey(fen,move));
}
export function lossGrade(loss:number):Quality{
 return loss>=3?"blunder":loss>=1.5?"mistake":loss>=.65?"inaccuracy":loss>.20?"good":"excellent";
}

const cost={p:1,n:3,b:3,r:5,q:9,k:0};
// Count an offered piece only if a legal capture leaves a material deficit
// even after the best immediate recapture on that square.
function sacrifice(fen:string,move:string,response?:string){
 const game=fromFen(fen);
 if(game.moves().length<2)return false;
 const played=playUci(game,move);
 if(played.promotion)return false;
 const gain=played.captured?cost[played.captured]:0;
 for(const capture of game.moves({verbose:true})){
  if(!capture.captured||cost[capture.captured]<3||capture.promotion)continue;
  if(capture.to!==played.to&&uci(capture)!==response)continue;
  const deficit=cost[capture.captured]-gain;
  if(deficit<2)continue;
  const reply=fromFen(capture.after);
  const recapture=reply.moves({verbose:true}).some(m=>m.to===capture.to);
  if(deficit-(recapture?cost[capture.piece]:0)>=2)return true;
 }
 return false;
}

export function classify(fen:string,move:string,before:Reading,after:Reading){
 const sign=fen.split(" ")[1]==="w"?1:-1;
 const start=before.value*sign,end=after.value*sign;
 const best=before.pv[0]===move, mate=after.mate===0&&end>0;
 const loss=best||mate?0:Math.max(0,Math.round((start-end)*100)/100);
 const verdict=(code:Quality)=>({code,loss});
 if(mate)return verdict("best");
 if(!best&&start>=3&&end<=.75)return verdict("missed");
 if(!best&&after.mate!==undefined&&end<0&&before.mate===undefined)return verdict("blunder");
 if(loss>=.65)return verdict(lossGrade(loss));
 if(isBookMove(fen,move))return verdict("book");
 if(!best)return verdict(lossGrade(loss));
 const second=before.second;
 if(before.depth>=8&&after.depth>=8&&second!==undefined&&start>=-.35&&end>=-.35){
  const alternative=second*sign;
  if(start-alternative>=.5&&sacrifice(fen,move,after.pv[0]))return verdict("brilliant");
  if(start-alternative>=1.5&&alternative<1)return verdict("great");
 }
 return verdict("best");
}
