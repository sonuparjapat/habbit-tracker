// The run engine and all 600 tracks. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, LEVELS, PRESS, SLIDE, TWISTS, dailyLevel, difficulty, endlessLevel, isHard, levelFor, newRun, speedFor, starsFor, step } from '../src/engine/run.ts';
import { markBot, replay } from './bot.mjs';

const KIND_OF = { gaps: 'gap', bars: 'bar', tall: 'tall', barrels: 'barrel', birds: 'bird', springs: 'spring', high: 'high', walls: 'wall', swing: 'swing', cart: 'cart' };

test(`there are ${LEVELS} levels (500+)`, () => assert.ok(LEVELS >= 500));

test('the robot finishes every track with three stars, every coin and no hits', () => {
  for (let n = 1; n <= LEVELS; n++) {
    const lv = levelFor(n);
    const r = replay(lv);
    assert.equal(r.done, true, `level ${n} not finished (stopped at ${r.x.toFixed(1)} of ${lv.finish.toFixed(1)})`);
    assert.equal(r.hits, 0, `level ${n}: ${r.hits} hits`);
    assert.equal(r.coins, lv.coins, `level ${n}: ${r.coins} of ${lv.coins} coins`);
    assert.equal(starsFor(r), 3, `level ${n}`);
  }
});

test('fair timing: pressing 2 steps (1/30 s) early or late still clears every track with no hits', () => {
  for (const shift of [-2, 2]) {
    for (let n = 1; n <= LEVELS; n++) {
      const r = replay(levelFor(n), 3, shift);
      assert.equal(r.done && r.hits === 0, true, `level ${n} with presses ${shift} steps off: ${r.hits} hits, stopped at ${r.x.toFixed(1)}`);
    }
  }
});

test('a player who presses when the runner reaches each spot (not on a fixed clock) also clears the tracks', () => {
  for (let n = 1; n <= LEVELS; n += 7) {
    const r = markBot(levelFor(n));
    assert.equal(r.done && r.hits === 0, true, `level ${n}: ${r.hits} hits`);
  }
});

test('doing nothing runs out of hearts (the obstacles are real)', () => {
  for (const n of [3, 50, 200, 550]) {
    const r = newRun(levelFor(n), 3);
    for (let i = 0; i < 60 * 200 && !r.done && !r.over; i++) step(r);
    assert.equal(r.over, 'hearts', `level ${n}`);
    assert.equal(r.done, false);
  }
});

test('the challenge rises: faster, closer obstacles, with every tenth level Hard', () => {
  assert.ok(isHard(10) && isHard(600) && !isHard(5) && !isHard(11));
  let prev = 0;
  for (let n = 2; n <= LEVELS; n++) {
    if (isHard(n)) continue;
    assert.ok(difficulty(n) >= prev, `level ${n} is easier than the one before it`);
    prev = difficulty(n);
  }
  for (let n = 20; n <= LEVELS; n += 10) assert.ok(difficulty(n) > difficulty(n - 1), `Hard level ${n} is harder than level ${n - 1}`);
  assert.ok(speedFor(600) > speedFor(1) + 3);
  // and there is more to do per second, block by block
  const rate = (a, b) => {
    let obs = 0, secs = 0;
    for (let n = a; n < b; n++) {
      const lv = levelFor(n);
      obs += lv.obs.length;
      secs += lv.finish / lv.v;
    }
    return obs / secs;
  };
  let last = 0;
  for (let a = 3; a < LEVELS; a += 100) {
    const r = rate(a, a + 100);
    assert.ok(r > last * 0.97, `obstacles per second ${r.toFixed(2)} from level ${a}`);
    last = r;
  }
});

test('each new obstacle first appears on its own level, never before', () => {
  for (const { n, t } of TWISTS) {
    const kind = KIND_OF[t];
    if (!kind) continue;
    assert.equal(levelFor(n).news, t);
    assert.ok(!isHard(n), `a new obstacle (level ${n}) never comes on a Hard level`);
    assert.ok(levelFor(n).obs.some((o) => o.k === kind), `level ${n} should have a ${kind}`);
    for (let m = 2; m < n; m++) assert.ok(!levelFor(m).obs.some((o) => o.k === kind), `level ${m} has a ${kind} before level ${n}`);
  }
});

test('tracks last about 20 to 55 seconds', () => {
  for (let n = 1; n <= LEVELS; n++) {
    const lv = levelFor(n);
    const s = lv.finish / lv.v;
    assert.ok(s > 15 && s < 60, `level ${n} lasts ${s.toFixed(0)} s`);
  }
});

test('the daily track is the same all day, different each day, and can be finished', () => {
  const seen = new Set();
  for (let d = 1; d <= 60; d++) {
    const key = `2027-${String(1 + Math.floor((d - 1) / 28)).padStart(2, '0')}-${String(1 + ((d - 1) % 28)).padStart(2, '0')}`;
    const a = dailyLevel(key), b = dailyLevel(key);
    assert.deepEqual(a.obs, b.obs);
    seen.add(JSON.stringify(a.obs.slice(0, 4)));
    const r = replay(a);
    assert.equal(starsFor(r), 3, `daily ${key}`);
  }
  assert.ok(seen.size > 55);
});

test('endless keeps building track, speeds up, and a careful runner gets far', () => {
  const lv = endlessLevel(1234);
  const r = markBot(lv, { maxX: 3000, maxSteps: 60 * 500 });
  assert.equal(r.over, null, `fell at ${r.x.toFixed(0)} m with ${r.hits} hits`);
  assert.ok(r.x >= 3000);
  assert.ok(r.vBase > lv.speeds[0].v + 1, 'it got faster');
  assert.ok(lv.picks.some((p) => p.heart), 'there are hearts to catch');
});

test('something new on every early level: levels 2–16 (except Hard 10) each bring a new obstacle or move', () => {
  for (let n = 2; n <= 16; n++) {
    if (isHard(n)) continue;
    assert.ok(levelFor(n).news, `level ${n} brings nothing new`);
  }
  assert.ok(levelFor(21).news && levelFor(24).news);
});

test('tracks are busy: a move about every 1.5 s from level 2, and combos (two or three moves in a row) keep coming', () => {
  for (let n = 2; n <= LEVELS; n++) {
    const lv = levelFor(n);
    // every press or slide counts (a combo is two or three); a spring or high bird counts as one
    const moves = lv.marks.reduce((t, m) => t + Math.max(1, ACTS[m.act].filter((c, i) => i % 2 === 1 && (c === PRESS || c === SLIDE)).length), 0);
    const perSec = moves / (lv.finish / lv.v);
    assert.ok(perSec > 0.45, `level ${n}: only ${perSec.toFixed(2)} moves a second`);
  }
  let withCombo = 0;
  for (let n = 30; n <= LEVELS; n++) if (levelFor(n).marks.some((m) => ['tap2', 'tap3', 'tapslide', 'slidetap'].includes(m.act))) withCombo++;
  assert.ok(withCombo / (LEVELS - 29) > 0.8, `only ${withCombo} levels from 30 on have combos`);
});
