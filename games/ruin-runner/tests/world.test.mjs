// Draws every world, hero, trail, power and mood with a STRICT fake Skia.
// On a phone, native Skia crashes the whole app ("Value is undefined, expected an Object") when a
// drawing call gets undefined, NaN or a missing paint or colour, while the web version quietly
// ignores it. So the browser can't catch those bugs, but this test does.
// Run with: node --test --experimental-test-module-mocks tests/world.test.mjs  (npm test does this)
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const COLOR = Symbol('color');
let calls = 0;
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
  drawPicture(p) { calls++; if (!p || p.__picture !== true) fail('drawPicture', [p]); },
  save() {},
  restore() {},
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
    createPicture(fn, rect) {
      if (!isRect(rect)) fail('createPicture rect', [rect]);
      fn(canvas);
      return { __picture: true };
    },
  },
});

const { drawWorld, emit, resetWorld } = await import('../src/components/world.ts');
const { PER_WORLD, dailyLevel, endlessLevel, extendEndless, feed, levelFor, newRun, step } = await import('../src/engine/run.ts');
const { HEROES, SKINS, TRAILS } = await import('../src/theme.ts');

// phone and tablet sizes, upright and sideways, and the small demo pictures
const SCREENS = [[390, 844], [844, 390], [360, 640], [1280, 800], [300, 210]];
function drawAll(r, look, label, flagZ) {
  for (const [w, h] of SCREENS)
    for (const lowFx of [false, true]) assert.doesNotThrow(() => drawWorld(r, { w, h, lowFx, shake: 0.7, flagZ }, look), `${label} on ${w}x${h}${lowFx ? ' (smooth mode)' : ''}`);
}
function runThrough(lv, look, label, every = 40, seconds = 100, flagZ) {
  resetWorld();
  const r = newRun(lv, 3), at = { i: 0 };
  for (let f = 0; f < 60 * seconds && !r.won && !r.over; f++) {
    feed(r, at);
    step(r);
    emit(r, r.events, look, f % 3 === 0, 1 / 60);
    if (f % every === 0 || r.events.some((e) => e.type === 'turn' || e.type === 'orb')) drawAll(r, look, `${label} at ${r.z.toFixed(1)}`, flagZ);
    extendEndless(r);
  }
  for (let f = 0; f < 60; f++) step(r);
  drawAll(r, look, `${label} after the end`, flagZ);
  return r;
}
const lookOf = (i) => ({ hero: i % HEROES.length, trail: i % TRAILS.length, skin: i % SKINS.length });

test('every world (eight places, by day, dusk and night) draws with no bad values', () => {
  for (let w = 0; w < 24; w++) assert.ok(runThrough(levelFor(w * PER_WORLD + 7), lookOf(w), `world ${w + 1}`, 70).won);
  assert.ok(calls > 100000, `drew ${calls} things`);
});
test('every new idea and every boss draws', () => {
  for (let n = 1; n <= 20; n++) runThrough(levelFor(n), lookOf(n), `level ${n}`, 50);
  for (const n of [30, 40, 50]) runThrough(levelFor(n), lookOf(n), `boss ${n}`, 60);
});
test('every hero draws while running, jumping, sliding, flying, hurt and out of hearts', () => {
  for (let h = 0; h < HEROES.length; h++) {
    const look = lookOf(h);
    const r = newRun(levelFor(100 + h), 2);
    resetWorld();
    const plan = { 5: 'U', 60: 'D', 100: 'L', 140: 'U', 146: 'D' };
    if (h % 2) Object.assign(r, { fly: 2, shield: true, magnet: 5 });
    for (let f = 0; f < 60 * 30 && !(r.over && r.endT > 0.5); f++) {
      if (plan[f]) r.q.push(plan[f]);
      step(r);
      emit(r, r.events, look, false, 1 / 60);
      if (f % 9 === 0 || r.events.length) drawAll(r, look, `hero ${h} frame ${f}`);
    }
    assert.ok(r.over);
  }
});
test('endless (through all places, with the record flag) and the daily path draw', () => {
  const r = runThrough(endlessLevel(5), lookOf(3), 'endless', 90, 150, 400);
  assert.ok(r.z > 1500);
  runThrough(dailyLevel('2027-01-01'), lookOf(4), 'daily', 60);
});
test('a frame stays light enough for older phones', () => {
  for (const lowFx of [false, true]) {
  let most = 0, sum = 0, frames = 0;
  for (const n of [14, 33, 58, 76, 140, 233]) {
    resetWorld();
    const r = newRun(levelFor(n), 9), at = { i: 0 };
    for (let f = 0; f < 1500 && !r.won; f++) {
      feed(r, at);
      step(r);
      emit(r, r.events, lookOf(n), false, 1 / 60);
      if (f % 10) continue;
      const before = calls;
      drawWorld(r, { w: 390, h: 844, lowFx, shake: 0 }, lookOf(n));
      most = Math.max(most, calls - before);
      sum += calls - before;
      frames++;
    }
  }
  console.log(`shapes per frame${lowFx ? ' (smooth mode)' : ''}: ${Math.round(sum / frames)} on average, ${most} at most`);
  assert.ok(sum / frames < (lowFx ? 260 : 420) && most < 800, `${sum / frames} ${most}`);
  }
});
test('a wrong or missing choice of hero, trail or skin still draws', () => {
  const r = newRun(levelFor(5), 3);
  for (let f = 0; f < 60; f++) step(r);
  drawAll(r, { hero: 99, trail: 99, skin: 99 }, 'unknown look');
});
