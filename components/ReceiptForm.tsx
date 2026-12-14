"use client";
import {useState} from "react";
import {publishReceipt} from "@/app/admin/receipt";
import {receiptDraft,receiptMail,receiptLink} from "@/lib/npd-receipt";

type Props={id:string;email:string;plan:string;minor:number;inn:string;paid:string};

export default function ReceiptForm({id,email,plan,minor,inn,paid}:Props){
  const [value,setValue]=useState("");
  const draft=receiptDraft(plan,minor);
  if(!draft)return <p>Проверь тариф и сумму заказа.</p>;
  const mail=receiptMail(email,plan,minor,value,inn);
  const invalid=!!inn&&!receiptLink(value,inn);
  return <details>
    <summary>Подготовить чек и письмо</summary>
    <p>Сначала проверь, нет ли уже чека за этот заказ. Для новой продажи открой <a href="https://lknpd.nalog.ru/" target="_blank" rel="noreferrer">«Мой налог»</a>.</p>
    <p><strong>{draft.service}</strong><br/>{draft.amount} ₽ до удержания комиссии · {paid} МСК</p>
    <p>Сверь дату, сумму и ИНН в чеке. Вставь ссылку и отправь её на {email}.</p>
    <form className="stack" action={publishReceipt}>
      <input type="hidden" name="id" value={id}/>
      <label className="field">Ссылка на чек ФНС<input name="link" type="url" required maxLength={400} autoComplete="off"
        placeholder="https://lknpd.nalog.ru/…/print" value={value} onChange={e=>setValue(e.target.value)}/></label>
      {value&&invalid&&<span role="alert">Проверь адрес чека и ИНН продавца.</span>}
      {mail&&<a href={mail}>Подготовить письмо в почтовом приложении</a>}
      <label className="wallet-agree"><input key={value} type="checkbox" required name="sent" value="yes"/>
        Чек проверен и отправлен на почту покупателя</label>
      <button className="button small" disabled={invalid}>Добавить в кабинет</button>
    </form>
  </details>;
}
