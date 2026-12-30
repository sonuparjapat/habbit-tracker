// Plays every night with the test bot and draws its frames with a STRICT fake Skia.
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
  drawImageRect(i, a, b, p) { calls++; if (!i || !i.__image || !isRect(a) || !isRect(b) || !isPaint(p)) fail('drawImageRect', [!!i, a, b, !!p]); },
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
  Surface: { Make(w, h) { num('Surface', [w, h]); return { getCanvas: () => canvas, flush() {}, makeImageSnapshot: () => ({ __image: true }) }; } },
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

const { drawWorld } = await import('../src/components/world.ts');
const { NIGHTS, noMeta, setView } = await import('../src/engine/glow.ts');
const { playBot } = await import('./bot.mjs');

// phone sizes, upright and sideways (the game shows 560 world units from top to bottom)
const SCREENS = [
  [390, 844],
  [844, 390],
  [360, 640],
];

test('every night, endless and daily draw with no bad values (strict like native Skia)', () => {
  // the first 12 nights, the first and the Hard last night of every world colour, and the very last nights
  const picks = [...Array.from({ length: 12 }, (_, i) => i + 1), ...Array.from({ length: 8 }, (_, w) => [12 * w + 13, 12 * w + 24]).flat(), 300, NIGHTS - 1, NIGHTS];
  const cfgs = [...picks.map((n) => ({ mode: 'night', night: n, seed: 11 + n, meta: noMeta() })), { mode: 'endless', night: 1, seed: 5, meta: noMeta() }, { mode: 'daily', night: 1, seed: 9, meta: noMeta() }];
  for (const cfg of cfgs) {
    let f = 0;
    playBot(cfg, {
      skill: 0.9,
      maxSeconds: cfg.mode === 'endless' ? 240 : 400,
      onFrame: (w) => {
        if (f++ % 15) return;
        const [sw, sh] = SCREENS[f % SCREENS.length];
        const scale = sh / 560;
        setView(w, sw / scale / 2, 560 / 2);
        for (const lowFx of [false, true]) {
          assert.doesNotThrow(() => drawWorld(w, { w: sw, h: sh, scale, lowFx, glow: ['#FF8A3D', '#4FE3FF', undefined][f % 3] }), `${cfg.mode} ${cfg.night} at ${w.t.toFixed(1)}s on ${sw}×${sh}`);
        }
      },
    });
  }
  assert.ok(calls > 100000, `drew ${calls} things`);
});
