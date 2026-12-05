import assert from "node:assert/strict";
import { test } from "node:test";
import { authRequest, emailToken, PASSWORD_MIN } from "../lib/auth-flow";

const email = " Student@Example.test ";

test("account requests validate the fields required by each action", () => {
  assert.deepEqual(authRequest.parse({ action: "signin", email, password: "old" }), {
    action: "signin", email: "student@example.test", password: "old",
  });
  assert.equal(authRequest.safeParse({ action: "signup", email, password: "x".repeat(PASSWORD_MIN - 1) }).success, false);
  assert.equal(authRequest.safeParse({ action: "signup", email, password: "x".repeat(PASSWORD_MIN) }).success, true);
  assert.equal(authRequest.safeParse({ action: "resend", email }).success, true);
  assert.equal(authRequest.safeParse({ action: "reset", email: "invalid" }).success, false);
  assert.equal(authRequest.safeParse({ action: "password" }).success, false);
  assert.deepEqual(authRequest.parse({ action: "signout" }), { action: "signout" });
});

test("the email callback accepts only confirmation and recovery tokens", () => {
  const hash = "pkce_" + "a".repeat(43);
  assert.deepEqual(emailToken(hash, "email"), { token_hash: hash, type: "email" });
  assert.deepEqual(emailToken(hash, "recovery"), { token_hash: hash, type: "recovery" });
  assert.equal(emailToken(hash, "invite"), null);
  assert.equal(emailToken([hash], "email"), null);
  assert.equal(emailToken(hash + "&type=invite", "email"), null);
});
