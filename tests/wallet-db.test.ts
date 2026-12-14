import {createHmac} from "node:crypto";
import {transferFields} from "../lib/yoomoney";
import {receiveTransfer} from "../lib/yoomoney-webhook";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const [owner,buyer,other,admin] = [1,2,3,4].map(n=>"00000000-0000-0000-0000-00000000000"+n);
const migration = readdirSync("supabase/migrations").find(file=>file.endsWith("_manual_payments.sql"));

test("wallet orders, roles, replay, renewals, sales, receipts and lifetime priority",async()=>{
  const db=new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      create function auth.jwt() returns jsonb language sql stable as $$
        select '{"app_metadata":{"chess_login":"fixture"}}'::jsonb
      $$;
      grant usage on schema auth to authenticated;
    `);
    for(const file of ["202612040001_initial.sql","202612040002_admin.sql","20261205215143_site_owner_access.sql",migration]) {
      await db.exec(readFileSync("supabase/migrations/"+file,"utf8"));
    }
    for(const id of [owner,buyer,other,admin]) await db.query("insert into auth.users values($1)",[id]);
    await db.query("update profiles set role='owner' where user_id=$1",[owner]);
    await db.query("update profiles set role='admin' where user_id=$1",[admin]);
    await db.exec(readFileSync("supabase/migrations/20261207184650_free_service.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261213212530_wallet_checkout.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261213223500_wallet_net.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261213224000_wallet_probe.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261214120000_robokassa.sql","utf8"));
    await db.exec(readFileSync("supabase/rollback/robokassa.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261214120000_robokassa.sql","utf8"));
    await db.exec("set role service_role");
    assert.equal((await db.query<{kind:string}>("select jsonb_typeof(manual_checkout_info()->\u0027plans\u0027) as kind")).rows[0].kind,"array");
    await db.exec("reset role");
    const as=async (id:string)=>{
      await db.exec("reset role;set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    };
    const service=()=>db.exec("reset role;set role service_role");
    const start=async (attempt:string,plan="pro",cost=49900,method="AC",promo:string|null=null)=>
      (await db.query<{o:{id?:string;amount:number}}>("select start_wallet_payment($1,$2,$3,'buyer@example.org',$4,$5,'2026-12-14',$6) o",
        [buyer,plan,method,cost,attempt,promo])).rows[0].o;
    const settle=async (order:string,op:string,amount=49900,method="AC")=>
      (await db.query<{s:string}>("select settle_wallet_payment($1,$2,$3,$4,$5,now()) s",[order,op,method,amount,method==="AC"?Math.round(amount*0.97):Math.round(amount/1.01)])).rows[0].s;
    const stats=async ()=>(await db.query<{s:{stats:{sales:number;revenue:number;receipts:number};transactions:{email:string|null;amount_minor:number;credited_minor:number}[];review:unknown[]}}>("select wallet_sales(0) s")).rows[0].s;
    const url="https://lknpd.nalog.ru/api/v1/receipt/123456789012/abc/print";
    const receipt=async (id:string,link=url)=>(await db.query<{s:boolean}>("select wallet_receipt($1,$2) s",[id,link])).rows[0].s;
    await db.exec("insert into public.promo_codes(code,percent_off) values('DEMO',10)");
    await db.exec("update public.plans set active=false");
    await service();
    assert.equal((await start(owner)).id,undefined);
    const release=()=>db.exec(readFileSync("supabase/operations/open_wallet_plans.sql","utf8"));
    const pause=()=>db.exec(readFileSync("supabase/operations/pause_wallet_plans.sql","utf8"));
    await db.exec("reset role");
    await assert.rejects(db.exec("update public.plans set active=true"),/paid_plans_closed/);
    await db.exec("update public.plans set amount_minor=50000 where slug='pro'");
    await assert.rejects(release(),/Unexpected catalog/);
    await db.exec("rollback");
    await db.exec("update public.plans set amount_minor=49900 where slug='pro'");
    await release();
    await service();
    assert.equal((await start(owner,"pro",100)).id,undefined);
    const first=(await start(owner)).id!;
    assert.ok(first);assert.equal((await start(owner)).id,first);
    const pendingReceipts=async()=>{
      await as(owner);
      const {stats:summary,transactions}=await stats();
      const pending=transactions.filter(p=>p.email!==null);
      assert.equal(summary.receipts,pending.length);
      await service();
      return pending.map(({amount_minor,credited_minor})=>({amount_minor,credited_minor}))
        .sort((a,b)=>a.amount_minor-b.amount_minor);
    };
    assert.deepEqual(await pendingReceipts(),[]);
    await as(owner);
    assert.equal(await receipt(first),false);
    await as(buyer);
    await assert.rejects(start(other),/permission denied/);
    await assert.rejects(settle(first,"1"),/permission denied/);
    await assert.rejects(stats(),/forbidden/);
    await assert.rejects(db.exec("update public.payments set status='succeeded'"),/permission denied/);
    await assert.rejects(db.exec("insert into public.entitlements(user_id,plan) values(auth.uid(),'lifetime')"),/permission denied/);
    await as(other);
    assert.equal((await db.exec("select * from public.payments"))[0].rows.length,0);
    await service();
    assert.equal(await settle(first,"1",49900,"PC"),"review");
    assert.equal(await settle(first,"2",1000),"review");
    assert.equal((await db.exec("select * from entitlements"))[0].rows.length,0);
    assert.equal((await db.query<{s:string}>("select settle_wallet_payment($1,'fee','AC',49900,1,now()) s",[first])).rows[0].s,"review");
    assert.equal((await db.query<{s:string}>("select settle_wallet_payment($1,'old','AC',49900,48403,now()-interval '1 hour') s",[first])).rows[0].s,"review");
    assert.equal((await db.exec("select * from entitlements"))[0].rows.length,0);
    assert.deepEqual(await pendingReceipts(),[]);
    assert.equal(await settle(first,"3"),"paid");
    assert.equal(await settle(first,"3"),"duplicate");
    assert.equal(await settle(first,"4"),"review");
    assert.deepEqual(await pendingReceipts(),[{amount_minor:49900,credited_minor:48403}]);
    assert.equal((await start(owner)).id,undefined);
    const second=await start(other,"pro",49900,"PC","DEMO");
    assert.equal(second.amount,44910);
    assert.equal(await settle(second.id!,"3",44910,"PC"),"duplicate");
    assert.equal(await settle(second.id!,"5",44910,"PC"),"paid");
    const dates=(await db.query<{days:number}>("select round(extract(epoch from (expires_at-now()))/86400)::int days from entitlements order by expires_at")).rows;
    assert.deepEqual(dates.map(x=>x.days),[30,60]);
    const permanent=await start(admin,"lifetime",299000);
    assert.equal(await settle(permanent.id!,"6",299000),"paid");
    assert.equal((await start(buyer)).id,undefined);
    assert.equal((await db.query("select * from entitlements where plan='lifetime' and expires_at is null")).rows.length,1);
    await db.query("insert into public.payments(user_id,plan,amount_minor,status,provider_test) values($1,'pro',900,'succeeded',true)",[buyer]);
    assert.deepEqual((await pendingReceipts()).map(p=>p.amount_minor),[44910,49900,299000]);
    await as(admin);
    const report=await stats();
    assert.equal(report.stats.sales,3);assert.equal(report.stats.revenue,393810);
    assert.equal(report.review.length,5);assert.equal(report.transactions[0].email,null);
    await assert.rejects(receipt(first),/forbidden/);
    await as(owner);
    assert.equal((await stats()).transactions[0].email,"buyer@example.org");
    assert.equal(await receipt(first,"https://example.org/"),false);
    assert.equal(await receipt(first),true);assert.equal(await receipt(first),false);
    assert.equal((await stats()).stats.receipts,2);
    await assert.rejects(receipt(second.id!),/unique constraint/);
    await service();
    assert.equal(await settle(first,"3"),"duplicate");
    assert.deepEqual((await pendingReceipts()).map(p=>p.amount_minor),[44910,299000]);
    await as(buyer);
    assert.equal((await db.query<{receipt_url:string}>("select receipt_url from public.payments where id=$1",[first])).rows[0].receipt_url,url);
    await service();
    const actor=other;
    const fresh=async()=> (await db.query<{id:string}>(
      "select start_wallet_payment($1,'pro','AC','test@example.org',49900,gen_random_uuid(),'2026-12-14',null)->>'id' id",[actor])).rows[0].id;
    const active=async()=> (await db.query(
      "select plan from entitlements where user_id=$1 and revoked_at is null and (expires_at is null or expires_at>now())",[actor])).rows.length;
    const abandoned=await fresh();
    assert.ok(abandoned);
    assert.equal(await active(),0);
    await db.query("update payments set status='canceled' where id=$1",[abandoned]);
    assert.equal(await settle(abandoned,"canceled"),"review");
    assert.equal(await active(),0);
    await as(owner);
    assert.equal(await receipt(abandoned),false);
    await service();
    const paid=await fresh();
    assert.equal(await settle(paid,"pro"),"paid");
    assert.equal(await active(),1);
    await db.query("update entitlements set expires_at=now()-interval '1 second' where payment_id=$1",[paid]);
    assert.equal(await active(),0);
    assert.equal(await settle(paid,"pro"),"duplicate");
    assert.equal(await active(),0);
    // Real form fields, signed HTTP body and actual SQL in an isolated database.
    // Simulate a lost response after commit. A retry must not add another month.
    const restart=await fresh();
    const form=transferFields(restart,"AC",49900,"410012345678901","https://example.org");
    const secret="public-fake-test-value";
    const timestamp=new Date().toISOString();
    const deliver=async (op:string,sum:string,net:string,drop=false)=>{
      const params=new URLSearchParams({label:form.label,notification_type:"card-incoming",operation_id:op,
        currency:"643",codepro:"false",unaccepted:"false",sender:"",datetime:timestamp,withdraw_amount:sum,amount:net});
      params.sort();
      params.set("sign",createHmac("sha256",secret).update(params.toString()).digest("hex"));
      const req=new Request("https://example.org/api/yoomoney/webhook",{method:"POST",body:params});
      const response=await receiveTransfer(req,secret,async n=>{
        const row=await db.query<{s:string}>("select settle_wallet_payment($1,$2,$3,$4,$5,$6) s",
          [n.p_order,n.p_operation,n.p_method,n.p_gross,n.p_net,n.p_paid]);
        if(drop)throw Error("Lost response");
        return row.rows[0].s;
      });
      return response.status;
    };
    assert.equal(await deliver("underpaid","1.00","0.97"),200);
    assert.equal(await active(),0);
    await db.exec("reset role");
    await pause();
    await pause();
    await service();
    assert.equal(await fresh(),null);
    assert.equal(await deliver("restart",form.sum,"484.03",true),503);
    assert.equal(await active(),1);
    assert.equal(await deliver("restart",form.sum,"484.03"),200);
    assert.equal(await active(),1);
    assert.equal((await db.query("select * from entitlements where payment_id=$1",[restart])).rows.length,1);
    await db.exec("reset role");
    await release();
    await service();
    assert.equal(await active(),1);
    assert.equal(await deliver("restart",form.sum,"484.03"),200);
    assert.equal(await active(),1);
    await db.exec("reset role;set role anon");
    await assert.rejects(start(other),/permission denied/);
    await assert.rejects(settle(paid,"anon"),/permission denied/);
    await assert.rejects(db.exec("select * from payment_private.wallet_orders"),/permission denied/);
  } finally {await db.close();}
});
