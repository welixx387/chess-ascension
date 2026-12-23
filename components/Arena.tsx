"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {ArrowRight,ArrowUpRight,CalendarDays,Check,ChevronRight,Clock3,Flame,Lightbulb,Repeat2,RotateCcw,Volume2,VolumeX,X} from "lucide-react";
import {useSearchParams} from "next/navigation";
import {difficulties,trainingOptions} from "@/lib/training";
import {climb,modes,pickMode,reviewTheme,streak,type Attempt,type Puzzle,type Mode} from "@/lib/round";
import {THEMES} from "@/lib/levels";
import {fromFen,playUci,side} from "@/lib/chess";
import {Mini,playLine} from "./Diagrams";
import {useLineGrades} from "./LineGrades";
import {QualityIcon} from "./MoveQuality";
import {LineCheck} from "./LineCheck";
import {ModeArt,Metal} from "./ModeArt";
import {Board} from "./Board";
import Demo from "./Demo";
import Memory from "./Memory";

export function TrainingFromUrl(){
 const query=useSearchParams();
 const single=(key:string)=>query.getAll(key).length===1?query.get(key)??undefined:undefined;
 const initial=trainingOptions({rating:single("rating"),tag:single("tag"),daily:single("daily")});
 const mode=initial.daily?"daily":pickMode(single("mode")??null);
 return <Arena key={JSON.stringify([initial,mode])} initial={initial} first={mode}/>;
}
const formatTime=(s:number)=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const label=(m:Mode)=>modes.find(x=>x.id===m)!;
const delay=480;
export default function Arena({initial,first}:{initial:ReturnType<typeof trainingOptions>;first:Mode}){
 const [mode,setMode]=useState(first);
 const [tag,setTag]=useState(initial.tag);
 const [rating,setRating]=useState(initial.rating);
 const [length,setLength]=useState(5);
 const [level,setLevel]=useState(rating);
 const [puzzle,setPuzzle]=useState<Puzzle>();
 const [state,setState]=useState<"ready"|"solved"|"failed"|"revealed">("ready");
 const [fen,setFen]=useState("");
 const [step,setStep]=useState(0);
 const [feedback,setFeedback]=useState("");
 const [error,setError]=useState("");
 const [sync,setSync]=useState("");
 const [hinted,setHinted]=useState(false);
 const [marked,setMarked]=useState("");
 const [flipped,setFlip]=useState(false);
 const [played,setPlayed]=useState<string[]>([]);
 const [busy,setBusy]=useState(false);
 const [waiting,wait]=useState(false);
 const [history,record]=useState<Attempt[]>([]);
 const [visit,updateVisit]=useState({attempts:0,clean:0,best:0});
 const [ended,setEnded]=useState(false);
 const [seconds,setSeconds]=useState(180);
 const [replay,setReplay]=useState<number|null>(null);
 const [auto,animate]=useState(false);
 const [miss,mistake]=useState<{fen:string;move:string}>();
 const [retry,repeat]=useState<number|null>(null);
 const [rapid,setRapid]=useState(true);
 const [sound,setSound]=useState(false);
 const [run,setRun]=useState(0);
 const recent=useRef<string[]>([]);
 const audio=useRef<AudioContext|null>(null);
 const begin=useRef(0),deadline=useRef(0),sequence=useRef(0);
 const busyRef=useRef(false);
 const stage=useRef<HTMLDivElement>(null);
 const reply=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const daily=mode==="daily",ladder=mode==="ladder",rush=mode==="rush",survival=mode==="survival";
 const limit=daily?1:ladder?5:mode==="practice"?length:0;
 const score=history.filter(h=>h.clean).length;
 const count=history.length;
 const chain=streak(history);
 const focus=ended&&reviewTheme(history);
 const title=label(mode);
 const solution=useMemo(()=>{
   if(!puzzle||state==="ready")return [];
   return playLine(puzzle.fen,state==="solved"&&puzzle.moves.length===1?played:puzzle.moves);
 },[puzzle,state,played]);
 const frame=solution[replay??solution.length-1];
 function showStep(index:number){
   const next=solution[index];if(!next)return;
   setReplay(index);setFen(next.fen);setMarked(next.move);
 }
 const grades=useLineGrades(puzzle&&retry===null&&frame?solution:undefined,replay??solution.length-1,
   i=>{animate(false);showStep(i);focusStage()},()=>{animate(false);setReplay(replay??solution.length-1)});
 useEffect(()=>{
   if(!auto||busy||replay===null||replay>=solution.length-1){animate(false);return}
   const timer=setTimeout(()=>showStep(replay+1),1700);
   return ()=>clearTimeout(timer);
 },[auto,replay,solution,busy]);
 useEffect(()=>()=>{clearTimeout(reply.current);sequence.current++;void audio.current?.close();audio.current=null},[]);
 function tone(notes:number[],force=false){
   if(!sound&&!force)return;
   try{
     const ctx=audio.current??=new AudioContext();
     if(ctx.state==="suspended")void ctx.resume().catch(()=>{});
     notes.forEach((hz,i)=>{
       const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.09;
       osc.frequency.value=hz;
       gain.gain.setValueAtTime(.035,t);
       gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
       osc.connect(gain);gain.connect(ctx.destination);
       osc.start(t);osc.stop(t+.23);
     });
   }catch{/* Training always works silently. */}
 }
 function cancelReply(){clearTimeout(reply.current);wait(false)}
 function select(next:Mode){
   if(busy)return;
   sequence.current++;cancelReply();deadline.current=0;
   setMode(next);record([]);setEnded(false);setPuzzle(undefined);setError("");setSync("");repeat(null);animate(false);
 }
 function focusStage(){requestAnimationFrame(()=>stage.current?.scrollIntoView({block:"start",behavior:"instant"}))}
 async function load(fresh=false){
   if(busyRef.current)return;
   busyRef.current=true;
   const token=++sequence.current;
   setBusy(true);setError("");animate(false);
   const target=fresh?rating:level;
   try{
     const qs=new URLSearchParams({tag:daily?"":tag,rating:String(daily?1200:target),exclude:daily?"":recent.current.join(","),daily:daily?"1":"0"});
     const r=await fetch("/api/puzzles?"+qs,{signal:AbortSignal.timeout(20000)});
     const data=await r.json();
     if(token!==sequence.current||(!fresh&&deadline.current&&Date.now()>=deadline.current))return;
     if(!r.ok)throw Error(data.error);
     const x=data as Puzzle;
     if(fresh){
       record([]);setEnded(false);repeat(null);setLevel(rating);
       deadline.current=rush?Date.now()+180000:0;setSeconds(180);setRun(n=>n+1);
     }
     setFeedback("");mistake(undefined);setReplay(null);setSync("");setPuzzle(x);setFen(x.fen);setStep(0);
     setState("ready");setHinted(false);setPlayed([]);setMarked("");setFlip(side(x.fen)==="Чёрные");
     recent.current=[x.id,...recent.current].slice(0,40);
     begin.current=Date.now();focusStage();
   }catch(e){if(token===sequence.current)setError(e instanceof Error&&/[А-Яа-я]/.test(e.message)?e.message:"Не удалось открыть задачу. Попробуй ещё раз.")}
   finally{busyRef.current=false;if(token===sequence.current)setBusy(false)}
 }
 useEffect(()=>{
   if(!rush||ended||!deadline.current)return;
   const timer=setInterval(()=>{
     const left=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));
     setSeconds(left);
     if(!left){cancelReply();setFeedback("");setEnded(true);clearInterval(timer)}
   },200);
   return ()=>clearInterval(timer);
 },[run,rush,ended]);
 useEffect(()=>{
   if(!rush||!rapid||ended||state!=="solved"||busy||error||auto||replay!==null||!puzzle)return;
   const timer=setTimeout(()=>void load(),1100);
   return ()=>clearTimeout(timer);
 },[rush,rapid,ended,state,busy,error,auto,replay,puzzle]);
 async function save(list:string[],hint:boolean,solved:boolean){
   if(!puzzle)return;
   const token=sequence.current,clean=solved&&!hint;
   const elapsed=Math.min(3600,Math.floor((Date.now()-begin.current)/1000));
   record(rows=>[...rows,{puzzle,clean,elapsed,solved}]);
   updateVisit(v=>({attempts:v.attempts+1,clean:v.clean+Number(clean),best:Math.max(v.best,clean?chain.current+1:0)}));
   if(ladder)setLevel(climb(level,clean));
   if((limit&&count+1>=limit)||(survival&&!solved))setEnded(true);
   setSync("");
   try{
     const r=await fetch("/api/puzzles",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:puzzle.id,played:list,hint,seconds:elapsed})});
     if(token!==sequence.current)return;
     if(r.status===409)setSync("Задача уже учтена сегодня или была выдана в другой день.");
     else if(!r.ok)setSync("Не удалось сохранить результат в кабинете.");
     else if(!(await r.json()).saved&&token===sequence.current)setSync("Результат виден только в этой серии.");
   }catch{if(token===sequence.current)setSync("Не удалось сохранить результат в кабинете.")}
 }
 function move(value:string){
   if(!puzzle||ended||state!=="ready"||busy||waiting||(deadline.current&&Date.now()>=deadline.current))return false;
   const game=fromFen(fen),m=playUci(game,value);
   if(value!==puzzle.moves[step]&&!(step===0&&puzzle.tags.includes("mateIn1")&&game.isCheckmate())){
     mistake({fen,move:value});setHinted(true);tone([196,146]);
     if(survival){
       setState("failed");void save([...played,value],true,false);
       setFen(puzzle.fen);setReplay(0);setMarked("");
     }
     setFeedback(m.san+" не совпадает с решением. "+(survival?"Посмотри продолжение на доске.":"Проверь шахи, взятия и угрозы."));
     return false;
   }
   const list=[...played,value];
   setPlayed(list);setFen(game.fen());setMarked(value);setStep(step+1);
   if(step+1===puzzle.moves.length){
     setState("solved");tone([523,659,784]);
     setFeedback("Линия решена. "+puzzle.tags.filter(t=>THEMES[t]).slice(0,3).map(t=>THEMES[t]).join(" · "));
     void save(list,hinted,true);
   }else{
     wait(true);tone([440]);setFeedback(m.san+" · Найдено. Теперь ответ соперника.");
     const last=puzzle.moves[step+1];
     const answer=playUci(game,last);
     reply.current=setTimeout(()=>{
       wait(false);setMarked(last);setFen(game.fen());setStep(step+2);
       setFeedback("Соперник сыграл "+answer.san+". Найди продолжение.");
     },delay);
   }
   return true;
 }
 function reveal(){
   if(!puzzle||ended||busy||waiting||state!=="ready")return;
   const g=fromFen(puzzle.fen);
   const sans=puzzle.moves.map(m=>playUci(g,m).san);
   setFeedback("Линия из базы · "+sans.join(" "));
   setFen(g.fen());setMarked(puzzle.moves.at(-1)||"");setState("revealed");void save([],true,false);
 }
 const soundButton=<button className="arena-icon" aria-label="Звук ходов" title="Звук ходов" aria-pressed={sound} onClick={()=>{if(!sound)tone([523,784],true);setSound(!sound)}}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>;
 const stats=<div className="training-stats">
   <div><strong>{score}</strong><span>без ошибок</span></div>
   <div><strong>{count?Math.round(score*100/count)+"%":"—"}</strong><span>точность</span></div>
   <div><strong>{ended?chain.best:chain.current}</strong><span>{ended?"рекорд серии":"подряд"}</span></div>
 </div>;
 if(!puzzle)return <div ref={stage} className="arena-stage">
   <Metal/>
   <div className="arena-lobby">
    <div className="arena-setup">
     <div className="arena-top"><span className="arena-label">Тренировки</span>
      <button className="daily-pick" aria-pressed={daily} onClick={()=>select(daily?"practice":"daily")} disabled={busy}><CalendarDays size={16}/> Задача дня</button>
     </div>
     <h1>Тактическая <em>арена</em></h1>
     <div className="arena-modes">{modes.slice(0,4).map(m=>
      <button key={m.id} disabled={busy} aria-pressed={mode===m.id} onClick={()=>select(m.id)} className="mode-tile">
       <ModeArt mode={m.id}/><span><b>{m.title}</b><small aria-hidden="true">{m.detail}</small></span><i>{mode===m.id&&<Check size={12}/>}</i>
      </button>)}</div>
     <p className="mode-copy" key={mode}>{title.copy}</p>
     {!daily&&<div className="arena-fields">
      <label>Мотив<select value={tag} disabled={busy} onChange={e=>setTag(e.target.value)}><option value="">Все мотивы</option>{Object.entries(THEMES).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label>Сложность<select value={rating} disabled={busy} onChange={e=>setRating(+e.target.value)}>{difficulties.map(x=><option key={x}>{x}</option>)}</select></label>
     </div>}
     {mode==="practice"&&<div className="arena-length"><span>Задач в серии</span>{[3,5,10,0].map(n=><button key={n} aria-label={n?String(n):"Без ограничения"} aria-pressed={n===length} disabled={busy} onClick={()=>setLength(n)}>{n||"∞"}</button>)}</div>}
     <div className="arena-actions"><button className="button arena-go" aria-label="Начать" disabled={busy} onClick={()=>void load(true)}>{busy?"Загрузка…":"Начать"} <ArrowRight size={19}/></button>{soundButton}</div>
     {error&&<p role="alert" className="arena-error">{error}</p>}
     {visit.attempts>0&&<div className="arena-visit">
      <small>За этот сеанс</small>
      <div className="training-stats">
       <div><strong>{visit.attempts}</strong><span>задач</span></div>
       <div><strong>{visit.clean}</strong><span>без ошибок</span></div>
       <div><strong>{visit.best}</strong><span>подряд</span></div>
      </div>
     </div>}
    </div>
    <div className="arena-warm" inert={busy}><Demo practice/></div>
   </div>
   <div inert={busy}><Memory/></div>
 </div>;
 const progress=ended?count:count+(state==="ready"?1:0);
 const reviewing=retry!==null;
 const reset=()=>{select(mode);focusStage()};
 return <div ref={stage} className="arena-stage">
  <header className="arena-run-head">
   <div><button aria-label="Вернуться к выбору режима" onClick={reset} disabled={busy} className="arena-icon"><X size={19}/></button><h1>{reviewing?"Повтор":title.title}</h1></div>
   <div>{rush?<strong className="arena-time" data-low={seconds<=20}><Clock3 size={18}/>{formatTime(seconds)}</strong>:
    <span>{ended?"Итог серии":"Задача "+progress+(limit?" / "+limit:"")}</span>}
    {!ended&&<span className="arena-streak"><Flame size={17}/>{chain.current}</span>}{soundButton}</div>
  </header>
  {rush&&<div className="arena-timer"><i style={{width:seconds/1.8+"%"}}/></div>}
  {reviewing?<Retry key={retry} puzzle={history[retry].puzzle} back={()=>{repeat(null);focusStage()}}/>:
  <div className="arena-round">
   <div className="arena-main">
    <div className="arena-board-top">
      <span><i data-black={side(fen)==="Чёрные"}/>{state==="ready"&&!ended?waiting?"Ответ соперника":side(fen)+" ходят":replay!==null?"Ход "+replay+" из "+puzzle.moves.length:state==="solved"?"Задача решена":"Разбор"}</span>
      <span>{puzzle.rating} <button className="arena-icon" title="Перевернуть доску" onClick={()=>setFlip(x=>!x)}><Repeat2 size={17}/></button></span>
    </div>
    <div className="arena-board" data-outcome={state} data-wrong={!!miss&&state==="ready"&&feedback.includes("не совпадает")}>
     <Board flat theme="silver" quality={grades.at(replay??solution.length-1)} guide={frame} key={puzzle.id} fen={fen} flipped={flipped} marked={marked} onMove={state==="ready"&&!ended&&!busy&&!waiting?move:undefined}/>
    </div>
    {frame&&<div className="board-tools">
     <button className="plain" disabled={busy||replay===0} onClick={()=>{animate(false);showStep(0)}}>В начало</button>
     <button className="plain" disabled={busy||replay===0} onClick={()=>{animate(false);showStep((replay??solution.length-1)-1)}}>← Назад</button>
     <button className="plain" disabled={busy||replay===null||replay===solution.length-1} onClick={()=>{animate(false);showStep((replay??0)+1)}}>Вперёд →</button>
    </div>}
    {frame&&<div className="arena-replay">
     <button className="plain" disabled={busy} onClick={()=>{
       if(!auto&&(replay===null||replay===solution.length-1))showStep(0);animate(!auto);
     }}>{auto?"Пауза":"▶ Воспроизвести решение"}</button>
     <div className="move-list">{solution.slice(1).map((f,i)=><button key={i} className={frame===f?"selected":""} onClick={()=>{animate(false);showStep(i+1)}}>{f.san} {grades.at(i+1)&&<QualityIcon code={grades.at(i+1)!}/>}</button>)}</div>
    </div>}
   </div>
   <aside className="arena-desk">
    {!!limit&&<div className="arena-track">{Array.from({length:limit},(_,i)=><i key={i} data-result={history[i]?history[i].clean?"won":"learn":i===count?"current":""}/>)}</div>}
    <div className="arena-brief" key={puzzle.id+state}>
     <span className="arena-label">{ended?"Итог серии":tag&&!daily?THEMES[tag]:daily?"Задача дня":"Тактика"}</span>
     <h2>{ended?(rush&&seconds===0?"Время вышло":survival&&state==="failed"?"Серия прервана":score===count&&count>0?"Без ошибок!":"Серия завершена"):state==="solved"?hinted?"Решение найдено":chain.current>=2?chain.current+" подряд!":"Точно!":state==="revealed"?"Разбор решения":step?"Продолжай":"Найди лучший ход"}</h2>
     <p role="status" className={state==="solved"?"arena-good":feedback.includes("не совпадает")?"arena-error":""}>{feedback||(!ended?"Проверь шахи и взятия. Какой ответ останется у соперника?":"Завершено задач — "+count)}</p>
     {ended&&count>0&&<p>Решено без помощи — {score} из {count}. Время на завершённые задачи · {formatTime(history.reduce((total,row)=>total+row.elapsed,0))}</p>}
     {ladder&&!ended&&state!=="ready"&&<p>Следующая ступень · {level}</p>}
    </div>
    <div className="arena-buttons">
     {ended?<button className="button arena-go" disabled={busy} onClick={()=>daily?reset():void load(true)}><RotateCcw size={17}/>{daily?"К режимам":"Новая серия"}</button>:
      <>
       {state==="ready"&&<>
        {!survival&&<button className="button secondary small" disabled={busy||waiting} onClick={()=>{setMarked(puzzle.moves[step].slice(0,2));setHinted(true);setFeedback("Начни с фигуры на подсвеченном поле.")}}><Lightbulb size={17}/> Подсказка</button>}
        <button className="button secondary small" disabled={busy||waiting} onClick={reveal}>Решение</button>
       </>}
       {!daily&&<button className={state==="ready"?"plain arena-next":"button arena-go"} aria-label={state==="ready"&&!(survival||ladder)?"Пропустить":"Следующая"} disabled={busy||waiting||((survival||ladder)&&state==="ready")} onClick={()=>void load()}>{busy?"Загрузка…":state==="ready"&&!(survival||ladder)?"Пропустить":"Следующая"} <ChevronRight size={17}/></button>}
      </>}
    </div>
    {rush&&!ended&&<label className="arena-auto"><input type="checkbox" checked={rapid} onChange={e=>setRapid(e.target.checked)}/> Автопереход после решения</label>}
    {error&&<p role="alert" className="arena-error">{error}</p>}
    {stats}
    {sync&&<small>{sync}</small>}
    {focus&&<button className="arena-focus" disabled={busy} onClick={()=>{
      select("practice");setLength(3);setTag(focus);focusStage();
    }}><span><small>Закрепить тему · 3 задачи</small><b>{THEMES[focus]}</b></span><ArrowRight size={18}/></button>}
    {frame&&<div className="arena-tip"><b>{frame.san} {frame.title}</b><p>{frame.text}</p>
      {puzzle.tags.filter(t=>motifs[t]).slice(0,2).map(t=><p key={t}><b>{THEMES[t]}</b> · {motifs[t]}</p>)}
    </div>}
    {frame&&grades.panel}
    {miss&&<LineCheck key={miss.fen+miss.move} fen={miss.fen} move={miss.move} flip={flipped}/>}
    {count>0&&!ended&&!daily&&<button className="plain arena-finish" disabled={busy||waiting} onClick={()=>{setEnded(true);animate(false);if(state==="ready")setFeedback("")}}>Завершить серию</button>}
    {ended&&count>0&&<div className="arena-history">
     <h3>Повторить позиции</h3><p>Повтор не расходует лимит и не влияет на результат.</p>
     {history.map((h,i)=><button key={i} disabled={busy} onClick={()=>{animate(false);repeat(i);focusStage()}}>
       <Mini fen={h.puzzle.fen} line="" flip={side(h.puzzle.fen)==="Чёрные"}/>
       <span><b>№ {i+1} · {h.puzzle.rating}</b><small>{h.clean?"Без ошибок":h.solved?"С помощью":"На повторение"} · {formatTime(h.elapsed)}</small></span><RotateCcw size={15}/>
     </button>)}
    </div>}
    <a className="arena-source" href={"https://lichess.org/training/"+puzzle.id} target="_blank" rel="noreferrer">Lichess · {puzzle.id} <ArrowUpRight size={13}/></a>
   </aside>
  </div>}
  {!reviewing&&<div className="arena-other">{modes.filter(m=>m.id!==mode).map(m=><button key={m.id} disabled={busy} onClick={()=>{select(m.id);focusStage()}}>{m.title}</button>)}</div>}
 </div>
}

function Retry({puzzle,back}:{puzzle:Puzzle;back:()=>void}){
 const [step,advance]=useState(0),[fen,position]=useState(puzzle.fen);
 const [note,say]=useState("Повтори комбинацию по памяти.");
 const done=step>=puzzle.moves.length;
 const [flip,turn]=useState(side(puzzle.fen)==="Чёрные");
 return <div className="arena-round">
  <div className="arena-main"><Board fen={fen} flipped={flip} onMove={done?undefined:move=>{
    const g=fromFen(fen);
    playUci(g,move);
    if(move!==puzzle.moves[step]&&!(step===0&&puzzle.tags.includes("mateIn1")&&g.isCheckmate())){
      say("Другой ход. Посмотри, что атакует соперник.");return false;
    }
    const next=puzzle.moves[step+1];
    if(next)playUci(g,next);
    position(g.fen());advance(step+(next?2:1));say(next?"Точно. Найди продолжение.":"Линия повторена!");
    return true;
  }}/></div>
  <div className="arena-desk"><h2>{done?"Готово":side(fen)+" ходят"}</h2><p role="status">{note}</p>
   <button className="plain" onClick={()=>turn(!flip)}>Перевернуть доску</button>
   <button className="button" onClick={back}>К итогам серии</button>
  </div>
 </div>
}

const motifs:Record<string,string>={
 fork:"Проследи за двумя пунктирными стрелками от одной фигуры. Какую цель нельзя успеть защитить?",
 pin:"Посмотри вдоль линии удара. Какая фигура окажется под боем, если передняя уйдёт?",
 sacrifice:"Сравни материал до взятия и после. Проверь, что даёт следующий форсирующий ход.",
 deflection:"Отмотай ответ соперника. Какое поле защитник перестал контролировать?",
 attraction:"На какое поле пришлось пойти сопернику и чем оно опасно?",
 skewer:"Посмотри, какая цель открывается за первой фигурой после её ухода.",
 clearance:"Сравни два соседних кадра. Кто теперь может занять освобождённое поле?",
 discoveredAttack:"Ищи вторую фигуру, которой ход открыл линию атаки.",
 interference:"Какой защитник потерял связь с целью?",
 backRankMate:"Проверь, какие свои пешки закрывают королю выход.",
 doubleCheck:"Две фигуры дают шах одновременно. Уйти от него можно только ходом короля."
};
