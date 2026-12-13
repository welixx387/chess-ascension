import {Sales,billingPage} from "@/components/Billing";
import {walletOpen} from "@/lib/wallet-server";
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
 return <section className="wrap subpage"><div className="page-title"><div className="kicker">АДМИНИСТРИРОВАНИЕ</div><h1>Управление</h1><p>{catalog().filter(m=>m.lessons.length).length} модулей с материалом · {walletOpen() && data?.plans.some(plan=>plan.active)?"ЮMoney подключён":"Продажи через ЮMoney закрыты"}{canRefund?" · тестовая ЮKassa":""}</p></div>
 <Sales account={account} page={billingPage(query.sales)} notice={query.receipt}/>
 {data?<Admin {...data} canRefund={canRefund}/>:<p className="panel bad" role="status">Не удалось загрузить данные управления. Попробуй обновить страницу.</p>}</section>;
}
