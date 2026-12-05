import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { packCourse, unpackCourse } from "../scripts/course-content.mjs";

const key = randomBytes(32).toString("hex");
const modules = { "02.json": '[{"title":"Урок"}]', "30.json": '[{"title":"Аттестация"}]' };

test("the premium package round-trips the original modules with a fresh nonce", () => {
  const first = packCourse(modules, key);
  const second = packCourse(modules, key);
  assert.notDeepEqual(first, second);
  assert.deepEqual(unpackCourse(first, key), modules);
  assert.deepEqual(unpackCourse(second, key), modules);
});

test("the premium package rejects a wrong key, tampering, and writes outside the paid modules", () => {
  const packageBytes = packCourse(modules, key);
  assert.throws(() => unpackCourse(packageBytes, randomBytes(32).toString("hex")), /Could not verify/);
  const altered = Buffer.from(packageBytes);
  altered[altered.length - 1] ^= 1;
  assert.throws(() => unpackCourse(altered, key), /Could not verify/);
  assert.throws(() => packCourse({ "01.json": modules["02.json"] }, key), /Invalid premium module/);
  assert.throws(() => packCourse({ "../secret.json": modules["02.json"] }, key), /Invalid premium module/);
});
