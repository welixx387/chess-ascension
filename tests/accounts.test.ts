import assert from "node:assert/strict";
import { test } from "node:test";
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
