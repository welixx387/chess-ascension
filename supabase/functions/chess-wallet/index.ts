// Pin only the public key. The signing key stays on Vercel.
const pub="a6ziOS-HiXDkfA3sc8aWdyZbeSSU_2-smEUc1Hz-xKE";
const enc=new TextEncoder();
const bytes=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
const key=crypto.subtle.importKey("raw",bytes(pub),"Ed25519",false,["verify"]);
const url=Deno.env.get("SUPABASE_URL")!;
const role=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default;
async function rpc(name:string,args:object){
  const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",redirect:"error",signal:AbortSignal.timeout(6000),
    headers:{apikey:role,...(role.startsWith("sb_secret_")?{}:{Authorization:"Bearer "+role}),"Content-Type":"application/json"},
    body:JSON.stringify(args)});
  if(!r.ok)throw Error("RPC failed");
  return r.json();
}
Deno.serve(async req=>{
  const deny=()=>new Response(null,{status:403});
  let action,args;
  try{
    const sig=req.headers.get("x-wallet-signature")||"";
    if(req.method!=="POST"||!/^[A-Za-z0-9_-]{86}$/.test(sig)||!req.body)return deny();
    const reader=req.body.getReader();
    let raw="";
    const dec=new TextDecoder("utf-8",{fatal:true});
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      raw+=dec.decode(value,{stream:true});
      if(raw.length>6000){await reader.cancel();return deny();}
    }
    raw+=dec.decode();
    if(!await crypto.subtle.verify("Ed25519",await key,bytes(sig),enc.encode(raw)))return deny();
    const m=JSON.parse(raw),now=Date.now();
    if(m.v!==1||m.aud!=="ozhlqhlegwfjtskbxuwp"||!Number.isSafeInteger(m.iat)||
       m.exp!==m.iat+60000||m.exp<=now||m.iat>now+5000||!m.args||typeof m.args!=="object"||Array.isArray(m.args))return deny();
    action=m.action;args=m.args;
  }catch{return deny();}
  try{
    let result;
    if(action==="probe"){
      const info=await rpc("manual_checkout_info",{});
      result=Array.isArray(info.plans)?"ready":"unavailable";
    }else if(action==="start"){
      const ok=await rpc("consume_rate",{client_key:"wallet:"+args.p_actor,cap:8,window_seconds:300});
      result=ok===true?await rpc("start_wallet_payment",args):"limited";
    }else if(action==="settle"){
      result=await rpc("settle_wallet_payment",args);
    }else return deny();
    return Response.json({result},{headers:{"Cache-Control":"no-store"}});
  }catch{return new Response(null,{status:503});}
});
