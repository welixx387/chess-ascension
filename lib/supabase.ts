import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export const authReady = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export async function serverAuth() {
  if(!authReady()) throw new Error("Supabase is not configured");
  const jar=await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{
    cookies:{
      getAll:()=>jar.getAll(),
      setAll:items=>{try{for(const {name,value,options} of items) jar.set(name,value,options);} catch { /* Proxy refreshes Server Component cookies. */ }}
    }
  });
}
export function serviceDb() {
  if(!authReady() || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Database service is not configured");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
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
  const plan=access?.some(x=>x.plan==="pro")?"pro":access?.some(x=>x.plan==="lifetime")?"lifetime":"free";
  return {db,user,plan,admin:profile?.role==="admin"};
}
export type UserSession=Awaited<ReturnType<typeof session>>;
