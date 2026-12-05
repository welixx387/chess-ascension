import {z} from "zod";
import {body,json,sameOrigin} from "@/lib/http";
import {session,serviceDb} from "@/lib/supabase";
import {checkoutReady,consumeRate,money,remote,minor} from "@/lib/payments";
const input=z.object({plan:z.enum(["pro","lifetime"]),attempt:z.uuid(),promo:z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/).optional()});
export async function POST(req:Request) {
 if(!sameOrigin(req))return json({error:"Недопустимый источник запроса."},403);
 if(!checkoutReady())return json({error:"Тестовый магазин не подключён."},503);
 const a=await session();
 if(!a||!a.user.email_confirmed_at)return json({error:"Войди с подтверждённым email."},401);
 if(!a.admin)return json({error:"Тестовая оплата доступна администратору."},403);
 let form;
 try{form=input.parse(await body(req,4000));}catch{return json({error:"Проверь тариф и промокод."},400);}
 if(!await consumeRate("checkout:"+a.user.id,8,300))return json({error:"Слишком много попыток. Попробуй позже."},429);
 const db=serviceDb();
 const {data:plan}=await db.from("plans").select("slug,amount_minor").eq("slug",form.plan).eq("active",true).maybeSingle();
 if(!plan)return json({error:"Тариф недоступен."},404);
 let amount=plan.amount_minor;
 if(form.promo){
  const {data:promo}=await db.from("promo_codes").select("percent_off,expires_at").eq("code",form.promo).eq("active",true).maybeSingle();
  if(!promo||(promo.expires_at&&Date.parse(promo.expires_at)<=Date.now()))return json({error:"Промокод недействителен."},400);
  amount=Math.max(100,Math.round(amount*(1-promo.percent_off/100)));
 }
 const order={id:form.attempt,user_id:a.user.id,plan:form.plan,amount_minor:amount,promo_code:form.promo||null,provider_test:true};
 const {error:insert}=await db.from("payments").upsert(order,{onConflict:"id",ignoreDuplicates:true});
 if(insert)return json({error:"Не удалось сохранить заказ."},503);
 const {data:created}=await db.from("payments").select("*").eq("id",order.id).eq("user_id",a.user.id).maybeSingle();
 if(!created||created.plan!==order.plan||created.promo_code!==order.promo_code)return json({error:"Уже существует заказ с другим тарифом."},409);
 if(created.status==="pending"&&created.confirmation_url)return json({next:created.confirmation_url});
 if(created.status!=="created")return json({error:"У заказа уже есть окончательный статус."},409);
 try{
  const result=await remote("payments",{key:order.id,payload:{
   amount:{value:money(created.amount_minor),currency:"RUB"},capture:true,
   confirmation:{type:"redirect",return_url:process.env.APP_ORIGIN+"/billing/return?order="+order.id},
   description:form.plan==="pro"?"Тест CHESS ASCENSION PRO, 30 дней":"Тест CHESS ASCENSION LIFETIME",
   metadata:{order_id:order.id}
  }});
  const next=result.confirmation?.confirmation_url;
  if(!next||new URL(next).protocol!=="https:"||result.status!=="pending"||result.test!==true||minor(result.amount.value)!==created.amount_minor
   ||result.metadata?.order_id!==order.id||result.recipient?.account_id!==process.env.YOOKASSA_SHOP_ID)throw Error("Unexpected payment data");
  const {error}=await db.from("payments").update({provider_id:result.id,confirmation_url:next,status:"pending"}).eq("id",order.id).eq("status","created");
  if(error)throw Error("Database write failed");
  return json({next});
 }catch{return json({error:"Тестовый платёж не создан. Повтори попытку."},503);}
}
