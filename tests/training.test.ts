import test from "node:test";
import assert from "node:assert/strict";
import {activityWeek, duration, recommendations, trainingLink, trainingOptions} from "../lib/training";

test("training links round ratings, retain supported topics and ignore invalid filters", () => {
  assert.equal(trainingLink("fork", 1573), "/training?rating=1600&tag=fork");
  assert.equal(trainingLink("bad", 3100), "/training?rating=2600");
  assert.deepEqual(trainingOptions({tag:"constructor",rating:["800"],daily:"0"}),{tag:"",rating:1200,daily:false});
  assert.deepEqual(trainingOptions({tag:"pin",rating:"1400",daily:"1"}),{tag:"pin",rating:1400,daily:true});
});

test("recommendations distinguish weaknesses from mastered and due motifs", () => {
  const skill = {attempts:4,successes:4,due_at:"2026-03-01T10:00:00Z",motif:"pin"};
  const now=Date.parse("2026-03-02T00:00:00Z");
  assert.equal(recommendations([skill],now).weak,undefined);
  const result=recommendations([skill,{...skill,motif:"fork",successes:1},
    {...skill,motif:"mateIn1",attempts:1,successes:0},
    {...skill,motif:"other",successes:0},{...skill,motif:"skewer",due_at:"2026-03-03"}],now);
  assert.equal(result.weak?.motif,"fork");
  assert.deepEqual(result.review,[skill]);
});

test("week ends today in Moscow and includes empty days and year changes", () => {
  const days=activityWeek([
    {created_at:"2026-12-25T18:00:00Z",solved:true},
    {created_at:"2026-12-31T20:59:59Z",solved:true},
    {created_at:"2026-12-31T21:00:00Z",solved:false}
  ],Date.parse("2026-12-31T21:15:00Z"));
  assert.equal(days.length,7);
  assert.equal(days[0].day,"2026-12-26");
  assert.equal(days[6].day,"2027-01-01");
  assert.deepEqual(days.map(d=>d.count),[0,0,0,0,0,1,1]);
  assert.equal(days[5].solved,1);
  assert.equal(days[6].solved,0);
  assert.deepEqual([15,80,3780].map(duration),["15 с","1 мин","1 ч 3 мин"]);
});
