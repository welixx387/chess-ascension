import { NextResponse } from "next/server";
export function json(data:unknown,status=200) { return NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}}); }
export function sameOrigin(req:Request) {
  const raw=req.headers.get("origin");
  if(!raw) return false;
  try{
    const origin=new URL(raw);
    if(origin.origin!==raw || !["https:","http:"].includes(origin.protocol)) return false;
    if(origin.origin===new URL(req.url).origin || origin.origin===process.env.APP_ORIGIN) return true;
    const loopback=["127.0.0.1","localhost","[::1]"].includes(origin.hostname);
    const forwarded=req.headers.get("x-forwarded-proto");
    const protocol=forwarded ? forwarded+":" : loopback ? "http:" : new URL(req.url).protocol;
    return origin.host===req.headers.get("host") && origin.protocol===protocol;
  }catch{return false;}
}
export async function readText(req:Request,max=25000) {
  const reader=req.body?.getReader();
  if(!reader) throw Error("missing body");
  let size=0;
  let raw="";
  const decode=new TextDecoder();
  while(true) {
    const {done,value}=await reader.read();
    if(done) break;
    size+=value.length;
    if(size>max) { await reader.cancel(); throw Error("body too large"); }
    raw+=decode.decode(value,{stream:true});
  }
  return raw+decode.decode();
}
export async function body(req:Request,max=25000) { return JSON.parse(await readText(req,max)); }
