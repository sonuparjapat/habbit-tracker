// Draws every paper, fold, punch, table and beast with a STRICT fake Skia.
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
const { paperPicture, stepsPicture, shelfPicture, tablePicture, beastPicture, cellAt } = await import('../src/components/paint.ts');
const { PAPERS } = await import('../src/theme.ts');
const { levelFor, dailyLevel, rushRound } = await import('../src/engine/levels.ts');

test('every paper design draws at every moment of folding, punching and opening', () => {
  const papers = [];
  for (const n of [1, 4, 6, 7, 8, 9, 10, 11, 13, 16, 17, 60, 173, 400, 599, 600]) for (const r of levelFor(n).rounds) papers.push(r.paper, ...r.options);
  papers.push(...dailyLevel('2026-12-29').rounds.map((r) => r.paper), rushRound(0, 5).paper, rushRound(30, 5).paper);
  let most = 0;
  papers.forEach((b, i) => {
    for (const holes of ['made', 'all', 'none'])
      for (let p = 0; p <= b.ops.length; p += 0.24) {
        calls = 0;
        paperPicture(b, p, 200, { paper: i % PAPERS.length, holes, dots: true, creases: true, clock: p, spots: [{ x: 0, y: 1, color: '#FFFFFF', pulse: i % 2 === 0 }] });
        most = Math.max(most, calls);
      }
  });
  assert.equal(depth, 0, 'every save has its restore');
  assert.ok(most < 1500, `${most} shapes in one frame`);
  console.log(`  ${papers.length} papers, at most ${most} shapes in one frame`);
});
test('odd values never reach native Skia', () => {
  const b = levelFor(8).rounds[0].paper;
  for (const p of [NaN, -3, 99, undefined]) paperPicture(b, p, 200, { paper: 99, holes: 'made' });
  paperPicture(b, 1, 0, { paper: 0, holes: 'all' });
});
test('all tables and beasts draw, upright, sideways and with no size yet', () => {
  for (let w = 0; w < 9; w++) for (const [a, b] of [[390, 844], [844, 390], [0, 0]]) tablePicture(w, a, b);
  for (let k = 0; k < 60; k++) for (const hurt of [0, 0.5, 1]) beastPicture(k, 150, 90, k * 0.3, hurt);
});
test('step strips and the collection shelf draw', () => {
  const b = levelFor(17).rounds[0].paper;
  stepsPicture(b, b.ops.map((_, k) => k + 1), 40, 4, { paper: 3, holes: 'made' });
  const spots = PAPERS.map((_, i) => ({ x: i * 50, y: 40, on: i % 2 === 0 }));
  for (const kind of ['papers', 'beasts']) shelfPicture(b, kind, spots, 56, 390, 300);
});
test('a tap finds the square under the finger', () => {
  assert.deepEqual(cellAt(100, 100, 200, 4), { x: 2, y: 2 });
  assert.deepEqual(cellAt(13, 187, 200, 4), { x: 0, y: 3 });
  assert.equal(cellAt(3, 3, 200, 4).x, -1);
});
