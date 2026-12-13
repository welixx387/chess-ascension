import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { authCookieOptions, supabaseEnv, supabaseServiceKey } from "./supabase-env";
import { isSiteAdministrator } from "@/supabase/functions/chess-accounts/rules";

export const authReady = () => Boolean(supabaseEnv());
export const serviceReady = () => Boolean(supabaseEnv() && supabaseServiceKey());
export async function serverAuth() {
  const config = supabaseEnv();
  if(!config) throw new Error("Supabase is not configured");
  const jar=await cookies();
  return createServerClient(config.url,config.key,{
    cookieOptions:authCookieOptions,
    cookies:{
      getAll:()=>jar.getAll(),
      setAll:items=>{try{for(const {name,value,options} of items) jar.set(name,value,options);} catch { /* Proxy refreshes Server Component cookies. */ }}
    }
  });
}
export function serviceDb() {
  const config = supabaseEnv();
  const key = supabaseServiceKey();
  if(!config || !key) throw new Error("Database service is not configured");
  return createClient(config.url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function session() {
  if(!authReady()) return null;
  const db=await serverAuth();
  const {data:{user}}=await db.auth.getUser();
  if(!user) return null;
  const [{data:access},{data:profile}]=await Promise.all([
    db.from("entitlements").select("plan,expires_at").eq("user_id",user.id).is("revoked_at",null).or("expires_at.is.null,expires_at.gt."+new Date().toISOString()),
    db.from("profiles").select("role").eq("user_id",user.id).maybeSingle()
  ]);
  const owner=profile?.role==="owner";
  const lifetime = owner || access?.some(row=>row.plan==="lifetime");
  const plan = lifetime ? "lifetime" : access?.some(row=>row.plan==="pro") ? "pro" : "free";
  const proUntil = plan==="pro" ? access?.filter(row=>row.plan==="pro"&&row.expires_at)
    .map(row=>String(row.expires_at)).sort((a,b)=>Date.parse(b)-Date.parse(a))[0] ?? null : null;
  return {db,user,plan,owner,proUntil,admin:isSiteAdministrator(profile?.role)};
}
export type UserSession=Awaited<ReturnType<typeof session>>;
