import {body,json,sameOrigin} from "@/lib/http";
import {session} from "@/lib/supabase";
import {rkRequest,rkOpen} from "@/lib/wallet-server";
import {rkInput,rkOrder,rkFields} from "@/lib/robokassa";

export const runtime="nodejs";
export async function POST(req:Request) {
  if(!rkOpen())return json({error:"Продажи закрыты."},503);
  const origin=process.env.APP_ORIGIN!.replace(/\/$/,"");
  if(!sameOrigin(req)||req.headers.get("origin")!==origin)return json({error:"Источник не совпадает."},403);
  const a=await session();
  if(!a)return json({error:"Войди в аккаунт."},401);
  if(a.plan==="lifetime")return json({error:"Постоянный доступ уже открыт."},409);
  let form;
  try {form=rkInput.parse(await body(req,4000));}
  catch {return json({error:"Проверь данные и согласие с актуальными условиями."},400);}
  try {
    const result=await rkRequest("start",{
      p_actor:a.user.id,p_plan:form.plan,p_method:form.method,p_email:form.email,
      p_price:form.price,p_attempt:form.attempt,p_terms:form.terms,p_promo:form.promo??null
    });
    if(result==="limited")return json({error:"Слишком много попыток. Попробуй позже."},429);
    const order=rkOrder.safeParse(result);
    if(!order.success)return json({error:result && typeof result==="object" && "reason" in result && result.reason==="promo"
      ?"Промокод недействителен.":"Заказ недоступен. Проверь историю платежей и обнови тарифы."},409);
    return json({fields:rkFields(order.data,form.plan,form.email,process.env.ROBOKASSA_LOGIN!,process.env.ROBOKASSA_PASSWORD_1!)});
  }catch{return json({error:"Заказ не создан. Попробуй ещё раз."},503);}
}
