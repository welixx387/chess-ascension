import type {Mode} from "@/lib/round";

// Monochrome engravings. Shared metal and shadow gradients keep the small cards light.
export function Metal(){
 return <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}><defs>
 <linearGradient id="ca-metal" x2="1" y2=".23">
  <stop stopColor="#757575"/><stop offset=".18" stopColor="#fff"/><stop offset=".35" stopColor="#cecece"/>
  <stop offset=".62" stopColor="#575757"/><stop offset=".82" stopColor="#151515"/><stop offset="1" stopColor="#aaa"/>
 </linearGradient>
 <linearGradient id="ca-edge" x2=".95" y2=".35">
  <stop stopColor="white"/><stop offset=".6" stopColor="#bbb"/><stop offset=".87" stopColor="#333"/><stop offset="1" stopColor="white"/>
 </linearGradient>
 </defs></svg>
}
export function ModeArt({mode}:{mode:Mode}){
 return <svg className="mode-art" aria-hidden="true" viewBox="0 0 170 128" fill="none">
 <g stroke="currentColor" strokeWidth=".7" opacity=".42">
 {mode==="ladder"?Array.from({length:7},(_,i)=><path key={i} d="M8 120h25V96h26V72h26V48h26V24h26V0h24" transform={"translate("+i*7+" "+i*5+")"}/>):
 mode==="rush"?Array.from({length:16},(_,i)=><path key={i} d={"M"+(i%4)*13+" "+(25+i*7)+"l142 -36"}/>):
 mode==="survival"?Array.from({length:5},(_,i)=><path key={i} transform={"translate(0 "+(i*10)+")"} d="M18 98 88 8l70 90"/>):
 Array.from({length:6},(_,i)=><circle cx="90" cy="68" r={25+i*9} key={i}/>)}
 </g>
 <g className="mode-sculpture" fill="url(#ca-metal)" stroke="url(#ca-edge)" strokeWidth="1.25" strokeLinejoin="round">
 {mode==="ladder"?<>
  <path d="M86 10h10v10h9v9h-9v13H86V29H76v-9h10z"/>
  <path d="M69 62 57 37Q91 47 125 37l-12 25z"/>
  <path d="M72 62q6 23-19 41h76q-25-18-19-41z"/>
  <rect x="64" y="58" width="54" height="9" rx="4"/>
 </>:mode==="rush"?<>
  <path d="M52 104Q50 80 82 59L65 63 48 73 35 62l23-29 12-5-3-15 17 10 8-11 5 12q38 14 29 80Z"/>
  <path d="M79 31q37 1 11 62l23-14-6 21h18q4-68-46-69" fill="#101010"/>
  <path d="M70 39l-10 5 7 3zM39 61l7-1-3 5z" fill="#111" stroke="none"/>
  <path d="M102 32q23 10 26 35M110 32q16 8 21 24" fill="none"/>
 </>:mode==="survival"?<>
  <path d="M72 54h38q-6 40 14 49H58q20-9 14-49Z"/>
  <path d="M54 23h17v13h11V23h18v13h11V23h17v22l-15 13H69L54 45Z"/>
  <rect x="66" y="55" width="50" height="7" rx="3"/>
  <path d="m93 36-8 9 10 6-7 11 13-13-10-6 6-7" fill="#181818" stroke="none"/>
 </>:<>
  <path d="M75 61Q78 88 54 103h74q-24-15-21-42Z"/>
  <path d="M91 13Q47 44 78 63h26q19-14 3-33L90 47l-5-5 17-18Z"/>
  <circle cx="91" cy="13" r="6"/>
  <rect x="65" y="60" width="52" height="9" rx="4"/>
 </>}
 <path d="M54 99h74l6 9v8H48v-8z"/><path d="M48 108h86"/>
 </g></svg>
}
