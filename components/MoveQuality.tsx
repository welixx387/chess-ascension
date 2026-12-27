import {BookOpen,Star,ThumbsUp,Check} from "lucide-react";
import {qualities,qualityByCode,type Quality} from "@/lib/move-quality";
import type {MoveReview} from "@/lib/review";

export function QualityIcon({code}:{code:Quality}){
 const item=qualityByCode[code];
 const Icon=code==="excellent"?ThumbsUp:code==="book"?BookOpen:code==="best"?Star:code==="good"?Check:null;
 return <span className="mq-icon" data-quality={code} aria-label={item.title} role="img" title={item.title} style={{backgroundColor:item.color}}>
  {Icon?<Icon size="68%" fill={code==="best"?"currentColor":"none"} strokeWidth={code==="good"?4:2.6} aria-hidden/>:item.symbol}
 </span>
}
export function QualityLabel({code}:{code:Quality}){
 return <span className="mq-label" style={{color:qualityByCode[code].color}} title={qualityByCode[code].hint}>
   <QualityIcon code={code}/>{qualityByCode[code].title}
 </span>
}
export function QualityTable({moves,cursor,total,jump}:{
 moves:MoveReview[];cursor:number;total:number;jump:(ply:number)=>void
}){
 function count(code:Quality,side:"w"|"b"){
   const rows=moves.filter(m=>m.code===code&&m.side===side);
   const active=rows.some(m=>m.ply===cursor);
   const next=rows.find(m=>m.ply>cursor)??rows[0];
   const label=(side==="w"?"Белые":"Чёрные")+" · "+qualityByCode[code].title+" · "+rows.length;
   return <button type="button" disabled={!rows.length} aria-pressed={active} aria-label={label}
     title={next?label+" → "+next.label:label} onClick={()=>next&&jump(next.ply)}>{rows.length}</button>
 }
 return <section className="mq-table" aria-label="Качество ходов">
  <div className="mq-head"><h3>Качество ходов</h3><span>Оценено {moves.length} / {total}</span></div>
  <div className="mq-cols"><span>Белые</span><span>Чёрные</span></div>
  {qualities.map(q=><div key={q.code} className="mq-row" style={{color:q.color}} title={q.hint} data-category={q.code}>
   {count(q.code,"w")}<QualityLabel code={q.code}/>{count(q.code,"b")}
  </div>)}
  <p>Нажми на число, чтобы перейти к ходу. Повторное нажатие покажет следующий.</p>
  <details><summary>Как определяются оценки</summary>
   <p>Академия сравнивает позиции до и после хода по расчёту Stockfish. Результат зависит от глубины поиска. Каждый ход получает одну метку.</p>
   {qualities.map(q=><div key={q.code}><QualityLabel code={q.code}/><p>{q.hint}</p></div>)}
   <p>«!?» может заменить «Хорошо» или «Неточность» при потере от 0,21 до 1,49 пешки. Движок сравнивает два ответа на глубине от 8 полуходов. Потеря оценки остаётся в статистике.</p>
   <p>Особые отметки «!!» и «!» требуют двух вариантов одинаковой глубины и расчёта от 8 полуходов. «!!» учитывает возможную жертву от двух пешек с учётом немедленного ответного взятия. «Упущенная победа» означает, что движок видел решающий перевес. Итог партии может быть любым.</p>
  </details>
 </section>
}
