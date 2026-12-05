import {z} from "zod";
import {body,json,sameOrigin} from "@/lib/http";
import { session } from "@/lib/supabase";
import { learnerWrite, learnerWritesReady } from "@/lib/account-gateway";
import {diagnose,diagnostic} from "@/lib/diagnostic";
export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:"Недопустимый источник запроса."},403);
 let values;
 try{values=z.array(z.number().int().min(0).max(2)).length(diagnostic.length).parse(await body(req,3000));}
 catch{return json({error:"Ответь на все вопросы."},400);}
 const result=diagnose(values);
 const a=await session();
 let saved=false;
 if(a && learnerWritesReady()){
  const {error}=await learnerWrite("record_diagnostic",a.user.id,{report:result});
  saved=!error;
 }
 return json({...result,saved});
}
