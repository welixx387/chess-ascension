"use client";
import {useRef,useState} from "react";
export default function Checkout({plan}:{plan:"pro"|"lifetime"}){
 const [promo,setPromo]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const attempt=useRef("");
 return <div className="stack"><label className="field">Промокод<input autoComplete="off" maxLength={30} value={promo} onChange={e=>{setPromo(e.target.value);attempt.current="";}}/></label><button className="button" type="button" disabled={busy} onClick={async()=>{
  setBusy(true);setError("");attempt.current||=crypto.randomUUID();
  try{const r=await fetch("/api/payments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan,attempt:attempt.current,promo:promo.trim()||undefined})});
   const result=await r.json();if(!r.ok)throw Error(result.error);window.location.assign(result.next);
  }catch(e){setError((e as Error).message);setBusy(false);}
 }}>{busy?"Создаём платёж":"Тестовая оплата"}</button>{error&&<p className="bad" role="alert">{error}</p>}</div>;
}
