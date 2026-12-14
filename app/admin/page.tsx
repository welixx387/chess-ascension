import {Sales,billingPage} from "@/components/Billing";
import {sellerInfo,publicSellerInfo,walletConfigured} from "@/lib/yoomoney";
import {rkEndpoint,sandboxFields} from "@/lib/robokassa";
import {walletOpen,rkOpen,notificationsOpen} from "@/lib/wallet-server";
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
 const pro=data?.plans.find(p=>p.slug==="pro");
 const demo=pro?sandboxFields(process.env,account.owner,pro.amount_minor):null;
 return <section className="wrap subpage"><div className="page-title"><div className="kicker">АДМИНИСТРИРОВАНИЕ</div><h1>Управление</h1><p>{catalog().filter(m=>m.lessons.length).length} модулей с материалом · {(rkOpen()||walletOpen()) && data?.plans.some(plan=>plan.active)?rkOpen()?"Robokassa подключена":"ЮMoney подключён":"Продажи закрыты"}{canRefund?" · тестовая ЮKassa":""}</p></div>
 {account.owner&&<details className="panel wallet-section">
   <summary>ЮMoney · {walletOpen()&&data?.plans.some(plan=>plan.active)?"продажи открыты":"продажи закрыты"}</summary>
   <p>{walletConfigured(process.env)?"Формат настроек кошелька проверен. Это не подтверждает доставку уведомлений.":"Проверь адрес сайта, номер кошелька и отдельный секрет уведомлений в Vercel."}</p>
   <p>Обработка уведомлений на сайте · {notificationsOpen()?"включена":"выключена"}. Адрес для кошелька — https://chess-ascension-two.vercel.app/api/yoomoney/webhook</p>
   <p>До запуска уточни у ЮMoney, можно ли использовать форму сбора денег для продажи доступа к курсам на НПД. Не включай уведомления или продажи до согласования.</p>
   <h3>Реквизиты самозанятого и чеки</h3>
   <p>{publicSellerInfo(process.env)?"Реквизиты опубликованы в условиях покупки и политике конфиденциальности.":sellerInfo(process.env)?"Реквизиты заполнены и скрыты от посетителей.":"Для запуска нужны ФИО, корректный ИНН из 12 цифр и почта для обращений. Проверь настройки продавца в Vercel."}</p>
   <p>Для автоматических чеков подключи «Робочеки СМЗ» в Robokassa и разреши интеграцию в «Мой налог». Сверяй чеки в кабинете провайдера. Не оформляй их повторно. При прямой оплате через ЮMoney данные для «Мой налог» появятся в разделе продаж. Зарегистрируй чек и отправь подготовленное письмо покупателю вручную.</p>
 </details>}
 {account.owner&&<details className="panel wallet-section">
   <summary>Проверка Robokassa · {demo?"тестовый режим":"выключена"}</summary>
   <p>Проверка доступна только владельцу. Тест не создаёт заказ, не выдаёт подписку и не регистрирует доход в ФНС.</p>
   {demo?<form action={rkEndpoint} method="post" className="stack">
     {Object.entries(demo).map(([name,value])=><input type="hidden" name={name} value={value} key={name}/>)}
     <p>Пробный счёт № {demo.InvId} · PRO · {demo.OutSum} ₽. Форма действует час. На странице Robokassa убедись, что указан тестовый режим. Не вводи данные реальной карты.</p>
     <button className="button small">Открыть тестовую форму</button>
     <p>Подтверждение проверяется по номеру тестового счёта в журнале Vercel. Возврат на сайт не подтверждает результат.</p>
   </form>:<p>Для проверки нужны отдельные тестовые пароли и логин магазина. Боевые продажи и уведомления должны быть выключены.</p>}
 </details>}
 <Sales account={account} page={billingPage(query.sales)} notice={query.receipt}/>
 {data?<Admin {...data} canRefund={canRefund}/>:<p className="panel bad" role="status">Не удалось загрузить данные управления. Попробуй обновить страницу.</p>}</section>;
}
