"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {CreditCard,Wallet} from "lucide-react";

type Props={plan:string;price:number;terms:string;action:string;rk?:boolean};
type Transfer={sum:string;id:string;fields:Record<string,string>};
export default function WalletCheckout({plan,price,terms,action,rk=false}:Props){
  const [method,setMethod]=useState("AC");
  const [order,setOrder]=useState<Transfer>();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const attempt=useRef("");
  useEffect(()=>{
    // A cached checkout page can be restored after leaving the provider.
    // Always check the order before offering another payment.
    function restored(event:PageTransitionEvent){
      if(event.persisted && order)window.location.replace("/billing/return?order="+encodeURIComponent(order.id));
      else setBusy(false);
    }
    window.addEventListener("pageshow",restored);
    return ()=>window.removeEventListener("pageshow",restored);
  },[order]);
  async function prepare(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    const fields=new FormData(event.currentTarget);
    if(fields.get("terms")!=="yes")return;
    setError("");setBusy(true);
    try{
      attempt.current ||= crypto.randomUUID();
      const response=await fetch(rk?"/api/robokassa/checkout":"/api/yoomoney/checkout",{method:"POST",signal:AbortSignal.timeout(18000),headers:{"Content-Type":"application/json"},
        body:JSON.stringify({plan,price,method:rk?"RK":method,terms,attempt:attempt.current,
          email:String(fields.get("email")).trim(),promo:String(fields.get("promo")).trim().toUpperCase()||undefined})});
      const data=await response.json();
      if(!response.ok){setError(data.error||"Не удалось создать заказ.");return;}
      const f=data.fields;
      const id=rk?f?.Shp_order:f?.label?.startsWith("ca-")?f.label.slice(3):null;
      const sum=rk?f?.OutSum:f?.sum;
      if(!id||!sum||(rk&&(!f.InvId||!f.SignatureValue||!f.Receipt)))throw Error("Missing order");
      setOrder({id,sum,fields:f});
    }catch{setError("Нет ответа от сервера. Проверь историю платежей или повтори попытку с теми же данными.");}
    finally{setBusy(false);}
  }
  return <div className="panel wallet-form">
    <form hidden={!!order} onSubmit={prepare} onChange={()=>{attempt.current="";setError("");}}>
      <fieldset disabled={busy}>
        <legend>Способ оплаты</legend>
        {rk?<p>Robokassa · Способ оплаты выберешь на защищённой странице. Чек НПД придёт на почту.</p>:<div className="segmented">
          <button type="button" aria-pressed={method==="AC"} onClick={()=>{setMethod("AC");attempt.current="";}}><CreditCard size={16}/>Карта</button>
          <button type="button" aria-pressed={method==="PC"} onClick={()=>{setMethod("PC");attempt.current="";}}><Wallet size={16}/>ЮMoney</button>
        </div>}
        <label className="field">Электронная почта для чека<input type="email" name="email" required autoComplete="email" maxLength={254}/></label>
        <label className="field">Промокод, если есть<input name="promo" autoComplete="off" maxLength={30}/></label>
        <label className="wallet-agree"><input type="checkbox" name="terms" value="yes" required/>
          <span>Принимаю <a href="/legal" target="_blank" rel="noopener">условия покупки</a> и ознакомлен с <a href="/privacy" target="_blank" rel="noopener">обработкой данных</a>.</span>
        </label>
        <button className="button" disabled={busy}>{busy?"Проверяем заказ…":"Проверить заказ · "+price/100+" ₽"}</button>
      </fieldset>
    </form>
    {error&&<p className="bad" role="alert">{error}</p>}
    {error&&<a href="/profile#payments" className="plain highlight">Мои платежи</a>}
    {order&&<form className="stack" action={action} method="post" onSubmit={()=>setBusy(true)}>
      {Object.entries(order.fields).map(([name,value])=><input type="hidden" name={name} value={value} key={name}/>)}
      <h2>{plan.toUpperCase()} · {order.sum} ₽</h2>
      <p>{rk?"Robokassa":method==="AC"?"Банковская карта":"Кошелёк ЮMoney"} · Разовый платёж</p>
      <p>Откроется защищённая страница {rk?"Robokassa":"ЮMoney"}. После оплаты проверь статус в кабинете. Не оплачивай один заказ дважды.</p>
      <div className="row"><button className="button" disabled={busy}>Оплатить {order.sum} ₽</button>
        <button className="button secondary" type="button" disabled={busy} onClick={()=>setOrder(undefined)}>Изменить</button></div>
    </form>}
  </div>;
}
