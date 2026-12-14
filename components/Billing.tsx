import Link from "next/link";
import {CreditCard, ArrowRight} from "lucide-react";
import {publishReceipt} from "@/app/admin/receipt";
import type {UserSession} from "@/lib/supabase";

type Account=NonNullable<UserSession>;
type Payment={
  id:string;plan:string;amount_minor:number;status:string;wallet_method:string|null;provider_test?:boolean;
  created_at:string;paid_at:string|null;provider_id?:string|null;receipt_url?:string|null;
  receipt_sent_at:string|null;email?:string|null;credited_minor?:number|null;
};
type Report={
  stats:{sales:number;pro:number;lifetime:number;revenue:number;received:number|null;refunds:number;receipts:number;total:number};
  transactions:Payment[];
  review:{operation:string;payment:string;gross:number;paid:string}[];
};
const rub=new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB",minimumFractionDigits:0,maximumFractionDigits:2});
const money=(minor:number)=>rub.format(minor/100);
const date=new Intl.DateTimeFormat("ru-RU",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Moscow"});
export const dateTime=(d:string)=>date.format(new Date(d));
export const billingPage=(n?:string)=>n&&/^[1-9]\d{0,5}$/.test(n)?Number(n):1;
const states:Record<string,string>={succeeded:"Оплачен",created:"Создан",pending:"Ожидает оплаты",refunded:"Возвращён",canceled:"Отменён"};

function Pages({admin=false,page,total}:{admin?:boolean;page:number;total:number}){
  const href=(n:number)=>admin?"/admin?sales="+n+"#sales":"/profile?payments="+n+"#payments";
  return <div className="row">
    {page>1&&<Link className="button secondary small" href={href(page-1)}>← Назад</Link>}
    {page*(admin?25:5)<total&&<Link className="button secondary small" href={href(page+1)}>Дальше →</Link>}
  </div>;
}

function PaymentRow({item:p,admin=false,owner=false}:{item:Payment;admin?:boolean;owner?:boolean}){
  const paid=p.status==="succeeded";
  return <li className="wallet-row">
    <div><strong>{p.plan.toUpperCase()} · {money(p.amount_minor)}</strong>
      <p>{dateTime(p.paid_at??p.created_at)} МСК · {p.provider_test?"Тест":p.wallet_method==="RK"?"Robokassa":p.wallet_method==="AC"?"Карта":p.wallet_method==="PC"?"ЮMoney":"Перевод"}</p>
      <small>Заказ {p.id}</small>
      {admin && p.provider_id && <small>Операция {p.provider_id}{p.credited_minor!=null?" · зачислено "+money(p.credited_minor):""}</small>}
    </div>
    <div className="wallet-state">
      <strong>{states[p.status]??"На проверке"}</strong>
      {p.status==="pending"&&!admin&&<Link href={"/billing/return?order="+p.id}>Проверить статус</Link>}
      {paid && p.wallet_method && (p.receipt_url?<a target="_blank" rel="noreferrer" href={p.receipt_url}>Чек ФНС ↗</a>:
        <span>{p.wallet_method==="RK"?(admin?"Чек НПД · сверить в Robokassa":"Чек НПД · проверь почту"):p.receipt_sent_at?"Чек отправлен":admin?"Выдать чек":"Чек готовится"}</span>)}
    </div>
    {admin && owner && p.wallet_method!=="RK" && p.email && <details>
      <summary>Выдать чек через «Мой налог»</summary>
      <p>Оформи чек за доступ {p.plan.toUpperCase()} на {money(p.amount_minor)} и отправь покупателю на {p.email}. Проверь сумму, ИНН и дату. Прикрепи ссылку из приложения.</p>
      <form className="stack" action={publishReceipt}>
        <input type="hidden" name="id" value={p.id}/>
        <label className="field">Ссылка на чек ФНС<input name="link" type="url" required maxLength={400} placeholder="https://lknpd.nalog.ru/…/print"/></label>
        <label className="wallet-agree"><input type="checkbox" required name="sent" value="yes"/>Чек проверен и отправлен на почту покупателя</label>
        <button className="button small">Добавить в кабинет</button>
      </form>
    </details>}
  </li>;
}

export async function PaymentHistory({account,page}:{account:Account;page:number}){
  const {data,error,count}=await account.db.from("payments")
    .select("id,plan,status,amount_minor,wallet_method,provider_test,created_at,paid_at,receipt_url,receipt_sent_at",{count:"exact"})
    .eq("user_id",account.user.id).order("created_at",{ascending:false}).order("id").range((page-1)*5,page*5-1);
  return <section id="payments" className="account-card wallet-section" aria-labelledby="payments-title">
    <div className="wallet-heading">
      <div className="account-card-heading"><span className="account-section-icon"><CreditCard size={20}/></span><h2 id="payments-title">Мои платежи</h2></div>
      <Link href="/pricing" className="button small secondary">{account.plan==="pro"?"Продление PRO":"Тарифы"} <ArrowRight size={16}/></Link>
    </div>
    <p>{account.owner?"Владелец · постоянный доступ":account.plan==="lifetime"?"LIFETIME · без ограничения срока":
      account.plan==="pro"?"PRO"+(account.proUntil?" до "+dateTime(account.proUntil)+" МСК":"")+" · без автопродления":"FREE · бесплатный доступ"}</p>
    {error?<p role="alert">Не удалось загрузить платежи. Обнови страницу.</p>:data?.length?
      <ul>{data.map(p=><PaymentRow key={p.id} item={p}/>)}</ul>:<p>{page===1?"Платежей пока нет. После покупки здесь появятся сумма и статус.":"На этой странице нет платежей."}</p>}
    <Pages page={page} total={count??0}/>
    <div className="row"><Link href="/billing/manual">Заявки по СБП</Link><Link href="/legal">Условия и возвраты</Link></div>
  </section>;
}

export async function Sales({account,page,notice}:{account:Account;page:number;notice?:string}){
  const {data,error}=await account.db.rpc("wallet_sales",{p_offset:(page-1)*25});
  if(error||!data)return <p className="panel" role="status">Статистика продаж временно недоступна.</p>;
  const {stats:s,transactions,review}=data as Report;
  return <section className="panel wallet-section" id="sales" aria-labelledby="sales-heading">
    <h2 id="sales-heading">Продажи за всё время</h2>
    <p>Без тестовых операций и возвращённых покупок. Суммы в рублях, время московское.</p>
    <dl>{[["Оплачено",s.sales],["PRO / LIFETIME",s.pro+" / "+s.lifetime],["Выручка",money(s.revenue)],
      ["После комиссий",s.received==null?"Сверить у провайдера":money(s.received)],["Возвращено",money(s.refunds)],["Чеки вручную",s.receipts]].map(([label,value])=>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {notice&&<p role="status">{notice==="ok"?"Ссылка добавлена в кабинет.":notice==="invalid"?"Проверь ссылку, ИНН и подтверждение отправки.":"Не удалось записать чек. Проверь заказ и уникальность ссылки."}</p>}
    {review.length>0&&<details open><summary>Сверить вручную · последние 25 расхождений</summary>
      <p>Доступ по этим операциям не выдавался. Проверь зачисления у провайдера, свяжись с покупателем и при необходимости оформи возврат.</p>
      {review.map(r=><p key={r.operation}>{dateTime(r.paid)} · {money(r.gross)} · операция {r.operation} · заказ {r.payment}</p>)}
    </details>}
    <h3>Транзакции · {s.total}</h3>
    {transactions.length?<ul>{transactions.map(p=><PaymentRow key={p.id} item={p} admin owner={account.owner}/>)}</ul>:<p>Нет операций.</p>}
    <Pages admin page={page} total={s.total}/>
  </section>;
}
