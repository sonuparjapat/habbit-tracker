/** My plan, habits and body numbers: every possible plan is checked against the published guidelines. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
const { canDo, isOneSided, stepSecs, WORKOUTS } = await import('../src/engine/workouts.ts');
const { moveOf } = await import('../src/trainer/library.ts');
const { shift } = await import('../src/engine/progress.ts');
function check(w, what) {
  for (const [i, s] of w.steps.entries()) {
    const m = moveOf(s.id), secs = stepSecs(s);
    assert.ok(secs >= 4 && secs <= 100, `${what}: ${s.id} lasts ${secs} s`);
    if (m.sides && s.reps) assert.equal(s.reps % 2, 0, `${what}: ${s.id} needs both sides`);
    if (isOneSided(m) && !s.other) assert.ok(w.steps[i + 1]?.other, `${what}: ${s.id} misses the other side`);
  }
}
const { amount, checkPlan, dayMinutes, GOALS, isEasyWeek, itemsOf, MAJOR, makePlan, myWorkout, SPREAD, thisWeek, weekOf, weekState } = await import('../src/engine/myplan.ts');
const { change, habitRate, habitStreak, note, testDue, trim } = await import('../src/engine/habits.ts');
test('every plan follows the WHO and ACSM guidelines', () => {
  let plans = 0; const least = {}, direct = {};
  for (const g of GOALS) for (const n of [2, 3, 4, 5, 6]) for (const min of [20, 30, 45, 60]) for (const tools of ['none', 'dumbbells', 'gym']) for (const level of [1, 2, 3]) for (const v of [0, 1, 2]) {
    const what = `${g.id} ${n} days ${min} min ${tools} level ${level} v${v}`, p = makePlan(g.id, SPREAD[n], min, tools, level, '2026-12-28', v);
    plans++;
    assert.equal(Object.keys(p.days).length, n, what);
    for (const [d, day] of Object.entries(p.days)) {
      const mins = dayMinutes(day, g.id, level);
      assert.ok(mins <= min + 2 && mins >= min * 0.55, `${what}: day ${d} ${day.name} takes ${mins} min`);
      assert.equal(new Set(day.items.map((x) => x.id)).size, day.items.length, `${what}: double exercise`);
      for (const x of day.items) assert.ok(canDo(moveOf(x.id), tools) && moveOf(x.id).level <= level && x.sets >= 1 && x.sets <= (day.kind === 'cardio' ? 5 : 4), `${what}: ${x.id} x${x.sets}`);
      for (const week of [1, 3, 4, 12]) check(myWorkout(p, Number(d), week, level), `${what} week ${week}`);
    }
    if (g.id === 'flex') continue;
    // main muscle only: two or more weekly days and enough sets for chest and back
    const main = {};
    for (const day of Object.values(p.days)) for (const x of day.items) {
      const m = moveOf(x.id).muscles[0]; main[m] = (main[m] ?? 0) + x.sets;
    }
    if (g.id === 'muscle' && n >= 4 && min >= 45) for (const m of ['chest', 'back']) direct[m] = Math.min(direct[m] ?? 99, main[m] ?? 0);
    for (const c of checkPlan(p)) {
      assert.ok(c.days >= 2, `${what}: ${c.m} only on ${c.days} day(s)`);
      if (g.id === 'muscle' && n >= 4 && min >= 45) least[c.m] = Math.min(least[c.m] ?? 99, c.sets);
    }
  }
  console.log(`  ${plans} plans; muscle goal, 4+ days, 45+ min, fewest weekly sets: ${JSON.stringify(least)}; as main muscle: ${JSON.stringify(direct)}`);
  for (const m of MAJOR) assert.ok(least[m] >= 10, `${m}: only ${least[m]} sets a week`);
  assert.ok(direct.chest >= 8 && direct.back >= 8, JSON.stringify(direct));
});
test('my plan grows, rests every fourth week, and lets you catch up', () => {
  const p = makePlan('muscle', [0, 2, 4], 45, 'gym', 2, '2026-12-28'), x = { id: 'squat', sets: 3, n: 10 };
  assert.equal(weekOf(p, '2026-12-28'), 1); assert.equal(weekOf(p, '2027-01-03'), 1); assert.equal(weekOf(p, '2027-01-04'), 2);
  assert.ok(isEasyWeek(4) && !isEasyWeek(5));
  assert.deepEqual([1, 2, 3, 4, 5].map((w) => [thisWeek(x, w).sets, thisWeek(x, w).n]), [[3, 10], [3, 11], [3, 12], [2, 10], [3, 11]]);
  assert.equal(thisWeek({ id: 'lunge', sets: 3, n: 10 }, 2).n % 2, 0);
  assert.equal(thisWeek(x, 1, 2).n, 12); assert.equal(thisWeek(x, 1, -20).n, 4); // it felt too easy, or too hard
  const at = (day, ...ids) => weekState(p, ids.map((id) => ({ day: '2026-12-29', id })), day);
  assert.equal(at('2026-12-28').due, 0); assert.equal(at('2026-12-29').due, 0); assert.equal(at('2026-12-29', 'mine-0').due, null);
  assert.equal(at('2026-12-29', 'mine-0').next, 2); assert.equal(at('2026-12-30').due, 2); assert.deepEqual(at('2026-12-30').missed, [0]);
  assert.deepEqual(weekState({ ...p, start: '2026-12-30' }, [], '2026-12-31').missed, [2]);
  assert.ok(itemsOf(WORKOUTS[3], 'fit', 1).every((i) => i.sets > 0) && amount('plank', 'fit', 1) === 20);
});
test('habits and measured change', () => {
  const T = '2026-12-29', t = {}; for (const b of [0, 1, 2, 4, 5]) t[shift(T, -b)] = ['walk'];
  assert.equal(habitStreak(t, 'walk', T), 3); assert.equal(habitStreak(t, 'water', T), 0);
  assert.equal(habitRate(t, 'walk', T), 71); assert.equal(habitRate({}, 'walk', T), 0);
  assert.deepEqual(Object.keys(trim({ '2020-01-01': ['a'], [T]: ['b'] }, T)), [T]);
  let b = note({}, 'pushups', '2026-11-01', 8); b = note(b, 'pushups', T, 14); b = note(b, 'pushups', T, 15);
  assert.equal(change(b.pushups).by, 7); assert.equal(b.pushups.length, 2);
  assert.ok(testDue({}, T) && !testDue(b, T) && testDue(note({}, 'plank', '2026-12-01', 40), T));
});
