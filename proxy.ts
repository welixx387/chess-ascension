import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { authCookieOptions, supabaseEnv } from "@/lib/supabase-env";
export async function proxy(req:NextRequest) {
  const config=supabaseEnv();
  if(!config) return NextResponse.next();
  let out=NextResponse.next({request:req});
  const supabase=createServerClient(config.url,config.key,{
    cookieOptions:authCookieOptions,
    cookies:{
      getAll:()=>req.cookies.getAll(),
      setAll:(items,headers)=>{
        for(const {name,value} of items) req.cookies.set(name,value);
        const refreshed=NextResponse.next({request:req});
        for(const cookie of out.cookies.getAll()) refreshed.cookies.set(cookie);
        for(const {name,value,options} of items) refreshed.cookies.set(name,value,options);
        for(const [key,value] of Object.entries(headers)) refreshed.headers.set(key,value);
        refreshed.headers.set("Cache-Control","private, no-store");
        out=refreshed;
      }
    }
  });
  await supabase.auth.getUser();
  return out;
}
export const config={matcher:["/academy/:path*","/auth/:path*","/profile","/admin","/billing/:path*","/pricing","/api/auth","/api/profile/chess","/api/lesson/:path*","/api/admin","/api/payments","/api/puzzles","/api/diagnostic"]};
