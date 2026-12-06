import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const [owner,buyer,other,admin] = [1,2,3,4].map(n=>"00000000-0000-0000-0000-00000000000"+n);
const migration = readdirSync("supabase/migrations").find(file=>file.endsWith("_manual_payments.sql"));

test("manual payments protect orders, verify unique bank operations and grant access once",async()=>{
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
    await db.exec("update payment_private.settings set phone='+70000000000'");
    const as = async (id:string) => {
      await db.exec("reset role; set role authenticated;");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    };
    const start = async (plan:string, preview=false) => (await db.query<{id:string}>(
      "select start_manual_payment($1,$2) id",[plan,preview]
    )).rows[0].id;
    const claim = async (id:string) => {
      await db.query("select submit_manual_payment($1,'Покупатель',now(),'пример')",[id]);
      return (await db.query<{time:string}>(
        "select submitted_at::text time from manual_payment_requests where id=$1",[id]
      )).rows[0].time;
    };
    const review = (id:string,time:string,reference:string,action="approve",note="") =>
      db.query("select review_manual_payment($1,$2,$3,$4,$5)",[id,action,reference,note,time]);

    await db.exec("set role anon");
    const publicInfo=(await db.query<{info:Record<string,unknown>}>("select manual_checkout_info() info")).rows[0].info;
    assert.equal(publicInfo.enabled,false);
    assert.equal(publicInfo.seller,null);
    assert.equal(publicInfo.phone,undefined);
    await assert.rejects(db.exec("select * from manual_payment_requests"));
    await assert.rejects(start("pro"));

    await as(buyer);
    await assert.rejects(start("pro"),/sales_paused/);
    await assert.rejects(start("pro",true),/owner_only/);
    await as(owner);
    const demo=await start("pro",true);
    const demoTime=await claim(demo);
    await review(demo,demoTime,"");
    assert.equal((await db.query("select * from entitlements")).rows.length,0);
    await assert.rejects(db.exec("select configure_manual_payments('','','','',true)"),/incomplete_settings/);
    await db.exec("select configure_manual_payments('Банк','Продавец Тест','000000000000','fixture@example.test',true)");

    await as(buyer);
    const first=await start("pro");
    assert.equal(await start("lifetime"),first,"repeat checkout keeps the original order and price");
    const submitted=await claim(first);
    await assert.rejects(review(first,submitted,"SBP-0001"),/owner_only/);
    await assert.rejects(db.exec("update manual_payment_requests set status='approved'"),/permission denied/);
    assert.equal((await db.query("select * from entitlements")).rows.length,0);

    await as(other);
    assert.equal((await db.query("select * from manual_payment_requests")).rows.length,0);
    await assert.rejects(db.query("select submit_manual_payment($1,'Другой',now(),'')",[first]),/order_unavailable/);
    await as(admin);
    await assert.rejects(review(first,submitted,"SBP-0001"),/owner_only/);
    await as(owner);
    await assert.rejects(review(first,"2025-01-01","SBP-0001"),/order_already_reviewed/);
    await db.exec("reset role; update public.plans set amount_minor=59900 where slug='pro'");
    await as(owner);
    await review(first,submitted,"SBP-0001");
    await review(first,submitted,"SBP-0001");

    await as(buyer);
    const {rows:[entitlement]}=await db.query<{valid:boolean; amount_minor:number}>(`
      select e.expires_at between now()+interval '29 days' and now()+interval '31 days' valid,
        p.amount_minor from entitlements e join payments p on p.id=e.payment_id
    `);
    assert.deepEqual(entitlement,{valid:true,amount_minor:49900});
    assert.equal((await db.query("select * from entitlements")).rows.length,1);

    await as(other);
    const second=await start("lifetime");
    const secondTime=await claim(second);
    await as(owner);
    await assert.rejects(review(second,secondTime,"sbp 0001"),/bank_reference_used/);
    await review(second,secondTime,"","details","Проверь время отправки");
    await as(other);
    const corrected=await claim(second);
    await as(owner);
    await review(second,corrected,"SBP-0002");
    await as(other);
    assert.equal((await db.query<{expires_at:unknown}>("select expires_at from entitlements")).rows[0].expires_at,null);
    await assert.rejects(start("pro"),/access_already_active/);
  } finally { await db.close(); }
});
