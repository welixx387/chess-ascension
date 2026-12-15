import {THEMES} from "./levels";
export const modes=[
 {id:"practice",title:"По мотивам",detail:"Своя подборка",copy:"Собери серию под себя. Решай в своём темпе и повтори трудные позиции в конце."},
 {id:"ladder",title:"Лестница",detail:"5 ступеней",copy:"Реши пять задач. Чистое решение поднимает сложность на ступень, ошибка или подсказка опускает её."},
 {id:"rush",title:"На время",detail:"3 минуты",copy:"Набери максимум чистых решений за три минуты. После решения следующая позиция откроется сама."},
 {id:"survival",title:"До ошибки",detail:"Одна жизнь",copy:"Сколько позиций возьмёшь подряд? Первая ошибка или просмотр ответа завершит серию. Подсказок нет."},
 {id:"daily",title:"Задача дня",detail:"Каждый день",copy:"Одна позиция для всех. Найди комбинацию без подсказок. Новая задача откроется в полночь по Москве."}
] as const;
export type Mode=typeof modes[number]["id"];
export function pickMode(value:string|null):Mode{
 return modes.find(m=>m.id===value)?.id??"practice";
}
export type Puzzle={id:string;fen:string;moves:string[];rating:number;tags:string[];url:string};
export type Attempt={puzzle:Puzzle;clean:boolean;elapsed:number;solved:boolean};
export function streak(rows:Attempt[]){
 let current=0,best=0;
 for(const row of rows){current=row.clean?current+1:0;best=Math.max(current,best)}
 return {current,best};
}
export function climb(rating:number,clean:boolean){
 return Math.max(800,Math.min(2600,rating+(clean?200:-200)));
}
export function reviewTheme(rows:Attempt[]){
 const counts=new Map<string,number>();
 const generic=["advantage","crushing","equality","endgame","opening","middlegame","long","veryLong"];
 for(const row of rows){
   if(row.clean)continue;
   const theme=row.puzzle.tags.find(t=>Object.hasOwn(THEMES,t)&&!generic.includes(t));
   if(theme)counts.set(theme,(counts.get(theme)??0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0];
}
