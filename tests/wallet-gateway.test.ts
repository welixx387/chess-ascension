import {test} from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {signedRequest,verificationKey} from "../lib/wallet-signature";

test("Edge verifier checks signature, audience, freshness, RPC allowlist and errors",async()=>{
  const secret=randomBytes(32).toString("hex");
  let handler!:(req:Request)=>Promise<Response>;
  const source=readFileSync("supabase/functions/chess-wallet/index.ts","utf8")
    .replace(/const pub="[\w-]+";/,'const pub="'+verificationKey(secret)+'";');
  const called:string[]=[];
  let failed=false;
  const mock=async (url:string)=>{
    called.push(url.split("/").pop()!);
    if(failed)return new Response(null,{status:500});
    return Response.json(url.endsWith("manual_checkout_info")?{plans:[]}:true);
  };
  new Function("Deno","fetch",stripTypeScriptTypes(source))({
    env:{get:()=>"fixture"},serve:(fn:typeof handler)=>{handler=fn;}
  },mock);
  const send=(msg:ReturnType<typeof signedRequest>)=>handler(new Request("https://example.org",{
    method:"POST",body:msg.body,headers:{"x-wallet-signature":msg.signature}}));
  const msg=signedRequest(secret,"probe",{});
  for(const bad of [
    {...msg,body:msg.body.replace("probe","settle")}, {...msg,body:msg.body.replace("ozhl","xxxx")},
    signedRequest(secret,"probe",{},Date.now()-61000),signedRequest(secret,"probe",{},Date.now()+10000),
    signedRequest("x".repeat(32),"probe",{}),signedRequest(secret,"unknown" as "probe",{}),
    {...msg,signature:""}
  ])assert.equal((await send(bad)).status,403);
  assert.deepEqual(called,[]);
  assert.equal((await (await send(msg)).json()).result,"ready");
  assert.equal((await send(signedRequest(secret,"start",{}))).status,200);
  assert.equal((await send(signedRequest(secret,"settle",{}))).status,200);
  assert.deepEqual(called,["manual_checkout_info","consume_rate","start_wallet_payment","settle_wallet_payment"]);
  failed=true;
  assert.equal((await send(msg)).status,503);
});
