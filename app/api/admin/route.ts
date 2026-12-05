import {z} from "zod";
import {body,sameOrigin,json} from "@/lib/http";
import {session,serviceDb} from "@/lib/supabase";
import {checkoutReady,consumeRate,money,remote,minor} from "@/lib/payments";
const change=z.discriminatedUnion("action",[
 z.object({action:z.literal("price"),plan:z.enum(["pro","lifetime"]),amountMinor:z.number().int().min(100).max(99999999),enabled:z.boolean()}),
 z.object({action:z.literal("promo"),code:z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/),percent:z.number().int().min(1).max(95),enabled:z.boolean()}),
 z.object({action:z.literal("refund"),order:z.uuid(),key:z.uuid()})
]);
export async function POST(req:Request) {
 if(!sameOrigin(req))return json({error:"Недопустимый источник запроса."},403);
 const a=await session();
 if(!a?.admin||!process.env.SUPABASE_SERVICE_ROLE_KEY)return json({error:"Недостаточно прав."},403);
 if(!await consumeRate("admin:"+a.user.id,20,60))return json({error:"Слишком много операций."},429);
 let data;
 try{data=change.parse(await body(req,4000));}catch{return json({error:"Проверь значения формы."},400);}
 const db=serviceDb();
 if(data.action==="price"){
  const {error}=await db.rpc("admin_price",{actor:a.user.id,plan_id:data.plan,price:data.amountMinor,enabled:data.enabled});
  return error?json({error:"Не удалось сохранить тариф."},503):json({ok:true});
 }
 if(data.action==="promo"){
  const {error}=await db.rpc("admin_promo",{actor:a.user.id,promo:data.code,off:data.percent,enabled:data.enabled});
  return error?json({error:"Не удалось сохранить промокод."},503):json({ok:true});
 }
 if(!checkoutReady())return json({error:"Тестовый магазин выключен."},503);
 const {data:order}=await db.from("payments").select("id,provider_id,provider_test,status,amount_minor").eq("id",data.order).maybeSingle();
 if(!order||!order.provider_id||!order.provider_test||order.status!=="succeeded") return json({error:"Этот заказ нельзя вернуть в тестовом магазине."},409);
 try{
  const refund=await remote("refunds",{key:"refund-"+order.id,payload:{payment_id:order.provider_id,amount:{value:money(order.amount_minor),currency:"RUB"}}});
  if(refund.payment_id!==order.provider_id||minor(refund.amount.value)!==order.amount_minor)throw Error("Refund mismatch");
  if(refund.status==="succeeded"){
   const {data:done,error}=await db.rpc("refund_payment",{order_id:order.id,refund_id:refund.id,minor:order.amount_minor});
   if(!done||error)throw Error("Refund update failed");
  }else if(refund.status!=="pending")throw Error("Refund rejected");
  return json({ok:true});
 }catch{return json({error:"Тестовый возврат не подтверждён."},503);}
}
