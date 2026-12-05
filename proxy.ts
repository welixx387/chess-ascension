import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
export async function proxy(req:NextRequest) {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key) return NextResponse.next();
  let out=NextResponse.next({request:req});
  const supabase=createServerClient(url,key,{cookies:{
    getAll:()=>req.cookies.getAll(),
    setAll:items=>{
      for(const {name,value} of items) req.cookies.set(name,value);
      out=NextResponse.next({request:req});
      for(const {name,value,options} of items) out.cookies.set(name,value,options);
    }
  }});
  await supabase.auth.getUser();
  return out;
}
export const config={matcher:["/((?!_next/|engine/|licenses/|hero.jpg|.*\\.(?:ico|png|svg|jpg|webp)$).*)"]};
