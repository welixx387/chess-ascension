import fs from "node:fs";
import path from "node:path";
import { Chess } from "chess.js";
import names from "./modules.json";
import { levelOf, THEMES } from "./levels";
import { getOpeningLesson } from "./openings";
import { fromFen, lineFrom, playUci, uci } from "./chess";
import type { Lesson, Module, Puzzle, GradeQuestion } from "./types";

export const lessonId = (mod:number, nth:number) => String(mod).padStart(2,"0")+"-"+String(nth).padStart(2,"0");
// Standalone public studies have their own module IDs. Never mark a premium
// file free based on a matching module number.
const studies:Record<number,Lesson[]> = JSON.parse(fs.readFileSync(
  path.join(process.cwd(),"content","studies.json"),"utf8"));
const supplement = (name:string):Record<number,Lesson[]> => {
  const file=path.join(process.cwd(),"content",name);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,"utf8")) : {};
};
const openWorkshops = supplement("workshops.json");
const proWorkshops = supplement("workshops-pro.json");
const publicModule = (mod:number) => mod===1 || Object.hasOwn(studies,mod);
const lessonsByModule = new Map<number,Lesson[]>();
function readModule(mod:number):Lesson[] {
  if (!Number.isInteger(mod) || mod<1 || mod>names.length) return [];

  const stored = lessonsByModule.get(mod);
  if(stored) return stored;
  const file=path.join(process.cwd(),"content",String(mod).padStart(2,"0")+".json");
  const base:Lesson[]=studies[mod] ?? (fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,"")) : []);
  // No supplement without its originals, even in a local free-only build.
  const extra=(publicModule(mod)?openWorkshops:proWorkshops)[mod] ?? [];
  const lessons=base.length ? [...base,...extra] : [];
  lessonsByModule.set(mod,lessons);
  return lessons;
}
export function catalog():Module[] {
  return names.map((title,i)=>({id:i+1,title,level:levelOf(i+1),lessons:readModule(i+1).map((value,j)=>({
    id:lessonId(i+1,j+1),title:value.title,free:publicModule(i+1)
  }))}));
}
export function getLesson(id:string) {
  if(!/^\d\d-\d\d$/.test(id)) return null;
  const [mod,nth]=id.split("-").map(Number);
  const opening=getOpeningLesson(mod,nth);
  if(opening) {
    return {
      lesson:opening.lesson,id,mod,nth,free:opening.course.free,module:opening.course.title,
      next:opening.next?lessonId(mod,opening.next):null,
      openingExercise:opening.exercise,
    };
  }
  const lesson=readModule(mod)[nth-1];
  return lesson ? {lesson,id,mod,nth,free:publicModule(mod), module:names[mod-1],next:readModule(mod)[nth]?lessonId(mod,nth+1):null} : null;
}
let pool:Puzzle[]|undefined;
export function getPuzzles() {
  if(pool) return pool;
  const file=path.join(process.cwd(),"data","puzzles.json");
  if(!fs.existsSync(file)) return [];
  const rows=JSON.parse(fs.readFileSync(file,"utf8")) as [string,string,string,number,string,string][];
  pool=rows.map(([id,fen,line,rating,tags,url])=>({id,fen,line,rating,tags:tags.split(" "),url}));
  return pool;
}
export function puzzleStart(p:Puzzle) {
  const [setup,...moves]=p.line.split(" ");
  const game=new Chess(p.fen);
  playUci(game,setup);
  return {game,moves};
}
// Only deterministic course questions are cached, never a learner's answers.
const exams=new Map<string,GradeQuestion[]>();
export function lessonExam(id:string):GradeQuestion[] {
  const cached=exams.get(id);
  if(cached) return cached;
  const questions=buildExam(id);
  if(questions.length) exams.set(id,questions);
  return questions;
}

const groups=new Map<string,Puzzle[]>();
function nearest(theme:string,rating:number) {
  const key=theme+":"+rating;
  const cached=groups.get(key);
  if(cached) return cached;
  const rows=getPuzzles().filter(p=>p.tags.includes(theme)&&p.line.includes(" "))
    .sort((a,b)=>Math.abs(a.rating-rating)-Math.abs(b.rating-rating)).slice(0,260);
  groups.set(key,rows);
  return rows;
}
function buildExam(id:string):GradeQuestion[] {
  const item=getLesson(id);
  if(!item) return [];
  const lesson:Lesson=item.lesson;
  const quiz:GradeQuestion[]=lesson.quiz.map(([prompt,answer,wrongA,wrongB,explanation],n)=>{
    const options=[answer,wrongA,wrongB];
    const rotate=(item.mod+item.nth+n*2)%3;
    return {id:"q"+n,prompt,answer,explanation,options:[...options.slice(rotate),...options.slice(0,rotate)]};
  });
  const frames=lineFrom(lesson.fen,lesson.line);
  const exercise="openingExercise" in item?item.openingExercise:undefined;
  const ply=exercise?.ply??lesson.ply??0;
  const theoryPosition=fromFen(frames[ply].fen);
  const first=frames[ply+1];
  if(first) {
    const onlyMove=theoryPosition.moves().length===1;
    const final=fromFen(first.fen);
    quiz.push({id:"model",prompt:exercise?.prompt??(lesson.ply!==undefined ? "Воспроизведи ход основной линии из позиции выбора." : onlyMove?"Сделай единственный легальный ход.":"Воспроизведи первый ход из разобранного примера."),fen:frames[ply].fen,answer:first.move,explanation:lesson.note,criterion:final.isCheckmate()?"mate":undefined});
  }
  if(exercise) {
    const split=exercise.branchPly;
    if(split!==undefined && lesson.branches?.length) {
      const other=lineFrom(lesson.fen,lesson.branches[0]);
      const move=other[split+1];
      quiz.push({id:"alternative",prompt:"Сыграй продолжение из варианта 1 в точке расхождения с основной линией.",
        fen:other[split].fen,answer:move.move,explanation:move.san+" — "+lesson.theory[2]});
    }
    return quiz;
  }
  // Rehearse the continuation as well as the first move in a workshop.
  const extra=(publicModule(item.mod)?openWorkshops:proWorkshops)[item.mod] ?? [];
  if(extra.includes(lesson) && frames[ply+3]) {
    const next=frames[ply+3];
    quiz.push({id:"follow",prompt:"Продолжи основную линию после ответа "+frames[ply+2].san+".",
      fen:frames[ply+2].fen,answer:next.move,explanation:lesson.theory[1],
      criterion:next.san.endsWith("#")?"mate":undefined});
  }
  const rating=[850,1050,1280,1450,1670,1850,2000][levelOf(item.mod)];
  const nearby=nearest(lesson.theme,rating);
  const wanted=Math.max(0,10-quiz.length);
  const offset=(item.mod*47 + item.nth*13)%Math.max(1,nearby.length);
  const picked=[...nearby.slice(offset),...nearby.slice(0,offset)].slice(0,wanted);
  for(const p of picked) {
    const {game,moves}=puzzleStart(p);
    const fen=game.fen();
    const sans=moves.map(move=>playUci(game,move).san).join(" ");
    const heading=THEMES[lesson.theme] || "Учебная тактика";
    quiz.push({id:"p-"+p.id,prompt:lesson.theme==="mateIn1"?"Поставь мат в один ход.":heading+". Найди ход из решения задачи.",fen,answer:moves[0],criterion:lesson.theme==="mateIn1"?"mate":undefined,explanation:heading+". Линия из базы Lichess — "+sans+". Проверь, что изменилось после ответа соперника. Источник — задача "+p.id+"."});
  }
  return quiz;
}
export function checkAnswer(question:GradeQuestion,value:string) {
  if(!question.fen) return value===question.answer;
  try {
    const game=new Chess(question.fen);
    const played=playUci(game,value);
    return question.criterion==="mate" ? game.isCheckmate() : uci(played)===question.answer;
  } catch { return false; }
}
