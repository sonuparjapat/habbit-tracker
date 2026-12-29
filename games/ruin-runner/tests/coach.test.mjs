// The coached first run, played the way GameScreen runs it. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAST_TEXT, lessonsFor } from '../src/coach.ts';
import { levelFor, newRun, step } from '../src/engine/run.ts';
import { addToMissions, missionPay, missionsOf, noStats } from '../src/missions.ts';

test('the coach stops before each new move, waits, and the player finishes without a hit', () => {
  const lv = levelFor(1);
  const lessons = lessonsFor(lv);
  const r = newRun(lv, 99);
  let i = 0, stops = 0;
  while (!r.won && r.t < 60) {
    const ls = lessons[i];
    if (ls && r.z >= lv.script[ls.step].z) {
      if (ls.wait) stops++;
      r.q.push(lv.script[ls.step].m); // the player does what the arrow shows
      i++;
    }
    step(r);
  }
  assert.equal(stops, 4);
  assert.equal(i, lessons.length);
  assert.equal(r.hits, 0);
  assert.ok(r.won);
});
test('every lesson has words for each kind of control', () => {
  for (const l of lessonsFor(levelFor(1))) for (const m of ['swipe', 'tap', 'buttons']) assert.ok(l.text(m).length > 8);
  assert.ok(LAST_TEXT);
});
test('missions: three different goals, they grow, pay once, and progress carries over', () => {
  for (let s = 0; s < 60; s++) {
    const m = missionsOf(s);
    assert.equal(new Set(m.map((x) => x.key)).size, 3);
    assert.ok(m.every((x) => x.goal > 0 && x.text.includes(String(x.goal))));
    assert.ok(missionPay(s + 1) >= missionPay(s));
  }
  let st = { set: 0, prog: [0, 0, 0], paid: 0 };
  const a = addToMissions(0, st.prog, { ...noStats(), [missionsOf(0)[0].key]: 5 });
  assert.equal(a.prog[0], 5);
  assert.equal(a.paid, 0);
  const all = Object.fromEntries(missionsOf(0).map((m) => [m.key, m.goal]));
  const b = addToMissions(0, a.prog, { ...noStats(), ...all });
  assert.deepEqual(b, { set: 1, prog: [0, 0, 0], paid: missionPay(0) });
});
