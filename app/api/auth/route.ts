import {z} from "zod";
import {authReady,serverAuth} from "@/lib/supabase";
import {body,json,sameOrigin} from "@/lib/http";
const request=z.object({action:z.enum(["signin","signup","reset","password","signout"]),email:z.email().max(254).optional(),password:z.string().min(12).max(128).optional()});
export async function POST(req:Request) {
 if(!sameOrigin(req))return json({error:"Недопустимый источник запроса."},403);
 if(!authReady())return json({error:"Аккаунты пока не подключены."},503);
 let data;
 try{data=request.parse(await body(req,4000));}catch{return json({error:"Проверь email и пароль. Минимум 12 символов."},400);}
 const db=await serverAuth();
 const base=process.env.APP_ORIGIN||new URL(req.url).origin;
 const email=data.email;
 const password=data.password;
 if(data.action==="signout"){await db.auth.signOut({scope:"local"});return json({next:"/"});}
 if(data.action==="password") {
   if(!password)return json({error:"Введи пароль."},400);
   const {data:{user}}=await db.auth.getUser();
   if(!user)return json({error:"Открой действующую ссылку восстановления."},401);
   const {error}=await db.auth.updateUser({password});
   return error?json({error:"Не удалось изменить пароль."},400):json({next:"/profile"});
 }
 if(!email)return json({error:"Введи email."},400);
 if(data.action==="reset"){
   const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:base+"/auth/callback?flow=recovery"});
   if(error?.status===429)return json({error:"Слишком много попыток. Попробуй позже."},429);
   return json({message:"Если адрес зарегистрирован, письмо для восстановления будет отправлено."});
 }
 if(!password)return json({error:"Введи пароль."},400);
 if(data.action==="signup"){
   const {error}=await db.auth.signUp({email,password,options:{emailRedirectTo:base+"/auth/callback"}});
   if(error?.status===429)return json({error:"Слишком много попыток. Попробуй позже."},429);
   if(error&&error.code!=="user_already_exists")return json({error:"Не удалось создать аккаунт. Проверь требования к паролю."},400);
   return json({message:"Проверь почту и подтверди адрес, чтобы войти."});
 }
 const {error}=await db.auth.signInWithPassword({email,password});
 if(error)return json({error:error.status===429?"Слишком много попыток. Попробуй позже.":"Проверь адрес, пароль и подтверждение почты."},error.status===429?429:401);
 return json({next:"/profile"});
}
