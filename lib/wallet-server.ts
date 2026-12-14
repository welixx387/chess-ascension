import "server-only";
import {rkNotifications,rkReady} from "./robokassa";
import {supabaseEnv} from "./supabase-env";
import {salesReady} from "./yoomoney";
import {callWallet,projectUrl} from "./wallet-signature";

export function notificationsOpen(){
  return process.env.VERCEL_ENV==="production" && process.env.YOOMONEY_NOTIFICATIONS==="live" &&
    !!process.env.YOOMONEY_NOTIFICATION_SECRET?.trim() &&
    (process.env.YOOMONEY_SIGNING_KEY?.trim().length??0)>=32 &&
    supabaseEnv()?.url.replace(/\/$/,"")===projectUrl;
}
export const walletOpen=()=>process.env.ROBOKASSA_SALES!=="live"&&salesReady(process.env)&&notificationsOpen();

export async function walletRequest(action:"start"|"settle",args:Record<string,unknown>){
  if(action==="start"?!walletOpen():!notificationsOpen())throw Error("Wallet disabled");
  return (await callWallet(supabaseEnv()!,process.env.YOOMONEY_SIGNING_KEY!,action,args)).result;
}

const bridgeReady=()=> (process.env.YOOMONEY_SIGNING_KEY?.trim().length??0)>=32 &&
  supabaseEnv()?.url.replace(/\/$/,"")===projectUrl;
export const rkOpen=()=>rkReady(process.env)&&bridgeReady();
export async function rkRequest(action:"start"|"settle",args:Record<string,unknown>){
  if(args.p_method!=="RK"||!bridgeReady()||!(action==="start"?rkOpen():rkNotifications(process.env)))
    throw Error("Robokassa disabled");
  return (await callWallet(supabaseEnv()!,process.env.YOOMONEY_SIGNING_KEY!,action,args)).result;
}
