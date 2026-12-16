import {getPuzzles,puzzleStart} from "./catalog";
import {fromFen,playUci,NAMES} from "./chess";
import {LEVELS} from "./levels";

export const stages=[
  {skill:"Атака",tags:["mateIn1"]},
  {skill:"Тактика",tags:["fork","pin","hangingPiece","skewer"]},
  {skill:"Дебют",tags:["opening"]},
  {skill:"Эндшпиль",tags:["endgame"]},
  {skill:"Защита",tags:["defensiveMove","equality"]},
  {skill:"Атака",tags:["mateIn2","mateIn3"]},
  {skill:"Тактика",tags:["discoveredAttack","deflection","attraction","sacrifice","fork"]},
  {skill:"Эндшпиль",tags:["pawnEndgame","rookEndgame","promotion","endgame"]},
  {skill:"Защита",tags:["defensiveMove","equality"]},
  {skill:"Расчёт",tags:["long","veryLong","mateIn3"]}
];

const basics=[
 ["6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1","e1e8","Поставь мат за один ход.","mateIn1","Пешки закрывают чёрному королю выход с восьмой горизонтали."],
 ["6k1/8/8/3n4/8/4Q3/8/6K1 b - - 0 1","d5e3","Забери ферзя конём.","hangingPiece","Конь с d5 берёт ферзя на e3. Одного коня для мата больше не хватит."],
 ["rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4","e1g1","Сделай короткую рокировку королём.","castling","Король переходит на g1, ладья на f1. Поля e1, f1 и g1 не атакованы."],
 ["7k/8/8/8/8/8/1p6/7K b - - 0 1","b2b1q","Преврати пешку в ферзя.","promotion","Чёрная пешка доходит до первой горизонтали. Выбери ферзя в меню превращения."],
 ["7k/8/8/8/8/8/4r3/4K3 w - - 0 1","e1e2","Сними шах, взяв нападающую фигуру.","defensiveMove","На e2 ладья без защиты. Король может забрать её и спасти ничью."],
 ["4r1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1","e8e1","Поставь мат за один ход.","backRankMate","Ладья даёт шах по первой горизонтали, а собственные пешки мешают белому королю уйти."],
 ["3q3k/8/8/4N3/8/8/8/6K1 w - - 0 1","e5f7","Напади конём на короля и ферзя одновременно.","fork","Конь на f7 даёт шах на h8 и атакует ферзя на d8."],
 ["7k/8/8/8/8/8/5p2/K7 b - - 0 1","f2f1r","Преврати пешку в ладью.","promotion","Можно выбрать ладью, слона, коня или ферзя. Ладья на f1 даёт шах по горизонтали."],
 ["6k1/8/8/8/8/8/3r4/2B1K3 w - - 0 1","c1d2","Забери ладью белым слоном.","hangingPiece","Слон с c1 бьёт по диагонали. После взятия на доске остаются два короля и слон."],
 ["6k1/4nppp/8/8/8/8/8/6KR b - - 0 1","e7g6","Поставь коня так, чтобы он контролировал h4 и f4.","quietMove","С g6 конь держит оба поля. Из других доступных клеток ни одна не даёт такого контроля."]
];

export type Task={previous?:string;fen:string;skill:string;prompt:string;tier:number};
type Problem=Task&{id:string;line:string[];tag:string;why:string};
export type Review=Problem&{correct:boolean;skipped:boolean;played:string[];matched:number};
const targets=[0,700,1050,1375,1700,2000,2350];
const candidates=new Map<number,Problem[]>();

function explain(fen:string,line:string[]){
 const game=fromFen(fen);
 const first=playUci(game,line[0]);
 const threats=game.board().flat().filter(p=>p&&p.color!==first.color&&p.type!=="p"&&game.attackers(p.square,first.color).includes(first.to))
   .map(p=>NAMES[p!.type]+" "+p!.square);
 if(game.isCheckmate()){
   const king=game.board().flat().find(p=>p?.type==="k"&&p.color===game.turn())!;
   const blocked=game.board().flat().filter(p=>p&&p.color===game.turn()&&p.type!=="k"&&
     Math.abs(p.square.charCodeAt(0)-king.square.charCodeAt(0))<=1&&Math.abs(+p.square[1]-+king.square[1])<=1);
   return "После "+first.san+" король на "+king.square+" не может уйти из-под шаха."+
     (blocked.length?" Поля "+blocked.map(p=>p!.square).join(", ")+" заняты своими фигурами.":" Защитить короля другой фигурой тоже нельзя.");
 }
 const facts:string[]=[];
 if(threats.length>=2)facts.push("После "+first.san+" под ударом сразу две цели — "+threats.slice(0,2).join(" и "));
 else if(game.inCheck())facts.push("После "+first.san+" соперник обязан снять шах"+(game.moves().length===1?" единственным ходом":""));
 else if(first.captured)facts.push("После "+first.san+" с доски уходит "+NAMES[first.captured]+" с "+first.to);
 else if(threats.length)facts.push("После "+first.san+" под ударом "+threats[0]);
 else facts.push("После "+first.san+" проследи за полями, которые теперь контролирует "+NAMES[first.piece]+" на "+first.to);
 const rest=line.slice(1).map(m=>playUci(game,m));
 const last=rest.at(-1);
 if(last){
   if(game.isCheckmate())facts.push(last.san+" завершает атаку матом");
   else if(last.promotion)facts.push("Пешка доходит до "+last.to+" и превращается");
   else if(last.captured)facts.push("В конце варианта "+last.san+" — взятие на "+last.to+". С доски уходит "+NAMES[last.captured]);
   else if(game.inCheck())facts.push("В конце линии "+last.san+" вынуждает соперника отвечать на шах");
   else facts.push("Сравни положение до и после ответа "+rest[0].san+" — теперь доступен ход "+last.san);
 }
 return facts.join(". ")+".";
}

export function poolFor(index:number,tier:number){
 const key=index*7+tier;
 const cached=candidates.get(key);
 if(cached)return cached;
 const {skill,tags}=stages[index];
 if(!tier){
   const [fen,answer,prompt,tag,why]=basics[index];
   return [{fen,skill,prompt,tier,tag,why,id:"",line:[answer]}];
 }
 // A bounded selection for each step keeps this assessment separate from the training queue.
 const eligible=getPuzzles().filter(p=>{
   const n=p.line.split(" ").length;
   return n<=8&&n%2===0&&(index===0||!p.tags.includes("mateIn1"))&&tags.some(t=>p.tags.includes(t));
 }).sort((a,b)=>Math.abs(a.rating-targets[tier])-Math.abs(b.rating-targets[tier]));
 const pool:Problem[]=[];
 for(const p of eligible){
   const {game,moves}=puzzleStart(p);
   if(game.turn()!==(index%2?"b":"w")||game.moves().length<2)continue;
   const tag=tags.find(t=>p.tags.includes(t))!;
   const mate=["mateIn1","mateIn2","mateIn3"].find(t=>p.tags.includes(t));
   const prompt=mate?"Поставь мат "+(moves.length===1?"за один ход.":moves.length===3?"за два хода.":"за три хода."):
     p.tags.includes("equality")?"Найди способ удержать равновесие.":
     skill==="Защита"?"Найди лучший ответ на угрозу.":
     skill==="Эндшпиль"?"Найди сильнейшее продолжение в окончании.":
     skill==="Дебют"?"Как использовать ошибку в дебюте?":"Найди сильнейшее продолжение.";
   const fen=game.fen();
   pool.push({skill,fen,id:p.id,tier,prompt,line:moves,tag:mate??tag,previous:p.line.split(" ")[0],why:explain(fen,moves)});
   if(pool.length===6)break;
 }
 if(pool.length<2)throw Error("Недостаточно позиций");
 candidates.set(key,pool);
 return pool;
}

export function selectProblem(seed:number,index:number,tier:number,used:Review[]){
 const pool=poolFor(index,tier).filter(q=>!used.some(row=>row.fen===q.fen));
 return pool[(seed+Math.floor(seed/(index+2))+index*17)%pool.length];
}
export function question({fen,skill,prompt,tier,previous}:Problem):Task{
 return {fen,skill,prompt,tier,previous};
}
export function placement(rows:Review[]){
 const solved=rows.filter(r=>r.correct).map(r=>r.tier).sort((a,b)=>b-a);
 const attempted=rows.filter(r=>r.played.length).length;
 // Two independent successes at or above the level, plus enough complete solutions.
 const index=Math.min(solved[1]??0,Math.max(0,solved.length-1));
 return {index,level:LEVELS[index][0],correct:solved.length,total:rows.length,attempted,skipped:rows.filter(r=>r.skipped).length};
}

export function diagnose(seed:number,answers:string[][]){
 let tier=1;
 const review:Review[]=[];
 for(let i=0;i<stages.length;i++){
   const problem=selectProblem(seed,i,tier,review);
   const chosen=answers[i];
   if(!chosen)return {kind:"next" as const,task:question(problem),last:review.at(-1)};
   const game=fromFen(problem.fen);
   const line=[...problem.line],played:string[]=[];
   let matched=0,correct=false,skipped=false;
   for(const [j,value] of chosen.entries()){
     if(!value)skipped=true;
     else{
       playUci(game,value);
       played.push(value);
       if(game.isCheckmate()){
         line.splice(j*2,line.length,value);
         matched++;correct=true;
       }else if(value===line[j*2]){
         matched++;
         const reply=line[j*2+1];
         if(reply){
           if(j===chosen.length-1){
             if(i!==answers.length-1)throw Error("Пропущен ход");
             return {kind:"reply" as const,move:reply};
           }
           playUci(game,reply);
           continue;
         }
         correct=true;
       }
     }
     if(j!==chosen.length-1)throw Error("Лишний ход");
   }
   const why=line.join()===problem.line.join()?problem.why:explain(problem.fen,line);
   review.push({...problem,why,line,played,matched,correct,skipped});
   tier=Math.min(6,Math.max(0,tier+(correct?1:-1)));
 }
 return {kind:"done" as const,...placement(review),review};
}
