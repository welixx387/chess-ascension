import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {existsSync,readFileSync,writeFileSync} from "node:fs";
import {gzipSync,gunzipSync} from "node:zlib";

const source = "content/openings-paid.json";
const pack = "content/openings-paid.enc";
const header = Buffer.from("CASOP001");
const hex = process.env.CHESS_OPENINGS_KEY;
if (!hex && process.env.VERCEL_ENV !== "production" && process.argv[2] !== "pack") {
  console.log("Local build uses available opening courses.");
} else {
  if (!/^[a-f0-9]{64}$/i.test(hex ?? "")) throw Error("Missing or invalid CHESS_OPENINGS_KEY");
  const key=Buffer.from(hex,"hex");
  if (process.argv[2] === "pack") {
    const nonce=randomBytes(12);
    const cipher=createCipheriv("aes-256-gcm",key,nonce);
    cipher.setAAD(header);
    const data=Buffer.concat([cipher.update(gzipSync(readFileSync(source),{level:9})),cipher.final()]);
    writeFileSync(pack,Buffer.concat([header,nonce,cipher.getAuthTag(),data]));
  } else {
    const data=readFileSync(pack);
    if (!data.subarray(0,8).equals(header)) throw Error("Invalid opening pack");
    const cipher=createDecipheriv("aes-256-gcm",key,data.subarray(8,20));
    cipher.setAAD(header);
    cipher.setAuthTag(data.subarray(20,36));
    const raw=gunzipSync(Buffer.concat([cipher.update(data.subarray(36)),cipher.final()]),{maxOutputLength:8*1024*1024});
    if (existsSync(source) && !readFileSync(source).equals(raw)) throw Error("Back up local opening edits before preparing this pack");
    writeFileSync(source,raw);
  }
}
if(process.argv[2]!=="pack")await import("./extra-openings.mjs");
