import {NextResponse} from "next/server";
import {serverAuth,authReady} from "@/lib/supabase";
export async function GET(req:Request) {
 const u=new URL(req.url);
 const code=u.searchParams.get("code");
 const token=u.searchParams.get("token_hash");
 const type=u.searchParams.get("type");
 const base=process.env.APP_ORIGIN||u.origin;
 if(authReady()){
   const db=await serverAuth();
   if(code){
     const {error}=await db.auth.exchangeCodeForSession(code);
     if(!error)return NextResponse.redirect(base+(u.searchParams.get("flow")==="recovery"?"/auth?flow=password":"/profile"));
   } else if(token&&(type==="email"||type==="recovery")){
     const {error}=await db.auth.verifyOtp({token_hash:token,type});
     if(!error)return NextResponse.redirect(base+(type==="recovery"?"/auth?flow=password":"/profile"));
   }
 }
 return NextResponse.redirect(base+"/auth?flow=invalid");
}
