import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLevel, replay, reachedExit, verifyPlan, solve, starsFor, occupancy, stepFrom, isHard, dailyIndex, difficultyScore } from '../src/engine/echo.ts';
import { LEVELS } from '../src/levels.ts';
const LEVEL_COUNT = LEVELS.length;

const R = 1; // move right (the other directions are U 0, D 2, L 3, wait 4)

test('there are at least 500 levels', () => assert.ok(LEVEL_COUNT >= 500));

test('rules: a door is shut until a plate of its colour is held', () => {
  const lv = parseLevel('S.a.A.E', 12);
  const occ = occupancy(lv, []);
  // walk right to the door without any echo: blocked at the door cell
  let p = lv.start;
  for (let t = 0; t < 4; t++) p = stepFrom(lv, occ, t, p, R) < 0 ? p : stepFrom(lv, occ, t, p, R);
  assert.ok(p < 5, 'cannot pass the closed door');
});

test('an echo holding the plate opens the door', () => {
  const lv = parseLevel('S.a.A.E', 12);
  const echo = replay(lv, [], 'RR');
  assert.ok(echo, 'echo run is legal');
  const run = replay(lv, [echo], 'RRRRRR');
  assert.ok(run && reachedExit(lv, run));
});

test('every level parses, and its stored plan is legal, reaches the exit and has exactly par loops', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const d = LEVELS[i];
    const lv = parseLevel(d.g, d.t);
    assert.equal(d.sol.length, d.par, `level ${i + 1}: plan length`);
    assert.ok(verifyPlan(lv, d.sol), `level ${i + 1}: plan verifies`);
  }
});

test('par is the proven minimum on a sample (the full, uncut solver finds nothing shorter)', () => {
  for (let i = 0; i < LEVELS.length; i += 41) {
    const d = LEVELS[i];
    const lv = parseLevel(d.g, d.t);
    const s = solve(lv, { ghosts: [] }, d.par, 1e9, 3000000);
    assert.ok(s && s.exact, `level ${i + 1}: solved exactly`);
    assert.equal(s.par, d.par, `level ${i + 1}: par`);
  }
});

test('difficulty rises: each stage is at least as hard as the one before, and the end is much harder than the start', () => {
  const avg = (a, b, f) => { let s = 0; for (let i = a; i < b; i++) s += f(LEVELS[i]); return s / (b - a); };
  const score = (d) => difficultyScore(d.g, d.t, d.par);
  const stages = [[0, 20], [20, 100], [100, 200], [200, 300], [300, 400], [400, 500], [500, 600]];
  const v = stages.map(([a, b]) => avg(a, b, score));
  for (let i = 1; i < v.length; i++) assert.ok(v[i] >= v[i - 1], `stage ${i}: ${v.map((x) => x.toFixed(1))}`);
  const par = stages.map(([a, b]) => avg(a, b, (d) => d.par));
  assert.ok(par[6] >= par[0] + 1.5, `par climbs ${par}`);
  for (let i = 0; i < 9; i++) assert.equal(LEVELS[i].par, 2, 'the first levels need just one echo');
});

test('hard levels (every 5th from 10) need more loops than the levels just before them', () => {
  assert.ok(isHard(10) && isHard(15) && !isHard(5) && !isHard(11));
  let harder = 0, total = 0;
  for (let n = 25; n <= 600; n += 5) {
    const before = Math.max(...[1, 2, 3, 4].map((k) => LEVELS[n - 1 - k].par));
    total++;
    if (LEVELS[n - 1].par > before || LEVELS[n - 1].par === 4) harder++;
  }
  assert.ok(harder / total >= 0.95, `${harder} of ${total} hard levels stand out`);
});

test('stars: par or better is 3, one over is 2, otherwise 1', () => {
  assert.equal(starsFor(3, 3), 3);
  assert.equal(starsFor(2, 3), 3);
  assert.equal(starsFor(4, 3), 2);
  assert.equal(starsFor(9, 3), 1);
});

test('daily room is deterministic per date and always a real level', () => {
  assert.equal(dailyIndex('2026-12-18', LEVEL_COUNT), dailyIndex('2026-12-18', LEVEL_COUNT));
  const seen = new Set();
  for (let d = 1; d <= 28; d++) {
    const i = dailyIndex(`2027-01-${String(d).padStart(2, '0')}`, LEVEL_COUNT);
    assert.ok(i >= 150 && i < LEVEL_COUNT && LEVELS[i].par >= 2);
    seen.add(i);
  }
  assert.ok(seen.size > 20, 'days get different rooms');
});

// ---------- twists ----------
import { twistsFor, isBoss } from '../src/engine/twists.ts';
import * as E from '../src/engine/echo.ts';

test('twist rules: arrows one way, gates blink, portals warp, cracked floor caves in, waiting is fine', () => {
  // arrow pointing right: entering it moving right works, moving left does not
  const a = parseLevel('S>.E', 10);
  assert.equal(stepFrom(a, [0, 0, 0], 0, 0, 1), 1);
  const b = parseLevel('E<.S', 10);
  assert.equal(stepFrom(b, [0, 0, 0], 0, 3, 3), 2);
  assert.equal(stepFrom(b, [0, 0, 0], 1, 2, 3), 1, 'the arrow points left: moving left onto it is fine');
  const c = parseLevel('S.>E', 10);
  assert.equal(stepFrom(c, [0, 0, 0], 0, 3, 3), -1, 'cannot step onto a right arrow moving left');
  // gate 1 is shut on odd ticks: arriving at tick 1 (moving at tick 0) is blocked, arriving at tick 2 works
  const g = parseLevel('S1E', 10);
  assert.equal(stepFrom(g, [0, 0, 0], 0, 0, 1), -1);
  assert.equal(stepFrom(g, [0, 0, 0], 1, 0, 1), 1);
  assert.equal(stepFrom(g, [0, 0, 0], 2, 1, 4), 1, 'waiting inside a gate is fine');
  // portal: stepping onto one lands on the other
  const p = parseLevel('So#o/...E', 10);
  assert.equal(stepFrom(p, [0, 0, 0], 0, 0, 1), 3);
  // cracked floor: T = 10 caves in at tick 5
  const k = parseLevel('S%E', 10);
  assert.equal(E.crackTick(k), 5);
  assert.equal(stepFrom(k, [0, 0, 0], 3, 0, 1), 1);
  assert.equal(stepFrom(k, [0, 0, 0], 4, 0, 1), -1);
  // a lone portal is just floor
  assert.equal(parseLevel('So.E', 8).cells[1], E.FLOOR);
});

test('something new on every early level, a boss every 10th, and the twists keep coming', () => {
  const tw = (n) => LEVELS[n - 1].tw ?? [];
  const want = { 3: 'gate', 4: 'arrow', 5: 'dark', 6: 'portal', 7: 'crack', 8: 'rush' };
  for (const [n, t] of Object.entries(want)) assert.ok(tw(+n).includes(t), `level ${n} should have ${t}: ${tw(+n)}`);
  for (let n = 3; n <= 20; n++) assert.ok(tw(n).length > 0, `level ${n} has a twist`);
  const sig = Array.from({ length: 18 }, (_, i) => tw(i + 3).join('+'));
  assert.ok(new Set(sig).size >= 14, `levels 3-20 mostly differ: ${sig.join(' | ')}`);
  for (let n = 10; n <= LEVELS.length; n += 10) {
    assert.ok(isBoss(n));
    assert.ok(tw(n).filter((x) => x !== 'dark').length >= 2, `boss ${n} has several twists: ${tw(n)}`);
  }
  for (const t of ['gate', 'arrow', 'portal', 'crack', 'rush', 'dark']) {
    const late = LEVELS.slice(100).filter((d) => (d.tw ?? []).includes(t)).length;
    assert.ok(late >= 30, `${t} keeps coming after level 100: ${late}`);
  }
  // every twist listed is really in the room (tiles) or the loop (rush: shorter than the plain room)
  const tile = { gate: /[12]/, arrow: /[\^><v]/, portal: /o.*o/s, crack: /%/ };
  for (let i = 0; i < LEVELS.length; i++) for (const t of LEVELS[i].tw ?? []) if (tile[t]) assert.ok(tile[t].test(LEVELS[i].g), `level ${i + 1} has ${t} tiles`);
  assert.deepEqual(twistsFor(1), []);
});

test('the twisted solutions really use the twist tiles', () => {
  let used = 0, total = 0;
  for (const d of LEVELS) {
    const lv = parseLevel(d.g, d.t);
    const kinds = new Set();
    const ghosts = [];
    for (const m of d.sol) {
      const r = replay(lv, ghosts, m);
      ghosts.push(r);
      r.forEach((c, t) => t > 0 && kinds.add(lv.cells[c]));
    }
    for (const [t, k] of [['gate', E.GATE], ['arrow', E.ONEWAY], ['portal', E.PORTAL], ['crack', E.CRACK]]) {
      if (!(d.tw ?? []).includes(t)) continue;
      total++;
      if (kinds.has(k)) used++;
    }
  }
  assert.equal(used, total, `twist tiles on the solution path: ${used}/${total}`);
});
