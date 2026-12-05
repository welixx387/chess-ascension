import {notFound} from "next/navigation";
import Link from "next/link";
import {Lock} from "lucide-react";
import View from "@/components/Lesson";
import {getLesson,lessonExam} from "@/lib/catalog";
import {session} from "@/lib/supabase";
export async function generateMetadata({params}:{params:Promise<{id:string}>}){return {title:getLesson((await params).id)?.lesson.title||"Урок"};}
export default async function Page({params}:{params:Promise<{id:string}>}){
 const item=getLesson((await params).id);
 if(!item)notFound();
 const user=item.free?null:await session();
 if(!item.free&&(!user||(!user.admin&&user.plan==="free")))return <section className="wrap subpage"><div className="panel gate"><Lock size={30}/><div className="kicker">{item.module}</div><h1>{item.lesson.title}</h1><p>Этот урок входит в PRO и LIFETIME. Во время открытого запуска можно пройти первые десять уроков.</p><div className="row"><Link className="button" href="/academy/01-01">Открыть урок</Link><Link className="button secondary" href="/pricing">Посмотреть условия</Link></div></div></section>;
 const questions=lessonExam(item.id).map(({answer,explanation,...q})=>q);
 return <View {...item} questions={questions}/>;
}
