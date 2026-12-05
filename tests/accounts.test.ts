import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { accountAddress, accountLogin, recoveryCode, validAccountPassword } from "../supabase/functions/chess-accounts/rules";

test("account logins normalize consistently and use a reserved internal domain", () => {
  assert.equal(accountLogin(" Ayno-GM "), "ayno-gm");
  assert.equal(accountAddress("ayno-gm"), "ayno-gm@account.chess-ascension.invalid");
  assert.equal(accountLogin("person@example.test"), null);
  assert.equal(accountLogin("_x"), null);
  assert.equal(accountLogin("шахматы"), null);
});

test("passwords and recovery codes are validated before calling the auth provider", () => {
  assert.equal(validAccountPassword("x".repeat(12)), true);
  assert.equal(validAccountPassword("x".repeat(11)), false);
  assert.equal(validAccountPassword("я".repeat(37)), false);
  assert.equal(recoveryCode("89AB-CDEF-0123-4567-89ab-cdef-0123-4567"), "89abcdef0123456789abcdef01234567");
  assert.equal(recoveryCode("bad-code"), null);
});

test("the account registry uses the metadata finalized by Supabase Auth at commit", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create table auth.users (id uuid primary key, email text, raw_app_meta_data jsonb default '{}');
    `);
    const migrations = "supabase/migrations";
    for (const name of readdirSync(migrations).sort().filter(name => /_(chess_accounts|defer_account_setup)\.sql$/.test(name))) {
      await db.exec(readFileSync(migrations + "/" + name, "utf8"));
    }

    await db.exec(`
      begin;
      insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000001','student@account.chess-ascension.invalid');
      update auth.users set raw_app_meta_data = jsonb_build_object('chess_login','student','chess_recovery_hash',repeat('a',64))
      where id = '00000000-0000-0000-0000-000000000001';
      commit;
    `);
    const account = await db.query("select login from public.chess_login_recovery");
    assert.deepEqual(account.rows, [{ login: "student" }]);
    const meta = await db.query("select raw_app_meta_data from auth.users");
    assert.deepEqual(meta.rows, [{ raw_app_meta_data: { chess_login: "student" } }]);
    await assert.rejects(
      db.exec("insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000002','outsider@account.chess-ascension.invalid')"),
      /Login accounts must be created by the account service/,
    );
  } finally { await db.close(); }
});
