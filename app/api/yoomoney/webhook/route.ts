import {json,readText} from "@/lib/http";
import {walletDb} from "@/lib/wallet-server";
import {incomingPayment,signedNotice} from "@/lib/yoomoney";

export const runtime="nodejs";
export async function POST(req:Request) {
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/x-www-form-urlencoded")
    return json({error:"Form required"},415);
  const secret=process.env.YOOMONEY_NOTIFICATION_SECRET;
  const db=walletDb();
  if(!secret || process.env.VERCEL_ENV!=="production" || !db)return json({error:"Offline"},503);
  let raw;
  try {raw=await readText(req,16384);} catch {return json({error:"Invalid form"},400);}
  const fields=signedNotice(raw,secret);
  if(!fields)return json({error:"Invalid signature"},403);
  const notice=incomingPayment(fields);
  // Acknowledge authenticated test messages and unrelated wallet transfers without granting access.
  if(!notice)return json({ok:true});
  // Pausing new orders must never strand a transfer for an already issued order.
  try {
    const {data,error}=await db.rpc("settle_wallet_payment",notice);
    if(error || !["paid","duplicate","review","unrelated"].includes(data))throw Error();
    return json({ok:true});
  }catch{return json({error:"Retry later"},503);}
}
