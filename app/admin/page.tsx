import {Sales,billingPage} from "@/components/Billing";
import {sellerInfo,publicSellerInfo} from "@/lib/yoomoney";
import {walletOpen,rkOpen} from "@/lib/wallet-server";
import {notFound} from "next/navigation";
import {session} from "@/lib/supabase";
import Admin, {type AdminData} from "@/components/Admin";
import {manageSite} from "@/lib/account-gateway";
import {checkoutReady} from "@/lib/payments";
import {catalog} from "@/lib/catalog";
export const dynamic="force-dynamic";
export const metadata={title:"Управление"};
export default async function Page({searchParams}:{searchParams:Promise<{sales?:string;receipt?:string}>}){
 const account=await session();
 if(!account?.admin)notFound();
 const query=await searchParams;
 const snapshot=await manageSite("admin_snapshot",account);
 if(snapshot.status===403)notFound();
 const data=snapshot.status===200?snapshot.data as AdminData|null: null;
 const canRefund=checkoutReady();
 return <section className="wrap subpage"><div className="page-title"><div className="kicker">АДМИНИСТРИРОВАНИЕ</div><h1>Управление</h1><p>{catalog().filter(m=>m.lessons.length).length} модулей с материалом · {(rkOpen()||walletOpen()) && data?.plans.some(plan=>plan.active)?rkOpen()?"Robokassa подключена":"ЮMoney подключён":"Продажи закрыты"}{canRefund?" · тестовая ЮKassa":""}</p></div>
 {account.owner&&<details className="panel wallet-section">
   <summary>Реквизиты самозанятого и чеки</summary>
   <p>{publicSellerInfo(process.env)?"Реквизиты опубликованы в условиях покупки и политике конфиденциальности.":sellerInfo(process.env)?"Реквизиты заполнены и скрыты от посетителей.":"Для запуска нужны ФИО, корректный ИНН из 12 цифр и почта для обращений. Проверь настройки продавца в Vercel."}</p>
   <p>Для автоматических чеков подключи «Робочеки СМЗ» в Robokassa и разреши интеграцию в «Мой налог». Сверяй чеки в кабинете провайдера. Не оформляй их повторно. Для прямых переводов ЮMoney чек нужно оформить и отправить вручную.</p>
 </details>}
 <Sales account={account} page={billingPage(query.sales)} notice={query.receipt}/>
 {data?<Admin {...data} canRefund={canRefund}/>:<p className="panel bad" role="status">Не удалось загрузить данные управления. Попробуй обновить страницу.</p>}</section>;
}
