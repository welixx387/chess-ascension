import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const [owner,buyer,other,admin] = [1,2,3,4].map(n=>"00000000-0000-0000-0000-00000000000"+n);
const migration = readdirSync("supabase/migrations").find(file=>file.endsWith("_manual_payments.sql"));

test("Robokassa settlement binds invoice, amount and actor, keeps automatic receipts separate and preserves access",async()=>{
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
    // Windows SQL Editor may preserve CRLF inside dollar-quoted function bodies.
    await db.exec(readFileSync("supabase/migrations/20261213223500_wallet_net.sql","utf8").replace(/\r?\n/g,"\r\n"));
    await db.exec(readFileSync("supabase/migrations/20261213224000_wallet_probe.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261214120000_robokassa.sql","utf8"));
    await db.exec("insert into public.promo_codes(code,percent_off) values('DEMO',10)");
    await db.exec("set role service_role");
    const start=async (attempt:string,price=49900)=>(await db.query<{o:{id:string;invoice:string;amount:number}}>(
      "select start_wallet_payment($1,'pro','RK','buyer@example.org',$2,$3,'2026-12-14','DEMO') o",
      [buyer,price,attempt])).rows[0].o;
    const settle=async (id:string,inv:string,n=44910)=>(await db.query<{s:string}>(
      "select settle_wallet_payment($1,$2,'RK',$3,null,null) s",[id,inv,n])).rows[0].s;
    const count=async()=> (await db.query("select * from entitlements where user_id=$1",[buyer])).rows.length;
    assert.deepEqual(await start(owner,100),{});
    const a=await start(owner), b=await start(admin);
    assert.ok(a.id&&a.invoice);assert.equal(a.amount,44910);
    assert.deepEqual(await start(owner),a);
    assert.notEqual(a.invoice,b.invoice);
    assert.equal(await settle(a.id,b.invoice),"unrelated");
    assert.equal((await db.query<{s:string}>("select settle_wallet_payment($1,$2,'AC',44910,43563,now()) s",[a.id,a.invoice])).rows[0].s,"unrelated");
    assert.equal(await settle(b.id,b.invoice,100),"review");
    assert.equal(await settle(b.id,b.invoice),"review");
    assert.equal(await count(),0);
    assert.equal(await settle(a.id,a.invoice),"paid");
    assert.equal(await settle(a.id,a.invoice),"duplicate");
    assert.equal(await settle(a.id,a.invoice,100),"review");
    assert.equal(await count(),1);
    const c=await start(other);
    assert.equal(await settle(c.id,c.invoice),"paid");
    assert.equal(await count(),2);
    assert.deepEqual((await db.query("select round(extract(epoch from (expires_at-now()))/86400)::int days from entitlements order by expires_at")).rows,[{days:30},{days:60}]);
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
    assert.equal((await db.query("select * from payments")).rows.length,0);
    await assert.rejects(start(other),/permission denied/);
    await assert.rejects(settle(a.id,a.invoice),/permission denied/);
    await assert.rejects(db.exec("select invoice from payment_private.wallet_orders"),/permission denied/);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
    const report=(await db.query<{s:{stats:{sales:number;receipts:number;revenue:number;received:number|null};transactions:{email:string|null}[]}}>("select wallet_sales(0) s")).rows[0].s;
    assert.equal(report.stats.receipts,0);assert.equal(report.stats.sales,2);
    assert.equal(report.stats.received,null);assert.equal(report.stats.revenue,89820);
    assert.ok(report.transactions.every(p=>p.email===null));
    assert.equal((await db.query<{s:boolean}>("select wallet_receipt($1,'https://lknpd.nalog.ru/api/v1/receipt/123456789012/abc/print') s",[a.id])).rows[0].s,false);
    await db.exec("reset role");
    await assert.rejects(db.exec(readFileSync("supabase/rollback/robokassa.sql","utf8")),/Keep the ledger/);
    await db.exec("rollback");
    assert.equal(await count(),2);
  } finally {await db.close();}
});
