import {manualPlan} from "@/lib/manual-payments";
import Link from "next/link";
import {redirect} from "next/navigation";
import {authReady,serverAuth} from "@/lib/supabase";
import {AuthForm} from "@/components/AuthForm";
import AccountNameForm from "@/components/AccountNameForm";
import {chessAccountsReady} from "@/lib/account-gateway";
export const metadata={title:"Вход и регистрация",robots:{index:false,follow:true}};
export default async function Page({searchParams}:{searchParams:Promise<{flow?:string;checkout?:string;preview?:string;wallet?:string}>}){
 const {flow,checkout,preview,wallet}=await searchParams;
 const plan=manualPlan(checkout);
 const signedInNext=plan && wallet==="1" ? "/billing/checkout?plan="+plan : plan ? "/billing/manual?plan="+plan+(preview==="1"?"&preview=1":"") : "/profile";
 const ready=authReady();
 if(ready&&flow==="password"){
  const db=await serverAuth();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect("/auth?flow=invalid");
 }
 const form=chessAccountsReady()&&flow!=="password"?<AccountNameForm key={flow} flow={flow} signedInNext={signedInNext}/>:<AuthForm key={flow} flow={flow} signedInNext={signedInNext}/>;
 return <section className="wrap subpage account-entry">{ready?form:<div className="panel gate"><h1>Личный кабинет</h1><p>Сервис аккаунтов ещё подключается. Уроки, тактика и анализ партии уже доступны.</p><div className="row"><Link className="button" href="/academy/01-01">Открыть урок</Link><Link className="button secondary" href="/training">Решать задачи</Link></div></div>}</section>;
}
