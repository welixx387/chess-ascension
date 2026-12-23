"use client";
import {QualityIcon} from "./MoveQuality";
import type {Quality} from "@/lib/move-quality";
import {Ray,Marks} from "./Diagrams";
import type {GuideFrame} from "@/lib/position-guide";
import { Chessboard, defaultArrowOptions } from "react-chessboard";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { fromFen, side, NAMES } from "@/lib/chess";
import type { Square } from "chess.js";

const inkArrows = {
  ...defaultArrowOptions,
  colors:{default:"#101010",shift:"#ffffff",ctrl:"#444444",alt:"#eeeeee",meta:"#282828"},
  opacity:.86, activeOpacity:.72,
};
const reducedMotion = "(prefers-reduced-motion: reduce)";
function subscribeToMotion(update: () => void) {
  const media = window.matchMedia(reducedMotion);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
const allowsMotion = () => !window.matchMedia(reducedMotion).matches;
const serverMotion = () => false;

export function Board({fen,onMove,flipped=false,marked,flat=false,onSquare,theme,guide,best,played,quality}:{
  fen:string;onMove?:(move:string)=>boolean;flipped?:boolean;marked?:string;flat?:boolean;onSquare?:(sq:string)=>void;theme?:"silver";guide?:GuideFrame;quality?:Quality;best?:string;played?:string
}) {
  const uid="board-"+useId().replace(/[^\w-]/g,"");
  const animate=useSyncExternalStore(subscribeToMotion,allowsMotion,serverMotion);
  const game=useMemo(()=>fromFen(fen),[fen]);
  const [picked,setPicked]=useState<{fen:string,sq:string}>();
  const [promotion,setPromotion]=useState<{fen:string,from:string,to:string}>();
  const selected=picked?.fen===fen?picked.sq:"";
  const legal=useMemo(()=>game.moves({verbose:true}),[game]);
  const targets=new Set(legal.filter(move=>move.from===selected).map(move=>move.to));
  const [lastFrom,lastTo]=[marked?.slice(0,2),marked?.slice(2,4)];
  const file=lastTo?lastTo.charCodeAt(0)-97:0,rank=lastTo?Number(lastTo[1])-1:0;
  const col=flipped?7-file:file,row=flipped?rank:7-rank;
  const run=(from:string,to:string)=>{
    const moves=legal.filter(m=>m.from===from&&m.to===to);
    if(!onMove||!moves.length) return false;
    if(moves[0].promotion){setPromotion({fen,from,to});return false;}
    setPicked(undefined);
    return onMove(from+to);
  };
  const choose=(sq:string)=>{
    if(onSquare) {onSquare(sq);return;}
    if(selected===sq){setPicked(undefined);return;}
    if(selected&&legal.some(m=>m.from===selected&&m.to===sq)){run(selected,sq);return;}
    setPicked(game.get(sq as Square)?.color===game.turn()?{fen,sq}:undefined);
  };
  return <div className={"board-frame"+(flat?" flat":"")} data-tone={theme} data-testid="board" aria-label={"Шахматная доска. Ходят "+side(fen).toLowerCase()}>
    <div className="asc-surface"><Chessboard options={{
      id:uid,position:game.fen(),boardOrientation:flipped?"black":"white",
      showAnimations:animate,animationDurationInMs:240,
      lightSquareStyle:{backgroundColor:"var(--board-light)"},darkSquareStyle:{backgroundColor:"var(--board-dark)"},
      lightSquareNotationStyle:{color:"var(--board-light-ink)",fontWeight:700},darkSquareNotationStyle:{color:"var(--board-dark-ink)",fontWeight:700},
      boardStyle:{borderRadius:"var(--board-inner-radius)",overflow:"hidden"},
      allowDragging:Boolean(onMove),allowDrawingArrows:true,arrowOptions:inkArrows,dragActivationDistance:6,
      canDragPiece:({square})=>Boolean(square&&legal.some(m=>m.from===square)),
      onSquareClick:({square})=>choose(square),
      onPieceDrop:({sourceSquare,targetSquare})=>Boolean(targetSquare&&run(sourceSquare,targetSquare)),
      squareRenderer:({children,square,piece})=><div className="board-square"
        data-selected={square===selected || undefined}
        data-last-move={square===lastTo?"arrival":square===lastFrom?"departure":undefined}
        data-target={targets.has(square as Square)?(piece?"capture":"move"):undefined}
        role={onMove||onSquare?"button":undefined} tabIndex={onMove||onSquare?0:undefined} title={square}
        aria-pressed={onMove?square===selected:undefined}
        aria-label={square+(piece?" "+(piece.pieceType[0]==="w"?"белые ":"чёрные ")+NAMES[piece.pieceType[1].toLowerCase()]:"")}
        onKeyDown={e=>{if((onMove||onSquare)&&(e.key==="Enter"||e.key===" ")){e.preventDefault();e.stopPropagation();choose(square);}}}
      >{children}</div>
    }}/>
    {(guide||best||played)&&<svg className="asc-layer" aria-hidden="true" viewBox="0 0 8 8">
      {guide&&<Marks f={guide} flip={flipped}/>}
      {played&&played!==best&&<Ray a={played.slice(0,2)} b={played.slice(2,4)} flip={flipped} danger/>}
      {best&&<Ray a={best.slice(0,2)} b={best.slice(2,4)} flip={flipped}/>}
    </svg>}
    {lastTo&&quality&&<span className="mq-pin" data-square={lastTo} style={{left:(col+(col===7 ? .64 : .91))*12.5+"%",top:(row+(row===0 ? .36 : .10))*12.5+"%"}}>
      <QualityIcon code={quality}/>
    </span>}</div>
    {promotion?.fen===fen&&<div className="promotion" role="dialog" aria-label="Превращение пешки">
      <strong>Выбери фигуру</strong>
      <div className="row">{["q","r","b","n"].map(p=><button type="button" className="button small secondary" key={p} onClick={()=>{
        onMove?.(promotion.from+promotion.to+p);setPromotion(undefined);setPicked(undefined);
      }}>{NAMES[p]}</button>)}</div>
      <button className="plain" onClick={()=>setPromotion(undefined)}>Отмена</button>
    </div>}
  </div>;
}
