import {Suspense} from "react";
import {TrainingFromUrl} from "@/components/Arena";
import "./arena.css";
export const metadata={title:"Тренировки"};
export default function Page(){
 return <section className="wrap training-hall">
  <Suspense fallback={<div className="arena-loader">Открываем зал…</div>}><TrainingFromUrl/></Suspense>
 </section>
}
