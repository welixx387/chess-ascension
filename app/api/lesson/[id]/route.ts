import { body, json, sameOrigin } from "@/lib/http";
import { lessonExam, getLesson, checkAnswer } from "@/lib/catalog";
import { session, serviceDb } from "@/lib/supabase";
import { z } from "zod";
const payload=z.record(z.string().max(30),z.string().max(500)).refine(v=>Object.keys(v).length<=20);
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) {
  if(!sameOrigin(req)) return json({error:"Недопустимый источник запроса."},403);
  const {id}=await params;
  const lesson=getLesson(id);
  if(!lesson) return json({error:"Урок не найден."},404);
  const account=await session();
  if(!lesson.free && (!account || (account.plan==="free"&&!account.admin))) return json({error:"Урок доступен по платному тарифу."},403);
  let responses;
  try{responses=payload.parse(await body(req));}catch{return json({error:"Ответы не прошли проверку."},400);}
  const exam=lessonExam(id);
  if(!exam.length || exam.some(q=>!responses[q.id])) return json({error:"Ответь на все вопросы."},400);
  const review=exam.map(q=>({id:q.id,correct:checkAnswer(q,responses[q.id]),answer:q.answer,explanation:q.explanation}));
  const correct=review.filter(r=>r.correct).length;
  const score=Math.round(correct/exam.length*100);
  if(account && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const {error}=await serviceDb().rpc("record_lesson",{actor:account.user.id,lesson:id,points:score,total_questions:exam.length,correct_count:correct});
    if(error) return json({error:"Не удалось сохранить результат. Повтори отправку."},503);
  }
  return json({score,correct,total:exam.length,grade:score===100?"S":score>=90?"A":score>=80?"B":score>=70?"C":score>=60?"D":score>=50?"E":"F",review,saved:Boolean(account && process.env.SUPABASE_SERVICE_ROLE_KEY)});
}
