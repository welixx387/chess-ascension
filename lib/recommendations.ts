import { Chess } from "chess.js";
import type { PublicGame, Side } from "./platforms";

type Sample={game:PublicGame; moves:string[]; own:string[]};
type Rule={side:Side; start:string; id:number; title:string; lesson:string; why:string};
type Advice={label:string;title:string;href:string;text:string;example:PublicGame;free:boolean;sequence?:string};
const rules:Rule[]=[];
function add(side:Side,id:number,title:string,lesson:string,why:string,...starts:string[]){
  for(const start of starts) rules.push({side,id,title,lesson,why,start});
}
const W="white",B="black";
add(W,93,"Элиен-гамбит","12-03","Против Каро-Канн с ...Nf6 можно подготовить 5.Ng5. При ...h6 жертва на f7 рискованна. Проверь и защиту за чёрных.","e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6","e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nf6");
add(W,93,"Элиен-гамбит","12-03","Это острый запасной вариант против Каро-Канн. Для жертвы нужны ...dxe4, ...Nf6 и ...h6. Если соперник выберет другую схему, не отдавай коня.","e4 c6");
add(W,94,"Северный гамбит","15-01","В знакомой позиции попробуй 3.c3. Сравни возврат пешки конём с жертвой второй пешки ради выхода слонов.","e4 e5 d4 exd4");
add(W,95,"Королевский гамбит","10-01","Ты уже играешь f4. Проверь, как закрывать диагональ h4–e1 и что делать при встречном ...d5.","e4 e5 f4");
add(W,96,"Гамбит Эванса","15-01","Когда чёрный слон на c5, ход b4 позволяет подготовить c3 и d4 с темпом. Сравни с обычной итальянской партией.","e4 e5 Nf3 Nc6 Bc4 Bc5","e4 e5 Bc4 Nc6 Nf3 Bc5");
add(W,97,"Гамбит Смита — Морры","12-01","Против сицилианской сравни раннее d4 и c3 с открытым вариантом. Посмотри, когда соперник может отказаться от пешки.","e4 c5");
add(W,79,"Венская партия","14-01","После Nc3 у тебя остаётся выбор между g3 и гамбитным f4. Отдельно подготовь ответ на ...d5.","e4 e5 Nc3");
add(W,86,"Шотландская партия","14-01","Разбери размен на d4 и расположение фигур после раннего вскрытия центра.","e4 e5 Nf3 Nc6 d4");
add(W,81,"Итальянская партия","15-01","Сравни d3 и c3 с последующим d4. Выбор зависит от того, как чёрные атакуют e4.","e4 e5 Nf3 Nc6 Bc4","e4 e5 Bc4");
add(W,82,"Испанская партия","14-01","Подготовь развитие со слоном на b5 против ...Nc6. Проверь, когда давление на защитника e5 действительно позволяет взять пешку.","e4 e5","e4 e5 Nf3 Nc6 Bb5");
add(W,78,"Английское начало","13-03","После c4 сравни развитие коня на f3 с ранним фианкетто и давлением на d5.","c4");
add(W,83,"Лондонская система","14-03","Если хочешь сохранить знакомое d4, разберись, когда слона стоит развить на f4 до e3.","d4","d4 d5 Bf4","d4 Nf6 Bf4");
add(W,84,"Ферзевый гамбит","13-01","Разбери, когда возвращать пешку c4 и когда выгоднее сначала укрепить центр.","d4 d5 c4","d4 Nf6 c4 e6");
add(W,85,"Каталонское начало","13-03","Посмотри, как слон g2 и пешка c4 вместе создают давление на ферзевом фланге.","d4 Nf6 c4 e6 g3","d4 Nf6 c4 e6 Nf3 d5 g3");
add(B,88,"Защита Каро-Канн","14-02","Ты отвечаешь на e4 симметрично. Для сравнения попробуй ...c6 и ...d5 с опорой на пешку c6. Сыграй несколько тренировочных партий до смены репертуара.","e4 e5");
add(B,90,"Славянская защита","13-02","В твоих партиях часто встречается d4 и ...d5. На случай 2.c4 подготовь ...c6 и сравни этот центр со своим.","d4 d5");
add(B,98,"Будапештский гамбит","14-03","После 1.d4 Nf6 2.c4 можно встретить широкий центр ходом ...e5. Изучи возврат пешки даже при отказе от ловушки.","d4 Nf6 c4","d4 Nf6 c4 e5");
add(B,99,"Волжский гамбит","13-04","После d5 попробуй ...b5. Смысл жертвы в давлении по линиям a и b, поэтому проверь, куда ставить ладьи.","d4 Nf6 c4 c5 d5");
add(B,80,"Скандинавская защита","12-04","Сравни возврат пешки ферзём с ...Nf6 и подготовь отступление после Nc3.","e4 d5");
add(B,87,"Сицилианская защита","12-01","Разбери давление по линии c и ответ на d4, прежде чем учить длинные варианты.","e4 c5");
add(B,88,"Защита Каро-Канн","14-02","Сравни структуры после размена на d5 и ...dxe4. Заодно проверь, успевает ли слон выйти до ...e6.","e4 c6");
add(B,89,"Французская защита","12-02","Подготовь удар ...c5 по центру белых и подключение ферзя к давлению на d4.","e4 e6");
add(B,90,"Славянская защита","13-02","Против d4 и c4 изучи поддержку центра ходом ...c6 и проверь, когда можно удержать пешку c4.","d4 d5 c4");
add(B,91,"Староиндийская защита","13-04","Разбери подрывы ...e5 и ...c5 после фианкетто. Сравни, где появится игра после закрытия центра.","d4 Nf6 c4 g6","d4 Nf6 Nf3 g6");
add(B,92,"Защита Нимцовича","22-01","После Nc3 используй ...Bb4, чтобы влиять на e4. Сравни структуру при двух способах взятия на c3.","d4 Nf6 c4 e6 Nc3");

// Read only the main line. Ignore headers, clocks, annotations and nested variations.
export function firstMoves(pgn:string){
  if(!pgn||pgn.length>45000||/^\s*\[(FEN|SetUp)\s/im.test(pgn))return [];
  const text=pgn.replace(/^\s*\[[^\r\n]*\]\s*$/gm," ").replace(/\{[^}]*\}|;[^\n]*/g," ")
    .replace(/\$\d+|\d+\.{1,3}/g," ").replace(/[()]/g," $& ");
  const board=new Chess(),moves:string[]=[];
  let depth=0;
  for(const raw of text.trim().split(/\s+/)){
    if(raw==="("){depth++;continue;}
    if(raw===")"){if(!depth)return [];depth--;continue;}
    if(depth||raw==="..."||!raw)continue;
    if(/^(1-0|0-1|1\/2-1\/2|\*)$/.test(raw))break;
    const token=raw.replace(/[!?]+$/,"").replace(/^0-0-0/,"O-O-O").replace(/^0-0/,"O-O");
    try{moves.push(board.move(token,{strict:true}).san.replace(/[+#]$/,""));}catch{return [];}
    if(moves.length===24)break;
  }
  return depth?[]:moves;
}

function repertoire(samples:Sample[],side:Side) {
  const games=samples.filter(s=>s.game.userSide===side);
  if(games.length<3)return;
  const candidates=rules.filter(r=>r.side===side).map(rule=>{
    const prefix=rule.start.split(" ");
    const rows=games.filter(s=>prefix.every((m,i)=>s.moves[i]===m));
    const losses=rows.filter(s=>s.game.outcome==="loss");
    return {rule,rows,losses,score:rows.length+losses.length*.5+Math.min(prefix.length,8)*.55};
  }).filter(c=>c.rows.length>=2);
  // A repeated concrete position is more informative than a generic opening move.
  const sorted=candidates.filter(c=>!candidates.some(other=>other.rule.start.startsWith(c.rule.start+" ")&&
    other.rows.length>=Math.max(2,c.rows.length*.35))).sort((a,b)=>b.score-a.score);
  const c=sorted[0];
  if(!c)return;
  const example=(c.losses[0]??c.rows[0]).game;
  const moves=c.rule.start.split(" ").map((m,i)=>i%2?m:(i/2+1)+"."+m).join(" ");
  const advice:Advice={label:side===W?"За белых":"За чёрных",title:c.rule.title,example,
    free:[82,93].includes(c.rule.id),href:"/academy/openings/"+c.rule.id,sequence:moves,
    text:"Такая позиция встретилась в "+c.rows.length+" из "+games.length+" партий этим цветом. Поражений — "+c.losses.length+". "+c.rule.why};
  return {advice,lesson:c.rule.lesson,score:c.score};
}

const lessons:Record<string,string>={
 "10-01":"Темп и ранний выход ферзя","12-01":"Сицилианская защита и центр","12-02":"Подрыв пешечной цепи",
 "12-03":"Каро-Канн и развитие слона","12-04":"Темп на ферзя","13-01":"Как вернуть пешку c4",
 "13-02":"Славянская защита и ход a4","13-03":"Контроль центра с фланга","13-04":"На каком фланге играть",
 "14-01":"Репертуар за белых","14-02":"Репертуар за чёрных","14-03":"Перестановки ходов",
 "15-01":"Когда вскрывать центр","22-01":"Размен на c3 и слабые поля","24-01":"Бюджет времени",
 "27-01":"Как найти причину ошибки","17-01":"Как защитить короля","01-06":"Рокировка без нарушений"
};
export function recommendations(games:PublicGame[]) {
  const unique=new Map(games.filter(g=>g.userSide&&g.outcome).map(g=>[g.platform+":"+g.id,g]));
  const samples:Sample[]=[];
  for(const game of unique.values()){
    const moves=firstMoves(game.pgn);
    if(moves.length<4)continue;
    samples.push({game,moves,own:moves.filter((_,i)=>i%2===(game.userSide===W?0:1))});
  }
  const openings=[repertoire(samples,W),repertoire(samples,B)].filter((v):v is NonNullable<typeof v>=>!!v)
    .sort((a,b)=>b.score-a.score);
  const materials:Advice[]=[];
  function suggest(id:string,text:string,example:PublicGame){
    if(materials.length<2&&!materials.some(x=>x.href.endsWith("/"+id)))
      materials.push({label:"Практика",title:lessons[id],href:"/academy/"+id,free:true,text,example});
  }
  const flags=Array.from(unique.values()).filter(g=>g.timeLoss&&g.outcome==="loss");
  if(flags.length>=2)suggest("24-01","Поражений по времени — "+flags.length+". В примере отметь первый момент, где стоило остановиться и посчитать варианты.",flags[0]);
  const early=samples.filter(s=>s.game.outcome==="loss"&&s.own.slice(0,8).filter(m=>m.startsWith("Q")).length>=2);
  if(early.length>=2)suggest("10-01","В "+early.length+" проигранных партиях ферзь ходил минимум дважды за первые восемь ходов. Проверь, мог ли соперник развиваться с темпом.",early[0].game);
  const exposed=samples.filter(s=>s.game.outcome==="loss"&&s.own.length>=12&&!s.own.some(m=>m.startsWith("O-O")));
  if(exposed.length>=2)suggest("17-01","В "+exposed.length+" поражениях к концу 12-го хода рокировки ещё не было. Посмотри, когда королю впервые угрожал шах.",exposed[0].game);
  for(const [prefix,id,plan] of [
    ["e4 e6","12-02","французской защиты"],["e4 d5","12-04","скандинавской защиты"],
    ["d4 Nf6 c4 g6","13-04","староиндийской защиты"],["d4 Nf6 c4 e6 Nc3 Bb4","22-01","защиты Нимцовича"],
  ]){
    const hits=samples.filter(s=>s.game.userSide==="white"&&s.moves.join(" ").startsWith(prefix+" "));
    if(hits.length>=2)suggest(id,"В партиях белыми часто встречалось "+prefix+" ("+hits.length+"). Изучи идеи "+plan+" и проверь свой ответ.",hits[0].game);
  }
  for(const item of openings)suggest(item.lesson,"Закрепи идею из дебюта «"+item.advice.title+"» на учебной позиции. Затем найди отличие в своей партии.",item.advice.example);
  const loss=samples.find(s=>s.game.outcome==="loss");
  if(loss&&samples.length>=3)suggest("27-01","Начни с поражения в этой выборке. Найди первый момент, когда ответ соперника отличался от твоего расчёта.",loss.game);
  return {count:samples.length,items:[...openings.map(o=>o.advice),...materials]};
}
