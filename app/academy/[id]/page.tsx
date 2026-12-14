import {openingChapter} from "@/lib/openings";
import {notFound} from "next/navigation";
import Link from "next/link";
import {Lock} from "lucide-react";
import View from "@/components/Lesson";
import {getLesson,lessonExam} from "@/lib/catalog";
import {session} from "@/lib/supabase";
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const {id}=await params;return {title:openingChapter(id)?.chapter.title||getLesson(id)?.lesson.title||"Урок"};}
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const opening=openingChapter(id);
 const info=opening ? {free:opening.course.free,module:opening.course.title,title:opening.chapter.title} : getLesson(id);
 if(!info)notFound();
 const user=info.free?null:await session();
 if(!info.free&&(!user||(!user.admin&&user.plan==="free")))return <section className="wrap subpage"><div className="panel gate"><Lock size={30}/><div className="kicker">{info.module}</div><h1>{"title" in info?info.title:info.lesson.title}</h1><p>Этот урок входит в PRO и LIFETIME. Бесплатно доступны первые десять уроков, открытые разборы, Испанская партия и Элиен-гамбит.</p><div className="row"><Link className="button" href="/academy/openings/82">Испанская партия</Link><Link className="button secondary" href="/academy/openings/93">Элиен-гамбит</Link><Link className="button secondary" href="/pricing">Тарифы</Link></div></div></section>;
 const item=getLesson(id);
 if(!item)notFound();
 const questions=lessonExam(item.id).map(({answer,explanation,...q})=>q);
 const {quiz,...lesson}=item.lesson;
 return <View key={id} id={id} module={item.module} lesson={lesson} next={item.next} questions={questions}/>;
}
