// Draws every place, every car and many camera positions with a STRICT fake Skia.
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
    createPicture(fn, rect) {
      if (!isRect(rect)) fail('createPicture rect', [rect]);
      const before = depth;
      fn(canvas);
      if (depth !== before) fail('save and restore do not match', [before, depth]);
      return { __picture: true };
    },
  },
});

const { drawWorld } = await import('../src/components/world.ts');
const { STAGE_KEYS, VEHICLE_KEYS, createRun, noLevels, step } = await import('../src/engine/hill.ts');

// phone sizes, upright and sideways
const SCREENS = [
  [390, 844],
  [844, 390],
  [360, 640],
  [1280, 800],
];

test('every place and car draws with no bad values, from the start line onward (strict like native Skia)', () => {
  for (const stage of STAGE_KEYS) {
    for (const vehicle of VEHICLE_KEYS) {
      const run = createRun({ seed: 7, stage, vehicle, levels: noLevels(), mode: 'free' });
      for (let f = 0; f < 600; f++) {
        // full gas, so the car moves along; draw every 20th frame from several camera spots
        step(run, f % 120 < 90 ? 1 : -0.5, 1 / 60);
        if (f % 20) continue;
        const p = run.chassis.getPosition();
        for (const [w, h] of SCREENS) {
          const k = Math.min(w / 13, h / 8);
          for (const dx of [-40, -8, 0, 6]) {
            for (const lowFx of [false, true]) {
              assert.doesNotThrow(() => drawWorld(run, { w, h, k, camX: p.x + dx, camY: p.y, lowFx }), `${stage} / ${vehicle} at x ${(p.x + dx).toFixed(1)} on ${w}×${h}${lowFx ? ' (smooth mode)' : ''}`);
            }
          }
        }
      }
    }
  }
  assert.ok(calls > 100000, `drew ${calls} things`);
});

test('a frame stays light: details are drawn once and then only placed', () => {
  for (const [stage, vehicle] of [['hills', 'jeep'], ['jungle', 'monster'], ['volcano', 'buggy'], ['comet', 'rover']]) {
    const run = createRun({ seed: 7, stage, vehicle, levels: noLevels(), mode: 'free' });
    for (let f = 0; f < 200; f++) step(run, 1, 1 / 60);
    const p = run.chassis.getPosition();
    for (const [lowFx, most] of [[false, 330], [true, 110]]) {
      const v = { w: 844, h: 390, k: 48, camX: p.x + 60, camY: p.y, lowFx };
      drawWorld(run, v); // the first time it also draws the details
      const before = calls;
      drawWorld(run, v);
      assert.ok(calls - before < most, `${stage}${lowFx ? ' (smooth mode)' : ''}: ${calls - before} drawing calls in a frame`);
    }
  }
});

test('a crashed car and the end of a drive still draw', () => {
  for (const stage of STAGE_KEYS) {
    const run = createRun({ seed: 3, stage, vehicle: 'jeep', levels: noLevels(), mode: 'free' });
    run.over = 'crash';
    const p = run.chassis.getPosition();
    assert.doesNotThrow(() => drawWorld(run, { w: 844, h: 390, k: 48, camX: p.x, camY: p.y, lowFx: false }));
  }
});

test('every road event draws in every place, with the chaser, the rival, the gates and the best flag', async () => {
  const { COMMON } = await import('../src/engine/events.ts');
  for (const stage of STAGE_KEYS) {
    for (const key of [...COMMON, 'rival']) {
      const run = createRun({ seed: 7, stage, vehicle: 'jeep', levels: noLevels(), mode: 'free', events: Array(8).fill(key === 'rival' ? 'gold' : key) });
      for (let f = 0; f < 240; f++) {
        run.dist = Math.max(run.dist, (key === 'rival' ? 1020 : 75) + 1); // jump straight into the zone
        step(run, 1, 1 / 60);
        if (f % 30) continue;
        const p = run.chassis.getPosition();
        for (const [w, h] of SCREENS)
          for (const dx of [0, 70]) for (const lowFx of [false, true]) assert.doesNotThrow(() => drawWorld(run, { w, h, k: Math.min(w / 13, h / 8), camX: p.x + dx, camY: p.y, lowFx, best: 60 }), `${stage} / ${key}`);
      }
      assert.equal(run.zone?.key, key);
    }
  }
});
