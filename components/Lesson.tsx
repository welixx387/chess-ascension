"use client";
import { useMemo, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, RotateCcw, Repeat2 } from "lucide-react";
import { Board } from "./Board";
import { fromFen, playUci, side } from "@/lib/chess";
import type { Lesson, GradeQuestion } from "@/lib/types";
import Link from "next/link";
import {Compare,SkillBars} from "./Diagrams";
import {QualityIcon} from "./MoveQuality";
import {useLineGrades} from "./LineGrades";
import {LineCheck} from "./LineCheck";
import {guideFrames} from "@/lib/position-guide";
import VisualLesson from "./VisualLesson";

export function Replay({fen,line,branches=[],startAt=0}:{fen:string;line:string;branches?:string[];startAt?:number}) {
  const [branch,setBranch]=useState(0);
  const [at,setAt]=useState(startAt);
  const [flipped,setFlip]=useState(false);
  const [variation,setVariation]=useState<string>();
  const current=[line,...branches][branch];
  const frames=useMemo(()=>guideFrames(fen,current,""),[fen,current]);
  const frame=frames[at];
  const jump=(n:number)=>{setAt(Math.max(0,Math.min(frames.length-1,n)));setVariation(undefined);};
  const grades=useLineGrades(variation?undefined:frames,at,jump);
  return <div>
    {branches.length>0&&<label className="field small">Линия<select aria-label="Линия" value={branch} onChange={e=>{setBranch(+e.target.value);jump(startAt);}}>
      <option value="0">Основная</option>{branches.map((_,i)=><option key={i} value={i+1}>Вариант {i+1}</option>)}</select></label>}
    {startAt>0&&<button type="button" className="plain highlight" onClick={()=>jump(startAt)}>К позиции выбора · {side(frames[startAt].fen).toLowerCase()} ходят</button>}
    <Board quality={grades.at(at)} guide={variation?undefined:frame} fen={variation||frame.fen} flipped={flipped} marked={variation?undefined:frame.move} onMove={move=>{
      try{const b=fromFen(variation||frame.fen);playUci(b,move);setVariation(b.fen());return true;}catch{return false;}
    }}/>
    <div className="board-tools">
      <button className="iconbtn" title="К началу позиции" onClick={()=>jump(0)}><RotateCcw size={17}/></button>
      <button className="iconbtn" title="Предыдущий ход" disabled={at===0} onClick={()=>jump(at-1)}><ChevronLeft size={19}/></button>
      <span>{at} / {frames.length-1}</span>
      <button className="iconbtn" title="Следующий ход" disabled={at===frames.length-1} onClick={()=>jump(at+1)}><ChevronRight size={19}/></button>
      <button className="iconbtn" title="Перевернуть доску" onClick={()=>setFlip(!flipped)}><Repeat2 size={17}/></button>
    </div>
    <div className="move-list" aria-label="Ходы примера">{frames.slice(1).map((f,i)=><button key={i} className={at===i+1?"selected":""} onClick={()=>jump(i+1)}>{frames[i].fen.split(" ")[1]==="w"||i===0?<small>{frames[i].fen.split(" ")[5]}{frames[i].fen.split(" ")[1]==="w"?".":"…"}</small>:""} {f.san} {grades.at(i+1)&&<QualityIcon code={grades.at(i+1)!}/>}</button>)}</div>
    {grades.panel}
    {!variation&&<div className="asc-note"><strong>{frame.title}</strong><p>{frame.text}</p>
      {at>0&&<LineCheck key={at} fen={frames[at-1].fen} move={frame.move} flip={flipped} label="В линии"/>}
    </div>}
    {variation&&<button className="plain highlight" onClick={()=>setVariation(undefined)}>Вернуться к примеру</button>}
  </div>;
}
type Q=Omit<GradeQuestion,"answer"|"explanation">;
type Review={id:string;correct:boolean;answer:string;explanation:string};
type Result={score:number;correct:number;total:number;grade:string;review:Review[];saved:boolean};

function Exam({id,questions,next}:{id:string;questions:Q[];next:string|null}) {
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [index,setIndex]=useState(0);
  const [result,setResult]=useState<Result>();
  const [pending,setPending]=useState(false);
  const [error,setError]=useState("");
  if(!questions.length) return null;
  const q=questions[index];
  const answer=answers[q.id];
  const answered=Object.keys(answers).length;
  function choose(v:string){setAnswers({...answers,[q.id]:v});setError("");}
  async function submit() {
    setPending(true);setError("");
    try {
      const r=await fetch("/api/lesson/"+id,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(answers)});
      const value=await r.json();
      if(!r.ok) throw Error(value.error);
      setResult(value);
    } catch (e) {setError((e as Error).message||"Сбой проверки.");}
    finally{setPending(false);}
  }
  if(result) return <div className="panel result-card">
    <div className="grade">{result.grade}</div>
    <h3>{result.correct} из {result.total} · {result.score}%</h3>
    <p>{result.saved?"Результат сохранён в профиле.":"Результат текущей сессии."} {result.score<80?"Повтори темы, где были ошибки.":"Основные идеи усвоены. Усложни тренировку на доске."}</p>
    <SkillBars rows={result.review.map((r,i)=>({correct:r.correct,skill:questions[i].fen?r.id.startsWith("p-")?"Тактика":"Ходы урока":"Теория"}))}/>
    {result.review.map((r,i)=><details key={r.id} open={!r.correct||undefined}>
      <summary>{r.correct?"Верно":"Проверь ещё раз"} · {questions[i].prompt}</summary>
      {questions[i].fen?<Compare fen={questions[i].fen!} left={[answers[r.id]]} right={[r.answer]} bad={!r.correct} labels={["Твой ход","Пример"]}/>:<p>Твой ответ · {answers[r.id]}</p>}
      {questions[i].fen&&answers[r.id]&&<LineCheck fen={questions[i].fen!} move={answers[r.id]}/>}
      <p>{r.explanation}</p><p className="highlight">Ответ · {r.answer}</p>
    </details>)}
    <div className="row">
      <button className="button secondary" onClick={()=>{setResult(undefined);setAnswers({});setIndex(0);}}>Повторить тест</button>
      {next&&<Link className="button" href={"/academy/"+next}>Следующий урок</Link>}
    </div>
  </div>;
  let position=q.fen;
  let notation;
  if(position&&answer){
    try{const g=fromFen(position);notation=playUci(g,answer).san;position=g.fen();}catch{}
  }
  return <div className="panel exam">
    <div className="spread"><span className="kicker">ЗАДАНИЕ {index+1} / {questions.length}</span><span className="muted">{answered} отвечено</span></div>
    <div className="progressline"><span style={{width:(answered/questions.length*100)+"%"}}/></div>
    <h3>{q.prompt}</h3>
    {position?<div className="exam-board"><span className="muted">{answer?"Выбран ход "+notation:side(position)+" ходят"}</span><Board fen={position} marked={answer} onMove={answer?undefined:v=>{choose(v);return true;}}/>
      {answer&&<button className="plain highlight" onClick={()=>{const copy={...answers};delete copy[q.id];setAnswers(copy);}}>Выбрать другой ход</button>}
    </div>:<div key={q.id} className="stack exam-options">{q.options?.map(opt=><button type="button" aria-pressed={opt===answer} key={opt} className={"option"+(opt===answer?" active":"")} onClick={()=>choose(opt)}>{opt}</button>)}</div>}
    <div className="row exam-nav">
      <button className="button secondary small" disabled={index===0||pending} onClick={()=>setIndex(index-1)}>Назад</button>
      {index<questions.length-1?<button className="button small" onClick={()=>setIndex(index+1)} disabled={!answer||pending}>Дальше</button>:
        <button className="button small" disabled={answered!==questions.length||pending} onClick={submit}>{pending?"Проверяем":"Завершить тест"}</button>}
    </div>
    {error&&<p role="alert" className="bad">{error}</p>}
  </div>;
}
export default function LessonView({id,module,lesson,questions,next}:{id:string;module:string;lesson:Omit<Lesson,"quiz">;questions:Q[];next:string|null}) {
  const [tab,setTab]=useState<"theory"|"test">("theory");
  return <section className="wrap subpage lesson-page">
    <Link href={Number(id.slice(0,2))>=78?"/academy/openings/"+id.slice(0,2):"/academy"} className="back"><ArrowLeft size={15}/> {Number(id.slice(0,2))>=78?"Программа дебюта":"Программа академии"}</Link>
    <div className="page-title"><span className="kicker">{module}</span><h1>{lesson.title}</h1><p>{lesson.goal}</p></div>
    <div className="tabs"><button className={tab==="theory"?"selected":""} onClick={()=>setTab("theory")}>Урок</button><button className={tab==="test"?"selected":""} onClick={()=>setTab("test")}>Тест · {questions.length}</button></div>
    <div hidden={tab!=="theory"}>
      <VisualLesson lesson={lesson} id={id} active={tab==="theory"} exam={()=>{setTab("test");window.scrollTo({top:0,behavior:"smooth"});}}/>
    </div>
    <div hidden={tab!=="test"}><Exam id={id} questions={questions} next={next}/></div>
  </section>;
}
