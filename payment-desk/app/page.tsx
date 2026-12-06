import { ArrowDown, ArrowLeft, ArrowUpRight, Check, Clock3, LockKeyhole, LogOut, SlidersHorizontal, Wallet } from "lucide-react";
import { ownerSession } from "../lib/database";
import { signIn, signOut, review, saveSettings } from "./actions";

export const dynamic = "force-dynamic";
const academy = "https://chess-ascension-two.vercel.app";
const messages: Record<string,string> = {
  signin:"Войди с логином и паролем владельца Chess Ascension.",
  limited:"Слишком много попыток. Попробуй позже.",
  unavailable:"Сервис аккаунтов временно недоступен.",
  approved:"Заявка подтверждена.",
  clarified:"Покупатель увидит запрос уточнения в кабинете.",
  declined:"Заявка закрыта.",
  needs_check:"Отметь, что сверил поступление, прежде чем подтверждать.",
  reference:"Укажи ID операции из выписки. Он должен содержать минимум четыре буквы или цифры.",
  duplicate:"Эта банковская операция уже подтверждена по другой заявке.",
  note:"Добавь пояснение для покупателя.",
  stale:"Заявку уже обновили. Сверь актуальные данные.",
  review_error:"Не удалось обновить заявку. Проверь её статус и попробуй снова.",
  settings_saved:"Настройки сохранены.",
  settings_required:"Для запуска укажи банк, ФИО продавца, ИНН и почту для поддержки.",
  settings_invalid:"Проверь поля настроек. ИНН физлица состоит из 12 цифр.",
};
const status = {pending:"На проверке",approved:"Подтверждена",changes_requested:"Нужны уточнения",canceled:"Закрыта"};
const money = new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB",minimumFractionDigits:0});
const date = new Intl.DateTimeFormat("ru-RU",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Moscow"});

type RequestItem = {
  id:string; user_id:string; buyer_login:string; status:keyof typeof status; preview:boolean;
  plan:"pro"|"lifetime"; amount_minor:number; sender:string|null; note:string|null;
  transferred_at:string|null; submitted_at:string; bank:string; reviewed_at:string|null; review_note:string|null;
};
type Settings = {bank:string; seller_name:string; seller_inn:string; support_email:string; enabled:boolean; phone:string|null};

export default async function Desk({searchParams}:{searchParams:Promise<{notice?:string}>}) {
  const {notice} = await searchParams;
  const message = notice && Object.hasOwn(messages,notice) ? messages[notice] : null;
  const account = await ownerSession();
  if (!account) return <main className="login">
    <a className="back" href={academy}><ArrowLeft size={17}/> Chess Ascension</a>
    <div className="glass">
      <span className="icon"><LockKeyhole size={21}/></span>
      <h1>Панель оплаты</h1>
      <p>Войди под аккаунтом владельца Chess Ascension.</p>
      <form className="fields" action={signIn}>
        <label>Логин<input name="login" autoComplete="username" required minLength={3} maxLength={24} autoCapitalize="none" spellCheck={false}/></label>
        <label>Пароль<input name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>
        <button className="primary">Войти</button>
      </form>
      {message && <p className="alert" role="status">{message}</p>}
    </div>
  </main>;

  const columns="id,user_id,buyer_login,status,preview,plan,amount_minor,sender,note,transferred_at,submitted_at,bank,reviewed_at,review_note";
  const [queue,archive,config] = await Promise.all([
    account.db.from("manual_payment_requests").select(columns,{count:"exact"}).eq("status","pending").order("submitted_at").limit(80),
    account.db.from("manual_payment_requests").select(columns).in("status",["approved","changes_requested","canceled"])
      .not("reviewed_at","is",null).order("reviewed_at",{ascending:false}).limit(25),
    account.db.rpc("manual_owner_settings"),
  ]);
  const settings = config.data as Settings | null;
  const items = (queue.data ?? []) as RequestItem[];
  return <>
    <header><div className="wrap header-inner">
      <a className="brand" href={academy}><Wallet size={19}/> Chess Ascension</a>
      <form action={signOut}><button className="secondary small"><LogOut size={15}/> Выйти</button></form>
    </div></header>
    <main className="wrap workspace">
      <div className="title">
        <div><h1>Заявки на оплату</h1><p>Сверяй переводы с выпиской банка и открывай доступ к курсам.</p></div>
        <a className="secondary" href="#settings"><SlidersHorizontal size={17}/> Настройки</a>
      </div>
      {message && <p className="alert" role="status">{message}</p>}
      <div className="overview">
        <div className="glass stat"><Clock3 size={19}/><strong>{queue.error?"—":queue.count??items.length}</strong><span>на проверке</span></div>
        <div className="glass stat"><Wallet size={19}/><strong>{settings?.enabled?"Открыты":"На паузе"}</strong><span>Продажи</span></div>
        <a className="glass stat shortcut" href={academy+"/billing/manual?plan=pro&preview=1"}>
          <ArrowUpRight size={19}/><strong>Тестовая заявка</strong><span>Оплата без перевода денег</span>
        </a>
      </div>
      <div className="section-title"><h2>Очередь</h2><a className="secondary small" href="/">Обновить</a></div>
      {queue.error ? <p className="glass" role="alert">Очередь временно недоступна.</p>
        : !items.length ? <div className="glass empty"><Check size={23}/><h3>Очередь пуста</h3><p>Заявка появится после нажатия «Я оплатил» на сайте.</p></div>
        : <div className="queue">{items.map(item=><article className="glass request" key={item.id}>
          <div className="request-head">
            <div><span className="label">{item.preview?"Тест · ":""}{item.id.slice(0,8).toUpperCase()}</span><h3>{item.plan.toUpperCase()} · {money.format(item.amount_minor/100)}</h3></div>
            <span className="chip">{item.buyer_login || item.user_id.slice(0,8)}</span>
          </div>
          <dl><div><dt>Отправитель</dt><dd>{item.sender}</dd></div><div><dt>Время по Москве</dt><dd>{item.transferred_at?date.format(new Date(item.transferred_at)):"—"}</dd></div>
            {item.bank && <div><dt>Банк получателя</dt><dd>{item.bank}</dd></div>}
            {item.note && <div><dt>Примечание</dt><dd>{item.note}</dd></div>}</dl>
          <form action={review} className="fields review">
            <input type="hidden" name="order" value={item.id}/>
            <input type="hidden" name="submitted_at" value={item.submitted_at}/>
            {!item.preview && <label>ID операции из банковской выписки<input name="reference" maxLength={100} spellCheck={false}/></label>}
            <label className="check"><input name="checked" type="checkbox" value="yes"/>{item.preview?"Подтверждаю тестовую заявку":"Поступление, сумма и отправитель совпадают"}</label>
            <label>Пояснение покупателю<input name="note" maxLength={280}/></label>
            <div className="controls">
              <button className="primary" name="choice" value="approve">Подтвердить</button>
              <button className="secondary" name="choice" value="details">Уточнить</button>
              <button className="secondary" name="choice" value="decline">Закрыть</button>
            </div>
          </form>
        </article>)}</div>}
      <section id="settings" className="glass settings">
        <h2>Настройки продаж</h2>
        {settings ? <>
          <p>Номер для QR <strong>{settings.phone || "не настроен"}</strong>. Банк и данные продавца появятся у покупателей после включения продаж.</p>
          <form action={saveSettings} className="fields">
            <div className="config-grid">
              <label>Банк для СБП<input name="bank" defaultValue={settings.bank} maxLength={80}/></label>
              <label>ФИО продавца<input name="seller" defaultValue={settings.seller_name} maxLength={140}/></label>
              <label>ИНН продавца<input name="inn" defaultValue={settings.seller_inn} inputMode="numeric" pattern="[0-9]{12}" maxLength={12}/></label>
              <label>Почта для чеков и возвратов<input name="email" type="email" defaultValue={settings.support_email} maxLength={254}/></label>
            </div>
            <label className="check"><input name="enabled" type="checkbox" value="yes" defaultChecked={settings.enabled}/> Открыть продажи на сайте</label>
            <div className="controls"><button className="primary">Сохранить</button></div>
          </form>
        </> : <p role="alert">Настройки временно недоступны.</p>}
      </section>
      <section><div className="section-title"><h2>История проверки</h2><ArrowDown size={17}/></div>
        {archive.error ? <p className="glass" role="alert">Не удалось загрузить историю.</p>
          : !archive.data?.length ? <p className="glass">Обработанных заявок пока нет.</p>
          : <ul className="glass history">{(archive.data as RequestItem[]).map(item=><li key={item.id}>
            <div><strong>{item.plan.toUpperCase()} · {money.format(item.amount_minor/100)}</strong>
              <p>{item.buyer_login || item.user_id.slice(0,8)} · {item.id.slice(0,8).toUpperCase()}</p></div>
            <div><span className="chip">{item.preview?"Тест · ":""}{status[item.status]}</span>{item.reviewed_at && <p>{date.format(new Date(item.reviewed_at))}</p>}</div>
          </li>)}</ul>}
      </section>
    </main>
  </>;
}
