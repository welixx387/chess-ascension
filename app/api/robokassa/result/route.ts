import {readText} from "@/lib/http";
import {rkNotifications,rkResult} from "@/lib/robokassa";
import {rkRequest} from "@/lib/wallet-server";

export const runtime="nodejs";
const reply=(status:number,text="Rejected")=>new Response(text,{status,headers:{
  "Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"
}});
export async function POST(req:Request){
  if(!rkNotifications(process.env))return reply(503);
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/x-www-form-urlencoded")
    return reply(415);
  let raw;
  try {raw=await readText(req,16384);} catch {return reply(400);}
  const notice=rkResult(raw,process.env.ROBOKASSA_PASSWORD_2!);
  if(!notice)return reply(403);
  try {
    const status=await rkRequest("settle",notice);
    if(status==="paid"||status==="duplicate")return reply(200,"OK"+notice.p_operation);
    return reply(status==="review"||status==="unrelated"?409:503);
  }catch{return reply(503);}
}
