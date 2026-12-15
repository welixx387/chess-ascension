"use client";
import {useState} from "react";
import Link from "next/link";
import {Compare,SkillBars,Mini} from "./Diagrams";
import {Board} from "./Board";
import type {diagnose} from "@/lib/diagnostic";
type Item={skill:string;prompt:string;choices:string[];fen?:string};
export default function Diagnostic({items}:{items:Item[]}){
 const [at,setAt]=useState(0),[picked,setPicked]=useState<number[]>([]);
 const [result,setResult]=useState<ReturnType<typeof diagnose>&{saved:boolean}>();
 const [pending,setPending]=useState(false),[error,setError]=useState("");
 const question=items[at];
 async function submit(){
  setPending(true);setError("");
  try{
   const r=await fetch("/api/diagnostic",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(picked)});
   const value=await r.json();if(!r.ok)throw Error(value.error);setResult(value);
  }catch(e){setError((e as Error).message);}finally{setPending(false);}
 }
 if(result)return <div className="panel exam diag-result"><span className="kicker">РЕКОМЕНДУЕМЫЙ УЧЕБНЫЙ УРОВЕНЬ</span><h2>{result.level}</h2><p>{result.correct} из {result.total} · {result.saved?"сохранено в кабинете":"результат текущей сессии"}</p><SkillBars rows={result.review}/>{result.review.map((r,i)=><details key={i} open={!r.correct||undefined}><summary>{r.correct?"Верно":"Повтори"} · {r.skill}</summary><p>{r.prompt}</p><p>Твой ответ · {items[i].choices[picked[i]]}</p>
 {!r.correct&&<p>Верный ответ · {r.answer}</p>}
 {items[i].fen&&(items[i].choices.includes("Re8#")?
 <Compare fen={items[i].fen!} left={[items[i].choices[picked[i]]]} right={[r.answer]} bad={!r.correct} labels={["Твой ход","Ответ"]}/>:
 <div className="asc-example"><Mini fen={items[i].fen} line=""/></div>)}
 <p>{r.why}</p></details>)}<div className="row"><Link className="button" href={result.correct<7?"/academy/01-01":"/training"}>{result.correct<7?"Открыть первый урок":"Начать тактику"}</Link><Link className="button secondary" href="/academy">Вся программа</Link></div></div>;
 return <div className="panel exam"><div className="spread"><span className="kicker">{question.skill}</span><span className="muted">{at+1} / {items.length}</span></div><div className="progressline"><span style={{width:100*(at+1)/items.length+"%"}}/></div><h3>{question.prompt}</h3>
   {question.fen&&<div className="exam-board"><Board fen={question.fen}/></div>}<div key={at} className="stack exam-options">{question.choices.map((option,i)=><button key={option} disabled={pending} className={"option"+(picked[at]===i?" active":"")} aria-pressed={picked[at]===i} onClick={()=>{const copy=[...picked];copy[at]=i;setPicked(copy);}}>{option}</button>)}</div>
   <div className="row exam-nav"><button className="button secondary small" disabled={at===0||pending} onClick={()=>setAt(at-1)}>Назад</button>{at===items.length-1?<button className="button small" onClick={submit} disabled={picked[at]===undefined||pending}>{pending?"Проверяем":"Узнать результат"}</button>:<button className="button small" disabled={picked[at]===undefined} onClick={()=>setAt(at+1)}>Дальше</button>}</div>{error&&<p role="alert" className="bad">{error}</p>}
 </div>;
}
