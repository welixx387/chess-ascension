import {z} from "zod";
import {body,json} from "@/lib/http";
import {checkoutReady,verifyPayment,remote,minor,consumeRate} from "@/lib/payments";
import {serviceDb} from "@/lib/supabase";
const input=z.object({type:z.literal("notification"),event:z.enum(["payment.succeeded","payment.canceled","refund.succeeded"]),object:z.object({id:z.uuid()})});
export async function POST(req:Request) {
 if(!checkoutReady())return json({error:"Checkout offline"},503);
 let notice;
 try{notice=input.parse(await body(req,12000));}catch{return json({error:"Invalid notification"},400);}
 const source=req.headers.get("x-vercel-forwarded-for")?.split(",")[0]||"unknown";
 if(!await consumeRate("webhook:"+source,75,60))return json({error:"Too many requests"},429);
 try{
   if(notice.event==="refund.succeeded"){
    const refund=await remote("refunds/"+notice.object.id);
    if(refund.id!==notice.object.id||refund.status!=="succeeded"||!refund.payment_id)return json({error:"Invalid refund"},400);
    const db=serviceDb();
    const {data:p}=await db.from("payments").select("id,amount_minor,provider_test").eq("provider_id",refund.payment_id).maybeSingle();
    if(!p||!p.provider_test||p.amount_minor!==minor(refund.amount.value))return json({error:"Invalid order"},400);
    const {data,error}=await db.rpc("refund_payment",{order_id:p.id,refund_id:refund.id,minor:p.amount_minor});
    if(error||!data)throw Error("Refund state update failed");
   }else{
    const good=await verifyPayment(notice.object.id);
    if(!good)return json({error:"Invalid payment"},400);
   }
   return json({ok:true});
 }catch{return json({error:"Verification temporarily unavailable"},503);}
}
