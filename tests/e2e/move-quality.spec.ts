import {test,expect} from "@playwright/test";

test("review counts real moves by side and the board follows each selection",async({page})=>{
 await page.goto("/analysis?mode=game");
 await page.getByRole("button",{name:"Учебный пример"}).click();
 await expect(page.locator(".mq-table")).toHaveCount(0);
 await page.getByRole("button",{name:"Разобрать партию",exact:true}).click();
 await expect(page.getByText("Разбор готов.")).toBeVisible({timeout:26000});
 const rows=page.locator(".mq-row");
 await expect(rows).toHaveCount(11);
 const tricky=page.locator('.mq-row[data-category=tricky]');
 await expect(tricky.getByRole("img",{name:"Хитрый ход"})).toHaveText("!?");
 await expect(page.locator('.mq-row[data-category=inaccuracy] .mq-icon')).toHaveText("?!");
 const totals=await rows.evaluateAll(nodes=>[0,1].map(i=>nodes.reduce((sum,node)=>sum+Number(node.querySelectorAll("button")[i].textContent),0)));
 expect(totals).toEqual([8,7]);
 await expect(page.locator(".review-moves .mq-icon")).toHaveCount(15);
 const white=page.locator('.mq-row[data-category=book] button').first();
 await white.click();
 const pin=page.locator(".mq-pin");
 await expect(pin.locator('[data-quality=book]')).toBeVisible();
 const square=await pin.getAttribute("data-square");
 const origin=await pin.getAttribute("style");
 await page.getByRole("button",{name:"Перевернуть доску"}).click();
 await expect(pin).not.toHaveAttribute("style",origin!);
 await expect(pin).toHaveAttribute("data-square",square!);
 await white.click();
 await expect(pin).not.toHaveAttribute("data-square",square!);
 await page.getByRole("button",{name:"К концу партии"}).click();
 await expect(pin.locator("[data-quality=best]")).toBeVisible();
 await expect(page.locator(".mq-current")).toContainText("Мат");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole("button",{name:"Очистить",exact:true}).click();
 await expect(page.locator(".mq-table,.mq-pin")).toHaveCount(0);
});

test("solution grades are available only after requesting a solution or solving",async({page})=>{
 await page.goto("/training?tag=mateIn2");
 await page.getByRole("button",{name:"Начать",exact:true}).click();
 await page.locator(".arena-board").waitFor();
 await expect(page.locator(".mq-wrap,.mq-icon")).toHaveCount(0);
 await page.getByRole("button",{name:"Решение",exact:true}).click();
 await page.getByText("Оценить ходы в Stockfish →").click();
 await expect(page.locator(".mq-table")).toContainText("Оценено 3 / 3",{timeout:24000});
 await expect(page.locator(".mq-pin [data-quality=best]")).toBeVisible();
 await page.getByRole("button",{name:"В начало",exact:true}).click();
 await expect(page.locator(".mq-pin")).toHaveCount(0);
 await page.getByRole("button",{name:"Вперёд →"}).click();
 await expect(page.locator(".mq-pin")).toBeVisible();
 await page.getByRole("button",{name:"Следующая"}).click();
 await expect(page.locator(".mq-wrap,.mq-pin")).toHaveCount(0);
});

test("lesson grades clear when switching to memory practice",async({page})=>{
 await page.goto("/academy/93-01");
 await page.getByText("Оценить ходы в Stockfish →").click();
 await expect(page.locator(".mq-table")).toContainText("Оценено 13 / 13",{timeout:24000});
 await expect(page.locator(".vl-moves .mq-icon")).toHaveCount(13);
 await page.locator(".vl-solo").getByText("За чёрных").click();
 await expect(page.locator(".mq-table,.mq-icon")).toHaveCount(0);
});

test("computer play keeps grades private until study mode or postgame",async({page})=>{
 await page.goto("/play");
 await page.getByTitle("e2",{exact:true}).click();
 await page.getByTitle("e4",{exact:true}).click();
 await expect(page.getByText("Завершить и разобрать партию")).toBeEnabled({timeout:22000});
 await expect(page.locator(".mq-wrap,.mq-pin")).toHaveCount(0);
 await page.getByLabel("Учебный режим").check();
 await page.getByText("Оценить ходы в Stockfish →").click();
 await expect(page.locator(".mq-table")).toContainText("Оценено 2 / 2",{timeout:22000});
 await page.getByLabel("Учебный режим").uncheck();
 await expect(page.locator(".mq-wrap,.mq-icon")).toHaveCount(0);
 await page.getByText("Завершить и разобрать партию").click();
 await expect(page.locator(".mq-table")).toContainText("Оценено 2 / 2",{timeout:22000});
});
