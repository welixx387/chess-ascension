import {notFound} from "next/navigation";
import {session} from "@/lib/supabase";
import Admin, {type AdminData} from "@/components/Admin";
import {manageSite} from "@/lib/account-gateway";
import {checkoutReady} from "@/lib/payments";
import {catalog} from "@/lib/catalog";
export const metadata={title:"Управление"};
export default async function Page(){
 const account=await session();
 if(!account?.admin)notFound();
 const snapshot=await manageSite("admin_snapshot",account);
 if(snapshot.status===403)notFound();
 const data=snapshot.status===200?snapshot.data as AdminData|null: null;
 const canRefund=checkoutReady();
 return <section className="wrap subpage"><div className="page-title"><div className="kicker">АДМИНИСТРИРОВАНИЕ</div><h1>Управление</h1><p>{catalog().filter(m=>m.lessons.length).length} модулей с материалом · {canRefund?"тестовый магазин подключён":"магазин выключен"}</p></div>
 {data?<Admin {...data} canRefund={canRefund}/>:<p className="panel bad" role="status">Не удалось загрузить данные управления. Попробуй обновить страницу.</p>}</section>;
}
