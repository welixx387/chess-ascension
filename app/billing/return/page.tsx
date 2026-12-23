import Link from "next/link";
import {session} from "@/lib/supabase";
import {checkoutReady,verifyPayment} from "@/lib/payments";
import {z} from "zod";
export const dynamic="force-dynamic";
export const metadata={title:"Статус платежа"};
export default async function Page({searchParams}:{searchParams:Promise<{order?:string;Shp_order?:string}>}){
 const params=await searchParams;
 if(typeof params.Shp_order==="string"&&/^test[0-9]{10}[a-f0-9]{32}$/.test(params.Shp_order)){
   return <section className="wrap subpage"><div className="panel gate">
     <span className="kicker">ROBOKASSA · ТЕСТ</span><h1>Возврат из тестовой формы</h1>
     <p>Подписка не изменилась. Эта страница не подтверждает оплату. Проверь получение тестового уведомления в журнале Vercel.</p>
     <Link href="/profile" className="button">В кабинет</Link>
   </div></section>;
 }
 const parsed=z.uuid().safeParse(params.order??params.Shp_order);
 const a=await session();
 let status="",test=false;
 if(parsed.success&&a){
  const p=await a.db.from("payments").select("provider_id,status,provider_test").eq("id",parsed.data).eq("user_id",a.user.id).maybeSingle();
  test=p.data?.provider_test===true;
  status=p.data?.status||"";
  if(test&&status==="pending"&&p.data?.provider_id&&checkoutReady()){
   try{await verifyPayment(p.data.provider_id);const latest=await a.db.from("payments").select("status").eq("id",parsed.data).maybeSingle();status=latest.data?.status||status;}catch{/* The webhook will retry verification. */}
  }
 }
 const title=status==="succeeded"?"Платёж подтверждён":status==="refunded"?"Платёж возвращён":status==="canceled"?"Платёж отменён":status?"Проверяем платёж":"Заказ недоступен";
 return <section className="wrap subpage"><div className="panel gate">
   <span className="kicker">{test?"ТЕСТОВЫЙ МАГАЗИН":"CHESS ASCENSION"}</span><h1>{title}</h1>
   <p>{!status?"Войди в аккаунт, из которого оформлен заказ.":test?"Тестовая операция не открывает платный доступ.":status==="succeeded"?"Платёж зачислен. Проверь доступ в кабинете и почту для чека.":status==="pending"?"Подтверждения от платёжной системы пока нет. Если ты закрыл форму без оплаты, доступ не изменится. Если деньги списаны, не плати повторно. Обнови статус позже или напиши продавцу.":"Подробности доступны в истории платежей."}</p>
   <div className="row"><Link className="button" href="/profile#payments">Мои платежи</Link>
   {status==="pending"&&<a className="button secondary" href={"/billing/return?order="+parsed.data}>Обновить статус</a>}
   <Link href="/legal" className="plain highlight">Условия и контакты</Link></div>
 </div></section>;
}
