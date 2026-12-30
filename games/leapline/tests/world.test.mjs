// Draws every world, outfit, trail and runner pose with a STRICT fake Skia.
// On a phone, native Skia crashes the whole app ("Value is undefined, expected an Object") when a
// drawing call gets undefined, NaN or a missing paint or colour, while the web version quietly
// ignores it. So the browser can't catch those bugs, but this test does.
// Run with: node --test --experimental-test-module-mocks tests/world.test.mjs  (npm test does this)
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
const isPicture = (p) => p && p.__picture === true;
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
  drawPicture(p) { calls++; if (!isPicture(p)) fail('drawPicture', [p]); },
  clipPath(p, op, aa) { calls++; if (!isPath(p) || typeof op !== 'number' || typeof aa !== 'boolean') fail('clipPath', [!!p, op, aa]); },
  save() { depth++; },
  restore() { depth--; if (depth < 0) fail('restore without save', []); },
  rotate(deg, x, y) { num('rotate', [deg, x, y]); },
  scale(x, y) { num('scale', [x, y]); if (x === 0 || y === 0) fail('scale by zero', [x, y]); },
  translate(x, y) { num('translate', [x, y]); },
};
const Skia = {
  Paint: makePaint,
  Color(hex) {
    if (typeof hex !== 'string') return hex; // like the real one: anything else is passed straight on
    if (!/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex)) fail('Color', [hex]);
    if (hex.toUpperCase() === '#FF00FF') fail('a missing colour (drawn as pink)', [hex]);
    const c = new Float32Array(4);
    c[COLOR] = true;
    return c;
  },
  XYWHRect(x, y, w, h) { num('XYWHRect', [x, y, w, h]); return { __rect: true }; },
  RRectXY(r, rx, ry) { if (!isRect(r)) fail('RRectXY', [r]); num('RRectXY', [rx, ry]); return { __rrect: true }; },
  PathBuilder: { Make: makeBuilder },
  Shader: {
    MakeRadialGradient(p, r, cols, pos) {
      num('radial', [p.x, p.y, r, ...pos]);
      if (pos.length !== cols.length) fail('radial stops', [cols.length, pos.length]);
      for (const c of cols) if (!c || c[COLOR] !== true) fail('radial colour', [c]);
      return { __shader: true };
    },
    MakeLinearGradient(a, b, cols, pos) {
      num('gradient', [a.x, a.y, b.x, b.y, ...pos]);
      if (pos.length !== cols.length) fail('gradient stops', [cols.length, pos.length]);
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
    ClipOp: { Difference: 0, Intersect: 1 },
    createPicture(fn, rect) {
      if (!isRect(rect)) fail('createPicture rect', [rect]);
      const before = depth;
      fn(canvas);
      if (depth !== before) fail('save and restore do not match', [before, depth]);
      return { __picture: true };
    },
  },
});

const { cameraFor, drawWorld, emit, poseOf } = await import('../src/components/world.ts');
const { LEVELS, PER_WORLD, PRESS, RELEASE, SLIDE, dailyLevel, endlessLevel, extendEndless, feed, levelFor, newRun, step } = await import('../src/engine/run.ts');
const { OUTFITS, SKINS, TRAILS } = await import('../src/theme.ts');

// phone sizes, upright and sideways
const SCREENS = [
  [844, 390],
  [390, 844],
  [640, 360],
  [1280, 800],
];

function drawAll(r, look, label, flagX) {
  for (const [w, h] of SCREENS) {
    for (const lowFx of [false, true]) {
      const v = cameraFor(r, w, h, { lift: 0 }, 1 / 60, lowFx, 0.4, flagX);
      assert.doesNotThrow(() => drawWorld(r, v, look), `${label} on ${w}×${h}${lowFx ? ' (smooth mode)' : ''}`);
    }
  }
}

test('every world (all places, day, dusk and night) draws with no bad values along the whole track', () => {
  for (let w = 0; w < LEVELS / PER_WORLD; w++) {
    const lv = levelFor(w * PER_WORLD + 7);
    const r = newRun(lv, 3);
    const at = { i: 0 };
    const look = { outfit: w % OUTFITS.length, trail: w % TRAILS.length, skin: w % SKINS.length };
    for (let f = 0; f < 60 * 70 && !r.done; f++) {
      feed(r, lv.script, at);
      step(r);
      emit(r, r.events, look, false);
      if (f % 25 === 0) drawAll(r, look, `world ${w + 1} at x ${r.x.toFixed(1)}`);
    }
    assert.equal(r.done, true);
    for (let f = 0; f < 90; f++) step(r); // the finish tape and the cheer
    drawAll(r, look, `world ${w + 1} after the finish`);
  }
  assert.ok(calls > 100000, `drew ${calls} things`);
});

test('every outfit and trail draws, in every pose: run, jump, double jump, slide, stumble, fall', () => {
  const lv = levelFor(300);
  for (let o = 0; o < OUTFITS.length; o++) {
    for (let t = 0; t < TRAILS.length; t++) {
      const look = { outfit: o, trail: t, skin: (o + t) % SKINS.length };
      const r = newRun(lv, 2);
      // jump, double jump, then slide, then do nothing and hit things until out of hearts
      const plan = { 5: PRESS, 8: RELEASE, 20: PRESS, 23: RELEASE, 90: SLIDE };
      for (let f = 0; f < 60 * 60 && !r.over; f++) {
        if (plan[f]) r.q.push(plan[f]);
        step(r);
        emit(r, r.events, look, f % 2 === 0);
        if (f % 7 === 0 || r.events.length) {
          const pose = poseOf(r);
          for (const val of Object.values(pose)) if (typeof val === 'number') assert.ok(Number.isFinite(val), `pose ${JSON.stringify(pose)}`);
          drawAll(r, look, `outfit ${o} trail ${t} frame ${f}`);
        }
      }
      assert.ok(r.over, 'the run ended');
      drawAll(r, look, `outfit ${o} trail ${t} at the end`);
    }
  }
});

test('the daily track and endless (with the record flag) draw', () => {
  const look = { outfit: 0, trail: 0, skin: 0 };
  const d = dailyLevel('2027-03-14');
  const r = newRun(d, 3);
  drawAll(r, look, 'daily start');
  const lv = endlessLevel(99);
  const e = newRun(lv, 3);
  const at = { i: 0 };
  for (let f = 0; f < 60 * 40; f++) {
    feed(e, lv.script, at);
    step(e);
    extendEndless(e);
    if (f % 40 === 0) drawAll(e, look, `endless at ${e.x.toFixed(0)} m`, 120);
  }
});
