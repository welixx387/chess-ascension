import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {existsSync,readFileSync,writeFileSync} from "node:fs";
import {gzipSync,gunzipSync} from "node:zlib";

const source="content/openings-extra.json";
const pack="content/openings-extra.enc";
const header=Buffer.from("CAEXT001");
const key=process.env.CHESS_EXTENDED_BOOKS_KEY;

if(!key && process.env.VERCEL_ENV!=="production" && process.argv[2]!=="pack"){
  console.log("Using locally available repertoire.");
}else{
  if(!/^[a-f0-9]{64}$/i.test(key??""))throw Error("Missing extended opening key");
  const secret=Buffer.from(key,"hex");
  if(process.argv[2]==="pack"){
    const nonce=randomBytes(12);
    const cipher=createCipheriv("aes-256-gcm",secret,nonce);
    cipher.setAAD(header);
    const bytes=Buffer.concat([cipher.update(gzipSync(readFileSync(source),{level:9})),cipher.final()]);
    writeFileSync(pack,Buffer.concat([header,nonce,cipher.getAuthTag(),bytes]));
  }else{
    const bytes=process.env.CHESS_EXTENDED_BOOKS_DATA ? Buffer.from(process.env.CHESS_EXTENDED_BOOKS_DATA,"base64") : readFileSync(pack);
    if(!bytes.subarray(0,8).equals(header))throw Error("Corrupt opening pack");
    const cipher=createDecipheriv("aes-256-gcm",secret,bytes.subarray(8,20));
    cipher.setAAD(header);
    cipher.setAuthTag(bytes.subarray(20,36));
    const data=gunzipSync(Buffer.concat([cipher.update(bytes.subarray(36)),cipher.final()]),{maxOutputLength:2097152});
    if(existsSync(source)&&!readFileSync(source).equals(data))throw Error("Local opening edits require repacking.");
    writeFileSync(source,data);
  }
}
