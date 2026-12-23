"use client";
import { useEffect,useRef,useState,useMemo } from "react";
import { ChevronLeft,ChevronRight,RotateCcw,Repeat2,Zap,Clipboard,FolderOpen } from "lucide-react";
import {useLineGrades} from "./LineGrades";
import {QualityIcon} from "./MoveQuality";
import dynamic from "next/dynamic";
import {Movie} from "./Diagrams";
import {sanVariation,type ReviewGame} from "@/lib/review";
import {uci} from "@/lib/chess";
const GameReview=dynamic(()=>import("./analysis/GameReview"));
import { Board } from "./Board";
import { fromFen, gameFromPgn,playUci, resultLabel,START,side } from "@/lib/chess";
import { engine,type EvalLine,whiteValue } from "@/lib/engine";
type Frame={fen:string;san:string};
type Run=ReturnType<typeof engine>;
const sample="1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Bxc3 9. d5 Bf6 10. Re1 Ne7 11. Rxe4 d6 *";
export default function Analysis({gameMode=false}:{gameMode?:boolean}) {
 const [coach,teach]=useState(false);
 const [review,finish]=useState<ReviewGame>();
 const [frames,setFrames]=useState<Frame[]>([{fen:START,san:""}]);
 const [cursor,setCursor]=useState(0);
 const [flipped,setFlip]=useState(false);
 const [pgn,setPgn]=useState("");
 const [fenInput,setFenInput]=useState("");
 const [status,setStatus]=useState("");
 const [error,setError]=useState("");
 const [depth,setDepth]=useState(13);
 const [lines,setLines]=useState<EvalLine[]>([]);
 const [busy,setBusy]=useState(false);

 const [importUser,setImportUser]=useState("");
 const [imported,setImported]=useState<{id:string;title:string;pgn:string}[]>([]);
 const worker=useRef<Run|null>(null);
 const runId=useRef(0);
 const at=frames[cursor];
 const game=fromFen(at.fen);
 useEffect(()=>()=>{runId.current++;worker.current?.close();},[]);
 function resetAnalysis(){runId.current++;worker.current?.close();worker.current=null;setBusy(false);setLines([]);}
 function loadPgn(raw:string) {
   try {
     const g=gameFromPgn(raw);
     const h=g.history({verbose:true});
     if(h.length>280)throw Error("Анализ поддерживает партии до 140 полных ходов.");
     resetAnalysis();setFrames([{fen:h[0].before,san:""},...h.map(m=>({fen:m.after,san:m.san}))]);setCursor(0);setPgn(raw);setError("");setStatus("Загружено "+h.length+" полуходов.");
   } catch(e){setError((e as Error).message);}
 }
 function loadFen(){
   try{
     if(!fenInput.trim())return;
     const g=fromFen(fenInput.trim());resetAnalysis();setFrames([{fen:g.fen(),san:""}]);setCursor(0);setError("");setStatus("Позиция загружена.");
   }catch{setError("Проверь запись FEN и расположение королей.");}
 }
 function jump(n:number){setCursor(Math.max(0,Math.min(frames.length-1,n)));setLines([]);}
 function play(value:string){
   if(busy)return false;
   try{
     const g=fromFen(at.fen);
     if(g.isGameOver())return false;
     const m=playUci(g,value),list=[...frames.slice(0,cursor+1),{fen:g.fen(),san:m.san}];
     resetAnalysis();setFrames(list);setCursor(list.length-1);setStatus(resultLabel(g));setError("");
     if(gameMode&&!g.isGameOver())void calculate(false,list,true);
     return true;
   }catch{return false;}
 }
 async function calculate(full:boolean,source=frames,reply=false) {
   if(worker.current)return;
   if(full){endGame();return}
   setError("");setBusy(true);setStatus(reply?"Stockfish думает…":"Считаем позицию…");
   const token=++runId.current;
   let sf:Run|undefined;
   try{
     sf=engine();worker.current=sf;
     const f=reply?source.at(-1)!.fen:at.fen;
     const output=await sf.go(f,reply?1:3,depth,reply?520:2200);
     if(token!==runId.current)return;
     if(reply && output.best && output.best!=="(none)"){
       const g=fromFen(f),m=playUci(g,output.best);
       setFrames([...source,{fen:g.fen(),san:m.san}]);setCursor(source.length);setStatus(resultLabel(g)||"Твой ход.");
     }else{setLines(output.lines);setStatus(output.lines.length?"Позиция оценена.":"Движок не нашёл вариантов.");}
   }catch(e){if(token===runId.current){setError((e as Error).message);setStatus("");}}
   finally{sf?.close();if(token===runId.current){worker.current=null;setBusy(false);}}
 }
 function copy(text:string){void navigator.clipboard.writeText(text).then(()=>setStatus("Скопировано.")).catch(()=>setError("Браузер заблокировал буфер обмена."));}
 function exportPgn(){
    const g=fromFen(frames[0].fen);
    for(const f of frames.slice(1)) g.move(f.san);
    copy(g.pgn());
 }
 async function importLichess(){
   setError("");setBusy(true);
   try {
     const r=await fetch("/api/import?user="+encodeURIComponent(importUser.trim()));
     const data=await r.json();
     if(!r.ok)throw Error(data.error);
     setImported(data.games);setStatus(data.games.length?"Выбери завершённую партию.":"Завершённых партий не найдено.");
   }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 function endGame(){
   const g=fromFen(frames[0].fen);
   finish({white:"Белые",black:"Чёрные",result:"",opening:"",frames:frames.map((f,i)=>{
     const m=i?g.move(f.san):null;
     return {...f,uci:m?uci(m):"",color:m?.color??null,number:m?+m.before.split(" ")[5]:0};
   })});
 }
 const steps=useMemo(()=>{
   if(review||(!coach&&gameMode))return undefined;
   const board=fromFen(frames[0].fen);
   return frames.map((f,i)=>({...f,move:i?uci(board.move(f.san)):""}));
 },[frames,review,coach,gameMode]);
 const grades=useLineGrades(steps,cursor,jump);
 if(review)return <><button className="button secondary small" onClick={()=>{resetAnalysis();setFrames([{fen:START,san:""}]);setCursor(0);setStatus("");setError("");finish(undefined)}}>Новая партия</button><GameReview played={review}/></>;
 return <div className="workbench">
  <div>
   <Board quality={grades.at(cursor)} marked={steps?.[cursor]?.move} best={coach||!gameMode?lines[0]?.pv[0]:undefined} fen={at.fen} flipped={flipped} onMove={busy?undefined:play}/>
   <div className="board-tools">
     <button className="iconbtn" title="Сбросить доску" onClick={()=>{resetAnalysis();setFrames([{fen:START,san:""}]);setCursor(0);setStatus("");setError("");}}><RotateCcw size={17}/></button>
     <button title="Предыдущий ход" className="iconbtn" disabled={busy||cursor===0} onClick={()=>jump(cursor-1)}><ChevronLeft size={17}/></button>
     <span>{side(at.fen)} · {cursor}/{frames.length-1}</span>
     <button title="Следующий ход" className="iconbtn" disabled={busy||cursor===frames.length-1} onClick={()=>jump(cursor+1)}><ChevronRight size={17}/></button>
     <button title="Перевернуть доску" className="iconbtn" onClick={()=>setFlip(!flipped)}><Repeat2 size={17}/></button>
   </div>
   <div className="move-list">{frames.slice(1).map((f,i)=><button disabled={busy} key={i} className={cursor===i+1?"selected":""} onClick={()=>jump(i+1)}>{i%2===0?Math.floor(i/2)+1+". ":""}{f.san} {grades.at(i+1)&&<QualityIcon code={grades.at(i+1)!}/>}</button>)}</div>
   {!busy&&grades.panel}
  </div>
  <div className="panel sidebar-panel">
   <span className="kicker">STOCKFISH 19 · WASM</span><h2>{gameMode?"Партия с компьютером":"Анализ позиции"}</h2>
   {gameMode&&<div className="asc-note">
     <label><input type="checkbox" checked={coach} disabled={busy} onChange={e=>{teach(e.target.checked);setLines([]);setStatus("")}}/> Учебный режим</label>
     {coach&&<><p>Запроси подсказку перед ходом и посмотри, как может ответить соперник.</p>
     <button className="button secondary small" disabled={busy||game.isGameOver()} onClick={()=>void calculate(false)}>Подсказка Stockfish</button></>}
     {frames.length>1&&<button className="plain asc-check" disabled={busy} onClick={endGame}>{fromFen(frames.at(-1)!.fen).isGameOver()?"Разобрать партию":"Завершить и разобрать партию"}</button>}
   </div>}
   <label className="field">Глубина<select value={depth} onChange={e=>setDepth(+e.target.value)}>{[7,10,13,16,19].map(x=><option key={x}>{x}</option>)}</select></label>
   <div className="row">{busy&&worker.current?<button className="button secondary small" onClick={()=>{resetAnalysis();setStatus("Анализ остановлен.");}}>Остановить</button>:
    <><button className="button small" disabled={busy||game.isGameOver()} onClick={()=>void calculate(false,frames.slice(0,cursor+1),gameMode)}><Zap size={17}/>{gameMode?"Ход компьютера":"Оценить позицию"}</button>
    {!gameMode&&<button className="button small secondary" disabled={busy||frames.length<2} onClick={()=>void calculate(true)}>Вся партия</button>}</>}</div>
   {(status||error)&&<p role="status" className={error?"bad":"status"}>{error||status}</p>}
   {coach&&lines[0]?.pv.length?<Movie key={at.fen+lines[0].pv[0]} fen={at.fen} flip={flipped} line={sanVariation(at.fen,lines[0].pv)}/>:null}
   {(!gameMode||coach)&&lines.length>0&&<ol className="pv">{lines.map(line=>{
      const b=fromFen(at.fen);
      const san=[];
      for(const m of line.pv.slice(0,10)){try{san.push(playUci(b,m).san);}catch{break;}}
      return <li key={line.index}><strong>{line.mate===undefined?whiteValue(line,at.fen).toFixed(2):"M"+line.mate}</strong><span>{san.join(" ")}</span></li>;
   })}</ol>}
   <details open><summary>Позиция FEN</summary><label className="field"><input aria-label="FEN" value={fenInput} onChange={e=>setFenInput(e.target.value)} placeholder="Вставь FEN"/></label><div className="row"><button disabled={busy} className="button small secondary" onClick={loadFen}>Открыть FEN</button><button className="iconbtn" title="Копировать FEN" onClick={()=>copy(at.fen)}><Clipboard size={17}/></button></div></details>
   {!gameMode&&<details open><summary>Импорт партии</summary>
     <label className="field">PGN<textarea aria-label="PGN" value={pgn} onChange={e=>setPgn(e.target.value)} placeholder="Вставь одну завершённую партию" rows={4}/></label>
     <div className="row">
       <button className="button small secondary" disabled={busy||!pgn.trim()} onClick={()=>loadPgn(pgn)}><FolderOpen size={16}/> Открыть PGN</button>
       <label className="button small secondary filebutton">Файл<input type="file" accept=".pgn,.txt" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f&&f.size<=90000)void f.text().then(loadPgn);else if(f)setError("Размер файла превышает 90 КБ.");}}/></label>
       <button className="iconbtn" title="Копировать PGN" disabled={frames.length<2} onClick={exportPgn}><Clipboard size={17}/></button>
       <button className="plain highlight" disabled={busy} onClick={()=>loadPgn(sample)}>Учебный пример</button>
     </div>
   </details>}
   {!gameMode&&<details><summary>Публичные партии Lichess</summary><label className="field">Имя игрока<input value={importUser} onChange={e=>setImportUser(e.target.value)} maxLength={30}/></label>
     <button className="button small secondary" disabled={busy||!importUser} onClick={importLichess}>Найти партии</button>
     {imported.map(item=><button key={item.id} className="option" disabled={busy} onClick={()=>loadPgn(item.pgn)}>{item.title}</button>)}
   </details>}
  </div>
 </div>;
}
