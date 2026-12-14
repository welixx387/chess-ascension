import Link from "next/link";
import {redirect} from "next/navigation";
import {session} from "@/lib/supabase";
import {manualCheckoutInfo,manualPlan} from "@/lib/manual-payments";
import {rkEndpoint} from "@/lib/robokassa";
import {rkOpen,walletOpen} from "@/lib/wallet-server";
import {offerVersion,paymentForm} from "@/lib/yoomoney";
import WalletCheckout from "@/components/WalletCheckout";

export const metadata={title:"Оформление заказа",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function CheckoutPage({searchParams}:{searchParams:Promise<{plan?:string}>}) {
  const plan=manualPlan((await searchParams).plan);
  const rk=rkOpen();
  if(!plan||(!rk&&!walletOpen()))redirect("/pricing");
  const account=await session();
  if(!account)redirect("/auth?wallet=1&checkout="+plan);
  if(account.plan==="lifetime")redirect("/profile#payments");
  const option=(await manualCheckoutInfo()).plans.find(p=>p.slug===plan&&p.active);
  if(!option)redirect("/pricing");
  return <section className="wrap subpage wallet-page">
    <Link href="/pricing" className="back">← Тарифы</Link>
    <div className="page-title"><div className="kicker">CHESS ASCENSION · {plan.toUpperCase()}</div>
      <h1>{plan==="pro"?"Доступ на 30 дней":"Постоянный доступ"}</h1>
      <p>Один платёж. {plan==="pro"?"Добавим 30 дней к оставшемуся сроку или откроем доступ с момента подтверждения.":"После подтверждения откроем купленную программу без ограничения срока."} Автосписаний нет.</p>
    </div>
    <WalletCheckout plan={plan} price={option.amount_minor} terms={offerVersion} rk={rk} action={rk?rkEndpoint:paymentForm}/>
  </section>;
}
