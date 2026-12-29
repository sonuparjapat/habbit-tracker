// Draws the trainer, every room, the timer ring and the plate with a STRICT fake Skia.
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
    setMaskFilter(m) { if (!(m && m.__mask)) fail('setMaskFilter', [m]); },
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
    const c = new Float32Array(4);
    c[COLOR] = true;
    return c;
  },
  XYWHRect(x, y, w, h) { num('XYWHRect', [x, y, w, h]); return { __rect: true }; },
  RRectXY(r, rx, ry) { if (!isRect(r)) fail('RRectXY', [r]); num('RRectXY', [rx, ry]); return { __rrect: true }; },
  PathBuilder: { Make: makeBuilder },
  MaskFilter: { MakeBlur(style, sigma, ctm) { num('blur', [style, sigma]); if (sigma <= 0 || typeof ctm !== 'boolean') fail('blur', [sigma, ctm]); return { __mask: true }; } },
  Shader: {
    MakeRadialGradient(a, rad, cols, pos) {
      num('radial', [a.x, a.y, rad, ...pos]);
      for (const c of cols) if (!c || c[COLOR] !== true) fail('gradient colour', [c]);
      return { __shader: true };
    },
    MakeLinearGradient(a, b, cols, pos, mode) {
      num('gradient', [a.x, a.y, b.x, b.y, mode, ...pos]);
      if (pos.length !== cols.length) fail('gradient places', [pos.length, cols.length]);
      for (const c of cols) if (!c || c[COLOR] !== true) fail('gradient colour', [c]);
      return { __shader: true };
    },
  },
};
mock.module('@shopify/react-native-skia', {
  namedExports: {
    Skia,
    BlurStyle: { Normal: 0 },
    TileMode: { Clamp: 0 },
    PaintStyle: { Fill: 0, Stroke: 1 },
    FillType: { Winding: 0, EvenOdd: 1 },
    ClipOp: { Difference: 0, Intersect: 1 },
    createPicture(fn, rect) {
      if (!isRect(rect)) fail('createPicture rect', [rect]);
      fn(canvas);
      return { __picture: true };
    },
  },
});
const { trainerPicture, roomPicture, ringPicture, platePicture, matOf } = await import('../src/components/paint.ts');
const { MOVES } = await import('../src/trainer/library.ts');
const { poseAt } = await import('../src/trainer/moves.ts');
const { frameFor, TRAINERS } = await import('../src/trainer/shape.ts');
const { MEALS } = await import('../src/engine/food.ts');

test('every exercise draws from all sides, for both trainers', () => {
  for (const m of MOVES) for (const [i, turn] of [0, 77, 181, 290].entries()) {
    const cam = frameFor(m.keys.map((k) => k.p), m.view + turn, 360, 300);
    for (const t of [0, 0.4, 1.3]) trainerPicture(poseAt(m, t), cam, TRAINERS[i % 2].look, m.muscles, m.gear, 360, 300, matOf(m.section));
  }
  assert.ok(calls > 30000, `${calls} drawings`);
});
test('rooms, rings and plates draw at every size', () => {
  for (const s of ['home', 'gym', 'yoga', 'stretch']) for (const [w, h] of [[320, 200], [390, 460], [500, 390], [800, 300], [1, 1]]) roomPicture(s, w, h);
  for (const part of [-1, 0, 0.001, 0.3, 1, 2, NaN]) ringPicture(150, part, '#FF7A4D', 12);
  for (const m of MEALS) platePicture(200, m.parts);
  platePicture(200, []);
  assert.equal(depth, 0);
});
