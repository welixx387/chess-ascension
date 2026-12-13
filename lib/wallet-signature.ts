import {createHmac,createPrivateKey,createPublicKey,sign} from "node:crypto";

type Action="start"|"settle"|"probe";
export const audience="ozhlqhlegwfjtskbxuwp";
export const projectUrl="https://"+audience+".supabase.co";

function signingKey(secret:string){
  if(!secret || secret.trim().length<32)throw Error("Wallet signing unavailable");
  const seed=createHmac("sha256",secret).update("Chess Ascension/wallet/v1/"+audience).digest();
  return createPrivateKey({type:"pkcs8",format:"der",
    key:Buffer.concat([Buffer.from("302e020100300506032b657004220420","hex"),seed])});
}
export function verificationKey(secret:string){
  return createPublicKey(signingKey(secret)).export({format:"jwk"}).x!;
}
export function signedRequest(secret:string,action:Action,args:Record<string,unknown>,now=Date.now()){
  const body=JSON.stringify({v:1,aud:audience,action,iat:now,exp:now+60000,args});
  const signature=sign(null,Buffer.from(body,"utf8"),signingKey(secret)).toString("base64url");
  return {body,signature};
}
export async function callWallet(config:{url:string;key:string},secret:string,action:Action,args:Record<string,unknown>){
  if(config.url.replace(/\/$/,"")!==projectUrl)throw Error("Unexpected wallet destination");
  const {body,signature}=signedRequest(secret,action,args);
  const res=await fetch(projectUrl+"/functions/v1/chess-wallet",{
    method:"POST",headers:{"Content-Type":"application/json","x-wallet-signature":signature,apikey:config.key},
    body,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(9000)
  });
  if(!res.ok)throw Error("Wallet gateway unavailable: "+res.status);
  return await res.json() as {result:unknown};
}
