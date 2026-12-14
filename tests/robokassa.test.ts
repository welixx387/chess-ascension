import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,randomBytes,randomUUID} from "node:crypto";
import {rkFields,rkInput,rkOrder,rkReady,rkResult,rkNotifications,sandboxFields,sandboxReady,sandboxResult} from "../lib/robokassa";
const p1=randomBytes(24).toString("hex"),p2=randomBytes(24).toString("hex");
const id=randomUUID();
const hash=(s:string)=>createHash("sha256").update(s).digest("hex").toUpperCase();
const config={ROBOKASSA_LOGIN:"demo",ROBOKASSA_PASSWORD_1:p1,ROBOKASSA_PASSWORD_2:p2,
  VERCEL_ENV:"production",YOOMONEY_LEGAL:"npd-approved",ROBOKASSA_RECEIPTS:"smz-active",
  ROBOKASSA_NOTIFICATIONS:"live",ROBOKASSA_SALES:"live",APP_ORIGIN:"https://chess-ascension-two.vercel.app",
  SELLER_NAME:"Fixture",SELLER_INN:"000000000184",SELLER_EMAIL:"fixture@example.org"};

test("Robokassa requires receipt approval, separate credentials, production and a single checkout",()=>{
  assert.equal(rkReady(config),true);
  for(const name of Object.keys(config))assert.equal(rkReady({...config,[name]:""}),false,name);
  assert.equal(rkReady({...config,VERCEL_ENV:"preview"}),false);
  assert.equal(rkReady({...config,ROBOKASSA_PASSWORD_1:p2}),false);
  assert.equal(rkReady({...config,YOOMONEY_SALES:"live"}),false);
  assert.equal(rkNotifications({...config,ROBOKASSA_SALES:"off"}),true);
  assert.equal(rkNotifications({...config,ROBOKASSA_TEST_PASSWORD_2:p2}),false);
  const input={plan:"pro",method:"RK",price:49900,email:"buyer@example.org",attempt:id,terms:"2026-12-14"};
  assert.ok(rkInput.safeParse(input).success);
  for(const patch of [{method:"AC"},{status:"paid"},{user_id:id},{invoice:"1"},{amount:100},{terms:"old"}])
    assert.equal(rkInput.safeParse({...input,...patch}).success,false);
});

test("signed, encoded single-item receipt carries the discounted RUB amount and full invoice precision",()=>{
  const invoice="9223372036854775807";
  const f=rkFields(rkOrder.parse({id,amount:44910,invoice}),"pro","buyer@example.org","demo",p1);
  assert.equal(f.OutSum,"449.10");
  assert.equal(f.InvId,invoice);
  assert.equal(f.Email,"buyer@example.org");
  assert.equal(f.SignatureValue.toUpperCase(),hash(["demo","449.10",invoice,f.Receipt,p1,"Shp_order="+id].join(":")));
  assert.deepEqual(JSON.parse(decodeURIComponent(f.Receipt)).items,[{name:"Chess Ascension PRO на 30 дней",
    quantity:1,sum:449.1,payment_method:"full_payment",payment_object:"service",tax:"none"}]);
  assert.ok(!JSON.stringify(f).includes(p1));
  assert.equal(rkOrder.safeParse({id,amount:100,invoice:"9223372036854775808"}).success,false);
});

function signed(sum="499.000000",inv="1000000001",order:string=id,key=p2){
  return new URLSearchParams({OutSum:sum,InvId:inv,Shp_order:order,
    SignatureValue:hash([sum,inv,key,"Shp_order="+order].join(":"))}).toString();
}
test("ResultURL verifies password 2, exact decimal format, order binding and unique parameters",()=>{
  const raw=signed();
  assert.deepEqual(rkResult(raw+"&Fee=123&EMail=other",p2),{p_order:id,p_operation:"1000000001",p_method:"RK",p_gross:49900,p_net:null,p_paid:null});
  assert.equal(rkResult(signed("449.10"),p2)?.p_gross,44910);
  for(const v of [signed("0.00"),signed("499.000001"),signed("1e2"),signed("499.00","0"),
    signed("499.00","1","invalid"),signed("499.00","1",id,p1),raw.replace(id,randomUUID()),raw.replace("499","498"),
    raw.replace("1000000001","2"),raw+"&IsTest=1",raw+"&shp_other=a",raw+"&SHp_order="+id,raw+"&invId=1",
    raw+"&Out%53um=1",raw+"&SignatureValue=x",raw+"&other=%xy"])assert.equal(rkResult(v,p2),null);
});

const demo={VERCEL_ENV:"production",APP_ORIGIN:config.APP_ORIGIN,ROBOKASSA_TEST_MODE:"sandbox",
  ROBOKASSA_TEST_LOGIN:"test-shop",ROBOKASSA_TEST_PASSWORD_1:randomBytes(24).toString("hex"),
  ROBOKASSA_TEST_PASSWORD_2:randomBytes(24).toString("hex")};
test("test checkout is owner-only and fails closed on mixed keys, live flags or wrong environment",()=>{
  assert.equal(sandboxReady(demo),true);
  assert.equal(sandboxFields(demo,false,49900),null);
  for(const name of Object.keys(demo))assert.equal(sandboxReady({...demo,[name]:""}),false);
  for(const name of ["ROBOKASSA_SALES","ROBOKASSA_NOTIFICATIONS","YOOMONEY_SALES","YOOMONEY_NOTIFICATIONS"])
    assert.equal(sandboxReady({...demo,[name]:"live"}),false);
  assert.equal(rkReady({...config,ROBOKASSA_TEST_MODE:"sandbox"}),false);
  for(const k of ["ROBOKASSA_PASSWORD_1","ROBOKASSA_PASSWORD_2"]){
    for(const secret of [demo.ROBOKASSA_TEST_PASSWORD_1,demo.ROBOKASSA_TEST_PASSWORD_2]){
      assert.equal(sandboxReady({...demo,[k]:secret}),false);
      assert.equal(rkReady({...config,[k]:secret,ROBOKASSA_TEST_PASSWORD_1:demo.ROBOKASSA_TEST_PASSWORD_1,
        ROBOKASSA_TEST_PASSWORD_2:demo.ROBOKASSA_TEST_PASSWORD_2}),false);
    }
  }
});
test("isolated test result binds the exact amount, invoice, shop and one-hour window",()=>{
  const now=1800000000000;
  const f=sandboxFields(demo,true,49900,now)!;
  assert.equal(f.IsTest,"1");assert.ok(!("Email" in f));
  assert.equal(f.SignatureValue.toUpperCase(),hash([demo.ROBOKASSA_TEST_LOGIN,"499.00",f.InvId,f.Receipt,
    demo.ROBOKASSA_TEST_PASSWORD_1,"Shp_order="+f.Shp_order].join(":")));
  const result=(sum="499.00",inv=f.InvId,key=demo.ROBOKASSA_TEST_PASSWORD_2)=>signed(sum,inv,f.Shp_order,key);
  const raw=result();
  for(const notice of [raw,raw+"&IsTest=1",result("499.000000")]){
    assert.equal(sandboxResult(notice,demo,now),f.InvId);
    assert.equal(sandboxResult(notice,demo,now+3601000),null);
    assert.equal(sandboxResult(notice,demo,now-1000),null);
    assert.equal(rkResult(notice,demo.ROBOKASSA_TEST_PASSWORD_2),null);
  }
  for(const notice of [result("1.00"),result("499.00","123"),result("499.00",f.InvId,p2),
    result("499.00",f.InvId,demo.ROBOKASSA_TEST_PASSWORD_1),raw+"&IsTest=0",raw+"&IsTest=1&isTest=1",
    signed("499.00",f.InvId,id,demo.ROBOKASSA_TEST_PASSWORD_2)])assert.equal(sandboxResult(notice,demo,now),null);
  assert.equal(sandboxResult(raw,{...demo,ROBOKASSA_TEST_LOGIN:"other"},now),null);
  assert.equal(sandboxResult(raw,{...demo,ROBOKASSA_TEST_MODE:"off"},now),null);
});
