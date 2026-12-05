import {expect,test} from "@playwright/test";
test("home renders on viewport and the demo detects checkmate",async({page})=>{
 await page.goto("/");
 await expect(page.getByRole("heading",{level:1})).toContainText(/шахматы/i);
 await expect(page.getByText("12 000")).toBeVisible();
 const board=page.getByTestId("board");
 await board.getByRole("button",{name:/^e1/}).click();
 await board.getByRole("button",{name:/^e8/}).click();
 await expect(page.getByText("Re8# — мат.",{exact:false})).toBeVisible();
 const over=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
 expect(over).toBeFalsy();
});
test("the course levels lead to the matching filter and the YouTube link uses the academy channel",async({page})=>{
 await page.goto("/");
 await expect(page.getByRole("link",{name:"Смотреть канал"})).toHaveAttribute("href","https://www.youtube.com/channel/UCyLwFBpOVd2PMTLiRNatVzA");
 await page.getByRole("list",{name:"Уровни курса"}).getByRole("link",{name:/\bExpert\b/}).click();
 await expect(page).toHaveURL(/\/academy\?level=4$/);
 await expect(page.getByRole("combobox",{name:"Уровень"})).toHaveValue("4");
});
test("hero art loads and reduced motion disables entrance animation",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");
 const hero=page.locator(".hero-stage-image");
 await expect.poll(()=>hero.evaluate((img)=>img instanceof HTMLImageElement && img.complete && img.naturalWidth>0)).toBe(true);
 await expect(page.locator(".ascension-intro h1")).toHaveCSS("animation-name","none");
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
 await page.goto("/analysis");
 await page.getByRole("button",{name:"Учебный пример"}).click();
 await expect(page.getByText(/Загружено 22 полуходов/)).toBeVisible();
 await page.getByRole("button",{name:"Оценить позицию"}).click();
 await expect(page.getByText("Позиция оценена.")).toBeVisible({timeout:26000});
 await expect(page.locator(".pv li").first()).toBeVisible();
});
test("diagnostic answers yield a recommendation without an account",async({page})=>{
 await page.goto("/diagnostic");
 for(let i=0;i<10;i++){
  await page.locator(".option").first().click();
  await page.getByRole("button",{name:i===9?"Узнать результат":"Дальше",exact:true}).click();
 }
 await expect(page.getByText("РЕКОМЕНДУЕМЫЙ УЧЕБНЫЙ УРОВЕНЬ")).toBeVisible();
 await expect(page.getByText(/из 10/)).toBeVisible();
});
