import Link from "next/link";
import {authReady} from "@/lib/supabase";
import {AuthForm} from "@/components/AuthForm";
export const metadata={title:"Вход"};
export default async function Page({searchParams}:{searchParams:Promise<{flow?:string}>}){
 const {flow}=await searchParams;
 return <section className="wrap subpage">{authReady()?<AuthForm flow={flow}/>:<div className="panel gate"><span className="kicker">ОТКРЫТЫЙ ЗАПУСК</span><h1>Личный кабинет</h1><p>Регистрация откроется после подключения сервера аккаунтов. Уроки, тактика и анализ партии уже доступны.</p><div className="row"><Link className="button" href="/academy/01-01">Открыть урок</Link><Link className="button secondary" href="/training">Решать задачи</Link></div></div>}</section>;
}
