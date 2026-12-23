import fs from 'node:fs';
import { Chess } from 'chess.js';
import assert from 'node:assert/strict';
const titles=new Set(), ids=new Set(), positions=new Set();
let lessons=0, lines=0, questions=0, openingLessons=0, openingLines=0;
const errors=[];
for (const file of fs.readdirSync('content').filter(f=>/^\d\d\.json$/.test(f))) {
  const rows=JSON.parse(fs.readFileSync('content/'+file,'utf8').replace(/^\uFEFF/,''));
  assert(rows.length>=8,file+' has fewer than 8 lessons');
  for(const [index,l] of rows.entries()) {
    const label=file+' #'+(index+1)+' '+l.title;
    try {
      assert(typeof l.title==='string' && !titles.has(l.title), 'duplicate title');
      assert(l.theory?.length>=3 && l.quiz?.length>=3 && l.need && l.note && l.theme && l.drill && l.mistake, 'incomplete');
      for(const line of [l.line,...(l.branches||[])]) {
        const board=l.fen==='start'?new Chess():new Chess(l.fen);
        for(const m of line.trim().split(/\s+/).filter(Boolean)) board.move(m,{strict:true});
        lines++;
      }
      titles.add(l.title);
      lessons++;
      questions+=l.quiz.length;
    } catch(e) {errors.push(label+' '+e.message);}
  }
}
const studies=JSON.parse(fs.readFileSync("content/studies.json","utf8"));
const names=JSON.parse(fs.readFileSync("lib/modules.json","utf8"));
const workshops=JSON.parse(fs.readFileSync("content/workshops.json","utf8"));
const proFile="content/workshops-pro.json";
const pro=fs.existsSync(proFile)?JSON.parse(fs.readFileSync(proFile,"utf8")):{};
let studyCount=0;
for(const [i,name] of names.entries()){
  const id=i+1;
  const separate=fs.existsSync("content/"+String(id).padStart(2,"0")+".json");
  const units=studies[id];
  assert(!(separate&&units),"Conflicting content for "+name);
  if(process.env.VERCEL_ENV==="production")assert(separate||units?.length,"Empty module: "+name);
  const isPublic=id===1||!!units;
  assert(!(isPublic?pro:workshops)[id],"Wrong workshop access tier: "+name);
  const extra=(isPublic?workshops:pro)[id]??[];
  const originalCount=separate ? JSON.parse(fs.readFileSync("content/"+String(id).padStart(2,"0")+".json","utf8").replace(/^\uFEFF/,"")).length : units?.length??0;
  if(originalCount)assert.equal(originalCount+extra.length,11,name);
  for(const l of [...(units??[]),...extra]){
    if(extra.includes(l)){
      assert(l.theme&&l.quiz.length>=3&&l.branches[0].split(" ")[l.ply]!==l.line.split(" ")[l.ply],l.title);
    }
    assert(l.goal&&l.need&&l.drill&&l.mistake&&l.note&&l.theory.length>=3&&!titles.has(l.title),l.title);
    titles.add(l.title);
    assert(l.quiz.length>=2&&l.quiz.every(q=>q.length===5&&q.every(Boolean)&&new Set(q.slice(1,4)).size===3),l.title);
    assert(l.branches.length&&Number.isInteger(l.ply)&&l.ply>=0,l.title);
    for(const line of [l.line,...l.branches]){
      const moves=line.split(" ");
      assert(l.ply<moves.length&&moves.slice(0,l.ply).join(" ")===l.line.split(" ").slice(0,l.ply).join(" "),l.title);
      const b=l.fen==="start"?new Chess():new Chess(l.fen);
      try {
        for(const m of moves)b.move(m,{strict:true});
        if((l===units?.[0] && (id===20&&line===l.line || id===29&&line!==l.line)) ||
           (id===18 && l===extra[4] && line!==l.line))assert(b.isStalemate(),l.title);
        if(line.endsWith("#"))assert(b.isCheckmate());
      } catch(e){errors.push(l.title+" "+line+" "+e.message);}
      lines++;
    }
    studyCount++;
    questions+=l.quiz.length;
  }
}
lessons+=studyCount;
const openingIds = new Set();
const extra=JSON.parse(fs.readFileSync('content/new-index.json','utf8'));
const manifest=[...JSON.parse(fs.readFileSync('content/openings-index.json','utf8')),...extra];
assert.deepEqual(manifest.filter(c=>c.free).map(c=>c.id),[82,93]);
const books=['spanish','paid','alien','extra'].flatMap(group=>{
  const file='content/openings-'+group+'.json';
  return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];
});
for(const course of manifest) {
  assert(!openingIds.has(course.id) && course.id>=78 && course.id<=99);
  openingIds.add(course.id);
  const data=books.find(c=>c.id===course.id);
  if(!data && !course.free && process.env.VERCEL_ENV!=='production')continue;
  assert(data && data.lessons.length===course.chapters.length && course.variantCount===data.variants.length);
  const fresh=extra.some(c=>c.id===course.id);
  assert(course.chapters[0].kind==='base');
  if(fresh) assert(course.chapters.length>=3);
  else assert(course.chapters.filter(c=>c.kind==='trap').length>=20);
  assert.equal(new Set(course.chapters.map(c=>c.number)).size,course.chapters.length);
  for (const [index,unit] of data.lessons.entries()){
    assert(unit.title===course.chapters[index].title && unit.number===course.chapters[index].number);
    assert(unit.goal&&unit.note&&unit.theory.length>=3&&unit.prompt&&unit.drill&&unit.mistake);
    if(fresh){
      const a=unit.line.split(" "),b=unit.branches[0].split(" "),i=unit.branchPly;
      assert(Number.isInteger(i)&&i>=unit.ply&&i<a.length&&i<b.length);
      assert.deepEqual(a.slice(0,i),b.slice(0,i));
      assert.notEqual(a[i],b[i]);
    }
    assert(unit.quiz.length>=(fresh?2:3)&&unit.quiz.every(q=>q.length===5&&q.every(Boolean)&&new Set(q.slice(1,4)).size===3),unit.title);
    assert(unit.ply>=0 && unit.ply<unit.line.split(' ').length && unit.branches.length);
    for(const line of [unit.line,...unit.branches]){
      const b=unit.fen==='start'?new Chess():new Chess(unit.fen);
      for(const move of line.split(/\s+/))b.move(move,{strict:true});
      openingLines++;
    }
    openingLessons++;
  }
  for(const variant of data.variants){
    const b=new Chess();
    for(const move of variant.line.split(/\s+/))b.move(move,{strict:true});
    openingLines++;
  }
}
assert.equal(openingIds.size,22);
let puzzles=0;
if(fs.existsSync('data/puzzles.json')) {
  for(const [id,fen,line] of JSON.parse(fs.readFileSync('data/puzzles.json','utf8'))) {
    assert(!ids.has(id),'duplicate puzzle '+id);
    const key=fen.split(' ').slice(0,4).join(' ');
    assert(!positions.has(key),'duplicate position '+id);
    const board=new Chess(fen);
    for(const move of line.split(' ')) board.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move.slice(4)||undefined});
    ids.add(id);positions.add(key);puzzles++;
  }
}
console.log(JSON.stringify({modules:fs.readdirSync('content').filter(f=>/^\d\d\.json$/.test(f)).length+Object.keys(studies).length,lessons,lines,authoredQuestions:questions,openingCourses:openingIds.size,openingLessons,openingLines,puzzles}));
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
if(!errors.length && puzzles>=10000 && process.env.VERCEL){
  const {execFileSync}=await import("node:child_process");
  execFileSync(process.execPath,["--import","tsx","--test","--test-name-pattern=academy","tests/chess.test.ts","tests/recommendations.test.ts"],{stdio:"inherit"});
}

if(process.env.VERCEL_ENV==="production" && process.env.YOOMONEY_SIGNING_KEY){
  const {execFileSync}=await import("node:child_process");
  execFileSync(process.execPath,["--import","tsx","--test","tests/yoomoney.test.ts","tests/npd-receipt.test.ts","tests/wallet-db.test.ts","tests/wallet-gateway.test.ts","tests/robokassa.test.ts","tests/robokassa-db.test.ts"],{stdio:"inherit"});
  // Print only aggregate readiness. Seller details stay private until publication is approved.
  const {sellerInfo,publicSellerInfo,walletConfigured,salesReady}=await import("../lib/yoomoney.ts");
  const env=process.env;
  const validSeller=Boolean(sellerInfo(env)),published=Boolean(publicSellerInfo(env));
  const configured=walletConfigured(env),notices=env.YOOMONEY_NOTIFICATIONS==="live";
  console.log("Payment checks",JSON.stringify({validSeller,published,configured,notices,sales:env.YOOMONEY_SALES==="live"}));
  if(env.YOOMONEY_SALES==="live"&&(!salesReady(env)||!notices||env.ROBOKASSA_SALES==="live"))
    throw Error("Incomplete or conflicting live YooMoney settings");
  const {callWallet}=await import("../lib/wallet-signature.ts");
  try{
    const config={url:process.env.SUPABASE_URL,key:process.env.SUPABASE_PUBLISHABLE_KEY};
    const check=await callWallet(config,process.env.YOOMONEY_SIGNING_KEY,"probe",{});
    assert.equal(check.result,"ready");
    console.log("Wallet signed read-only probe OK");
  }catch(error){
    const status=error.message?.match(/unavailable: (\d{3})$/)?.[1];
    console.warn("Wallet probe unavailable",status||"configuration or network");
    if(process.env.ROBOKASSA_SALES==="live"||process.env.ROBOKASSA_NOTIFICATIONS==="live"||process.env.YOOMONEY_SALES==="live"||process.env.YOOMONEY_NOTIFICATIONS==="live")throw Error("Wallet probe failed");
  }
}
