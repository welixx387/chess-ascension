import {test} from "node:test";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
const users=["00000000-0000-0000-0000-000000000001","00000000-0000-0000-0000-000000000002"];
const order="00000000-0000-0000-0000-000000000004";
test("migrations enforce ownership, aggregate attempts, payment idempotency and refunds",async()=>{
 const db=new PGlite();
 try{
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated;");
  for(const file of ["202612040001_initial.sql","202612040002_admin.sql"])await db.exec(readFileSync("supabase/migrations/"+file,"utf8"));
  for(const u of users)await db.query("insert into auth.users values($1)",[u]);
  await db.query("select public.record_lesson($1,'01-01',90,10,9)",[users[0]]);
  await db.query("select public.record_lesson($1,'01-01',60,10,6)",[users[0]]);
  assert.equal((await db.query<{best_score:number}>("select best_score from lesson_progress")).rows[0].best_score,90);
  await db.exec("set role authenticated;");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[users[1]]);
  assert.equal((await db.query("select * from lesson_progress")).rows.length,0);
  await assert.rejects(db.query("select public.record_lesson($1,'01-01',100,10,10)",[users[1]]));
  await db.exec("reset role;");
  assert.equal((await db.query<{ok:boolean}>("select claim_puzzle($1,'abcde',1) ok",[users[0]])).rows[0].ok,true);
  assert.equal((await db.query<{ok:boolean}>("select claim_puzzle($1,'efghi',1) ok",[users[0]])).rows[0].ok,false);
  assert.equal((await db.query<{ok:boolean}>("select record_puzzle($1,'abcde',800,array['fork'],true,15) ok",[users[0]])).rows[0].ok,true);
  assert.equal((await db.query<{ok:boolean}>("select record_puzzle($1,'abcde',800,array['fork'],true,15) ok",[users[0]])).rows[0].ok,false);
  await db.query("insert into payments(id,user_id,plan,amount_minor,provider_id,provider_test,status) values($1,$2,'pro',49900,'remote',true,'pending')",[order,users[0]]);
  const payment=(amount:number)=>db.query<{ok:boolean}>("select update_payment($1,'remote',$2,true,'succeeded') ok",[order,amount]);
  assert.equal((await payment(1)).rows[0].ok,false);
  await db.exec("set app.checkout_test_access = 'enabled';");
  assert.equal((await payment(49900)).rows[0].ok,true);
  assert.equal((await payment(49900)).rows[0].ok,true);
  assert.equal((await db.query("select * from entitlements")).rows.length,1);
  assert.equal((await db.query<{ok:boolean}>("select refund_payment($1,'refund',49900) ok",[order])).rows[0].ok,true);
  assert.equal((await db.query("select * from entitlements where revoked_at is null")).rows.length,0);
  await assert.rejects(db.query("select admin_price($1,'pro',12300,true)",[users[1]]));
  await db.query("update profiles set role='admin' where user_id=$1",[users[0]]);
  await db.query("select admin_price($1,'pro',12300,true)",[users[0]]);
  assert.equal((await db.query<{amount_minor:number}>("select amount_minor from plans where slug='pro'")).rows[0].amount_minor,12300);
 }finally{await db.close();}
});
