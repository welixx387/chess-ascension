import fs from "node:fs";
import {spawnSync} from "node:child_process";
if(!fs.existsSync("data/puzzles.json")){
 const r=spawnSync(process.execPath,["scripts/seed.mjs"],{stdio:"inherit"});
 if(r.error)throw r.error;
 if(r.status!==0)process.exit(r.status||1);
}
