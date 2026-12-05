"use client";
import {useState,useRef,type FormEvent} from "react";
type Profile={user_id:string;role:string;created_at:string};
type Order={id:string;plan:string;status:string;provider_test:boolean;amount_minor:number;created_at:string};
type Price={slug:string;amount_minor:number;active:boolean};
type Code={code:string;percent_off:number;active:boolean;expires_at:string|null};
type Log={id:number;action:string;target:string|null;created_at:string};
export type AdminData={profiles:Profile[];orders:Order[];plans:Price[];codes:Code[];logs:Log[]};
export default function Admin({profiles,orders,plans,codes,logs,canRefund}:AdminData&{canRefund:boolean}){
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [confirm,setConfirm]=useState<string>();
 const refundKeys=useRef(new Map<string,string>());
 async function update(data:unknown){
  setBusy(true);setError("");
  try{
   const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
   const val=await r.json();if(!r.ok)throw Error(val.error);window.location.reload();
  }catch(e){setError((e as Error).message);setBusy(false);}
 }
 function price(e:FormEvent<HTMLFormElement>,plan:string){
  e.preventDefault();const d=new FormData(e.currentTarget);
  void update({action:"price",plan,amountMinor:Math.round(Number(d.get("price"))*100),enabled:d.get("enabled")==="on"});
 }
 function promo(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const d=new FormData(e.currentTarget);
  void update({action:"promo",code:String(d.get("code")),percent:Number(d.get("percent")),enabled:d.get("enabled")==="on"});
 }
 return <div className="stack">
   {error&&<p role="alert" className="panel bad">{error}</p>}
   <div className="panel"><h2>Тарифы</h2>{plans.map(p=><form className="row" key={p.slug} onSubmit={e=>price(e,p.slug)}><strong>{p.slug.toUpperCase()}</strong><label className="field">Цена, ₽<input type="number" min="1" max="999999" step=".01" name="price" defaultValue={p.amount_minor/100} required/></label><label><input type="checkbox" name="enabled" style={{width:"auto"}} defaultChecked={p.active}/> Активен</label><button className="button small" disabled={busy}>Сохранить</button></form>)}</div>
   <div className="panel"><h2>Промокоды</h2><form className="row" onSubmit={promo}><label className="field">Код<input required minLength={3} maxLength={30} name="code"/></label><label className="field">Скидка, %<input required type="number" min="1" max="95" name="percent"/></label><label><input type="checkbox" name="enabled" style={{width:"auto"}} defaultChecked/> Активен</label><button className="button small" disabled={busy}>Сохранить</button></form><ul>{codes.map(c=><li key={c.code}>{c.code} · {c.percent_off}% · {c.active?"активен":"выключен"}</li>)}</ul></div>
   <div className="panel"><h2>Последние платежи</h2>{orders.length?<ul className="lesson-progress">{orders.map(o=><li key={o.id}><span>{o.plan.toUpperCase()} · {o.amount_minor/100} ₽ · {o.status} · {o.provider_test?"тест":"реальный"}<br/><small>{o.id}</small></span>{canRefund&&o.status==="succeeded"&&o.provider_test&&(confirm===o.id?<button className="button secondary small" disabled={busy} onClick={()=>{
     const key=refundKeys.current.get(o.id)||crypto.randomUUID();refundKeys.current.set(o.id,key);void update({action:"refund",order:o.id,key});
   }}>Подтвердить тестовый возврат</button>:<button className="button secondary small" onClick={()=>setConfirm(o.id)}>Возврат</button>)}</li>)}</ul>:<p>Платежей пока нет.</p>}</div>
   <div className="panel"><h2>Учётные записи</h2>{profiles.length?<ul className="lesson-progress">{profiles.map(p=><li key={p.user_id}><span>{p.user_id}</span><span>{p.role}</span></li>)}</ul>:<p>Учётных записей пока нет.</p>}</div>
   <div className="panel"><h2>Журнал действий</h2>{logs.length?<ul className="lesson-progress">{logs.map(l=><li key={l.id}><span>{l.action} · {l.target}</span><time>{l.created_at.slice(0,16).replace("T"," ")}</time></li>)}</ul>:<p>Записей пока нет.</p>}</div>
 </div>;
}
