// Every workout, every day of every plan, and the workout clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, moveOf } from '../src/trainer/library.ts';
import { canDo, dayKind, FIRST, FOCUS, isOneSided, makeWorkout, minutesOf, newOn, PLANS, planDay, stepSecs, WORKOUTS, workoutSecs } from '../src/engine/workouts.ts';
import { addTime, back, begin, next, progress, tick } from '../src/engine/player.ts';

const ids = new Set(MOVES.map((m) => m.id));
function check(w, what) {
  assert.ok(w.steps.length >= 3, `${what}: too short`);
  w.steps.forEach((s, i) => {
    assert.ok(ids.has(s.id), `${what}: unknown exercise ${s.id}`);
    const m = moveOf(s.id), secs = stepSecs(s);
    assert.ok(secs >= 4 && secs <= 100, `${what}: ${s.id} lasts ${secs} s`);
    assert.ok(!(m.hold && s.reps), `${what}: ${s.id} is held, not repeated`);
    if (m.sides && s.reps) assert.equal(s.reps % 2, 0, `${what}: ${s.id} needs both sides`);
    if (isOneSided(m) && !s.other) assert.ok(w.steps[i + 1]?.id === s.id && w.steps[i + 1].other, `${what}: ${s.id} misses the other side`);
  });
}
test('one-sided exercises are found', () => {
  const list = MOVES.filter(isOneSided).map((m) => m.id);
  console.log('  ' + list.join(' '));
  for (const id of ['sideplank', 'tree', 'warrior1', 'warrior2', 'quad', 'bulgarian']) assert.ok(list.includes(id), id);
  for (const id of ['squat', 'plank', 'lunge', 'mountain', 'curl', 'child']) assert.ok(!list.includes(id), id);
});
test('ready-made workouts', () => {
  assert.equal(new Set(WORKOUTS.map((w) => w.id)).size, WORKOUTS.length);
  for (const w of [...WORKOUTS, FIRST]) check(w, w.id);
  console.log('  ' + WORKOUTS.map((w) => `${w.name} ${minutesOf(w)}`).join(', '));
  for (const w of WORKOUTS) assert.ok(minutesOf(w) >= 2 && minutesOf(w) <= 40, `${w.id}: ${minutesOf(w)} min`);
});
test('plans grow, bring new exercises and use only the promised equipment', () => {
  for (const p of PLANS) {
    assert.ok(p.pool.every((x) => ids.has(x) && canDo(moveOf(x), p.tools)), p.id);
    for (const level of [1, 2, 3]) {
      const time = [];
      for (let d = 1; d <= 30; d++) {
        const w = planDay(p, d, level);
        check(w, w.id);
        assert.deepEqual(w, planDay(p, d, level));
        time.push(minutesOf(w));
        assert.ok(minutesOf(w) <= (p.section === 'gym' ? 55 : 45), `${w.id} level ${level}: ${minutesOf(w)} min`);
        const n = newOn(p, d);
        if (n) assert.ok(w.steps.some((s) => s.id === n.id), `${w.id}: the new exercise is missing`);
        if (dayKind(p, d) === 'normal' && d > 1 && dayKind(p, d - 1) === 'normal') assert.notDeepEqual(w.steps, planDay(p, d - 1, level).steps);
      }
      assert.ok(time[29] > time[0], `${p.id} does not grow`);
      if (level === 1) console.log(`  ${p.id}: ${time.join(' ')}`);
    }
    const news = Array.from({ length: 30 }, (_, i) => newOn(p, i + 1)).filter(Boolean);
    assert.ok(news.length >= 6, `${p.id}: only ${news.length} new exercises`);
  }
});
test('the workout maker keeps its promise', () => {
  for (const f of FOCUS) for (const tools of ['none', 'dumbbells', 'gym']) for (const level of [1, 2, 3]) for (const min of [5, 10, 15, 20, 30, 45]) for (let seed = 1; seed < 5; seed++) {
    const w = makeWorkout(min, f.id, tools, level, seed);
    check(w, `${w.id}-${tools}-${level}`);
    for (const s of w.steps) assert.ok(canDo(moveOf(s.id), tools) && moveOf(s.id).level <= level, `${w.id}: ${s.id}`);
    assert.ok(Math.abs(workoutSecs(w) / 60 - min) < Math.max(1.5, min * 0.15), `${w.id}-${tools}-${level}: ${(workoutSecs(w) / 60).toFixed(1)} min`);
  }
});
test('the clock runs every workout to the end', () => {
  for (const w of [FIRST, ...WORKOUTS]) {
    let p = begin(), time = 0, reps = 0, last = -1;
    while (p.phase !== 'done') {
      const r = tick(p, w.steps, 0.1);
      reps += r.events.filter((e) => e.k === 'rep').length;
      p = r.play; time += 0.1;
      assert.ok(progress(p, w.steps) >= last - 1e-9); last = progress(p, w.steps);
      assert.ok(time < 4000);
    }
    assert.equal(p.done, w.steps.length);
    assert.equal(reps, w.steps.reduce((a, s) => a + (s.reps ?? 0), 0), w.id);
    assert.ok(Math.abs(time - workoutSecs(w)) < w.steps.length * 0.25, `${w.id}: ${time} ${workoutSecs(w)}`);
  }
});
test('next, back and more rest', () => {
  const s = FIRST.steps;
  let p = next(begin(), s); assert.equal(p.phase, 'work');
  p = next(p, s); assert.deepEqual([p.phase, p.skipped], ['rest', 1]);
  assert.equal(addTime(p).long, p.long + 10);
  p = next(p, s); assert.deepEqual([p.phase, p.i], ['work', 1]);
  assert.equal(back(p, s).i, 0);
  p = tick(p, s, 4).play; assert.equal(back(p, s).i, 1);
  p = tick(p, s, 8).play; p = next(p, s); assert.equal(p.done, 1);
  p = next(next(p, s), s); assert.equal(p.phase, 'done');
});
const { badges, bestStreak, rank, shift, streakOf, week, weekday } = await import('../src/engine/progress.ts');
const { dayMeals, DIETS, MEALS, mealsFor, SLOTS } = await import('../src/engine/food.ts');
test('streaks forgive one rest day a week', () => {
  const T = '2026-12-29', set = (...back) => new Set(back.map((b) => shift(T, -b)));
  assert.equal(streakOf(set(), T).now, 0);
  assert.equal(streakOf(set(0), T).now, 1);
  assert.equal(streakOf(set(1, 2), T).now, 2);
  assert.deepEqual(streakOf(set(2, 3, 4), T), { now: 3, rest: true });
  assert.equal(streakOf(set(3, 4), T).now, 0);
  assert.equal(streakOf(set(0, 1, 3, 4), T).now, 4);
  assert.equal(streakOf(set(0, 2, 4, 6), T).now, 2);
  assert.equal(streakOf(set(0, 1, 2, 3, 4, 5, 7, 8), T).now, 8);
  assert.equal(bestStreak(set(10, 11, 12, 13)), 4);
  assert.equal(shift('2026-03-01', -1), '2026-02-28');
  assert.equal(weekday('2026-12-28'), 0);
  assert.deepEqual(week([{ day: '2026-12-28', mins: 5 }, { day: T, mins: 7 }, { day: '2026-12-27', mins: 9 }], T), [5, 7, 0, 0, 0, 0, 0]);
  assert.equal(rank(0).level, 1); assert.equal(rank(150).level, 2); assert.ok(rank(20000).level > 10);
  assert.equal(new Set(badges([], T, { water: 0, meals: 0, breaths: 0, plans: 0 }).map((b) => b.id)).size, 21);
  // with a plan on Monday, Wednesday and Friday, its rest days never break the streak, a missed training does
  const plan = new Set(['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21', '2026-12-23', '2026-12-25', '2026-12-28']);
  assert.equal(streakOf(plan, '2026-12-29', [0, 2, 4]).now, 7); assert.ok(streakOf(plan, '2026-12-29').now < 7);
  assert.equal(streakOf(new Set(['2026-12-14', '2026-12-28']), '2026-12-29', [0, 2, 4]).now, 1);
});
test('everyone gets enough different meals, and only ones they eat', () => {
  assert.equal(new Set(MEALS.map((x) => x.id)).size, MEALS.length);
  for (const d of DIETS) for (const jain of [false, true]) for (const from of ['India', 'World', 'both']) for (const s of SLOTS) {
    const n = mealsFor(s.id, { diet: d.id, jain, from }).length;
    assert.ok(n >= 2, `${d.id} jain=${jain} ${from} ${s.id}: ${n}`);
  }
  for (const x of MEALS) if (x.jain) assert.ok(!/onion|garlic|potato|carrot|ginger/i.test(x.plate + x.how) && x.diet !== 'all', x.id);
  for (const x of MEALS) if (x.diet === 'vegan') assert.ok(!/chicken|fish|egg|paneer|yogurt|feta|milk,/i.test(x.plate), x.id);
  for (let i = 0; i < 60; i++) {
    const day = shift('2026-12-29', i), t = { diet: 'all', jain: false, from: 'both' }, a = dayMeals(day, t);
    assert.equal(new Set(Object.values(a).map((x) => x.id)).size, 4);
    assert.notEqual(dayMeals(day, t, { snack: 1 }).snack.id, a.snack.id);
  }
});
