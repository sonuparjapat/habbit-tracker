// Folding is exact, and every puzzle has exactly one right answer. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, build, fold, foldsOf, onCrease, sheet, sign, under } from '../src/engine/paper.ts';
import { dailyLevel, difficulty, isBoss, LEVELS, levelFor, placeRight, rushRound, starsFor, tapRight, TWISTS, twistsFor } from '../src/engine/levels.ts';

const at = (b) => b.holes.map((h) => `${h.x},${h.y}`).sort();
const F = (nx, ny, c, s) => ({ k: 'fold', f: { nx, ny, c, s } });
const P = (x, y, shape = 'circle') => ({ k: 'punch', x, y, shape });

test('folding in half mirrors the holes', () => {
  assert.deepEqual(at(build(4, [F(1, 0, 2, 1), P(0, 1)])), ['0,1', '3,1']); // the right half folds onto the left
  assert.deepEqual(at(build(4, [F(1, 0, 2, 1), F(0, 1, 2, 1), P(1, 0)])), ['1,0', '1,3', '2,0', '2,3']);
  assert.deepEqual(at(build(4, [F(1, 0, 1, -1), P(1, 2)])), ['0,2', '1,2']); // a strip
  assert.deepEqual(at(build(4, [F(1, -1, 0, 1), P(0, 3)])), ['0,3', '3,0']); // corner to corner
  assert.deepEqual(at(build(4, [F(1, 0, 2, 1), { k: 'turn', cw: true }, P(3, 0)])), ['0,0', '3,0']);
  assert.deepEqual(at(build(4, [F(1, 0, 2, 1), P(0, 0), F(0, 1, 2, 1), P(1, 1)])), ['0,0', '1,1', '1,2', '2,1', '2,2', '3,0'], 'a punch before the second fold only goes through the layers of that moment');
});
test('hearts and arrows flip with the paper', () => {
  const b = build(4, [F(0, 1, 2, 1), P(0, 0, 'heart')]);
  const up = Object.fromEntries(b.holes.map((h) => [`${h.x},${h.y}`, h.up.join()]));
  assert.deepEqual(up, { '0,0': '0,-1', '0,3': '0,1' });
  const d = build(4, [F(1, -1, 0, 1), P(0, 3, 'arrow')]);
  assert.equal(d.holes.find((h) => h.x === 3).up.join(), '-1,0');
});
test('the pieces of paper always cover exactly the squares, layer for layer', () => {
  let s = 5;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const area = (p) => Math.abs(p.reduce((a, q, i) => a + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;
  const inside = (poly, x, y) => {
    let pos = 0, neg = 0;
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      if (c > 1e-9) pos++;
      if (c < -1e-9) neg++;
    });
    return !(pos && neg);
  };
  for (let k = 0; k < 300; k++) {
    const n = [4, 6, 8][k % 3];
    let st = sheet(n);
    for (let i = 0; i < 4; i++) {
      const list = foldsOf(st.cells, n, true);
      if (!list.length) break;
      st = fold(st, list[Math.floor(rnd() * list.length)]);
    }
    assert.ok(Math.abs(st.pieces.reduce((a, p) => a + area(p.orig), 0) - n * n) < 1e-6);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const px = x + 0.5 + 0.013, py = y + 0.5 + 0.007; // just off the middle, so creases don't confuse it
        const layers = st.pieces.filter((p) => inside(p.orig.map((q) => apply(p.m, p.t, q)), px, py)).length;
        if (!onCrease(st, x, y)) assert.equal(layers, under(st, x, y).length);
      }
  }
});
test('something new on every level from 2 to 17, and it really is in the level', () => {
  for (let n = 2; n <= 17; n++) assert.ok(levelFor(n).news, `level ${n}`);
  const all = (n, f) => levelFor(n).rounds.filter(f).length;
  const ops = (r, k) => r.paper.ops.filter((o) => o.k === k);
  assert.equal(all(2, (r) => r.ask === 'pick'), 3);
  assert.ok(all(3, (r) => ops(r, 'fold').length === 2) >= 2);
  assert.ok(all(4, (r) => r.punches === 2) >= 2);
  assert.equal(all(5, (r) => r.ask === 'place'), 3);
  assert.ok(all(6, (r) => ops(r, 'fold').some((o) => o.f.c !== 2)) >= 1);
  assert.ok(all(7, (r) => r.paper.holes.some((h) => h.shape !== 'circle')) >= 2);
  assert.ok(all(8, (r) => ops(r, 'fold').some((o) => o.f.nx && o.f.ny)) >= 2);
  assert.ok(all(9, (r) => ops(r, 'turn').length) === 3);
  assert.ok(all(11, (r) => r.paper.holes.some((h) => h.up.join() !== '0,-1')) >= 2);
  assert.ok(levelFor(12).rounds.every((r) => r.memory));
  assert.ok(all(13, (r) => r.paper.ops.findIndex((o) => o.k === 'punch') < r.paper.ops.findLastIndex((o) => o.k === 'fold')) >= 2);
  assert.equal(all(14, (r) => r.ask === 'detective'), 3);
  assert.ok(levelFor(15).fuse && levelFor(15).rounds.length === 5);
  assert.ok(all(16, (r) => r.paper.n === 6) === 3);
  assert.ok(all(17, (r) => ops(r, 'fold').length === 3) >= 2);
  for (let n = 10; n <= LEVELS; n += 10) assert.ok(isBoss(n) && twistsFor(n).length >= 1);
});

const checkRound = (r, name) => {
  const right = sign(r.paper.holes);
  assert.equal(right, sign(build(r.paper.n, r.paper.ops).holes), `${name}: the answer is the real one`);
  assert.ok(r.paper.holes.length >= 2 && r.paper.holes.every((h) => h.x >= 0 && h.y >= 0 && h.x < r.paper.n && h.y < r.paper.n), name);
  assert.ok(r.paper.layers.every((l) => l > 0));
  if (r.ask === 'pick' || r.ask === 'detective') {
    assert.equal(r.options.length, r.ask === 'pick' ? 4 : 3, name);
    assert.equal(new Set(r.options.map((o) => sign(o.holes))).size, r.options.length, `${name}: options differ`);
    r.options.forEach((o, i) => assert.equal(sign(o.holes) === right, i === r.right, `${name}: only one is right`));
  }
  if (r.ask === 'tap') {
    assert.ok(tapRight(r, r.paper.holes));
    assert.ok(!tapRight(r, r.paper.holes.slice(1)));
    assert.ok(r.paper.holes.every((h) => h.shape === 'circle'), name);
  }
  if (r.ask === 'place') {
    const spots = r.paper.ops.filter((o) => o.k === 'punch').map(({ x, y }) => ({ x, y }));
    assert.ok(placeRight(r, spots) && !placeRight(r, spots.slice(1)), name);
  }
  assert.ok(r.time >= 15 && r.time < 90);
};
test('all 600 levels: one right answer each time, no paper twice in a level, quick to build', () => {
  let worst = 0, which = 0;
  const t0 = performance.now();
  for (let n = 1; n <= LEVELS; n++) {
    const t = performance.now();
    const lv = levelFor(n);
    const ms = performance.now() - t;
    if (n > 20 && ms > worst) (worst = ms), (which = n);
    lv.rounds.forEach((r, i) => checkRound(r, `level ${n} round ${i + 1}`));
    assert.equal(new Set(lv.rounds.map((r) => JSON.stringify(r.paper.ops))).size, lv.rounds.length, `level ${n}`);
  }
  console.log(`slowest level to build: ${worst.toFixed(0)} ms (level ${which}), ${((performance.now() - t0) / 600).toFixed(1)} ms on average`);
  // a busy computer slows single measurements down, so the slowest level is timed again and its best time counts
  for (let i = 0; i < 6; i++) {
    const t = performance.now();
    levelFor(which);
    worst = Math.min(worst, performance.now() - t);
  }
  assert.ok(worst < 80, `${worst.toFixed(0)} ms at best for level ${which}`);
});
test('a year of daily papers and long rushes are right too', () => {
  for (let d = 0; d < 366; d++) dailyLevel(new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10)).rounds.forEach((r, i) => checkRound(r, `day ${d} paper ${i + 1}`));
  for (let s = 0; s < 6; s++) for (let k = 0; k < 40; k++) checkRound(rushRound(k, s), `rush ${s} paper ${k}`);
});
test('levels get harder from stage to stage, and the same number is always the same level', () => {
  const mean = (a, b) => { let s = 0; for (let n = a; n <= b; n++) s += difficulty(n); return s / (b - a + 1); };
  const stages = [mean(1, 9), mean(11, 29), mean(31, 90), mean(91, 200), mean(201, 379), mean(381, 600)];
  stages.forEach((v, i) => i && assert.ok(v > stages[i - 1], stages.join(' ')));
  const a = JSON.stringify(levelFor(77));
  for (let n = 1; n < 12; n++) levelFor(n);
  assert.equal(JSON.stringify(levelFor(77)), a);
  assert.deepEqual([0, 1, 2, 5].map(starsFor), [3, 2, 1, 1]);
  assert.equal(new Set(TWISTS.map((t) => t.t)).size, 15);
});
