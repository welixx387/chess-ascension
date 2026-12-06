import Link from "next/link";
import {checkoutReady,prices} from "@/lib/payments";
import {session,serviceDb} from "@/lib/supabase";
import Checkout from "@/components/Checkout";
export const metadata={title:"Тарифы"};
const tiers=[
 {id:"free",title:"FREE",time:"",items:["Диагностика","Первые десять уроков основной программы","Испанская партия целиком","Тактический тренажёр","Базовый анализ партии"]},
 {id:"pro",title:"PRO",time:"за 30 дней",items:["Доступ к полному курсу после запуска","Все 12 дебютных курсов","Расширенная тактика","Тренировочный план","Продление вручную"]},
 {id:"lifetime",title:"LIFETIME",time:"один платёж",items:["Постоянный доступ к купленному курсу","Все 12 дебютных курсов","Основные тренажёры","Анализ партий","Обновления купленного курса"]}
] as const;
export default async function Page(){
 const a=checkoutReady()?await session():null;
 const rows=a?.admin?(await serviceDb().from("plans").select("slug,amount_minor,active")).data:null;
 return <section className="wrap subpage"><div className="page-title"><div className="kicker">ДОСТУП В АКАДЕМИЮ</div><h1>Тарифы</h1><p>Бесплатные занятия уже открыты. Цены для платного запуска указаны заранее.</p></div><div className="prices">
 {tiers.map(t=>{
   const live=rows?.find(p=>p.slug===t.id);
   return <div className={"panel price "+(t.id==="pro"?"featured":"")} key={t.id}><span className="kicker">{t.title}</span><h2>{new Intl.NumberFormat("ru-RU").format(t.id==="free"?0:(live?.amount_minor??prices[t.id])/100)} ₽</h2><p>{t.time||"бесплатный доступ"}</p><ul>{t.items.map(i=><li key={i}>{i}</li>)}</ul>{t.id==="free"?<Link className="button" href="/academy/01-01">Открыть первый урок</Link>:a?.admin&&live?.active?<Checkout plan={t.id}/>:<p className="muted">Продажи ещё не открыты.</p>}</div>;
 })}
 </div><div className="panel lesson-progress"><h3>Оплата и возврат</h3><p>В открытом запуске списаний нет. До приёма платежей здесь будут опубликованы условия оформления, продления и возврата. <Link className="gold" href="/legal">Условия запуска</Link></p></div></section>;
}
