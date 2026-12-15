import type {Square} from "chess.js";
import {fromFen,lineFrom,NAMES} from "./chess";

type Frame=ReturnType<typeof lineFrom>[number];
type Tip=[string,string];
const alien:Record<string,Tip>={
 "9:Ng5":["Нажим на f7","Конь с g5 смотрит на f7. Представь его на этом поле — под удар попадут сразу две тяжёлые фигуры."],
 "10:h6":["Коня прогоняют","Пешка h6 бьёт на g5. Теперь у белых есть выбор — отвести коня или пожертвовать его на f7."],
 "11:Nxf7":["Вилка на ферзя и ладью","Конь одновременно атакует d8 и h8. Но чёрный король рядом и может забрать коня."],
 "12:Kxf7":["Король теряет рокировку","У чёрных лишний конь за пешку. Король потерял право на рокировку, и у белых есть время для атаки."],
 "13:Nf3":["Второй конь вступает в игру","Следующая идея белых — Ne5+ с шахом. Проверь, как чёрные могут прикрыть короля."],
 "10:Bf5":["Чёрные выбирают развитие","Слон вышел на f5 вместо хода пешкой h. Сравни с основной линией — белые могут усилить нажим без жертвы."],
 "11:Bc4":["Два удара по f7","Слон c4 и конь g5 атакуют одну пешку. Чёрные могут перекрыть диагональ ходом …e6."],
 "12:e6":["Диагональ закрыта","Пешка e6 перекрывает слону путь к f7. Теперь эту пешку f7 атакует только конь."],
 "13:N1f3":["Развитие без жертвы","На f3 идёт конь с g1. Цифра 1 отличает его от второго коня, который остался на g5."],
 "14:Qd5":["Ферзь на одной диагонали с королём","Найди поле, с которого слон сможет связать ферзя с королём f7."],
 "15:Bc4":["Связка по диагонали","За ферзём d5 стоит король f7. Если ферзь возьмёт слона, белые получат вилку."],
 "16:Qxc4":["Ферзь заходит в ловушку","С поля e5 белый конь сможет атаковать сразу c4 и f7."],
 "17:Ne5+":["Вилка с шахом","У чёрных под ударом ферзь c4, но сначала нужно спасти короля."],
 "14:Bg4":["Относительная связка","Если конь f3 уйдёт, слон увидит ферзя d1. Посмотри, как белые выигрывают темп шахом."],
 "15:Ne5+":["Шах с выигрышем темпа","Конь атакует короля f7. Чёрные сначала должны ответить на шах."],
 "14:c5":["Подрыв центра","Пешка c5 атакует d4 и ставит под вопрос поддержку поля e5."],
 "21:O-O-O":["Ладья выходит на d1","После длинной рокировки ладья смотрит в сторону ферзя d8 через пешку d4."],
};
const values={k:10,q:9,r:5,b:3,n:3,p:1};
const upper=(s:string)=>s[0].toUpperCase()+s.slice(1);
export function describe(frame:Frame,index:number,id:string) {
 const game=fromFen(frame.fen);
 const from=frame.move.slice(0,2),to=frame.move.slice(2,4) as Square;
 const pieces=game.board().flat().filter(p=>p!==null);
 const actor=to&&game.get(to);
 const targets=actor?pieces.filter(p=>p.color!==actor.color&&game.attackers(p.square,actor.color).includes(to))
   .sort((a,b)=>values[b.type]-values[a.type]).slice(0,2):[];
 // Trace the line through an attacked piece up to the next occupied square.
 let pin:{front:Square;behind:Square}|undefined;
 if(actor&&"brq".includes(actor.type)){
   for(const t of targets){
     if(t.type==="k")continue;
     const dx=Math.sign(t.square.charCodeAt(0)-to.charCodeAt(0));
     const dy=Math.sign(+t.square[1]-Number(to[1]));
     let x=t.square.charCodeAt(0)+dx,y=+t.square[1]+dy;
     while(x>=97&&x<=104&&y>=1&&y<=8){
       const sq=(String.fromCharCode(x)+y) as Square,p=game.get(sq);
       if(p){
         if(p.color===t.color&&values[p.type]>values[t.type])pin={front:t.square,behind:sq};
         break;
       }
       x+=dx;y+=dy;
     }
     if(pin)break;
   }
 }
 const squareNames=targets.map(p=>NAMES[p.type]+" "+p.square).join(", ");
 const checked=game.inCheck()?pieces.find(p=>p.color===game.turn()&&p.type==="k")?.square:undefined;
 const move=actor?upper(NAMES[actor.type])+" "+from+" → "+to:"Исходная позиция";
 const label=frame.san.includes("#")?"Мат":checked?"Шах":frame.san.startsWith("O-O")?"Рокировка":frame.san.includes("=")?"Превращение":frame.san.includes("x")?"Взятие":actor?upper(NAMES[actor.type])+" на "+to:"Старт";
 const message=game.isCheckmate()?"У короля нет легальной защиты от шаха.":game.isStalemate()?"Пат. У стороны, которой принадлежит ход, нет легальных ходов, а шаха нет.":game.isInsufficientMaterial()?"Ничья. Мат оставшимися фигурами невозможен.":checked?"Шах королю на "+checked+".":frame.san.startsWith("O-O")?"Король и ладья меняют положение за один ход.":targets.length?"Под ударом — "+squareNames+".":frame.move?"Ходят "+(game.turn()==="w"?"белые":"чёрные")+".":"Посмотри, как изменится расположение фигур после первого хода.";
 const tip=id.startsWith("93-")?alien[index+":"+frame.san]:undefined;
 const fork=targets.length===2&&targets.every(p=>p.type!=="p");
 const detail=pin&&!checked?"Связка по линии "+to+"–"+pin.behind+". За фигурой на "+pin.front+" стоит "+NAMES[game.get(pin.behind)!.type]+" "+pin.behind+".":
   fork&&!game.isGameOver()?"Двойное нападение. Под ударом "+squareNames+".":message;
 return {from,to,pieces,targets,checked,pin,label,title:tip?.[0]??move,text:tip?.[1]??detail};
}

export function guideFrames(fen:string,line:string,id:string){
 return lineFrom(fen,line).map((f,i)=>({...f,...describe(f,i,id)}));
}
export type GuideFrame=ReturnType<typeof guideFrames>[number];
export function landmarks(frames:GuideFrame[],start:number){
 const last=frames.length-1,first=Math.min(start+1,last);
 if(last-first<2)return [...new Set([Math.min(start,last),first,last])];
 let peak=first+1,best=-Infinity;
 for(let i=first+1;i<last;i++){
   const f=frames[i];
   const score=(f.checked?6:0)+(f.san.includes("x")?3:0)+f.targets.reduce((v,t)=>v+values[t.type],0)-Math.abs(i-(first+last)/2)*.4;
   if(score>best){best=score;peak=i;}
 }
 return [first,peak,last];
}
