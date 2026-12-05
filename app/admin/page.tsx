import {notFound} from "next/navigation";
import {session,serviceDb} from "@/lib/supabase";
import Admin from "@/components/Admin";
import {checkoutReady} from "@/lib/payments";
import {catalog} from "@/lib/catalog";
export const metadata={title:"Управление"};
export default async function Page(){
 const a=await session();if(!a?.admin||!process.env.SUPABASE_SERVICE_ROLE_KEY)notFound();
 const db=serviceDb();
 const [profiles,orders,plans,codes,audit]=await Promise.all([
  db.from("profiles").select("user_id,role,created_at").order("created_at",{ascending:false}).limit(30),
  db.from("payments").select("id,plan,status,provider_test,amount_minor,created_at").order("created_at",{ascending:false}).limit(30),
  db.from("plans").select("slug,amount_minor,active").order("slug"),
  db.from("promo_codes").select("code,percent_off,active,expires_at").order("code").limit(30),
  db.from("audit_logs").select("id,action,target,created_at").order("created_at",{ascending:false}).limit(20)
 ]);
 return <section className="wrap subpage"><div className="page-title"><div className="kicker">АДМИНИСТРИРОВАНИЕ</div><h1>Управление</h1><p>{catalog().filter(m=>m.lessons.length).length} модулей с материалом · {checkoutReady()?"тестовый магазин подключён":"магазин выключен"}</p></div>
 <Admin profiles={profiles.data||[]} orders={orders.data||[]} plans={plans.data||[]} codes={codes.data||[]} logs={audit.data||[]} canRefund={checkoutReady()}/></section>;
}
