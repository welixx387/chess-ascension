import {test,expect} from "@playwright/test";

test("guest cannot buy without signing in or activate a plan via return URL", async ({page,request})=>{
  await page.goto("/pricing");
  await expect(page.getByRole("heading",{name:"Тарифы",exact:true})).toBeVisible();
  await expect(page.locator('form[action*="quickpay"]')).toHaveCount(0);
  await page.goto("/billing/checkout?plan=pro");
  await expect(page).toHaveURL(/\/(pricing|auth)(\?|$)/);
  await page.goto("/billing/return?order=95be1173-ff9d-4c7a-856e-8ef2be155aba&status=succeeded");
  await expect(page.getByRole("heading",{name:"Заказ недоступен"})).toBeVisible();
  const origin=new URL(page.url()).origin;
  const order=await request.post("/api/yoomoney/checkout",{headers:{origin},data:{plan:"lifetime",amount:1}});
  expect([401,403,503]).toContain(order.status());
  const untrusted=await request.post("/api/yoomoney/webhook",{data:{status:"succeeded"}});
  expect(untrusted.status()).toBe(415);
  const unsigned=await request.post("/api/yoomoney/webhook",{form:{notification_type:"card-incoming",sha1_hash:"legacy"}});
  expect([403,503]).toContain(unsigned.status());
});
