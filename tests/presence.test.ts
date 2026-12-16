import test from "node:test";
import assert from "node:assert/strict";
import {presenceKey, visibleCount} from "../lib/presence";

test("visible tabs share one key and an idle visitor gets a fresh one",()=>{
  const values = new Map<string,string>();
  const storage = {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,v:string)=>values.set(key,v)};
  const first = presenceKey(storage,0);
  assert.equal(presenceKey(storage,600_000),first);
  assert.equal(presenceKey(storage,1_200_000),first);
  assert.notEqual(presenceKey(storage,2_100_000),first);
});

test("presence is counted per browser only after its own join is confirmed",()=>{
  const me=crypto.randomUUID(), other=crypto.randomUUID();
  assert.equal(visibleCount({},me),null);
  assert.equal(visibleCount({[other]:[{}]},me),null);
  assert.equal(visibleCount({[me]:[{},{}],[other]:[{}]},me),2);
  assert.equal(visibleCount({[me]:[{}],[other]:[],unexpected:[{}]},me),1);
});
