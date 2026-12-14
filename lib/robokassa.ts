import {createHash,createHmac,randomInt,timingSafeEqual} from "node:crypto";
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
    key!==env.ROBOKASSA_TEST_PASSWORD_2 && key!==env.ROBOKASSA_TEST_PASSWORD_1;
}
export function rkReady(env:Env){
  const key=env.ROBOKASSA_PASSWORD_1;
  return env.ROBOKASSA_TEST_MODE!=="sandbox" && rkNotifications(env) && env.ROBOKASSA_SALES==="live" && env.YOOMONEY_SALES!=="live" &&
    env.ROBOKASSA_RECEIPTS==="smz-active" && !!publicSellerInfo(env) &&
    env.APP_ORIGIN?.replace(/\/$/,"")==="https://chess-ascension-two.vercel.app" &&
    /^[a-zA-Z0-9._-]{1,100}$/.test(env.ROBOKASSA_LOGIN??"") &&
    !!key && key.trim()===key && key.length>=16 && key!==env.ROBOKASSA_TEST_PASSWORD_1 && key!==env.ROBOKASSA_TEST_PASSWORD_2;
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
function verifyResult(raw:string,password2:string,sandbox:boolean){
  if(!password2||!raw||raw.includes("\uFFFD")||/%(?![\da-f]{2})/i.test(raw))return null;
  const values=new URLSearchParams(raw);
  const seen=new Set<string>();
  for(const [name,value] of values){
    const lower=name.toLowerCase();
    if(seen.has(lower)||!/^[a-zA-Z0-9_-]+$/.test(name)||value.includes("\uFFFD")||
      (lower.startsWith("shp_")&&name!=="Shp_order")||(lower==="istest"&&value!==(sandbox?"1":"0")))return null;
    seen.add(lower);
  }
  const id=values.get("Shp_order"), inv=values.get("InvId"), sum=values.get("OutSum");
  const hex=values.get("SignatureValue")??"";
  if(!id||(sandbox?!/^test[0-9]{10}[a-f0-9]{32}$/.test(id):!z.uuid().safeParse(id).success)||!inv||!invoice.safeParse(inv).success||
    !sum||!/^[1-9]\d{0,5}\.\d{2}(0000)?$/.test(sum)||!/^[a-f0-9]{64}$/i.test(hex))return null;
  if(!timingSafeEqual(digest([sum,inv,password2,"Shp_order="+id]),Buffer.from(hex,"hex")))return null;
  const gross=Number(sum.split(".")[0])*100+Number(sum.split(".")[1].slice(0,2));
  return {p_order:id,p_operation:inv,p_method:"RK",p_gross:gross,p_net:null,p_paid:null};
}

export function rkResult(raw:string,password2:string){
  return verifyResult(raw,password2,false);
}

// The test handler must never return settlement arguments or invoke a wallet RPC.
// A stateless test ticket binds the invoice and the amount to an owner-issued form.
function testConfig(env:Env){
  const login=env.ROBOKASSA_TEST_LOGIN;
  const first=env.ROBOKASSA_TEST_PASSWORD_1,second=env.ROBOKASSA_TEST_PASSWORD_2;
  if(env.ROBOKASSA_TEST_MODE!=="sandbox"||env.VERCEL_ENV!=="production"||
     env.APP_ORIGIN?.replace(/\/$/,"")!=="https://chess-ascension-two.vercel.app"||
     [env.ROBOKASSA_SALES,env.ROBOKASSA_NOTIFICATIONS,env.YOOMONEY_SALES,env.YOOMONEY_NOTIFICATIONS].includes("live")||
     !login||!/^[a-zA-Z0-9._-]{1,100}$/.test(login)||!first||!second||first===second||
     [first,second].some(v=>v.trim()!==v||v.length<16||v===env.ROBOKASSA_PASSWORD_1||v===env.ROBOKASSA_PASSWORD_2))return null;
  return {login,first,second};
}
export const sandboxReady=(env:Env)=>!!testConfig(env);
function ticket(login:string,key:string,inv:string,amount:number,issued:number){
  const mac=createHmac("sha256",key).update(["chess-test-v1",login,inv,amount,issued].join(":")).digest("hex");
  return "test"+issued+mac.slice(0,32);
}

export function sandboxFields(env:Env,owner:boolean,price:number,now=Date.now()){
  const cfg=testConfig(env);
  if(!owner||!cfg||!Number.isSafeInteger(price)||price<100||price>99999999)return null;
  const inv=String(randomInt(1000000000,10000000000));
  const id=ticket(cfg.login,cfg.second,inv,price,Math.floor(now/1000));
  const fields=rkFields({id,amount:price,invoice:inv},"pro","",cfg.login,cfg.first);
  // A test checkout carries no seller/customer details.
  const {Email,...safe}=fields;
  return {...safe,IsTest:"1" as const};
}
export function sandboxResult(raw:string,env:Env,now=Date.now()){
  const cfg=testConfig(env);
  if(!cfg)return null;
  const notice=verifyResult(raw,cfg.second,true);
  if(!notice)return null;
  const issued=Number(notice.p_order.slice(4,14)),age=Math.floor(now/1000)-issued;
  if(age<0||age>3600)return null;
  const expected=ticket(cfg.login,cfg.second,notice.p_operation,notice.p_gross,issued);
  return timingSafeEqual(Buffer.from(expected),Buffer.from(notice.p_order))?notice.p_operation:null;
}
