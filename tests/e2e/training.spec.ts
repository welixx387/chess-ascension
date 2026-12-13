import {test,expect} from "@playwright/test";
import {EXAMPLE} from "../../lib/review";

test("training link selects the motif and difficulty, solution can be replayed and the series resets", async ({page})=>{
  await page.goto("/training?tag=fork&rating=1400");
  await expect(page.getByLabel("Мотив")).toHaveValue("fork");
  await expect(page.getByLabel("Сложность")).toHaveValue("1400");
  await page.getByRole("button",{name:"Начать",exact:true}).click();
  await page.getByRole("button",{name:"Решение",exact:true}).click();
  await page.getByRole("button",{name:"В начало",exact:true}).click();
  await expect(page.getByText(/^Ход 0 из/)).toBeVisible();
  await page.getByRole("button",{name:"Вперёд →"}).click();
  await expect(page.getByText(/^Ход 1 из/)).toBeVisible();
  await expect(page.locator(".training-stats")).toContainText("0%");
  await page.getByRole("button",{name:"До ошибки"}).click();
  await expect(page.locator(".training-stats")).not.toContainText("0%");
  await page.getByRole("button",{name:"Начать",exact:true}).click();
  await expect(page.getByRole("button",{name:"Следующая"})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Подсказка"})).toHaveCount(0);
});

test("daily position is independent of request filters", async ({request,page})=>{
  const daily=await (await request.get("/api/puzzles?daily=1")).json();
  const other=await (await request.get("/api/puzzles?daily=1&rating=2300&tag=fork&exclude="+daily.id)).json();
  expect(daily.id).toBeTruthy();
  expect(other.id).toBe(daily.id);
  await page.goto("/training?daily=1");
  await expect(page.getByRole("button",{name:"Задача дня"})).toHaveAttribute("aria-pressed","true");
});

test("game search combines filters and exports only matching PGNs",async({page})=>{
  const game={platform:"chesscom",control:"rapid",rated:true,date:1710000000000,white:"Student",black:"Opponent",userSide:"white",outcome:"win",result:"1-0",opening:"Italian Game",eco:"C50",rating:1200,pgn:EXAMPLE};
  await page.route("**/api/analysis/profile?*",r=>r.fulfill({json:{platform:"chesscom",username:"Student",ratings:[],total:2,games:[
    {...game,id:"a"}, {...game,id:"b",white:"Other",black:"Student",userSide:"black",outcome:"loss",pgn:"[Event \"Excluded\"]"}
  ]}}));
  await page.goto("/analysis");
  await page.getByLabel("Ник или ссылка на профиль").fill("Student");
  await page.getByRole("button",{name:"Найти профиль"}).click();
  await page.getByLabel("Цвет фигур").selectOption("white");
  await page.getByLabel("Результат партии").selectOption("loss");
  await expect(page.getByText(/Таких партий нет/)).toBeVisible();
  await page.getByRole("button",{name:"Сбросить",exact:true}).click();
  await page.getByRole("searchbox").fill("oppON");
  await expect(page.locator(".game-row")).toHaveCount(1);
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:/Скачать PGN/}).click();
  const stream=await (await download).createReadStream();
  let output="";
  for await (const chunk of stream)output+=chunk;
  expect(output.trim()).toBe(EXAMPLE.trim());
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
