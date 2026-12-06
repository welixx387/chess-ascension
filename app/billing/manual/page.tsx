import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Clock3, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { z } from "zod";
import { session } from "@/lib/supabase";
import { manualCheckoutInfo, manualPlan, type ManualOrder } from "@/lib/manual-payments";
import { startOrder, submitPayment, cancelOrder } from "./actions";
import CopyPhone from "@/components/CopyPhone";
import "./manual.css";

export const metadata = {title:"Оплата курсов", robots:{index:false,follow:false}};
export const dynamic = "force-dynamic";
const statusLabel = {
  created:"Ожидает перевода", pending:"На проверке", changes_requested:"Нужны уточнения",
  approved:"Подтверждён", canceled:"Закрыт",
};
const messages: Record<string,string> = {
  unavailable:"Не удалось выполнить действие. Проверь статус заявки и попробуй снова.",
  invalid:"Укажи имя отправителя и точные дату и время по Москве из банковского приложения.",
  owned:"Постоянный доступ уже открыт в твоём аккаунте.",
};
const money = new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB",maximumFractionDigits:2,minimumFractionDigits:0});
const date = new Intl.DateTimeFormat("ru-RU",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Moscow"});
const clock = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Moscow",dateStyle:"short",timeStyle:"short"});
const format = (stamp: string) => clock.format(new Date(stamp)).replace(" ","T");

export default async function ManualPayment({
  searchParams,
}: {searchParams: Promise<{order?:string; plan?:string; preview?:string; notice?:string}>}) {
  const query = await searchParams;
  const plan = manualPlan(query.plan);
  const account = await session();
  if (!account) redirect("/auth"+(plan ? "?checkout="+plan+(query.preview==="1"?"&preview=1":"") : ""));

  const wantsPreview = account.owner && query.preview === "1";
  const specific = z.uuid().safeParse(query.order);
  const orderQuery = account.db.from("manual_payment_requests")
    .select("id,plan,amount_minor,status,preview,phone,bank,sender,transferred_at,note,review_note,created_at,access_until,support_email")
    .eq("user_id",account.user.id);
  const [picked, history, info] = await Promise.all([
    (specific.success
      ? orderQuery.eq("id",specific.data)
      : orderQuery.eq("preview",wantsPreview).in("status",["created","pending","changes_requested"]).limit(1)
    ).maybeSingle(),
    account.db.from("manual_payment_requests").select("id,plan,amount_minor,status,preview,created_at")
      .eq("user_id",account.user.id).order("created_at",{ascending:false}).limit(12),
    manualCheckoutInfo(),
  ]);
  const order = picked.data as ManualOrder | null;
  const option = info.plans.find(p=>p.slug===plan && p.active);
  const instructions = order?.status === "created" && (order.preview || info.enabled);
  const code = instructions ? await QRCode.toDataURL(order.phone,{width:192,margin:4,errorCorrectionLevel:"M"}) : null;
  const formOpen = order && (order.status === "created" || order.status === "changes_requested");

  return <section className="wrap subpage manual-checkout">
    <Link href="/pricing" className="back"><ArrowLeft size={16}/> Тарифы</Link>
    <div className="page-title"><h1>{order ? order.plan.toUpperCase() : "Оплата курсов"}</h1>
      {order && <p>Заявка {order.id.slice(0,8).toUpperCase()} · {order.preview ? "Тест · " : ""}{statusLabel[order.status]}</p>}
    </div>
    {query.notice && Object.hasOwn(messages,query.notice) && <p className="panel" role="status">{messages[query.notice]}</p>}
    {picked.error && <p className="panel" role="alert">Заявка временно недоступна. Обнови страницу.</p>}
    {order ? <div className="manual-grid">
      <section className="panel manual-card" aria-label="Реквизиты и статус">
        <p className="kicker">{order.plan==="pro"?"30 ДНЕЙ ДОСТУПА":"ПОСТОЯННЫЙ ДОСТУП"}</p>
        <div className="manual-price">{money.format(order.amount_minor/100)}</div>
        {order.preview && <p className="manual-hint">Тестовая заявка. Используй пример имени и времени, деньги переводить не нужно.</p>}
        {instructions && code && <div className="manual-instructions">
          <h2><QrCode size={21} aria-hidden/> Перевод по номеру</h2>
          <div className="manual-qr">
            <img src={code} alt="QR для копирования номера получателя" width={192} height={192}/>
            <div>
              <p>Номер получателя</p><CopyPhone phone={order.phone}/>
              <p>{order.bank ? <><strong>{order.bank}</strong> · банк получателя</> : "Банк будет указан при запуске продаж."}</p>
            </div>
          </div>
          <p>QR содержит номер телефона. В приложении банка выбери перевод через СБП, укажи номер, банк и сумму. Перед отправкой сверь получателя.</p>
          {!order.preview && <p>Если в банке есть поле для комментария, можно указать код <strong>{order.id.slice(0,8).toUpperCase()}</strong>.</p>}
        </div>}
        {order.status === "created" && !instructions && <p>Новые переводы приостановлены. Если ты уже перевёл деньги, отправь заявку.</p>}
        {order.status === "pending" && <div className="manual-feedback"><Clock3 size={22} aria-hidden/><div><h2>Проверяем перевод</h2><p>Как только владелец сверит поступление, статус обновится. Повторный перевод не нужен.</p></div></div>}
        {order.status === "approved" && <div className="manual-feedback"><Check size={22} aria-hidden/><div><h2>{order.preview?"Тест пройден":"Доступ открыт"}</h2><p>{order.preview?"Заявка успешно подтверждена.":order.access_until?"PRO действует до "+date.format(new Date(order.access_until))+" по Москве.":"Курсы доступны в твоём аккаунте."}</p></div></div>}
        {order.status === "canceled" && <p>Заявка закрыта. Если деньги уже ушли, свяжись с поддержкой.</p>}
        {order.review_note && <p className="manual-hint">{order.review_note}</p>}
        <div className="row">
          {order.status === "approved" ? <Link className="button" href="/academy#openings">Открыть курсы <ArrowRight size={17}/></Link>
            : <a className="button secondary" href={"/billing/manual?order="+order.id}>Проверить статус</a>}
          <Link className="button secondary" href="/profile">В кабинет</Link>
        </div>
        {!order.preview && order.support_email && <p className="manual-contact">Чек и вопросы об оплате <a href={"mailto:"+order.support_email}>{order.support_email}</a></p>}
      </section>
      {formOpen && <section className="panel manual-card">
        <h2>{order.status==="changes_requested"?"Уточнить перевод":"Сообщить о переводе"}</h2>
        <p>{order.preview?"Заполни форму, чтобы проверить очередь в панели владельца.":"После перевода укажи данные из банковского приложения. Они нужны для сверки поступления."}</p>
        <form action={submitPayment} className="manual-form">
          <input type="hidden" name="order" value={order.id}/>
          <label className="field">Имя отправителя в банке<input name="sender" defaultValue={order.sender??""} maxLength={100} minLength={2} required/></label>
          <label className="field">Дата и время перевода по Москве<input type="datetime-local" name="paid_at" required defaultValue={order.transferred_at?format(order.transferred_at):undefined}/></label>
          <label className="field">Примечание, если нужно<input name="note" maxLength={280} defaultValue={order.note??""}/></label>
          <button className="button">{order.status==="changes_requested"?"Отправить уточнение":"Я оплатил"}</button>
        </form>
        {order.status==="created" && <details className="manual-cancel"><summary>Закрыть заявку</summary>
          <form action={cancelOrder} className="manual-form">
            <input type="hidden" name="order" value={order.id}/>
            <label className="manual-check"><input type="checkbox" name="confirm" required value="yes"/> Перевод ещё не отправлен</label>
            <button className="button secondary small">Закрыть без оплаты</button>
          </form>
        </details>}
      </section>}
    </div> : <section className="panel manual-card">
      {option && (info.enabled || wantsPreview) ? <>
        <h2>{option.slug.toUpperCase()} · {money.format(option.amount_minor/100)}</h2>
        <p>{wantsPreview?"Создай тестовую заявку для проверки оплаты и очереди.":"Один перевод. Доступ откроется после проверки поступления."}</p>
        <form action={startOrder} className="manual-form">
          <input type="hidden" name="plan" value={option.slug}/>
          <input type="hidden" name="preview" value={wantsPreview ? "1" : "0"}/>
          <button className="button">{wantsPreview?"Создать тестовую заявку":"Получить реквизиты"} <ArrowRight size={17}/></button>
        </form>
        {!wantsPreview && <p className="manual-contact">Перед переводом ознакомься с <Link href="/legal">условиями покупки</Link>.</p>}
      </> : <><p>{specific.success ? "Заявка не найдена в этом аккаунте." : info.enabled ? "Выбери тариф, чтобы начать оплату." : "Переводы пока не открыты."}</p><Link className="button secondary" href="/pricing">Смотреть тарифы</Link></>}
    </section>}
    {(history.data?.length ?? 0) > 0 && <section className="panel manual-history">
      <h2>История заявок</h2>
      <ul>{history.data!.map(entry => <li key={entry.id}>
        <Link href={"/billing/manual?order="+entry.id} prefetch={false}>
          <strong>{entry.plan.toUpperCase()} · {money.format(entry.amount_minor/100)}</strong>
          <span>{entry.preview?"Тест · ":""}{statusLabel[entry.status as ManualOrder["status"]]}</span>
          <time dateTime={entry.created_at}>{date.format(new Date(entry.created_at))}</time>
        </Link>
      </li>)}</ul>
    </section>}
  </section>;
}
