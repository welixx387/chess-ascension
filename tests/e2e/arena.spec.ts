import {test,expect,type Page} from "@playwright/test";

async function move(page:Page,from:string,to:string){
 await page.getByTitle(from,{exact:true}).click();
 await page.getByTitle(to,{exact:true}).click();
}
async function mockPuzzles(page:Page){
 const ratings:number[]=[],attempts:unknown[]=[];
 await page.route("**/api/puzzles**",route=>{
  const r=route.request();
  if(r.method()==="POST"){
    attempts.push(r.postDataJSON());
    return route.fulfill({json:{saved:false}});
  }
  const rating=Number(new URL(r.url()).searchParams.get("rating"));
  ratings.push(rating);
  return route.fulfill({json:{id:"test"+ratings.length,rating,tags:["mateIn1"],url:"",
    fen:"6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",moves:["e1e8"]}});
 });
 return {ratings,attempts};
}
test("five-step ladder, free replay and targeted practice",async({page})=>{
 const {ratings,attempts}=await mockPuzzles(page);
 await page.goto("/training?mode=ladder");
 await page.getByRole("button",{name:"Начать",exact:true}).click();
 for(let i=0;i<5;i++){
  await expect(page.locator(".arena-run-head")).toContainText("Задача "+(i+1)+" / 5");
  if(i===1)await page.getByRole("button",{name:"Решение",exact:true}).click();
  else await move(page,"e1","e8");
  if(i<4)await page.getByRole("button",{name:"Следующая"}).click();
 }
 await expect(page.locator(".arena-history button")).toHaveCount(5);
 await expect(page.locator(".training-stats")).toContainText("80%");
 expect(ratings).toEqual([1200,1400,1200,1400,1600]);
 await page.locator(".arena-history button").nth(1).click();
 await move(page,"e1","e8");
 await expect(page.getByText("Линия повторена!")).toBeVisible();
 await page.getByText("К итогам серии").click();
 expect(attempts).toHaveLength(5);
 expect(ratings).toHaveLength(5);
 await page.locator(".arena-focus").click();
 await expect(page.getByLabel("Мотив")).toHaveValue("mateIn1");
 await expect(page.locator(".arena-length [aria-pressed=true]")).toHaveText("3");
});
test("timed round advances automatically and stops at the deadline",async({page})=>{
 const {ratings}=await mockPuzzles(page);
 await page.clock.install();
 await page.goto("/training?mode=rush");
 await page.getByRole("button",{name:"Начать",exact:true}).click();
 await move(page,"e1","e8");
 await expect.poll(()=>ratings.length).toBe(2);
 await expect(page.locator(".arena-brief")).toContainText("Найди лучший ход");
 await page.clock.fastForward(181000);
 await expect(page.getByText("Время вышло")).toBeVisible();
 await expect(page.locator(".arena-history button")).toHaveCount(1);
});
test("remember both knights and verify squares after the board clears",async({page})=>{
 await page.goto("/training");
 await page.getByText("Тренировать память",{exact:true}).click();
 const color=(await page.locator(".memory-prompt strong").innerText()).includes("Белые")?"w":"b";
 const buttons=page.locator(".memory-grid button");
 const targets=await buttons.filter({has:page.locator('use[href="#asc'+color+'N"]')}).evaluateAll(nodes=>nodes.map(n=>n.getAttribute("aria-label")));
 expect(targets).toHaveLength(2);
 await expect(buttons.first()).toBeEnabled({timeout:9000});
 await expect(page.locator(".memory-grid use")).toHaveCount(0);
 for(const square of targets)await page.locator('.memory-grid [aria-label="'+square+'"]').click();
 await page.locator(".memory-footer .button").click();
 await expect(page.getByText("Найдено 2 из 2")).toBeVisible();
});
test("lesson sparring replies for the opponent and scores the player's moves",async({page})=>{
 await page.goto("/academy/93-01");
 await page.locator(".vl-solo").getByText("За белых").click();
 await move(page,"e4","g5");
 await expect(page.locator(".vl-solo-score")).toContainText("С первой попытки 1");
 await expect(page.getByText("Вспомни ход из урока.",{exact:false})).toBeVisible();
 await move(page,"g5","f7");
 await expect(page.locator(".vl-solo-score")).toContainText("С первой попытки 2");
 await expect(page.getByText("Вспомни ход из урока.",{exact:false})).toBeVisible();
 await move(page,"g1","f3");
 await expect(page.locator(".vl-solo-score")).toContainText("С первой попытки 3");
});

test("warmup is locked while the first puzzle loads",async({page})=>{
 await mockPuzzles(page);
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route("**/api/puzzles**",async route=>{await gate;await route.fallback()});
 await page.goto("/training");
 await expect(page.getByRole("button",{name:"Подсказка к разминке"})).toBeVisible();
 await page.getByRole("button",{name:"Начать",exact:true}).click();
 try{
   await expect(page.locator(".arena-warm")).toHaveAttribute("inert","");
   const hint=page.locator('.arena-warm button[title="Подсказка к разминке"]');
   await hint.evaluate(button=>(button as HTMLButtonElement).focus());
   await expect(hint).not.toBeFocused();
   await expect(page.getByRole("button",{name:"Подсказка",exact:true})).toHaveCount(0);
 }finally{release()}
 await page.getByRole("button",{name:"Подсказка",exact:true}).click();
 await expect(page.getByText("Начни с фигуры на подсвеченном поле.")).toBeVisible();
});
