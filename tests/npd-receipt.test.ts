import {test} from "node:test";
import assert from "node:assert/strict";
import {receiptDraft,receiptMail,receiptLink} from "../lib/npd-receipt";

const inn="000000000184";
const url="https://lknpd.nalog.ru/api/v1/receipt/"+inn+"/fake-1/print";

test("receipt draft uses full discounted price, never the wallet payout",()=>{
  assert.equal(receiptDraft("pro",44910)?.amount,"449,10");
  assert.match(receiptDraft("lifetime",299000)!.service,/LIFETIME/);
  assert.equal(receiptDraft("free",100),null);
  for(const n of [0,-1,Infinity,12.34])assert.equal(receiptDraft("pro",n),null);
  const mail=receiptMail("buyer+1@example.org","pro",49900,url,inn)!;
  assert.ok(mail.startsWith("mailto:buyer%2B1@example.org?subject="));
  const body=new URL(mail).searchParams.get("body")!;
  assert.ok(body.includes("499,00 ₽")&&body.includes(url)&&body.includes("30 дней"));
});
test("reject wrong seller, lookalike domains and email header injection",()=>{
  assert.equal(receiptLink(" "+url+"/ ",inn),url);
  for(const link of [url+"?ref=test",url.replace(inn,"000000000185"),url.replace(".ru/",".ru.invalid/"),url+"\r\nBcc:spam",url.replace("fake-1","..")]){
    assert.equal(receiptLink(link,inn),null);
    assert.equal(receiptMail("buyer@example.org","pro",49900,link,inn),null);
  }
  for(const email of ["a@example.org?bcc=b@example.org","a@b.ru\r\nbcc:c","a%0dcc@example.org"])
    assert.equal(receiptMail(email,"pro",49900,url,inn),null);
});
