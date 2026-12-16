import {expect,test} from "@playwright/test";
import { EXAMPLE } from "../../lib/review";
import type { PlatformProfile, PublicGame } from "../../lib/platforms";
test("home renders on viewport and the demo detects checkmate",async({page})=>{
 await page.goto("/");
 await expect(page.getByRole("heading",{level:1})).toContainText(/шахматы/i);
 await expect(page.getByText("12 000")).toBeVisible();
 const board=page.getByTestId("board");
 await board.getByRole("button",{name:/^c3/}).click();
 await board.getByRole("button",{name:/^d5/}).click();
 await expect(page.getByText("Nd5# — мат.")).toBeVisible();
 const over=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
 expect(over).toBeFalsy();
});
test("the board animates moves and respects reduced motion",async({page})=>{
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.goto("/");
 const board=page.getByTestId("board");
 await board.evaluate(el=>el.addEventListener("transitionrun",event=>{
  if(event instanceof TransitionEvent && event.propertyName==="transform" &&
    event.target instanceof HTMLElement && event.target.hasAttribute("data-piece")) {
    el.setAttribute("data-motion-observed","true");
  }
 }));
 const from=board.getByRole("button",{name:/^c3/});
 const to=board.getByRole("button",{name:/^d5/});
 await from.focus();
 await from.press("Enter");
 await expect(from).toHaveAttribute("aria-pressed","true");
 await expect(to).toHaveAttribute("data-target","move");
 await to.press("Enter");
 await expect(board).toHaveAttribute("data-motion-observed","true");
 await expect(board.locator('[title="d5"] [data-piece="wN"]')).toBeVisible();
 await expect(board.locator('[title="d5"]')).toHaveAttribute("data-last-move","arrival");

 await page.emulateMedia({reducedMotion:"reduce"});
 await page.getByRole("button",{name:"Сбросить позицию"}).click();
 await expect(from).toBeVisible();
 await board.evaluate(el=>el.removeAttribute("data-motion-observed"));
 await from.click();
 await to.click();
 await expect(board.locator('[title="d5"] [data-piece="wN"]')).toBeVisible();
 await expect(board).not.toHaveAttribute("data-motion-observed","true");
});
test("the course levels lead to the matching filter without channel links",async({page})=>{
 await page.goto("/");
 await expect(page.locator('a[href*="youtube.com"]')).toHaveCount(0);
 await page.getByRole("list",{name:"Уровни курса"}).getByRole("link",{name:/\bExpert\b/}).click();
 await expect(page).toHaveURL(/\/academy\?level=4$/);
 await expect(page.getByRole("combobox",{name:"Уровень"})).toHaveValue("4");
});
test("home prioritizes the first lesson and fits narrow phone widths",async({page})=>{
 await page.goto("/");
 const actions=page.locator(".home-actions").getByRole("link");
 await expect(actions).toHaveText(["Первый урок","Проверить свой уровень"]);
 await expect(actions.nth(0)).toHaveAttribute("href","/academy/01-01");
 await expect(actions.nth(1)).toHaveAttribute("href","/diagnostic");
 for(const width of [360,375,390]){
  await page.setViewportSize({width,height:840});
  const board=await page.getByTestId("board").boundingBox();
  expect(board).not.toBeNull();
  expect(board!.x).toBeGreaterThanOrEqual(0);
  expect(board!.x+board!.width).toBeLessThanOrEqual(width);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 }
});
test("opening courses use the lesson board and can be graded as a guest",async({page,request})=>{
 await page.goto("/academy#openings");
 await expect(page.locator("#openings .opening-card")).toHaveCount(22);
 await expect(page.locator("#openings .opening-card a")).toHaveCount(22);
 await page.locator('#openings a[href="/academy/openings/82"]').click();
 await expect(page.getByRole("heading",{level:1})).toContainText("Испанская партия");
 await page.locator('a[href="/academy/82-01"]').first().click();
 await expect(page.getByTestId("board")).toBeVisible();
 const origin=new URL(page.url()).origin;
 expect((await request.post("/api/lesson/81-03",{headers:{origin},data:{}})).status()).toBe(403);
 const response=await request.post("/api/lesson/82-01",{headers:{origin},data:{
  q0:"Пешку e5",q1:"Пару слонов и открытую диагональ",q2:"c3",model:"f1b5",
 }});
 expect(response.status()).toBe(200);
 expect(await response.json()).toMatchObject({correct:4,total:4});
});
test("free lesson is available, paid content is gated",async({page,request})=>{
 await page.goto("/academy/01-01");
 await expect(page.getByRole("heading",{level:1})).toBeVisible();
 await expect(page.getByRole("button",{name:/Тест · 10/})).toBeVisible();
 await page.getByRole("button",{name:/Тест · 10/}).click();
 await expect(page.getByText("ЗАДАНИЕ 1 / 10")).toBeVisible();
 const paidPage=await page.goto("/academy/06-01");
 const hasPremium=paidPage?.status()===200;
 if(process.env.E2E_EXPECT_PREMIUM==="1") expect(hasPremium).toBe(true);
 if(hasPremium) await expect(page.getByText(/Этот урок входит в PRO/)).toBeVisible();
 else expect(paidPage?.status()).toBe(404);
 const origin=new URL(page.url()).origin;
 const blocked=await request.post("/api/lesson/06-01",{headers:{origin},data:{}});
 expect(blocked.status()).toBe(hasPremium?403:404);
});
test("tactical arena loads a real puzzle and reveals a line",async({page})=>{
 await page.goto("/training");
 await page.getByRole("button",{name:"Начать",exact:true}).click();
 await expect(page.getByTestId("board")).toBeVisible();
 await page.getByRole("button",{name:"Подсказка",exact:true}).click();
 await expect(page.getByText("Начни с фигуры на подсвеченном поле.")).toBeVisible();
 await page.getByRole("button",{name:"Решение",exact:true}).click();
 await expect(page.getByText(/Линия из базы/)).toBeVisible();
});
test("Stockfish WASM answers from web worker and imports PGN",async({page})=>{
 await page.goto("/analysis?mode=game");
 await page.getByRole("button",{name:"Учебный пример"}).click();
 await expect(page.getByText(/15 полуходов/)).toBeVisible();
 await page.getByRole("button",{name:"Оценить позицию"}).click();
 await expect(page.getByText("Позиция оценена.")).toBeVisible({timeout:26000});
 await expect(page.locator(".pv li").first()).toBeVisible();
 await page.getByRole("button",{name:"Разобрать партию",exact:true}).click();
 await expect(page.getByText("Разбор готов.")).toBeVisible({timeout:25000});
 await expect(page.getByRole("heading",{name:"График оценки"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Переломные ходы"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Показать лучший ход"})).toBeVisible();
 await page.getByRole("button",{name:"Показать лучший ход"}).click();
 await expect(page.locator(".review-board-label")).toContainText("(вариант)");
 await page.getByRole("button",{name:"Вернуться к партии"}).click();
 await expect(page.locator(".review-board-label")).not.toContainText("(вариант)");
});

test("profile search accepts either provider and opens a game without manual PGN",async({page})=>{
 const game: PublicGame = {
  id:"123",platform:"chesscom",url:"https://www.chess.com/game/live/123",date:1700000000000,control:"rapid",rated:true,
  white:"Student",black:"Opponent",userSide:"white",outcome:"win",result:"1-0",rating:1458,opening:"Italian Game",eco:"C50",timeLoss:false,pgn:EXAMPLE,
 };
 await page.route("**/api/analysis/profile?*",async route=>{
  const query=new URL(route.request().url()).searchParams;
  const platform=query.get("platform")==="lichess"?"lichess":"chesscom";
  const username=query.get("user")||"Student";
  const result: PlatformProfile = {
   platform,username,name:null,title:null,total:null,
   url:platform==="lichess"?"https://lichess.org/@/"+username:"https://www.chess.com/member/"+username,
   ratings:[
    {control:"rapid",rating:1468,best:1500,played:12},
    {control:"blitz",rating:1200,best:1310,played:15},
    {control:"bullet",rating:1180,best:1200,played:9},
    {control:"daily",rating:1060,best:1140,played:11},
   ],
   games:[{...game,white:username,platform}, {...game,white:username,platform,id:"124",date:1699999900000,rating:1449}],
  };
  await route.fulfill({json:result});
 });
 await page.goto("/analysis");
 const input=page.getByRole("textbox",{name:"Ник или ссылка на профиль"});
 await input.fill("Student");
 await page.getByRole("button",{name:"Найти профиль"}).click();
 await expect(page.getByRole("heading",{name:"Student",exact:true})).toBeVisible();
 const ratings=page.getByLabel("Текущие рейтинги");
 await expect(ratings.getByRole("article")).toHaveCount(3);
 await expect(ratings.getByText("По переписке")).toHaveCount(0);
 await expect(page.getByRole("heading",{name:"Рейтинг в партиях"})).toBeVisible();
 await page.getByRole("button",{name:"Разобрать",exact:true}).first().click();
 await expect(page.getByText("Партия загружена. Запусти разбор.")).toBeVisible();
 await expect(page.getByRole("link",{name:"Партия на Chess.com"})).toHaveAttribute("href",game.url);
 await page.getByRole("button",{name:"Следующий ход"}).click();
 await expect(page.locator(".review-board-label")).toContainText("1. e4");
 await page.getByRole("button",{name:"К профилю"}).click();
 await input.fill("https://lichess.org/@/SecondStudent");
 const response=page.waitForRequest(request=>request.url().includes("platform=lichess"));
 await page.getByRole("button",{name:"Найти профиль"}).click();
 await response;
 await expect(page.getByRole("heading",{name:"SecondStudent"})).toBeVisible();
 await expect(ratings.getByRole("article")).toHaveCount(3);
 await expect(page.getByRole("link",{name:"Профиль на Lichess"})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
});
test("adaptive placement handles board moves, promotion and a guest report",async({page})=>{
 await page.goto("/diagnostic");
 const submit=page.getByRole("button",{name:"Подтвердить ход"});
 const skip=page.getByRole("button",{name:"Не знаю, пропустить"});
 const square=async(s:string)=>page.getByTitle(s,{exact:true}).click();
 await expect(page.locator(".asc-layer,.dx-replay")).toHaveCount(0);
 await expect(submit).toBeDisabled();
 const basics=["d5e3","b2b1q","e8e1","f2f1r","e7g6"];
 for(let i=0;i<10;i++){
  if(i%2===0)await skip.click();
  else{
   const move=basics[(i-1)/2];
   await square(move.slice(0,2));await square(move.slice(2,4));
   if(i===1){
    await page.getByText("Изменить",{exact:true}).click();
    await expect(submit).toBeDisabled();
    await page.getByTitle("Перевернуть доску").click();
    await square("d5");await square("e3");
   }
   if(move.length===5)await page.getByRole("dialog").getByText(move[4]==="q"?"ферзь":"ладья",{exact:true}).click();
   await submit.click();
   await expect(page.locator(".dx-feedback h2")).toHaveText("Точно!");
  }
  await page.getByRole("button",{name:i===9?"Узнать результат":"Дальше",exact:true}).click();
 }
 await expect(page.getByText("Рекомендуемый учебный уровень")).toBeVisible();
 await expect(page.locator(".dx-score")).toContainText("5 из 10");
 await expect(page.locator(".dx-row")).toHaveCount(10);
 await expect(page.getByText("Программа твоего уровня")).toHaveAttribute("href","/academy?level=0");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator(".dx-row > button").first().click();
 await expect(page.locator(".dx-repeat .board-frame")).toBeVisible();
 await page.getByText("Посмотреть разбор",{exact:true}).click();
 await expect(page.locator(".dx-detail .asc-movie")).toBeVisible();
 await page.getByText("Пройти заново").click();
 await expect(page.getByText("Позиция 1 из 10")).toBeVisible();
});
