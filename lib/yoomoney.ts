import {createHmac, timingSafeEqual} from "node:crypto";
import {z} from "zod";

export const offerVersion = "2026-12-14";
export const paymentForm = "https://yoomoney.ru/quickpay/confirm";
export const orderInput = z.object({
  plan:z.enum(["pro","lifetime"]), method:z.enum(["AC","PC"]), email:z.email().max(254),
  price:z.number().int().positive(), attempt:z.uuid(), terms:z.literal(offerVersion),
  promo:z.string().regex(/^[A-Z0-9_-]{3,30}$/).optional()
}).strict();

// This catches data-entry errors only. A checksum cannot confirm tax status.
function validSellerInn(inn:string){
  if(!/^\d{12}$/.test(inn)||/^0+$/.test(inn))return false;
  const check=(weights:number[])=>weights.reduce((sum,w,i)=>sum+w*Number(inn[i]),0)%11%10;
  return check([7,2,4,10,3,5,9,4,6,8])===Number(inn[10]) &&
    check([3,7,2,4,10,3,5,9,4,6,8])===Number(inn[11]);
}

export function sellerInfo(env:Record<string,string|undefined>) {
  const name=env.SELLER_NAME?.trim(), inn=env.SELLER_INN?.trim(), email=env.SELLER_EMAIL?.trim();
  if (!name || name.length<3 || !inn || !validSellerInn(inn) || !email || !z.email().safeParse(email).success) return null;
  return {name,inn,email};
}

// Staging the contact details must not publish them. Keep them available
// for buyer support if the seller later pauses sales.
export function publicSellerInfo(env:Record<string,string|undefined>){
  if(env.VERCEL_ENV!=="production" || env.YOOMONEY_LEGAL!=="npd-approved")return null;
  return sellerInfo(env);
}

export function walletConfigured(env:Record<string,string|undefined>) {
  return env.APP_ORIGIN?.replace(/\/$/,"")==="https://chess-ascension-two.vercel.app" &&
    /^4100\d{7,16}$/.test(env.YOOMONEY_WALLET??"") && Boolean(env.YOOMONEY_NOTIFICATION_SECRET?.trim()) &&
    env.YOOMONEY_NOTIFICATION_SECRET===env.YOOMONEY_NOTIFICATION_SECRET?.trim() &&
    env.YOOMONEY_NOTIFICATION_SECRET!==env.YOOMONEY_SIGNING_KEY;
}

export function salesReady(env:Record<string,string|undefined>) {
  return env.YOOMONEY_SALES==="live" && env.YOOMONEY_RECEIPTS==="my-tax" &&
    walletConfigured(env) && !!publicSellerInfo(env);
}

export function transferFields(id:string, method:"AC"|"PC", price:number, wallet:string, origin:string) {
  return {receiver:wallet,"quickpay-form":"button",paymentType:method,label:"ca-"+id,
    sum:Math.floor(price/100)+"."+String(price%100).padStart(2,"0"),
    successURL:new URL("/billing/return?order="+id,origin).href};
}

function asMinor(value:string) {
  const m=/^(0|[1-9]\d{0,7})(?:\.(\d{1,2}))?$/.exec(value);
  return m ? Number(m[1])*100+Number((m[2]??"").padEnd(2,"0")) : -1;
}

const escape3986=(s:string)=>encodeURIComponent(s).replace(/[!'()*]/g,
  c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());

// https://yoomoney.ru/docs/payment-buttons/using-api/notifications
// Sign every parameter except sign, including unknown and empty parameters.
export function signedNotice(raw:string, secret:string) {
  if(!secret || !raw || raw.includes("\uFFFD")) return null;
  const fields:Record<string,string>=Object.create(null);
  try {
    for(const entry of raw.split("&")) {
      const i=entry.indexOf("=");
      if(i<1)return null;
      const key=decodeURIComponent(entry.slice(0,i).replace(/\+/g," "));
      if(!/^[a-zA-Z0-9_-]+$/.test(key)||Object.hasOwn(fields,key))return null;
      fields[key]=decodeURIComponent(entry.slice(i+1).replace(/\+/g," "));
    }
  } catch {return null;}
  if(!/^[a-f0-9]{64}$/.test(fields.sign??""))return null;
  const canonical=Object.keys(fields).filter(k=>k!=="sign").sort()
    .map(k=>k+"="+escape3986(fields[k])).join("&");
  const expected=createHmac("sha256",secret).update(canonical,"utf8").digest();
  if(!timingSafeEqual(expected,Buffer.from(fields.sign,"hex")))return null;
  return fields;
}

export function incomingPayment(f:Record<string,string>) {
  if(f.currency!=="643" || f.codepro!=="false" || f.unaccepted!=="false" ||
    (Object.hasOwn(f,"test_notification") && f.test_notification!=="false") ||
    !/^[a-zA-Z0-9_-]{1,80}$/.test(f.operation_id??"") || !f.label?.startsWith("ca-") ||
    !z.uuid().safeParse(f.label.slice(3)).success || !z.iso.datetime({offset:true}).safeParse(f.datetime).success) return null;
  const method=f.notification_type==="p2p-incoming"?"PC":f.notification_type==="card-incoming"?"AC":null;
  const gross=asMinor(f.withdraw_amount), net=asMinor(f.amount);
  if(!method||gross<=0||net<=0||net>gross||gross>99999999)return null;
  return {p_order:f.label.slice(3),p_operation:f.operation_id,p_method:method,p_gross:gross,p_net:net,p_paid:f.datetime};
}
