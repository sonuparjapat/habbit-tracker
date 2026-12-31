import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fates, grow, GREEN, nextDay, firstDay, RED, ROCK, SUGAR, ICE } from '../src/engine/life.ts';
import { choices, COLONIES, dailyFor, hardness, isBoss, LEVELS, levelFor, plant, reached, TWISTS, twistsFor, wins } from '../src/engine/levels.ts';

const dish = (rows, wrap = false) => ({ w: rows[0].length, h: rows.length, tiles: [...rows.join('')].map((c) => ({ X: ROCK, s: SUGAR, i: ICE })[c] ?? 0), wrap });
const cells = (rows) => [...rows.join('')].map((c) => ({ g: GREEN, r: RED })[c] ?? 0);
const show = (d, day) => Array.from({ length: d.h }, (_, y) => day.cells.slice(y * d.w, y * d.w + d.w).map((c) => '.gr'[c]).join(''));

test('a row of three turns, and turns back', () => {
  const d = dish(['.....', '.....', '.....', '.....', '.....']);
  const days = grow(d, cells(['.....', '..g..', '..g..', '..g..', '.....']), 2);
  assert.deepEqual(show(d, days[1]), ['.....', '.....', '.ggg.', '.....', '.....']);
  assert.deepEqual(show(d, days[2]), ['.....', '..g..', '..g..', '..g..', '.....']);
});
test('rock stays empty, sugar needs two parents, ice melts for a day first', () => {
  assert.equal(show(dish(['...', '.X.', '...']), nextDay(dish(['...', '.X.', '...']), firstDay(dish(['...', '.X.', '...']), cells(['ggg', '...', '...']))))[1], '.. .'.replace(' ', ''));
  const s = dish(['...', '.s.', '...']);
  assert.equal(nextDay(s, firstDay(s, cells(['g.g', '...', '...']))).cells[4], GREEN);
  const i = dish(['....', '.i..', '....', '....']);
  const one = nextDay(i, firstDay(i, cells(['gg..', 'g...', '....', '....'])));
  assert.equal(one.cells[5], 0);
  assert.equal(one.ice[5], false);
});
test('joined edges, and children take the colour of most parents', () => {
  const d = dish(['....', '....', '....', '....'], true);
  assert.equal(nextDay(d, firstDay(d, cells(['g..g', '....', '....', 'g...']))).cells[15], GREEN);
  const p = dish(['...', '...', '...']);
  assert.equal(nextDay(p, firstDay(p, cells(['rrg', '...', '...']))).cells[4], RED);
});
test('the faces tell the truth about tomorrow', () => {
  for (let n = 1; n <= LEVELS; n += 7) {
    const lv = levelFor(n);
    const day = firstDay(lv.dish, lv.start);
    const next = nextDay(lv.dish, day);
    fates(lv.dish, day).forEach((f, i) => assert.equal(f === 'lives' || f === 'born', next.cells[i] > 0));
  }
});
test('virus colonies never die alone', () => {
  for (const shape of COLONIES) {
    const d = { w: 9, h: 9, tiles: Array(81).fill(0), wrap: false };
    const start = Array(81).fill(0);
    shape.forEach(([x, y]) => (start[(y + 3) * 9 + x + 2] = RED));
    assert.ok(grow(d, start, 30)[30].cells.filter(Boolean).length >= 3);
  }
});
test('all 600 levels: the answer wins, fewer seeds never do, the count of answers is right', () => {
  let slow = 0;
  for (let n = 1; n <= LEVELS; n++) {
    const t = performance.now();
    const lv = levelFor(n);
    slow = Math.max(slow, performance.now() - t);
    const run = (c) => grow(lv.dish, plant(lv.start, c), lv.days);
    assert.ok(reached(lv, run(lv.answer)).win, `level ${n}`);
    assert.equal(lv.answer.length, lv.seeds);
    for (let k = 0; k < lv.seeds; k++) assert.ok(!choices(lv.spots, k).some((c) => wins(lv, run(c))), `level ${n} with ${k}`);
    const all = choices(lv.spots, lv.seeds);
    const good = all.filter((c) => { const w = wins(lv, run(c)); assert.equal(w, reached(lv, run(c)).win); return w; });
    assert.equal(good.length, lv.answers, `level ${n}`);
    assert.equal(lv.boss, isBoss(n));
    assert.ok(lv.spots.every((i) => lv.dish.tiles[i] === 0), `level ${n}: seeds go on plain squares`);
  }
  console.log('slowest level to open:', slow.toFixed(0), 'ms');
});
test('levels get harder', () => {
  const part = (a, b) => { let s = 0; for (let n = a; n <= b; n++) s += hardness(levelFor(n)); return s / (b - a + 1); };
  const steps = [[1, 5], [6, 20], [21, 60], [61, 160], [161, 380], [381, 600]].map(([a, b]) => part(a, b));
  console.log('hardness:', steps.map((x) => x.toFixed(1)).join(' '));
  steps.forEach((x, i) => i && assert.ok(x > steps[i - 1], steps.join(' ')));
});
test('something new on every level from 2 to 17', () => {
  for (let n = 2; n <= 17; n++) assert.ok(isBoss(n) || TWISTS.some((t) => t.n === n && twistsFor(n)[0] === t.t), String(n));
});
test('a year of daily dishes', () => {
  let slow = 0;
  for (let i = 0; i < 366; i++) {
    const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
    const t = performance.now();
    const lv = dailyFor(day);
    slow = Math.max(slow, performance.now() - t);
    assert.ok(reached(lv, grow(lv.dish, plant(lv.start, lv.answer), lv.days)).win, day);
  }
  console.log('slowest daily:', slow.toFixed(0), 'ms');
});
test('creatures are known, whichever way they are turned, and really do go on living', async () => {
  const { ALBUM, CREATURES, creaturesIn } = await import('../src/engine/creatures.ts');
  assert.equal(ALBUM.length, 15);
  for (const c of CREATURES) {
    const w = 12;
    const start = Array(144).fill(0);
    c.rows.forEach((r, y) => [...r].forEach((k, x) => { if (k === '#') start[(x + 4) * w + y + 4] = GREEN; })); // turned on its side
    assert.deepEqual(creaturesIn(start, w).map((f) => f.name), [c.name]);
    const days = grow({ w, h: 12, tiles: Array(144).fill(0), wrap: true }, start, 4);
    days.forEach((d, i) => assert.equal(creaturesIn(d.cells, w)[0]?.name, c.name, `${c.name} on day ${i}`));
  }
  assert.deepEqual(creaturesIn(Array(9).fill(1), 3), []);
});
