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
    await db.exec(readFileSync("supabase/migrations/20261213212530_wallet_checkout.sql","utf8"));
    const as=async (id:string)=>{
      await db.exec("reset role;set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    };
    const service=()=>db.exec("reset role;set role service_role");
    const start=async (attempt:string,plan="pro",cost=49900,method="AC",promo:string|null=null)=>
      (await db.query<{o:{id?:string;amount:number}}>("select start_wallet_payment($1,$2,$3,'buyer@example.org',$4,$5,'2026-12-14',$6) o",
        [buyer,plan,method,cost,attempt,promo])).rows[0].o;
    const settle=async (order:string,op:string,amount=49900,method="AC")=>
      (await db.query<{s:string}>("select settle_wallet_payment($1,$2,$3,$4,$5,now()) s",[order,op,method,amount,amount-300])).rows[0].s;
    const stats=async ()=>(await db.query<{s:{stats:{sales:number;revenue:number;receipts:number};transactions:{email:string|null}[];review:unknown[]}}>("select wallet_sales(0) s")).rows[0].s;
    const url="https://lknpd.nalog.ru/api/v1/receipt/123456789012/abc/print";
    const receipt=async (id:string,link=url)=>(await db.query<{s:boolean}>("select wallet_receipt($1,$2) s",[id,link])).rows[0].s;
    await db.exec("insert into public.promo_codes(code,percent_off) values('DEMO',10)");
    await db.exec("update public.plans set active=false");
    await service();
    assert.equal((await start(owner)).id,undefined);
    await db.exec("update public.plans set active=true");
    assert.equal((await start(owner,"pro",100)).id,undefined);
    const first=(await start(owner)).id!;
    assert.ok(first);assert.equal((await start(owner)).id,first);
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
    assert.equal(await settle(first,"3"),"paid");
    assert.equal(await settle(first,"3"),"duplicate");
    assert.equal(await settle(first,"4"),"review");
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
    await as(admin);
    const report=await stats();
    assert.equal(report.stats.sales,3);assert.equal(report.stats.revenue,393810);
    assert.equal(report.review.length,3);assert.equal(report.transactions[0].email,null);
    await assert.rejects(receipt(first),/forbidden/);
    await as(owner);
    assert.equal((await stats()).transactions[0].email,"buyer@example.org");
    assert.equal(await receipt(first,"https://example.org/"),false);
    assert.equal(await receipt(first),true);assert.equal(await receipt(first),false);
    assert.equal((await stats()).stats.receipts,2);
    await as(buyer);
    assert.equal((await db.query<{receipt_url:string}>("select receipt_url from public.payments where id=$1",[first])).rows[0].receipt_url,url);
  } finally {await db.close();}
});
