import { openingChapter } from "@/lib/openings";
import { body, json, sameOrigin } from "@/lib/http";
import { lessonExam, getLesson, checkAnswer } from "@/lib/catalog";
import { session } from "@/lib/supabase";
import { learnerWrite, learnerWritesReady } from "@/lib/account-gateway";
import { z } from "zod";
const payload=z.record(z.string().max(30),z.string().max(500)).refine(v=>Object.keys(v).length<=20);
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) {
  if(!sameOrigin(req)) return json({error:"Недопустимый источник запроса."},403);
  const {id}=await params;
  const lesson=openingChapter(id)?.course ?? getLesson(id);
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
  if(account && learnerWritesReady()) {
    const {error}=await learnerWrite("record_lesson",account.user.id,{lesson:id,points:score,total_questions:exam.length,correct_count:correct});
    if(error) return json({error:"Не удалось сохранить результат. Повтори отправку."},503);
  }
  return json({score,correct,total:exam.length,grade:score===100?"S":score>=90?"A":score>=80?"B":score>=70?"C":score>=60?"D":score>=50?"E":"F",review,saved:Boolean(account && learnerWritesReady())});
}
