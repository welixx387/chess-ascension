import {walletOpen,rkOpen} from "@/lib/wallet-server";
import Link from "next/link";
import { checkoutReady, prices } from "@/lib/payments";
import { session, serviceDb } from "@/lib/supabase";
import { manualCheckoutInfo } from "@/lib/manual-payments";
import Checkout from "@/components/Checkout";

export const dynamic="force-dynamic";
export const metadata = {title:"Тарифы"};
const tiers = [
  {id:"free",title:"FREE",time:"",items:["Диагностика","Первые десять уроков основной программы","Испанская партия целиком","Тактический тренажёр","Базовый анализ партии"]},
  {id:"pro",title:"PRO",time:"за 30 дней",items:["Полная программа академии","Все 12 дебютных курсов","Продление вручную"]},
  {id:"lifetime",title:"LIFETIME",time:"один платёж",items:["Постоянный доступ к программе","Все 12 дебютных курсов","Обновления купленного курса"]},
] as const;
const formatPrice = new Intl.NumberFormat("ru-RU");

export default async function Page() {
  const [account,manual] = await Promise.all([session(),manualCheckoutInfo()]);
  const rk = rkOpen();
  const live = rk || walletOpen();
  const testGateway = account?.admin && checkoutReady();
  const testPlans = testGateway ? (await serviceDb().from("plans").select("slug,amount_minor,active")).data : null;
  return <section className="wrap subpage">
    <div className="page-title"><div className="kicker">ДОСТУП В АКАДЕМИЮ</div><h1>Тарифы</h1>
      <p>{rk?"Разовая оплата через Robokassa. Чек НПД придёт на почту.":live?"Банковская карта или кошелёк ЮMoney. Один платёж без автосписаний.":manual.enabled?"Оплати переводом через СБП. Курсы откроются после проверки поступления.":"Бесплатные занятия уже открыты. Цены для платного запуска указаны заранее."}</p>
    </div>
    <div className="prices">{tiers.map(tier=>{
      const plan = manual.plans.find(p=>p.slug===tier.id);
      const testPlan = testPlans?.find(p=>p.slug===tier.id);
      const amount = tier.id === "free" ? 0 : (plan?.amount_minor ?? prices[tier.id])/100;
      return <div className={"panel price "+(tier.id==="pro"?"featured":"")} key={tier.id}>
        <span className="kicker">{tier.title}</span><h2>{formatPrice.format(amount)} ₽</h2>
        <p>{tier.time || "бесплатный доступ"}</p><ul>{tier.items.map(item=><li key={item}>{item}</li>)}</ul>
        {tier.id === "free" ? <Link className="button" href="/academy/01-01">Открыть первый урок</Link>
          : live && plan?.active ? account?.plan==="lifetime" ? <p>Постоянный доступ уже открыт.</p> :
          <Link className="button" href={"/billing/checkout?plan="+tier.id}>{account?.plan==="pro"&&tier.id==="pro"?"Продлить на 30 дней":"Перейти к оплате"}</Link>
          : manual.enabled && plan?.active ? <Link className="button" href={"/billing/manual?plan="+tier.id}>Оплатить через СБП</Link>
          : <p className="muted">{live||manual.enabled?"Временно недоступен.":"Продажи ещё не открыты."}</p>}
        {tier.id !== "free" && !live && account?.owner && plan?.active &&
          <Link className="button secondary small" href={"/billing/manual?preview=1&plan="+tier.id}>Проверить оплату</Link>}
        {tier.id !== "free" && testGateway && testPlan?.active && <Checkout plan={tier.id}/>}
      </div>;
    })}</div>
    <div className="panel lesson-progress"><h3>Оплата и возврат</h3>
      <p>{live?"Повторная оплата PRO добавляет 30 дней к действующему сроку. Чек отправим на указанную почту.":manual.enabled?"Подписка PRO не продлевается автоматически. Сведения о продавце и обращениях указаны в условиях покупки.":"Продажи закрыты. Автосписаний нет."} <Link className="gold" href="/legal">Условия покупки</Link></p>
    </div>
  </section>;
}
