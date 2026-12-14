import {createHash,timingSafeEqual} from "node:crypto";
import {z} from "zod";
import {orderInput,publicSellerInfo} from "./yoomoney";

export const rkEndpoint="https://auth.robokassa.ru/Merchant/Index.aspx";
export const rkInput=orderInput.extend({method:z.literal("RK")});
const invoice=z.string().regex(/^[1-9]\d{0,18}$/).refine(v=>v.length<19||v<="9223372036854775807");
export const rkOrder=z.object({id:z.uuid(),amount:z.int().min(100).max(99999999),invoice});
type Env=Record<string,string|undefined>;
export function rkNotifications(env:Env){
  const key=env.ROBOKASSA_PASSWORD_2;
  return env.VERCEL_ENV==="production" && env.ROBOKASSA_NOTIFICATIONS==="live" &&
    !!key && key.trim()===key && key.length>=16 && key!==env.ROBOKASSA_PASSWORD_1 &&
    key!==env.ROBOKASSA_TEST_PASSWORD_2;
}
export function rkReady(env:Env){
  const key=env.ROBOKASSA_PASSWORD_1;
  return rkNotifications(env) && env.ROBOKASSA_SALES==="live" && env.YOOMONEY_SALES!=="live" &&
    env.ROBOKASSA_RECEIPTS==="smz-active" && !!publicSellerInfo(env) &&
    env.APP_ORIGIN?.replace(/\/$/,"")==="https://chess-ascension-two.vercel.app" &&
    /^[a-zA-Z0-9._-]{1,100}$/.test(env.ROBOKASSA_LOGIN??"") &&
    !!key && key.trim()===key && key.length>=16 && key!==env.ROBOKASSA_TEST_PASSWORD_1;
}
const digest=(parts:string[])=>createHash("sha256").update(parts.join(":"),"utf8").digest();

// POST as a form. Receipt must already be URL-encoded when it enters the signature.
export function rkFields(order:z.infer<typeof rkOrder>,plan:"pro"|"lifetime",email:string,login:string,password1:string){
  const OutSum=Math.floor(order.amount/100)+"."+String(order.amount%100).padStart(2,"0");
  const Description="Chess Ascension "+(plan==="pro"?"PRO на 30 дней":"LIFETIME, постоянный доступ");
  const Receipt=encodeURIComponent(JSON.stringify({items:[{
    name:Description,quantity:1,sum:order.amount/100,payment_method:"full_payment",payment_object:"service",tax:"none"
  }]}));
  const signature=digest([login,OutSum,order.invoice,Receipt,password1,"Shp_order="+order.id]);
  return {MerchantLogin:login,InvId:order.invoice,OutSum,Description,Email:email,Receipt,
    Shp_order:order.id,SignatureValue:signature.toString("hex"),Culture:"ru",Encoding:"utf-8"};
}

// Only ResultURL signed with password #2 can authorize settlement.
// Never trust Fee, EMail, status, or a redirect. Keep the original OutSum for hashing.
export function rkResult(raw:string,password2:string){
  if(!password2||!raw||raw.includes("\uFFFD")||/%(?![\da-f]{2})/i.test(raw))return null;
  const values=new URLSearchParams(raw);
  const seen=new Set<string>();
  for(const [name,value] of values){
    const lower=name.toLowerCase();
    if(seen.has(lower)||!/^[a-zA-Z0-9_-]+$/.test(name)||value.includes("\uFFFD")||
      (lower.startsWith("shp_")&&name!=="Shp_order")||(lower==="istest"&&value!=="0"))return null;
    seen.add(lower);
  }
  const id=values.get("Shp_order"), inv=values.get("InvId"), sum=values.get("OutSum");
  const hex=values.get("SignatureValue")??"";
  if(!id||!z.uuid().safeParse(id).success||!inv||!invoice.safeParse(inv).success||
    !sum||!/^[1-9]\d{0,5}\.\d{2}(0000)?$/.test(sum)||!/^[a-f0-9]{64}$/i.test(hex))return null;
  if(!timingSafeEqual(digest([sum,inv,password2,"Shp_order="+id]),Buffer.from(hex,"hex")))return null;
  const gross=Number(sum.split(".")[0])*100+Number(sum.split(".")[1].slice(0,2));
  return {p_order:id,p_operation:inv,p_method:"RK",p_gross:gross,p_net:null,p_paid:null};
}
