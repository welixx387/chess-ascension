import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cookieOptions, dbConfig } from "./env";

export async function serverAuth() {
  const config=dbConfig();
  if (!config) return null;
  const jar=await cookies();
  return createServerClient(config.url,config.key,{
    cookieOptions,
    cookies:{
      getAll:()=>jar.getAll(),
      setAll:items=>{
        try { for(const {name,value,options} of items) jar.set(name,value,options); }
        catch { /* Proxy refreshes Server Component cookies. */ }
      },
    },
  });
}

export async function ownerSession() {
  const db=await serverAuth();
  if (!db) return null;
  const {data:{user}}=await db.auth.getUser();
  if (!user) return null;
  const {data}=await db.from("profiles").select("role").eq("user_id",user.id).maybeSingle();
  return data?.role==="owner" ? {db,user} : null;
}
