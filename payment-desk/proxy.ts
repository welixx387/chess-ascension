import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { cookieOptions, dbConfig } from "./lib/env";

export async function proxy(req: NextRequest) {
  const config=dbConfig();
  let response=NextResponse.next({request:req});
  if (!config) return response;
  const db=createServerClient(config.url,config.key,{
    cookieOptions,
    cookies:{
      getAll:()=>req.cookies.getAll(),
      setAll:(items,headers)=>{
        for(const {name,value} of items) req.cookies.set(name,value);
        const refreshed=NextResponse.next({request:req});
        for(const cookie of response.cookies.getAll()) refreshed.cookies.set(cookie);
        for(const {name,value,options} of items) refreshed.cookies.set(name,value,options);
        for(const [key,value] of Object.entries(headers)) refreshed.headers.set(key,value);
        response=refreshed;
      },
    },
  });
  await db.auth.getUser();
  response.headers.set("Cache-Control","private, no-store");
  return response;
}

export const config={matcher:["/"]};
