"use client";
import {useState,type FormEvent} from "react";
type Mode="signin"|"signup"|"reset"|"password";
export function AuthForm({flow}:{flow?:string}){
 const [mode,setMode]=useState<Mode>(flow==="password"?"password":"signin");
 const [status,setStatus]=useState(flow==="invalid"?"Ссылка недействительна или устарела.":"");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const labels={signin:"Войти",signup:"Создать аккаунт",reset:"Отправить письмо",password:"Сменить пароль"};
 async function submit(e:FormEvent<HTMLFormElement>) {
   e.preventDefault();setBusy(true);setError("");setStatus("");
   const data=new FormData(e.currentTarget);
   try{
     const r=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:mode,email:data.get("email")||undefined,password:data.get("password")||undefined})});
     const result=await r.json();if(!r.ok)throw Error(result.error);
     if(result.next){window.location.assign(result.next);return;}
     setStatus(result.message||"Готово.");
   }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <form className="panel auth-box" onSubmit={submit}>
   <span className="kicker">ЛИЧНЫЙ КАБИНЕТ</span><h1>{labels[mode]}</h1>
   {mode!=="password"&&<div className="tabs">{(["signin","signup","reset"] as const).map(m=><button type="button" className={m===mode?"selected":""} key={m} onClick={()=>{setMode(m);setError("");setStatus("");}}>{m==="signin"?"Вход":m==="signup"?"Регистрация":"Восстановление"}</button>)}</div>}
   {mode!=="password"&&<label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
   {mode!=="reset"&&<label className="field">Пароль<input name="password" type="password" autoComplete={mode==="signin"?"current-password":"new-password"} required minLength={12} maxLength={128}/></label>}
   <button className="button" disabled={busy}>{busy?"Подожди":labels[mode]}</button>
   {(status||error)&&<p role="status" className={error?"bad":"good"}>{error||status}</p>}
 </form>;
}
export function SignOut(){
 return <button className="button secondary small" onClick={()=>void fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"signout"})}).then(r=>{if(r.ok)window.location.assign("/");})}>Выйти</button>;
}
