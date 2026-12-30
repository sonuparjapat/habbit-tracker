/**
 * Draws one frame of a run into a Skia picture: the place (places.ts), the obstacles and coins
 * (things.ts), the runner (runner.ts), and the dust and sparkles (here). Plain TypeScript (no JSX),
 * so tests/world.test.mjs can draw every place with a strict fake Skia that fails on any bad value,
 * like native Skia does.
 */
import { createPicture, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import type { Ev, Run } from '../engine/run.ts';
import { OUTFITS, SKINS, TRAILS } from '../theme.ts';
import { ball, fill, glow, rect, setup, shape, stroke, unit } from './light.ts';
import { air, beside, farAway, ground, palette, sky, type View2 } from './places.ts';
import { drawRunner, poseOf } from './runner.ts';
import { finish, flag, obstacle, pickup } from './things.ts';

export { palette } from './places.ts';
export type { View2 } from './places.ts';
export { drawRunner, poseOf } from './runner.ts';
export type Look = { outfit: number; trail: number; skin: number };

/* ====================================================================================== */
/*                                  dust, sparkles and trails                             */
/* ====================================================================================== */
type Bit = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; hex: string; kind: 'dot' | 'star' | 'ring' | 'leaf' };
const bits = new WeakMap<Run, { list: Bit[]; t: number; n: number }>();
const fxOf = (r: Run) => {
  let f = bits.get(r);
  if (!f) {
    f = { list: [], t: r.t, n: 0 };
    bits.set(r, f);
  }
  return f;
};

/** Turn what just happened into dust, sparkles and rings. Call after every step. */
export function emit(r: Run, events: Ev[], look: Look, lowFx: boolean) {
  const f = fxOf(r);
  const L = f.list;
  const add = (b: Omit<Bit, 'life'>) => L.push({ ...b, life: 0 });
  const trail = TRAILS[look.trail] ?? TRAILS[0];
  for (const e of events) {
    if (e.type === 'land') for (let i = 0; i < (lowFx ? 4 : 10); i++) add({ x: r.x + (Math.random() - 0.5) * 0.6, y: 0.05, vx: (Math.random() - 0.5) * 3, vy: 0.5 + Math.random() * 1.5, max: 0.5, r: 0.08 + Math.random() * 0.08, hex: '#FFFFFF', kind: 'dot' });
    else if (e.type === 'coin') for (let i = 0; i < (lowFx ? 2 : 6); i++) add({ x: r.x + 0.3, y: r.y + 0.9, vx: (Math.random() - 0.3) * 4, vy: (Math.random() - 0.3) * 4, max: 0.4, r: 0.06, hex: '#FFE45C', kind: 'star' });
    else if (e.type === 'hit') for (let i = 0; i < 9; i++) add({ x: r.x + 0.3, y: r.y + 1.1, vx: (Math.random() - 0.2) * 5, vy: (Math.random() - 0.3) * 5, max: 0.5, r: 0.09, hex: i % 2 ? '#FFFFFF' : '#FFD23F', kind: 'star' });
    else if (e.type === 'double' || e.type === 'spring') add({ x: r.x, y: r.y + 0.1, vx: 0, vy: 0, max: 0.35, r: 0.25, hex: e.type === 'spring' ? '#B8F23F' : '#FFFFFF', kind: 'ring' });
    else if (e.type === 'heart') for (let i = 0; i < 8; i++) add({ x: r.x, y: r.y + 1, vx: Math.cos(i) * 3, vy: Math.sin(i) * 3, max: 0.5, r: 0.08, hex: '#FF4F7B', kind: 'star' });
    else if (e.type === 'clear' && e.close && !lowFx) for (let i = 0; i < 5; i++) add({ x: r.x - 0.2, y: r.y + 0.4, vx: -2 - Math.random() * 2, vy: Math.random() * 2, max: 0.35, r: 0.05, hex: '#B8F23F', kind: 'star' });
  }
  // a little trail while running (and in the air for the fancy trails)
  f.n++;
  if (!r.over && (!r.done || r.v > r.vBase * 0.5)) {
    const every = lowFx ? 6 : trail.kind === 'dust' ? 4 : 2;
    if (f.n % every === 0 && (r.mode !== 'air' || trail.kind !== 'dust')) {
      const hex = trail.colors[Math.floor(Math.random() * trail.colors.length)];
      const onGround = r.mode !== 'air';
      add({
        x: r.x - 0.25,
        y: onGround && trail.kind === 'dust' ? 0.05 : r.y + 0.3 + Math.random() * 0.7,
        vx: -1 - Math.random(),
        vy: trail.kind === 'flame' ? 1.2 : trail.kind === 'leaf' ? -0.4 : 0.4 + Math.random() * 0.5,
        max: trail.kind === 'rainbow' ? 0.5 : 0.45,
        r: trail.kind === 'dust' ? 0.09 : 0.07,
        hex,
        kind: trail.kind === 'star' || trail.kind === 'spark' ? 'star' : trail.kind === 'leaf' ? 'leaf' : 'dot',
      });
    }
  }
}

function drawBits(c: SkCanvas, r: Run, X: (x: number) => number, Y: (y: number) => number, k: number) {
  const f = fxOf(r);
  const dt = Math.max(0, Math.min(0.1, r.t - f.t));
  f.t = r.t;
  const L = f.list;
  for (const b of L) {
    b.life += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= (b.kind === 'dot' ? 2 : 5) * dt;
  }
  for (let i = L.length - 1; i >= 0; i--) if (L[i].life >= L[i].max) L.splice(i, 1);
  if (L.length > 140) L.splice(0, L.length - 140);
  for (const b of L) {
    const a = 1 - b.life / b.max;
    const sx = X(b.x), sy = Y(b.y);
    if (b.kind === 'ring') c.drawCircle(sx, sy, (b.r + b.life * 3) * k, stroke(b.hex, 0.06 * k, a * 0.9));
    else if (b.kind === 'star') {
      glow(c, sx, sy, b.r * k * 3.2, b.hex, a * 0.6);
      const s = b.r * k * (0.7 + a);
      unit(c, sx, sy, s, s, () => c.drawPath(shape('spark', () => [0, -1, 0.2, -0.2, 1, 0, 0.2, 0.2, 0, 1, -0.2, 0.2, -1, 0, -0.2, -0.2], true), fill('#FFFFFF', a)));
    } else if (b.kind === 'leaf') {
      c.save();
      c.translate(sx, sy);
      c.rotate(b.life * 400 + b.x * 50, 0, 0);
      c.drawOval(rect(-b.r * k, -b.r * k * 0.45, b.r * k * 2, b.r * k * 0.9), fill(b.hex, a));
      c.restore();
    } else if (b.hex === '#FFFFFF') glow(c, sx, sy, b.r * k * (1.7 + b.life * 4), '#EDE4D6', a * 0.6); // a soft puff of dust
    else {
      glow(c, sx, sy, b.r * k * 2.6, b.hex, a * 0.55);
      ball(c, sx, sy, b.r * k * (0.5 + a * 0.6), b.hex, undefined, a);
    }
  }
}

/* ====================================================================================== */
/*                                         the frame                                      */
/* ====================================================================================== */
export function drawWorld(r: Run, v: View2, look: Look): SkPicture {
  setup();
  return createPicture((c) => paint(c, r, v, look), rect(0, 0, v.w, v.h));
}

function paint(c: SkCanvas, r: Run, v: View2, look: Look) {
  const lv = r.lv, p = palette(lv.world), k = v.k;
  const sh = v.shake > 0 ? Math.sin(r.t * 90) * v.shake * 6 : 0;
  const X = (x: number) => (x - v.camX) * k + sh;
  const Y = (y: number) => v.groundY - y * k;
  const x0 = v.camX - 2, x1 = v.camX + v.w / k + 2;

  sky(c, v, p, r.t);
  farAway(c, v, p, r.t);
  beside(c, v, p, r.t);
  air(c, v, p, r.t);
  // wind lines when the track is fast
  if (!v.lowFx && r.v > 9.4 && !r.done)
    for (let i = 0; i < 6; i++) {
      const lx = ((i * 337 - r.t * 900) % (v.w + 300) + v.w + 300) % (v.w + 300) - 150;
      c.drawLine(lx, v.h * (0.2 + i * 0.07), lx + 1.6 * k, v.h * (0.2 + i * 0.07), stroke('#FFFFFF', 0.03 * k, 0.24));
    }

  // the ground, broken by the holes
  const gaps: [number, number][] = [], parts: [number, number][] = [];
  let from = x0;
  lv.obs.forEach((o, i) => {
    if (o.k !== 'gap' || i < r.firstOb - 4 || o.x + o.w < x0 || o.x > x1) return;
    gaps.push([o.x, o.x + o.w]);
    if (o.x > from) parts.push([from, o.x]);
    from = Math.max(from, o.x + o.w);
  });
  if (from < x1) parts.push([from, x1]);
  ground(c, v, p, parts, gaps, X, r.t);

  if (lv.finish < x1 + 2) finish(c, X(lv.finish), Y(0), k, r.done ? Math.min(1, r.endT * 3) : 0);
  if (v.flagX && v.flagX > x0 && v.flagX < x1) flag(c, X(v.flagX), Y(0), k, r.t);

  for (let i = Math.max(0, r.firstOb - 2); i < lv.obs.length; i++) {
    const o = lv.obs[i];
    if (o.x > x1 + 30) break;
    if (r.cx[i] > x1 + 1 || r.cx[i] + Math.max(o.w, 1) < x0) continue;
    obstacle(c, r, i, X(r.cx[i]), Y(0), k, p, v.lowFx);
  }
  for (let i = Math.max(0, r.firstPick - 2); i < lv.picks.length; i++) {
    const q = lv.picks[i];
    if (q.x > x1 + 1) break;
    if (!r.got[i] && q.x > x0) pickup(c, X(q.x), Y(q.y + Math.sin(r.t * 4 + q.x) * 0.05), k, !!q.heart, r.t, q.x);
  }

  // the runner, the shadow under the feet, and the dust
  const rx = X(r.x);
  if (r.y >= -0.2) {
    const lift = Math.max(0, r.y), size = Math.max(0.24, (r.mode === 'slide' || r.over ? 0.85 : 0.52) - lift * 0.07) * k;
    glow(c, rx + 0.06 * k, Y(-0.03), size, '#04060F', Math.max(0.16, 0.72 - lift * 0.14), size * 0.17);
  }
  drawBits(c, r, X, Y, k);
  const blink = r.invuln > 0 && !r.done && Math.floor(r.t * 14) % 2 === 0;
  drawRunner(c, poseOf(r), rx, Y(r.y), k, OUTFITS[look.outfit] ?? OUTFITS[0], SKINS[look.skin] ?? SKINS[1], blink ? 0.4 : 1, r.t);
  if (r.mode === 'slide' && !v.lowFx) for (let q = 0; q < 4; q++) glow(c, rx - (0.3 + q * 0.3) * k, Y(0.06 + q * 0.04), (0.2 + q * 0.07) * k, '#F2E8DA', 0.55 - q * 0.12);
}

/**
 * The camera: the runner stays a little left of the centre with the track ahead in view,
 * and the view rises gently when the runner flies high off a spring. `cam` keeps the smooth rise between frames.
 */
export function cameraFor(r: Run, w: number, h: number, cam: { lift: number }, dt: number, lowFx: boolean, shake: number, flagX?: number): View2 {
  const k = Math.min(h / 8.4, w / 16);
  const want = Math.max(0, r.y - 1.7) * k * 0.85;
  cam.lift += (want - cam.lift) * Math.min(1, dt * 6);
  return { w, h, k, camX: r.x - (0.27 * w) / k, groundY: h * 0.76 + cam.lift, lowFx, shake, flagX };
}
