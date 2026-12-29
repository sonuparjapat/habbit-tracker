import assert from 'node:assert/strict';
import test from 'node:test';
import * as c from '../src/engine/chor.ts';
import { BOSSES, bossOf, EARLY, HEAD_START, TWISTS, TWIST_KEYS } from '../src/engine/twists.ts';

const RMSC = [c.RAJA, c.MANTRI, c.SIPAHI, c.CHOR];

test('tables 2 to 10 each bring something new, and every twist is met by table 9', () => {
  const met = new Set();
  for (let l = 2; l <= 9; l++) {
    const fresh = c.levelSpec(l).twists.filter((t) => !met.has(t));
    assert.equal(fresh.length, 1, `table ${l}`);
    fresh.forEach((t) => met.add(t));
    assert.ok(c.levelInfo(l).table.rounds.includes(fresh[0]), `table ${l} really plays it`);
  }
  assert.equal(met.size, TWIST_KEYS.length);
  assert.ok(bossOf(10));
  for (const t of TWIST_KEYS) assert.ok(TWISTS[t].name && TWISTS[t].icon && TWISTS[t].text.length > 20);
  assert.ok(Object.keys(EARLY).length >= 12);
});

test('the first round is plain, and new clue twists are met when you are the Mantri', () => {
  for (let l = 1; l <= 500; l++) {
    const t = c.levelInfo(l).table;
    assert.equal(t.rounds.length, t.spec.rounds);
    assert.equal(t.rounds[0], null);
    if (l > 1) assert.ok(t.rounds.some(Boolean), `table ${l} has a special round`);
    for (const k of t.spec.twists) assert.ok(t.rounds.includes(k), `table ${l} plays ${k}`);
  }
  for (const l of [3, 5, 6, 9]) {
    const t = c.levelInfo(l).table;
    assert.ok(t.rounds.some((x, r) => x && t.roles[r][0] === c.MANTRI), `table ${l}`);
  }
});

test('prizes: double, heist and upside-down', () => {
  assert.deepEqual(c.scoreRound(RMSC, 3, 'double').points, [2000, 1600, 1000, 0]);
  assert.deepEqual(c.scoreRound(RMSC, 2, 'heist').points, [700, 0, 500, 1100]);
  assert.deepEqual(c.scoreRound(RMSC, 3, 'heist').points, [1000, 800, 500, 0]);
  assert.deepEqual(c.scoreRound(RMSC, 3, 'upside').points, [500, 800, 1000, 0]);
  assert.deepEqual(c.scoreRound(RMSC, 3, 'mask').points, c.scoreRound(RMSC, 3).points);
});

test('the parrot is right about 3 times out of 4, the mask hides one suspect, the wind always changes your role', () => {
  let right = 0, n = 0;
  for (let l = 3; l <= 403; l++) {
    const t = c.levelInfo(l).table;
    t.roles.forEach((roles, r) => {
      const says = c.parrotSays(t, r, roles);
      const sus = [c.seatOf(roles, c.SIPAHI), c.seatOf(roles, c.CHOR)];
      assert.ok(sus.includes(says) && sus.includes(c.maskedSeat(t, r, sus)));
      assert.notEqual(c.roleBeforeWind(t, r), roles[0]);
      right += says === c.seatOf(roles, c.CHOR) ? 1 : 0;
      n++;
    });
  }
  assert.ok(Math.abs(right / n - 0.75) < 0.04, String(right / n));
});

test('a masked face gives nothing away; two faces and the parrot add to the reading', () => {
  const t = c.levelInfo(5).table;
  const r = t.rounds.indexOf('mask');
  const roles = t.roles[r];
  const [a, b] = [c.seatOf(roles, c.SIPAHI), c.seatOf(roles, c.CHOR)].sort();
  const m = c.newMemory();
  const hid = c.maskedSeat(t, r, [a, b]);
  const base = c.lean(t, r, m, roles, a, b, [0, 0, 0, 0], [null, null, null, null]);
  const f = [0, 0, 0, 0];
  f[hid] = 1;
  assert.equal(c.lean(t, r, m, roles, a, b, f, [null, null, null, null]), base, 'changing the hidden face changes nothing');
  f[hid] = 0;
  f[hid === a ? b : a] = 1;
  assert.notEqual(c.lean(t, r, m, roles, a, b, f, [null, null, null, null]), base);
});

test('bosses: every tenth table, a head start, beaten only by finishing above them, and always beatable', () => {
  for (let l = 1; l <= 500; l++) assert.equal(!!c.levelSpec(l).boss, l >= 10 && l % 10 === 0);
  assert.equal(new Set([10, 20, 30, 40].map((l) => bossOf(l).name)).size, BOSSES.length);
  const spec = c.levelSpec(10);
  assert.deepEqual(c.startTotals(spec), [0, 0, HEAD_START, 0]);
  assert.equal(c.starsFor(2, 9000, 100, c.beatBoss(spec, [9000, 0, 9500, 0])), 0);
  assert.equal(c.starsFor(2, 9000, 100, c.beatBoss(spec, [9000, 9500, 8000, 0])), 1);
  const rates = [10, 20, 30, 40, 100, 200, 300, 400, 490].map((l) => {
    let w = 0;
    for (let s = 1; s <= 200; s++) w += c.playTable(c.fairSpec(l), c.goodPlayer, s + 1000).cleared ? 1 : 0;
    return w / 200;
  });
  console.log('  boss tables cleared by a careful player:', rates.map((x) => Math.round(x * 100) + '%').join(' '));
  for (const x of rates) assert.ok(x >= 0.12, rates.join(' '));
});

test('every table can be cleared, and the early ones are kind', () => {
  const rate = (l, n = 60) => {
    let w = 0;
    for (let s = 1; s <= n; s++) w += c.playTable(c.fairSpec(l), c.goodPlayer, s + 1000).cleared ? 1 : 0;
    return w / n;
  };
  const early = Array.from({ length: 14 }, (_, i) => rate(i + 1));
  console.log('  tables 1-14:', early.map((x) => Math.round(x * 100)).join(' '));
  early.forEach((x, i) => assert.ok(x >= (i < 9 ? 0.6 : 0.3), `table ${i + 1}: ${x}`));
  const walls = [];
  for (let l = 15; l <= 500; l++) if (rate(l) < 0.15) walls.push(l);
  assert.deepEqual(walls, [], 'no table is a wall');
});
