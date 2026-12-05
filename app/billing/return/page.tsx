import Link from "next/link";
import {session} from "@/lib/supabase";
import {checkoutReady,verifyPayment} from "@/lib/payments";
import {z} from "zod";
export const metadata={title:"Статус платежа"};
export default async function Page({searchParams}:{searchParams:Promise<{order?:string}>}){
 const parsed=z.uuid().safeParse((await searchParams).order);
 const a=await session();
 let status="";
 if(parsed.success&&a){
  const p=await a.db.from("payments").select("provider_id,status").eq("id",parsed.data).eq("user_id",a.user.id).maybeSingle();
  status=p.data?.status||"";
  if(status==="pending"&&p.data?.provider_id&&checkoutReady()){
   try{await verifyPayment(p.data.provider_id);const latest=await a.db.from("payments").select("status").eq("id",parsed.data).maybeSingle();status=latest.data?.status||status;}catch{/* The webhook will retry verification. */}
  }
 }
 return <section className="wrap subpage"><div className="panel gate"><span className="kicker">ТЕСТОВЫЙ МАГАЗИН</span><h1>{status==="succeeded"?"Платёж подтверждён":status==="canceled"?"Платёж отменён":status?"Проверяем платёж":"Заказ недоступен"}</h1><p>{status==="succeeded"?"ЮKassa подтвердила тестовую операцию. Доступ реального покупателя не изменился.":"Статус обновляется после подтверждения ЮKassa."}</p><div className="row"><Link className="button secondary" href="/profile">В кабинет</Link>{status==="pending"&&<Link className="button secondary" href={"/billing/return?order="+parsed.data}>Проверить ещё раз</Link>}</div></div></section>;
}
