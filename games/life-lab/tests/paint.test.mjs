// Draws every kind of dish, cell, virus, bench and card with a STRICT fake Skia.
// On a phone, native Skia crashes the whole app ("Value is undefined, expected an Object") when a
// drawing call gets undefined, NaN or a missing paint or colour, while the web version quietly
// ignores it. So the browser can't catch those bugs, but this test does.
// Run with: node --test --experimental-test-module-mocks tests/paint.test.mjs  (npm test does this)
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const COLOR = Symbol('color');
let calls = 0;
let depth = 0;
const fail = (what, args) => {
  throw new Error(`${what} got a bad value: ${JSON.stringify(args, (_, v) => (v === undefined ? 'UNDEFINED' : typeof v === 'number' && !Number.isFinite(v) ? String(v) : v))}`);
};
const num = (what, args) => {
  for (const a of args) if (typeof a !== 'number' || !Number.isFinite(a)) fail(what, args);
};
const isPaint = (p) => p && p.__paint === true;
const isRect = (r) => r && r.__rect === true;
const isPath = (p) => p && p.__path === true;

function makePaint() {
  return {
    __paint: true,
    setAntiAlias(b) { if (typeof b !== 'boolean') fail('setAntiAlias', [b]); },
    setStyle(s) { num('setStyle', [s]); },
    setStrokeCap(s) { num('setStrokeCap', [s]); },
    setStrokeWidth(w) { num('setStrokeWidth', [w]); },
    setAlphaf(a) { num('setAlphaf', [a]); if (a < 0 || a > 1.0001) fail('setAlphaf range', [a]); },
    setColor(c) { if (!c || c[COLOR] !== true) fail('setColor', [c]); },
    setShader(s) { if (s !== null && !(s && s.__shader)) fail('setShader', [s]); },
  };
}
function makeBuilder() {
  let n = 0;
  return {
    moveTo(x, y) { num('moveTo', [x, y]); n++; return this; },
    lineTo(x, y) { num('lineTo', [x, y]); n++; return this; },
    close() { return this; },
    setFillType(f) { num('setFillType', [f]); return this; },
    build() { if (n === 0) fail('empty path', []); return { __path: true }; },
  };
}
const canvas = {
  drawRect(r, p) { calls++; if (!isRect(r) || !isPaint(p)) fail('drawRect', [r, !!p]); },
  drawRRect(r, p) { calls++; if (!r || !r.__rrect || !isPaint(p)) fail('drawRRect', [r, !!p]); },
  drawOval(r, p) { calls++; if (!isRect(r) || !isPaint(p)) fail('drawOval', [r, !!p]); },
  drawCircle(x, y, rad, p) { calls++; num('drawCircle', [x, y, rad]); if (!isPaint(p)) fail('drawCircle paint', [p]); },
  drawLine(a, b, c, d, p) { calls++; num('drawLine', [a, b, c, d]); if (!isPaint(p)) fail('drawLine paint', [p]); },
  drawPath(path, p) { calls++; if (!isPath(path) || !isPaint(p)) fail('drawPath', [path, !!p]); },
  clipPath(path, op, aa) { if (!isPath(path) || op !== 1 || typeof aa !== 'boolean') fail('clipPath', [path, op, aa]); },
  save() { depth++; },
  restore() { depth--; },
  rotate(deg, x, y) { num('rotate', [deg, x, y]); },
  translate(x, y) { num('translate', [x, y]); },
  scale(x, y) { num('scale', [x, y]); },
};
const Skia = {
  Paint: makePaint,
  Color(hex) {
    if (typeof hex !== 'string') return hex; // like the real one: anything else is passed straight on
    if (!/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex) || hex === '#FF00FF') fail('Color', [hex]); // pink = our own sign for a bad colour
    const c = new Float32Array(4);
    c[COLOR] = true;
    return c;
  },
  XYWHRect(x, y, w, h) { num('XYWHRect', [x, y, w, h]); return { __rect: true }; },
  RRectXY(r, rx, ry) { if (!isRect(r)) fail('RRectXY', [r]); num('RRectXY', [rx, ry]); return { __rrect: true }; },
  PathBuilder: { Make: makeBuilder },
  Shader: {
    MakeRadialGradient(a, rad, cols, pos) {
      num('radial', [a.x, a.y, rad, ...pos]);
      for (const c of cols) if (!c || c[COLOR] !== true) fail('gradient colour', [c]);
      return { __shader: true };
    },
    MakeLinearGradient(a, b, cols, pos) {
      num('gradient', [a.x, a.y, b.x, b.y, ...pos]);
      if (pos.length !== cols.length) fail('gradient places', [pos, cols.length]);
      for (const c of cols) if (!c || c[COLOR] !== true) fail('gradient colour', [c]);
      return { __shader: true };
    },
  },
};
mock.module('@shopify/react-native-skia', {
  namedExports: {
    Skia,
    PaintStyle: { Fill: 0, Stroke: 1 },
    TileMode: { Clamp: 0 },
    FillType: { Winding: 0, EvenOdd: 1 },
    ClipOp: { Difference: 0, Intersect: 1 },
    createPicture(fn, rect) {
      if (!isRect(rect)) fail('createPicture rect', [rect]);
      fn(canvas);
      return { __picture: true };
    },
  },
});
const { benchPicture, cardsPicture, dishPicture, lifePicture, middleOf, squareAt } = await import('../src/components/paint.ts');
const { LABS, SKINS } = await import('../src/theme.ts');
const { levelFor, plant } = await import('../src/engine/levels.ts');
const { fates, grow } = await import('../src/engine/life.ts');
const { ALBUM } = await import('../src/engine/creatures.ts');

test('every kind of level draws on every day: planning, growing, won and lost', () => {
  let most = 0;
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 40, 95, 200, 333, 500, 600]) {
    const lv = levelFor(n);
    const days = grow(lv.dish, plant(lv.start, lv.answer), lv.days);
    dishPicture(lv.dish, n, 340);
    for (let d = 0; d < days.length; d++)
      for (const p of [0, 0.01, 0.3, 0.7, 1])
        for (const planning of [true, false]) {
          calls = 0;
          const next = !planning && days[d + 1] ? days[d + 1] : null;
          lifePicture({ dish: lv.dish, size: 340, skin: n % SKINS.length, now: days[d], next, p, fates: n === 17 ? null : fates(lv.dish, days[d]), spots: planning ? lv.spots : [], start: lv.start, chosen: lv.answer.slice(1), targets: lv.targets, acid: lv.acid, gems: lv.gems, found: lv.gems.slice(1), glowing: lv.answer, verdict: [null, 'win', 'lose'][d % 3], clock: d * 7.3 + p });
          most = Math.max(most, calls);
        }
  }
  assert.equal(depth, 0, 'every save has its restore');
  assert.ok(most < 1800, most + ' shapes in one frame');
  console.log('  at most', most, 'shapes in one frame');
});
test('odd sizes and numbers never reach native Skia', () => {
  const lv = levelFor(12);
  const days = grow(lv.dish, lv.start, 1);
  for (const size of [0, 1, 20]) {
    dishPicture(lv.dish, -3, size);
    lifePicture({ dish: lv.dish, size, skin: 0, now: days[0], next: days[1], p: 0.5, fates: fates(lv.dish, days[0]), spots: lv.spots, start: lv.start, chosen: [], targets: lv.targets, acid: [], gems: [], found: [], glowing: [], verdict: null, clock: 0 });
  }
});
test('all benches draw, upright, sideways and with no size yet; so do the cards', () => {
  for (let w = -1; w < LABS.length + 1; w++) for (const [a, b] of [[390, 844], [844, 390], [0, 0]]) benchPicture(w, a, b);
  const cards = [...ALBUM.map((a, i) => ({ x: i * 40, y: 30, on: i % 2 === 0, kind: 'creature', skin: i % 8, rows: a.rows })), ...SKINS.map((_, i) => ({ x: i * 40, y: 90, on: i % 2 === 0, kind: 'skin', skin: i })), { x: 9, y: 9, on: true, kind: 'virus', skin: 0 }, { x: 9, y: 9, on: false, kind: 'virus', skin: 0 }];
  cardsPicture(cards, 56, 390, 300);
});
test('a tap finds the square under the finger', () => {
  const { dish } = levelFor(20);
  for (let i = 0; i < dish.tiles.length; i++) {
    const m = middleOf(dish, 340, i);
    assert.equal(squareAt(dish, 340, m.x, m.y), i);
  }
  assert.equal(squareAt(dish, 340, 2, 2), -1);
});
