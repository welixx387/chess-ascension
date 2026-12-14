import {json,readText} from "./http";
import {incomingPayment,signedNotice} from "./yoomoney";

type Transfer=NonNullable<ReturnType<typeof incomingPayment>>;
type Settle=(notice:Transfer)=>Promise<unknown>;

// Only acknowledge a Chess Ascension transfer after a durable decision.
// Never log the body, sender, label, order, notification secret or signature.
export async function receiveTransfer(req:Request,secret:string|undefined,settle:Settle){
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/x-www-form-urlencoded")
    return json({error:"Form required"},415);
  if(!secret?.trim())return json({error:"Offline"},503);
  let raw;
  try {raw=await readText(req,16384);} catch {return json({error:"Invalid form"},400);}
  const fields=signedNotice(raw,secret);
  if(!fields)return json({error:"Invalid signature"},403);
  if(fields.test_notification==="true"||!fields.label?.startsWith("ca-"))return json({ok:true});
  const notice=incomingPayment(fields);
  if(!notice){
    console.warn("YooMoney: signed order notification needs reconciliation");
    return json({error:"Invalid transfer"},422);
  }
  try{
    const result=await settle(notice);
    if(result==="paid"||result==="duplicate"||result==="review")return json({ok:true});
  }catch{/* Retry on a lost response. The database deduplicates operation IDs. */}
  console.warn("YooMoney: no confirmed settlement outcome");
  return json({error:"Retry later"},503);
}
