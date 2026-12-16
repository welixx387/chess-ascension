import {randomInt} from "node:crypto";
import Diagnostic from "@/components/Diagnostic";
import {question,selectProblem,stages} from "@/lib/diagnostic";
import "./diagnostic.css";

export const dynamic="force-dynamic";
export const metadata={title:"Проверка уровня"};
export default function Page(){
 const seed=randomInt(1_000_000_000);
 return <Diagnostic seed={seed} first={question(selectProblem(seed,0,1,[]))} total={stages.length}/>;
}
