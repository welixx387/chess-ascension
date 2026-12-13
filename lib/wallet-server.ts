import "server-only";
import {createClient} from "@supabase/supabase-js";
import {supabaseEnv} from "./supabase-env";
import {salesReady} from "./yoomoney";

// Keep checkout credentials isolated from the existing account and training gateway.
export function walletDb(){
  const config=supabaseEnv();
  const key=process.env.YOOMONEY_SUPABASE_SECRET_KEY;
  if(!config||!key)return null;
  return createClient(config.url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export const walletOpen=()=>salesReady(process.env)&&!!supabaseEnv()&&!!process.env.YOOMONEY_SUPABASE_SECRET_KEY;
