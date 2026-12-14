import {readText} from "@/lib/http";
import {sandboxReady,sandboxResult} from "@/lib/robokassa";

// An isolated test callback. No database or entitlement APIs are imported here.
export const runtime="nodejs";
const reply=(status:number,text="Rejected")=>new Response(text,{status,headers:{
  "Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"
}});
export async function POST(req:Request){
  if(!sandboxReady(process.env))return reply(503);
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/x-www-form-urlencoded")
    return reply(415);
  let raw;
  try {raw=await readText(req,16384);} catch {return reply(400);}
  const invoice=sandboxResult(raw,process.env);
  if(!invoice)return reply(403);
  console.info("Robokassa sandbox acknowledged",invoice);
  return reply(200,"OK"+invoice);
}
