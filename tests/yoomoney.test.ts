import {receiveTransfer} from "../lib/yoomoney-webhook";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {signedNotice,incomingPayment,transferFields,salesReady,orderInput,sellerInfo,publicSellerInfo} from "../lib/yoomoney";

const id="a2898481-193f-4bb3-831f-82786a462752";
const key="fixture-not-a-credential";
const fields={operation_id:"441361714955017004",notification_type:"card-incoming",amount:"484.03",withdraw_amount:"499.00",
  currency:"643",codepro:"false",unaccepted:"false",label:"ca-"+id,datetime:"2026-12-13T23:15:00Z",sender:"",extra:"Я +!*'()~"};
test("YooMoney signs RFC3986 sorted values including empty and extra fields",()=>{
  const text="amount=484.03&codepro=false&currency=643&datetime=2026-12-13T23%3A15%3A00Z&extra=%D0%AF%20%2B%21%2A%27%28%29~&label=ca-"+id+
    "&notification_type=card-incoming&operation_id=441361714955017004&sender=&unaccepted=false&withdraw_amount=499.00";
  const sign=createHmac("sha256",key).update(text).digest("hex");
  const raw=new URLSearchParams({...fields,sign}).toString();
  const valid=signedNotice(raw,key)!;
  assert.equal(incomingPayment(valid)?.p_gross,49900);
  assert.equal(incomingPayment(valid)?.p_net,48403);
  assert.equal(signedNotice(raw,"wrong"),null);
  for(const s of [raw+"&sign="+sign,raw+"&%61mount=1",raw.replace("499.00","0.01"),raw.replace("ca-","xx-"),raw.replace("sign=","sha1_hash="),raw+"&foo=%ZZ"])
    assert.equal(signedNotice(s,key),null);
  for(const patch of [{currency:"840"},{amount:"0"},{withdraw_amount:"-1"},{withdraw_amount:"499.009"},{codepro:"true"},{unaccepted:"true"},
    {notification_type:"other"},{test_notification:"true"},{datetime:""},{label:"ca-malformed"},{operation_id:""}])
    assert.equal(incomingPayment({...fields,...patch} as Record<string,string>),null);
  assert.equal(incomingPayment({...fields,notification_type:"p2p-incoming"})?.p_method,"PC");
});
test("checkout only opens on production with approvals, receipt setup and merchant details",()=>{
  const env={VERCEL_ENV:"production",YOOMONEY_SALES:"live",YOOMONEY_LEGAL:"npd-approved",YOOMONEY_RECEIPTS:"my-tax",
    SELLER_NAME:"Test",SELLER_INN:"000000000184",SELLER_EMAIL:"test@example.org",APP_ORIGIN:"https://chess-ascension-two.vercel.app",
    YOOMONEY_WALLET:"410012345678901",YOOMONEY_NOTIFICATION_SECRET:key};
  assert.ok(salesReady(env));
  assert.equal(salesReady({...env,YOOMONEY_SIGNING_KEY:key}),false);
  assert.equal(salesReady({...env,YOOMONEY_NOTIFICATION_SECRET:key+" "}),false);
  for (const k of Object.keys(env))assert.equal(salesReady({...env,[k]:""}),false);
  assert.equal(salesReady({...env,VERCEL_ENV:"preview"}),false);
  const post=transferFields(id,"AC",49900,env.YOOMONEY_WALLET,env.APP_ORIGIN);
  assert.equal(post.sum,"499.00");assert.equal(post.label,fields.label);
  assert.equal(post["quickpay-form"],"button");
  assert.ok(!JSON.stringify(post).includes(key));
  const order={plan:"pro",method:"PC",price:49900,email:"buyer@example.org",attempt:id,terms:"2026-12-14"};
  assert.ok(orderInput.safeParse(order).success);
  assert.equal(orderInput.safeParse({...order,user_id:id}).success,false);
  assert.equal(orderInput.safeParse({...order,terms:""}).success,false);
});

test("published YooMoney notification vector with the public example key",()=>{
  const example="amount=98.00&codepro=false&currency=643&datetime=2013-12-26T08%3A28%3A34Z&label=ML23045&notification_type=p2p-incoming&operation_id=441361714955017004&sender=41000000000&sha1_hash=ac13833bd6ba9eff1fa9e4bed76f3d6ebb57f6c0&unaccepted=false&withdraw_amount=100.00&sign=a452af731650e2c5b39abcdc7c28dd27db7b3b654c2230ad2c386e64afb98605";
  assert.equal(signedNotice(example,"secret123")?.label,"ML23045");
});

test("draft seller details stay private until production approval, even with live sales flags",()=>{
  const draft={VERCEL_ENV:"production",SELLER_NAME:"Test Seller",SELLER_EMAIL:"fixture@example.org",
    SELLER_INN:"000000000184",YOOMONEY_SALES:"live"};
  assert.ok(sellerInfo(draft));
  assert.equal(publicSellerInfo(draft),null);
  const approved={...draft,YOOMONEY_LEGAL:"npd-approved"};
  assert.deepEqual(publicSellerInfo(approved),sellerInfo(draft));
  assert.equal(publicSellerInfo({...approved,VERCEL_ENV:"preview"}),null);
  assert.deepEqual(publicSellerInfo({...approved,YOOMONEY_SALES:"off"}),sellerInfo(draft));
  for(const inn of ["000000000000","000000000185","000000000194","123",""]) {
    assert.equal(publicSellerInfo({...approved,SELLER_INN:inn}),null);
  }
  assert.equal(publicSellerInfo({...approved,SELLER_EMAIL:"bad"}),null);
});

test("YooMoney HTTP delivery rejects bad input, acknowledges test traffic and retries lost outcomes",async()=>{
  let calls=0;
  let outcome="paid";
  const send=(raw:string,secret=key,type="application/x-www-form-urlencoded; charset=UTF-8")=>
    receiveTransfer(new Request("https://example.org/api/yoomoney/webhook",{
      method:"POST",body:raw,headers:{"Content-Type":type}
    }),secret,async payment=>{
      calls++;
      assert.equal(payment.p_order,id);
      if(outcome==="timeout")throw Error();
      return outcome;
    });
  const sign=(patch:Record<string,string>={})=>{
    const params=new URLSearchParams({...fields,extra:"",...patch});
    params.sort();
    params.set("sign",createHmac("sha256",key).update(params.toString()).digest("hex"));
    return params.toString();
  };
  const raw=sign();
  assert.equal((await send(raw,"")).status,503);
  assert.equal((await send(raw,key,"application/json")).status,415);
  assert.equal((await send("a".repeat(16385))).status,400);
  assert.equal((await send(raw,"different")).status,403);
  assert.equal((await send(raw.replace("499.00","0.01"))).status,403);
  assert.equal((await send(sign({test_notification:"true"}))).status,200);
  assert.equal((await send(sign({label:"other"}))).status,200);
  assert.equal((await send(sign({withdraw_amount:""}))).status,422);
  assert.equal((await send(sign({test_notification:"1"}))).status,422);
  assert.equal(calls,0);
  for(outcome of ["timeout","unrelated","unexpected","paid","duplicate","review"]){
    const res=await send(raw);
    assert.equal(res.status,calls<=3?503:200);
    assert.equal(res.headers.get("cache-control"),"private, no-store");
    assert.ok(!(await res.text()).includes(id));
  }
  assert.equal(calls,6);
});
