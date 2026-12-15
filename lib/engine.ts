export type EvalLine={cp?:number;mate?:number;depth:number;index:number;pv:string[]};
export function parseInfo(message:string):EvalLine|null {
  if(!message.startsWith("info "))return null;
  const depth=message.match(/\bdepth (\d+)/);
  const score=message.match(/\bscore (cp|mate) (-?\d+)/);
  const pv=message.match(/\bpv ((?:[a-h][1-8][a-h][1-8][qrbn]?\s*)+)$/);
  if(!depth||!score||!pv)return null;
  const index=Number(message.match(/\bmultipv (\d+)/)?.[1]||1);
  return {depth:+depth[1],index,pv:pv[1].trim().split(/\s+/),...(score[1]==="cp"?{cp:+score[2]}:{mate:+score[2]})};
}
export function engine() {
  const worker=new Worker("/engine/stockfish-19-lite-single.js");
  let dead=false;
  let cancel:(()=>void)|undefined;
  const close=()=>{dead=true;cancel?.();worker.terminate();};
  function query(command:string,done:(line:string)=>boolean,read?:(line:string)=>void,max=14000) {
    return new Promise<string>((resolve,reject)=>{
      if(dead)return reject(Error("Анализ остановлен."));
      if(cancel)return reject(Error("Движок занят."));
      const id=setTimeout(()=>end(Error("Движок не ответил вовремя.")),max);
      const onMessage=(e:MessageEvent)=>{
        for(const line of String(e.data).split("\n")){
          read?.(line.trim());
          if(done(line.trim())){end(null,line.trim());break;}
        }
      };
      const onError=()=>end(Error("Stockfish не удалось запустить."));
      function end(e:Error|null,line=""){
        clearTimeout(id);cancel=undefined;
        worker.removeEventListener("message",onMessage);worker.removeEventListener("error",onError);
        if(e)reject(e);else resolve(line);
      }
      cancel=()=>end(Error("Анализ остановлен."));
      worker.addEventListener("message",onMessage);worker.addEventListener("error",onError);worker.postMessage(command);
    });
  }
  const ready=query("uci",line=>line==="uciok",undefined,22000).then(()=>query("isready",line=>line==="readyok"));
  void ready.catch(()=>{});
  return {close,async go(fen:string,multipv:number,depth:number,ms:number) {
    await ready;
    const values=new Map<number,EvalLine>();
    let complete:EvalLine[]=[];
    worker.postMessage("setoption name MultiPV value "+multipv);
    worker.postMessage("position fen "+fen);
    const best=await query("go depth "+depth+" movetime "+ms,line=>line.startsWith("bestmove"),line=>{
      const value=parseInfo(line);if(value&&!/\b(?:upperbound|lowerbound)\b/.test(line)){
        values.set(value.index,value);
        if(value.index===multipv&&values.size===multipv&&[...values.values()].every(v=>v.depth===value.depth)){
          complete=[...values.values()].sort((a,b)=>a.index-b.index);
        }
      }
    });
    return {best:best.split(" ")[1],lines:complete.length&&complete[0].pv[0]===best.split(" ")[1]?complete:[...values.values()].sort((a,b)=>a.index-b.index)};
  }};
}
export function whiteValue(line:EvalLine|undefined,fen:string) {
  if(!line)return 0;
  const sign=fen.split(" ")[1]==="w"?1:-1;
  return sign*(line.mate===undefined?(line.cp||0)/100:Math.sign(line.mate)*15);
}
