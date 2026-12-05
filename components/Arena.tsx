"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Lightbulb, RotateCcw, Target, Timer, Flame, Repeat2 } from "lucide-react";
import { Board } from "./Board";
import { THEMES } from "@/lib/levels";
import { fromFen, playUci, side } from "@/lib/chess";
type Puzzle={id:string;fen:string;moves:string[];rating:number;tags:string[];url:string};
const MODES=[
  {id:"practice",title:"По мотивам",icon:Target},
  {id:"rush",title:"На время",icon:Timer},
  {id:"survival",title:"До ошибки",icon:Flame}
] as const;
type Mode=typeof MODES[number]["id"];
export default function Arena() {
  const [puzzle,setPuzzle]=useState<Puzzle>();
  const [fen,setFen]=useState("");
  const [step,setStep]=useState(0);
  const [rating,setRating]=useState(1200);
  const [tag,setTag]=useState("");
  const [mode,setMode]=useState<Mode>("practice");
  const [error,setError]=useState("");
  const [feedback,setFeedback]=useState("");
  const [busy,setBusy]=useState(false);
  const [state,setState]=useState<"ready"|"solved"|"failed"|"revealed">("ready");
  const [hinted,setHinted]=useState(false);
  const [seconds,setSeconds]=useState<number|null>(null);
  const [score,setScore]=useState(0);
  const [played,setPlayed]=useState<string[]>([]);
  const [marked,setMarked]=useState("");
  const [flipped,setFlip]=useState(false);
  const [stats,setStats]=useState({attempts:0,correct:0});
  const [ended,setEnded]=useState(false);
  const [daily,setDaily]=useState(false);
  const recent=useRef<string[]>([]);
  const begin=useRef(Date.now());
  const deadline=useRef(0);
  const sequence=useRef(0);
  const busyRef=useRef(false);
  async function load(nextTag=tag,nextRating=rating,isDaily=daily) {
    if(busyRef.current)return;
    busyRef.current=true;
    const token=++sequence.current;
    setBusy(true);setError("");setFeedback("");
    try{
      const qs=new URLSearchParams({tag:nextTag,rating:String(nextRating),exclude:isDaily?"":recent.current.join(","),daily:isDaily?"1":"0"});
      const r=await fetch("/api/puzzles?"+qs);
      const p=await r.json();
      if(token!==sequence.current)return;
      if(!r.ok)throw Error(p.error);
      const x=p as Puzzle;
      setPuzzle(x);setFen(x.fen);setStep(0);setState("ready");setHinted(false);setPlayed([]);setMarked("");setFlip(side(x.fen)==="Чёрные");
      recent.current=[x.id,...recent.current].slice(0,40);
      begin.current=Date.now();
    }catch(e){if(token===sequence.current)setError((e as Error).message||"Задача недоступна.");}
    finally{busyRef.current=false;if(token===sequence.current)setBusy(false);}
  }
  useEffect(()=>{
    if(!deadline.current)return;
    const interval=setInterval(()=>{
      const left=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));
      setSeconds(left);
      if(!left){setEnded(true);clearInterval(interval);}
    },200);
    return ()=>clearInterval(interval);
  },[mode,seconds===null]); // timer starts with a new run
  function select(m:Mode,isDaily=false){
    deadline.current=0;setSeconds(null);setMode(m);setDaily(isDaily);setEnded(false);setScore(0);setPuzzle(undefined);
  }
  function start(){
    setEnded(false);setScore(0);
    if(mode==="rush"){deadline.current=Date.now()+180000;setSeconds(180);}
    void load(daily?"":tag,daily?1200:rating,daily);
  }
  async function save(list:string[],hint:boolean,solved:boolean) {
    if(!puzzle)return;
    setStats(s=>({attempts:s.attempts+1,correct:s.correct+Number(solved&&!hint)}));
    try {
      const r=await fetch("/api/puzzles",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:puzzle.id,played:list,hint,seconds:Math.min(3600,Math.floor((Date.now()-begin.current)/1000))})});
      if(!r.ok&&r.status!==409)setError("Попытку не удалось синхронизировать.");
    } catch {setError("Попытку не удалось синхронизировать.");}
  }
  function move(value:string) {
    if(!puzzle||ended||state!=="ready"||busy)return false;
    const game=fromFen(fen);
    const m=playUci(game,value);
    if(value!==puzzle.moves[step]&&!(step===0&&puzzle.tags.includes("mateIn1")&&game.isCheckmate())){
      if(mode==="survival"){setState("failed");void save([...played,value],true,false);setEnded(true);}
      else{setHinted(true);}
      setFeedback(m.san+" не совпадает с линией задачи. "+(mode==="survival"?"Серия закончилась.":"Проверь форсирующие ходы и ответ соперника."));
      return false;
    }
    const list=[...played,value];
    setPlayed(list);
    let next=step+1;
    let last=value;
    if(next<puzzle.moves.length){last=puzzle.moves[next];playUci(game,last);next++;}
    setMarked(last);setFen(game.fen());setStep(next);
    if(next===puzzle.moves.length){
      setState("solved");setScore(s=>s+Number(!hinted));setFeedback("Линия решена. "+puzzle.tags.filter(t=>THEMES[t]).slice(0,3).map(t=>THEMES[t]).join(" · "));
      void save(list,hinted,true);
    }else setFeedback("Ответ соперника сыгран. Найди продолжение.");
    return true;
  }
  function reveal(){
    if(!puzzle||state!=="ready")return;
    const g=fromFen(puzzle.fen);
    const sans=puzzle.moves.map(m=>playUci(g,m).san);
    setFeedback("Линия из базы · "+sans.join(" "));
    setFen(g.fen());setMarked(puzzle.moves.at(-1)||"");setState("revealed");void save([],true,false);
    if(mode==="survival")setEnded(true);
  }
  return <div>
    <div className="modebar">{MODES.map(m=><button key={m.id} disabled={busy} className={mode===m.id&&!daily?"selected":""} onClick={()=>select(m.id)}><m.icon size={17}/>{m.title}</button>)}
      <button disabled={busy} className={daily?"selected":""} onClick={()=>select("practice",true)}>Задача дня</button>
    </div>
    <div className="workbench">
      <div>{puzzle?<Board fen={fen} flipped={flipped} marked={marked} onMove={state==="ready"&&!ended&&!busy?move:undefined}/>:
        <div className="board-placeholder"><Target size={38}/><span>Выбери режим и начни тренировку</span></div>}
        {puzzle&&<div className="board-tools"><button className="iconbtn" title="Перевернуть доску" onClick={()=>setFlip(x=>!x)}><Repeat2 size={17}/></button><span>{state==="ready" && !ended?side(fen)+" ходят":"Позиция после решения"}</span><a className="plain gold" href={"https://lichess.org/training/"+puzzle.id} target="_blank" rel="noreferrer">Lichess</a></div>}
      </div>
      <aside className="panel sidebar-panel">
        <span className="kicker">{daily?"ЗАДАЧА ДНЯ":"ТРЕНИРОВКА ТАКТИКИ"}</span>
        <h2>{puzzle?"Найди продолжение":"Начни тренировку"}</h2>
        <p>{daily?"Одна общая позиция для всех учеников.":mode==="rush"?"Три минуты на серию задач. Начисляй очки за решения без подсказок.":mode==="survival"?"Решай подряд. Первая ошибка завершит серию.":"Выбери мотив и сложность или решай смешанные позиции."}</p>
        {!daily&&<><label className="field">Мотив<select value={tag} onChange={e=>setTag(e.target.value)}><option value="">Все мотивы</option>{Object.entries(THEMES).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
        <label className="field">Сложность<select value={rating} onChange={e=>setRating(+e.target.value)}>{[800,1000,1200,1400,1600,1800,2000,2300,2600].map(x=><option key={x}>{x}</option>)}</select></label></>}
        <div className="training-stats"><div><strong>{score}</strong><span>за серию</span></div><div><strong>{stats.attempts?Math.round(stats.correct/stats.attempts*100)+"%":"—"}</strong><span>точность</span></div><div><strong>{seconds===null?(puzzle?.rating??"—"):Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0")}</strong><span>{seconds===null?"сложность":"время"}</span></div></div>
        {(!puzzle||ended)?<button className="button" onClick={start} disabled={busy}>{ended?<RotateCcw size={17}/>:<Target size={17}/>} {busy?"Загрузка":ended?"Новая серия":"Начать"}</button>:
          <div className="row"><button className="button small" onClick={()=>void load(daily?"":tag,daily?1200:rating,daily)} disabled={busy||daily}><ChevronRight size={17}/> {busy?"Загрузка":"Следующая"}</button>
          <button className="button small secondary" disabled={state!=="ready"||busy} onClick={()=>{setMarked(puzzle.moves[step].slice(0,2));setHinted(true);setFeedback("Начни с фигуры на подсвеченном поле.");}}><Lightbulb size={17}/> Подсказка</button>
          <button className="plain gold" disabled={state!=="ready"||busy} onClick={reveal}>Решение</button></div>}
        {(feedback||ended)&&<p className={state==="solved"?"good":"status"} role="status">{(ended?"Серия завершена. ":"")+feedback}</p>}
        {error&&<p className="bad" role="alert">{error}</p>}
      </aside>
    </div>
  </div>;
}
