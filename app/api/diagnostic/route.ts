import {z} from "zod";
import {body,json,sameOrigin} from "@/lib/http";
import {session} from "@/lib/supabase";
import {learnerWrite,learnerWritesReady} from "@/lib/account-gateway";
import {diagnose,stages} from "@/lib/diagnostic";

const schema=z.object({
 seed:z.number().int().min(0).max(1_000_000_000),
 answers:z.array(z.array(z.string().regex(/^(?:[a-h][1-8][a-h][1-8][qrbn]?)?$/)).min(1).max(4)).max(stages.length)
}).strict();

export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:"Недопустимый источник запроса."},403);
 let result;
 try{
   const {seed,answers}=schema.parse(await body(req,3000));
   result=diagnose(seed,answers);
 }catch{return json({error:"Не удалось проверить ходы. Обнови страницу, чтобы начать новую проверку."},400)}
 if(result.kind!=="done")return json(result);
 let saved=false;
 if(result.attempted>=5&&learnerWritesReady()){
   try{
     const a=await session();
     if(a){
       const {kind,review,...summary}=result;
       const {error}=await learnerWrite("record_diagnostic",a.user.id,{report:{
         ...summary,review:review.map(({skill,correct,tier,tag,skipped})=>({skill,correct,tier,tag,skipped}))
       }});
       saved=!error;
     }
   }catch{/* The completed assessment is still available in this tab. */}
 }
 return json({...result,saved});
}
