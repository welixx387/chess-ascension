import "server-only";
import {serviceDb,authReady} from "./supabase";
import {createHash} from "node:crypto";
import {z} from "zod";
export const prices={pro:49900,lifetime:299000} as const;
export type PaidPlan=keyof typeof prices;
export function checkoutReady(){
  return Boolean(authReady()&&process.env.APP_ORIGIN&&process.env.SUPABASE_SERVICE_ROLE_KEY
   &&process.env.YOOKASSA_MODE==="test"&&process.env.YOOKASSA_SHOP_ID&&process.env.YOOKASSA_SECRET_KEY?.startsWith("test_"));
}
const providerSchema=z.object({
  id:z.string().uuid(),status:z.string(),amount:z.object({value:z.string(),currency:z.literal("RUB")}),
  metadata:z.object({order_id:z.string().uuid()}).optional(),description:z.string().optional(),test:z.boolean().optional(),
  recipient:z.object({account_id:z.string()}).optional(),confirmation:z.object({confirmation_url:z.url()}).optional(),
  payment_id:z.string().uuid().optional(),paid:z.boolean().optional()
});
export type ProviderPayment=z.infer<typeof providerSchema>;
export const money=(minor:number)=>Math.floor(minor/100)+"."+String(minor%100).padStart(2,"0");
export function minor(value:string) {
  const pattern=/^(\d{1,8})\.(\d{2})$/;
  const m=pattern.exec(value);
  return m?Number(m[1])*100+Number(m[2]):-1;
}
export async function remote(path:string,{payload,key}:{payload?:unknown;key?:string}={}) {
  if(!checkoutReady())throw Error("Checkout not configured");
  const auth=Buffer.from(process.env.YOOKASSA_SHOP_ID+":"+process.env.YOOKASSA_SECRET_KEY).toString("base64");
  const res=await fetch("https://api.yookassa.ru/v3/"+path,{
    method:payload?"POST":"GET",headers:{Authorization:"Basic "+auth,"Content-Type":"application/json",...(key?{"Idempotence-Key":key}:{})},
    body:payload?JSON.stringify(payload):undefined,cache:"no-store",signal:AbortSignal.timeout(10500)
  });
  if(!res.ok)throw Error("YooKassa API "+res.status);
  return providerSchema.parse(await res.json());
}
export async function consumeRate(value:string,cap:number,seconds:number) {
  const key=createHash("sha256").update(value).digest("hex");
  const {data,error}=await serviceDb().rpc("consume_rate",{client_key:key,cap,window_seconds:seconds});
  return !error&&data===true;
}
export async function verifyPayment(remoteId:string) {
  const provider=await remote("payments/"+remoteId);
  if(provider.id!==remoteId||!provider.metadata?.order_id||provider.recipient?.account_id!==process.env.YOOKASSA_SHOP_ID||provider.test!==true)return false;
  if(provider.status==="succeeded"&&provider.paid!==true)return false;
  const {data,error}=await serviceDb().rpc("update_payment",{
    order_id:provider.metadata.order_id,remote_id:provider.id,minor:minor(provider.amount.value),mode_test:provider.test,remote_status:provider.status
  });
  if(error)throw Error("Payment state update failed");
  return data===true;
}
