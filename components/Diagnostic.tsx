"use client";
import {useMemo,useRef,useState} from "react";
import Link from "next/link";
import {ArrowRight,Check,ChevronLeft,ChevronRight,RotateCcw,Repeat2,Undo2,Minus,X,ChartNoAxesColumn} from "lucide-react";
import {fromFen,playUci,side} from "@/lib/chess";
import {LEVELS,THEMES,placementNames} from "@/lib/levels";
import {trainingLink} from "@/lib/training";
import type {diagnose,Task,Review} from "@/lib/diagnostic";
import {Board} from "./Board";
import {Compare,Movie,SkillBars,playLine} from "./Diagrams";
import {LineCheck} from "./LineCheck";

type Response=ReturnType<typeof diagnose>;
type Finished=Extract<Response,{kind:"done"}>&{saved:boolean};
type Props={first:Task;seed:number;total:number};
const resultText=(r:Review)=>r.correct?"Решено":r.skipped?"Пропуск":r.matched?"Частично":"Другой ход";
const outcome=(r:Review)=>r.correct?"win":r.skipped?"skip":"miss";
const black=(q:Task)=>q.fen.split(" ")[1]==="b";

function position(fen:string,moves:string[]){
 const game=fromFen(fen);
 const notation=moves.map(m=>playUci(game,m).san);
 return {fen:game.fen(),notation};
}
function Progress({rows,total}:{rows:Review[];total:number}){
 return <div className="dx-track" aria-label="Ход проверки">
  {Array.from({length:total},(_,i)=>{
   const r=rows[i];
   return <span key={i} data-state={r?outcome(r):i===rows.length?"current":""} title={r?resultText(r):"Позиция "+(i+1)}>
    {r?r.correct?<Check size={15}/>:r.skipped?<Minus size={15}/>:<X size={15}/>:i+1}
   </span>
  })}
 </div>
}

export default function Diagnostic({first,seed:initial,total}:Props){
 const [seed,setSeed]=useState(initial),[task,setTask]=useState(first);
 const [rows,setRows]=useState<Review[]>([]),[answers,store]=useState<string[][]>([]);
 const [steps,line]=useState<string[]>([]),[choice,choose]=useState("");
 const [flip,turn]=useState(black(first));
 const [next,setNext]=useState<Task>(),[finished,finish]=useState<Finished>();
 const [showReport,show]=useState(false),[step,seek]=useState(0);
 const [busy,wait]=useState(false),[error,fail]=useState("");
 const stage=useRef<HTMLElement>(null);
 const review=(next||finished)?rows.at(-1):undefined;
 const frames=useMemo(()=>review?playLine(review.fen,review.line):[],[review]);
 const f=frames[step];
 const draft=position(task.fen,choice?[...steps,choice]:steps);
 const index=rows.length+(review?0:1);
 function focus(){requestAnimationFrame(()=>stage.current?.scrollIntoView({block:"start",behavior:"instant"}))}
 function open(item:Task){
   setTask(item);turn(black(item));choose("");line([]);setNext(undefined);seek(0);fail("");focus();
 }
 async function send(skip=false,restart=false){
   if(busy||(!restart&&!skip&&!choice))return;
   const key=restart?(seed+1)%1_000_000_000:seed;
   const sheet=restart?[]:[...answers,[...steps.filter((_,i)=>i%2===0),skip?"":choice]];
   wait(true);fail("");
   try{
     const r=await fetch("/api/diagnostic",{method:"POST",headers:{"Content-Type":"application/json"},
       body:JSON.stringify({seed:key,answers:sheet}),signal:AbortSignal.timeout(25000)});
     if(!r.ok)throw Error();
     const res:Response&{saved?:boolean}=await r.json();
     if(restart&&res.kind==="next"){
       setSeed(key);show(false);finish(undefined);setRows([]);store([]);open(res.task);return;
     }
     if(res.kind==="reply"){
       line([...steps,choice,res.move]);choose("");focus();return;
     }
     const last=res.kind==="done"?res.review.at(-1):res.last;
     if(!last)throw Error();
     store(sheet);setRows([...rows,last]);choose("");
     seek(last.correct?last.line.length:Math.min(last.line.length,last.matched*2+1));
     if(res.kind==="next")setNext(res.task);
     else finish({...res,saved:!!res.saved});
     focus();
   }catch{fail("Ответ не получен. Проверь соединение и попробуй ещё раз.")}
   finally{wait(false)}
 }
 return <section className="wrap dx" ref={stage}>
   {showReport&&finished?<Report result={finished} busy={busy} retry={()=>void send(false,true)}/>:
   <>
    <header className="dx-header">
      <div><h1>Проверка уровня</h1><span>Позиция {index} из {total}</span></div>
      <Progress rows={rows} total={total}/>
    </header>
    <div className="dx-stage">
      <div className="dx-play">
       <div className="dx-turn">
        <span><i data-black={black(task)}/>{review?"Разбор позиции":side(task.fen)+" ходят"}</span>
        <span>{review?"Ход "+step+" из "+review.line.length:steps.length?"Ответ · "+draft.notation[steps.length-1]:task.previous?"Ход "+task.previous.slice(0,2)+" → "+task.previous.slice(2,4):task.skill}
         <button title="Перевернуть доску" className="iconbtn" onClick={()=>turn(!flip)}><Repeat2 size={16}/></button>
        </span>
       </div>
       <div className="dx-mobile">{review?resultText(review):steps.length?"Найди продолжение":task.prompt}</div>
       <Board flat theme="silver" key={task.fen} flipped={flip} fen={f?.fen??draft.fen}
         guide={f} marked={f?f.move:choice||steps.at(-1)||task.previous}
         onMove={busy||review||choice?undefined:move=>{choose(move);return true}}/>
       {review&&<div className="dx-replay">
         <button className="iconbtn" title="На ход назад" disabled={!step} onClick={()=>seek(step-1)}><ChevronLeft size={17}/></button>
         <div><button aria-pressed={step===0} onClick={()=>seek(0)}>Старт</button>
         {frames.slice(1).map((m,i)=><button key={i} aria-pressed={step===i+1} onClick={()=>seek(i+1)}>{m.san}</button>)}</div>
         <button className="iconbtn" title="На ход вперёд" disabled={step===frames.length-1} onClick={()=>seek(step+1)}><ChevronRight size={17}/></button>
       </div>}
      </div>
      <aside className="dx-card" key={task.fen}>
        <div className="dx-difficulty"><span>{task.skill} · Сложность {task.tier+1} / 7</span>
         <div>{LEVELS.map((_,i)=><i key={i} data-on={i<=task.tier} style={{height:6+i*3}}/>)}</div>
        </div>
        {review?<div className="dx-feedback" data-state={outcome(review)}>
          <h2>{review.correct?"Точно!":review.skipped?"Задача пропущена":review.matched?"Начало верное":"Разберём ход"}</h2>
          <p>{review.correct?"Комбинация найдена.":review.skipped?"Посмотри, как решается эта позиция.":"Выбранный ход не совпал с решением."}</p>
          <button className="button dx-go" onClick={()=>{if(next)open(next);else{show(true);focus()}}}>{finished?"Узнать результат":"Дальше"}<ArrowRight size={18}/></button>
          <div className="dx-hint"><b>{THEMES[review.tag]}</b><p>{review.why}</p>
          {f&&<p><b>{f.san||"Старт"}</b> · {f.text}</p>}</div>
          <Deviation row={review} flip={flip}/>
        </div>:<>
          <h2>{steps.length?"Найди продолжение":task.prompt}</h2>
          {steps.length>0?<p className="dx-reply" role="status">Ответ соперника · <b>{draft.notation[steps.length-1]}</b></p>:
            <p className="dx-instruction">Сделай ход на доске и подтверди его. Если потребуется продолжение, соперник ответит сам.</p>}
          <div className="dx-pick" role="status">
            {choice?<><span>Твой ход <b>{draft.notation.at(-1)}</b></span>
            <button disabled={busy} onClick={()=>choose("")}><Undo2 size={16}/>Изменить</button></>:
            <span>Выбери фигуру и поле</span>}
          </div>
          <button className="button dx-go" disabled={!choice||busy} onClick={()=>void send()}>{busy?"Проверяем…":"Подтвердить ход"} <ArrowRight size={17}/></button>
          <button className="plain dx-skip" disabled={busy} onClick={()=>void send(true)}>Не знаю, пропустить</button>
          <div className="dx-info"><ChartNoAxesColumn size={17}/><span>Без таймера. Сложность растёт после решения и снижается после ошибки или пропуска.</span></div>
        </>}
      </aside>
    </div>
   </>}
   {error&&<p className="dx-error" role="alert">{error}</p>}
 </section>
}

function Deviation({row,flip}:{row:Review;flip:boolean}){
 const wrong=row.played[row.matched];
 if(!wrong)return null;
 const ply=row.matched*2;
 const before=position(row.fen,row.line.slice(0,ply)).fen;
 return <div className="dx-deviation">
   <p>Твой ход <b>{position(before,[wrong]).notation[0]}</b> · в решении <b>{position(before,[row.line[ply]]).notation[0]}</b></p>
   <details><summary>Сравнить на доске</summary>
    <Compare fen={before} left={[wrong]} right={row.line.slice(ply)} labels={["Твой ход","Решение"]} flip={flip}/>
   </details>
   <LineCheck fen={before} move={wrong} flip={flip}/>
 </div>
}

function Report({result:r,busy,retry}:{result:Finished;busy:boolean;retry:()=>void}){
 const enough=r.attempted>=5;
 const [active,select]=useState(-1);
 const weak=r.review.filter(x=>!x.correct).sort((a,b)=>a.tier-b.tier)[0];
 const [,,goal]=LEVELS[r.index];
 const rating=[800,800,1000,1400,1700,2000,2300][r.index];
 return <div className="dx-report">
  <div className="dx-summary">
   <div className="dx-card">
    <span className="dx-kicker">{enough?"Рекомендуемый учебный уровень":"Недостаточно данных"}</span>
    <h1>{enough?placementNames[r.index]:"Попробуй ещё раз"}</h1>
    <p>{enough?"Ступень "+(r.index+1)+" из 7 · "+goal:"Чтобы подобрать уровень, сделай хотя бы один ход в пяти разных позициях."}</p>
    <div className="dx-score"><b>{r.correct} из {r.total}</b> решено полностью · пропусков {r.skipped}</div>
    <Progress rows={r.review} total={r.total}/>
    {enough&&<><p>Ориентир для занятий по результатам задач на доске. Это не рейтинг Эло.</p>
     <details><summary>Как выбран уровень</summary><p>Учитываем полные решения и сложность. Для перехода выше основ нужны две решённые позиции этой ступени или выше. Число полных решений должно быть не меньше номера ступени. Первые ходы незавершённых комбинаций видны в разборе.</p></details>
     <small>{r.saved?"Сохранено в кабинете":"Результат доступен на этой странице"}</small></>}
   </div>
   <div className="dx-card">
    <h2>Навыки</h2><SkillBars rows={r.review}/>
    {enough&&<><p>{weak?"Начни с темы «"+THEMES[weak.tag]+"». Вернись к позиции № "+(r.review.indexOf(weak)+1)+" и попробуй решить её по памяти.":"Все позиции решены. Попробуй серию с возрастающей сложностью."}</p>
     <Link href={weak?trainingLink(weak.tag,rating):"/training?mode=ladder&rating=2300"} className="button dx-go">{weak?"Тренировать тему":"Пройти лестницу"}<ArrowRight size={16}/></Link>
     <Link href={"/academy?level="+r.index} className="plain dx-skip">Программа твоего уровня →</Link></>}
    <button className="button secondary dx-go" disabled={busy} onClick={retry}><RotateCcw size={16}/>{busy?"Подбираем позиции…":"Пройти заново"}</button>
   </div>
  </div>
  <h2>Разбор всех позиций</h2>
  {r.review.map((row,i)=><div className="dx-row" key={i}>
    <button aria-expanded={active===i} onClick={()=>select(active===i?-1:i)}>
      <span>{i+1}. {row.skill} · {THEMES[row.tag]}</span><b data-state={outcome(row)}>{resultText(row)}</b>
    </button>
    {active===i&&<div className="dx-detail"><p>{row.prompt} · Сложность {row.tier+1} / 7</p>
     <RepeatProblem row={row}/>
     {row.id&&<a href={"https://lichess.org/training/"+row.id} target="_blank" rel="noreferrer">Задача на Lichess ↗</a>}
    </div>}
  </div>)}
 </div>
}

function RepeatProblem({row}:{row:Review}){
 const [practice,setPractice]=useState(!row.correct);
 const [step,advance]=useState(0),[miss,setMiss]=useState(false),[flip,turn]=useState(black(row));
 const [mate,setMate]=useState<{fen:string;move:string}>();
 const positionNow=position(row.fen,row.line.slice(0,step));
 if(!practice)return <>
   <Movie fen={row.fen} line={position(row.fen,row.line).notation.join(" ")} flip={flip}/>
   <p>{row.why}</p>
   <Deviation row={row} flip={flip}/>
   <button className="button secondary small" onClick={()=>{advance(0);setMiss(false);setMate(undefined);setPractice(true)}}>Решить по памяти</button>
 </>;
 const done=step>=row.line.length;
 return <div className="dx-repeat">
   <div className="dx-turn"><span>{done?"Решено":side(row.fen)+" ходят"}</span>
    <button className="iconbtn" title="Перевернуть доску" onClick={()=>turn(!flip)}><Repeat2 size={16}/></button>
   </div>
   <Board flat theme="silver" fen={mate?.fen??positionNow.fen} flipped={flip} marked={mate?.move??row.line[step-1]??row.previous} onMove={done?undefined:move=>{
      const g=fromFen(positionNow.fen);
      playUci(g,move);
      if(g.isCheckmate()){setMate({fen:g.fen(),move});setMiss(false);advance(row.line.length);return true}
      if(move!==row.line[step]){setMiss(true);return false}
      setMiss(false);advance(Math.min(step+2,row.line.length));return true;
   }}/>
   <p role="status">{done?"Получилось! Повтор не меняет результат теста.":miss?"В решении другой ход. Попробуй ещё раз.":step?"Соперник ответил "+positionNow.notation.at(-1)+". Продолжай.":"Попробуй ещё раз без подсказок. Оценка уже выставлена."}</p>
   <button className="button secondary small" onClick={()=>setPractice(false)}>Посмотреть разбор</button>
 </div>
}
