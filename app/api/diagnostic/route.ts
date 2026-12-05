import {z} from "zod";
import {body,json,sameOrigin} from "@/lib/http";
import {session,serviceDb} from "@/lib/supabase";
import {diagnose,diagnostic} from "@/lib/diagnostic";
export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:"Недопустимый источник запроса."},403);
 let values;
 try{values=z.array(z.number().int().min(0).max(2)).length(diagnostic.length).parse(await body(req,3000));}
 catch{return json({error:"Ответь на все вопросы."},400);}
 const result=diagnose(values);
 const a=await session();
 let saved=false;
 if(a && process.env.SUPABASE_SERVICE_ROLE_KEY){
  const {error}=await serviceDb().rpc("record_diagnostic",{actor:a.user.id,report:result});
  saved=!error;
 }
 return json({...result,saved});
}
