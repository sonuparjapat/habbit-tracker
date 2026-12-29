/**
 * Turns a skeleton into a picture: every body part is a set of balls in 3D, and its outline is the
 * tight band around those balls as the camera sees them. That gives a solid-looking body from every side.
 * It only returns shapes and colours, so the app (Skia) and the tests can both use it.
 */
import { add, dot, skeleton, sub, unit, type P3, type Pose } from './body.ts';
import type { Muscle } from './moves.ts';

export type Look = { skin: string; hair: string; top: string; bottom: string; shoe: string };
export const LOOK: Look = { skin: '#E0A47C', hair: '#2E1D18', top: '#18B8A6', bottom: '#27304F', shoe: '#FFFFFF' };
/** `shadow` shapes come first and are painted together as one shape, so they never look spotted. */
export type Shape2 = { pts: number[]; color: string; alpha: number; shadow?: boolean };
type Ball = [P3, number];
type Part = { balls: Ball[]; color: string; near?: number; glow?: boolean };
export type Camera = { turn: number; tilt: number; size: number; cx: number; cy: number; aim: P3 };

const DEG = Math.PI / 180;
export function mix(a: string, b: string, t: number) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  return '#' + [16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t).toString(16).padStart(2, '0')).join('');
}
/** 3D → screen: [x, y, scale, depth] */
export function project(c: Camera, p: P3): [number, number, number, number] {
  const q = sub(p, c.aim), a = c.turn * DEG, b = c.tilt * DEG;
  const x = q[0] * Math.cos(a) - q[2] * Math.sin(a), z = q[0] * Math.sin(a) + q[2] * Math.cos(a);
  const y = q[1] * Math.cos(b) - z * Math.sin(b), d = q[1] * Math.sin(b) + z * Math.cos(b);
  const k = (c.size * 5) / (5 - d);
  return [c.cx + x * k, c.cy - y * k, k, d];
}
/** The band around some circles. */
function hull(circles: [number, number, number][]): number[] {
  const pts: [number, number][] = [];
  for (const [x, y, r] of circles) for (let i = 0; i < 20; i++) pts.push([x + Math.cos((i / 20) * Math.PI * 2) * r, y + Math.sin((i / 20) * Math.PI * 2) * r]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turnOf = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const p of list) {
      while (h.length > 1 && turnOf(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(pts), ...half(pts.reverse())].flat();
}
const mid = (a: P3, b: P3, t = 0.5): P3 => add(a, sub(b, a), t);

export function drawTrainer(p: Pose, cam: Camera, look: Look = LOOK, muscles: Muscle[] = [], gear?: 'dumbbells', glow = 1): Shape2[] {
  const s = skeleton(p), out: Shape2[] = [], parts: Part[] = [];
  const on = (m: Muscle) => muscles.includes(m);
  const side = unit(sub(s.shoulder.l, s.shoulder.r)), hipSide = unit(sub(s.hipJ.l, s.hipJ.r));
  const up = unit(sub(s.chest, s.waist));
  for (const k of ['l', 'r'] as const) {
    const sg = k === 'l' ? 1 : -1, calf = add(mid(s.knee[k], s.ankle[k], 0.3), unit(sub(mid(s.hipJ[k], s.ankle[k]), s.knee[k])), 0.012);
    parts.push({ balls: [[s.hipJ[k], 0.088], [mid(s.hipJ[k], s.knee[k], 0.35), 0.082], [s.knee[k], 0.056]], color: look.bottom, glow: on('legs') });
    parts.push({ balls: [[s.knee[k], 0.053], [calf, 0.055], [mid(s.knee[k], s.ankle[k], 0.75), 0.038]], color: look.bottom });
    parts.push({ balls: [[mid(s.knee[k], s.ankle[k], 0.72), 0.036], [s.ankle[k], 0.033]], color: look.skin });
    parts.push({ balls: [[s.ankle[k], 0.037], [s.heel[k], 0.036], [s.toe[k], 0.03]], color: look.shoe });
    // sleeve, arm, forearm and hand
    const cap = add(s.shoulder[k], side, 0.012 * sg);
    parts.push({ balls: [[cap, 0.062], [mid(s.shoulder[k], s.elbow[k], 0.42), 0.05]], color: look.top, glow: on('shoulders') });
    parts.push({ balls: [[mid(s.shoulder[k], s.elbow[k], 0.36), 0.046], [s.elbow[k], 0.037]], color: look.skin, glow: on('arms') });
    parts.push({ balls: [[s.elbow[k], 0.037], [mid(s.elbow[k], s.wrist[k], 0.3), 0.039], [s.wrist[k], 0.025]], color: look.skin });
    parts.push({ balls: [[s.wrist[k], 0.026], [mid(s.wrist[k], s.fist[k], 0.7), 0.036]], color: look.skin });
    if (gear) {
      const bar = Math.abs(dot(unit(sub(s.wrist[k], s.elbow[k])), side)) > 0.8 ? s.chestFwd : side, g = s.fist[k];
      const e = (q: number): P3 => add(g, bar, q);
      parts.push({ balls: [[e(-0.1), 0.014], [e(0.1), 0.014]], color: '#C9D2E0' });
      for (const q of [-1, 1]) parts.push({ balls: [[e(q * 0.085), 0.052], [e(q * 0.14), 0.052]], color: '#3B4460', near: 0.01 });
    }
  }
  const f = s.chestFwd, hf = s.hipFwd;
  parts.push({ balls: [[add(s.hipJ.l, hf, -0.01), 0.088], [add(s.hipJ.r, hf, -0.01), 0.088], [add(s.hip, unit(sub(s.waist, s.hip)), 0.08), 0.1], [add(add(s.hip, hf, -0.05), hipSide, 0.05), 0.085], [add(add(s.hip, hf, -0.05), hipSide, -0.05), 0.085]], color: look.bottom, glow: on('glutes') });
  parts.push({ balls: [[add(s.waist, hipSide, 0.055), 0.092], [add(s.waist, hipSide, -0.055), 0.092], [add(add(s.hip, unit(sub(s.waist, s.hip)), 0.07), hipSide, 0.06), 0.092], [add(add(s.hip, unit(sub(s.waist, s.hip)), 0.07), hipSide, -0.06), 0.092]], color: look.top, glow: on('core'), near: 0.01 });
  const ch = add(s.chest, up, -0.1);
  parts.push({ balls: [[add(add(ch, side, 0.075), f, 0.015), 0.098], [add(add(ch, side, -0.075), f, 0.015), 0.098], [add(s.shoulder.l, side, -0.045), 0.062], [add(s.shoulder.r, side, 0.045), 0.062], [add(add(s.waist, up, 0.02), side, 0.045), 0.092], [add(add(s.waist, up, 0.02), side, -0.045), 0.092]], color: look.top, glow: on('chest') || on('back'), near: 0.02 });
  parts.push({ balls: [[add(s.chest, up, 0.0), 0.054], [add(s.neck, s.crown, 0.04), 0.046]], color: look.skin });
  const hd = s.head;
  parts.push({ balls: [[add(hd, s.crown, 0.03), 0.1], [add(add(hd, s.crown, -0.045), s.face, 0.022), 0.072]], color: look.skin, near: 0.03 });

  // the shadow on the floor
  const floor = parts.map((q) => ({ pts: hull(q.balls.map(([c, r]) => { const [x, y, k] = project(cam, [c[0], 0, c[2]]); return [x, y, r * k * 0.8] as [number, number, number]; })), color: '#0B1020', alpha: 0.2, shadow: true }));
  out.push(...floor);

  const seen = parts.map((q) => {
    const c = q.balls.map(([a, r]) => { const [x, y, k, d] = project(cam, a); return { x, y, r: r * k, d }; });
    return { q, c, d: c.reduce((a, b) => a + b.d, 0) / c.length + (q.near ?? 0) };
  }).sort((a, b) => a.d - b.d);
  for (const { q, c, d } of seen) {
    // far parts are a little darker, and each part is lit from the upper left
    const base = mix(q.color, '#101428', Math.max(0, Math.min(0.28, 0.1 - d * 0.35)));
    const grow = (k: number, dx: number): number[] => hull(c.map((o) => [o.x + o.r * dx, o.y + o.r * dx, o.r * k]));
    out.push({ pts: grow(1, 0), color: mix(base, '#0E1230', 0.3), alpha: 1 });
    out.push({ pts: grow(0.86, -0.13), color: base, alpha: 1 });
    out.push({ pts: grow(0.5, -0.3), color: mix(base, '#FFFFFF', 0.16), alpha: 0.75 });
    if (q.glow) out.push({ pts: grow(0.78, -0.05), color: '#FF5A3C', alpha: 0.82 * glow });
  }
  return addHead(out, s, cam, look);
}
/** Hair and a simple face, only where the camera can see them. */
function addHead(out: Shape2[], s: ReturnType<typeof skeleton>, cam: Camera, look: Look): Shape2[] {
  const h = s.head, view = (v: P3) => project(cam, add(h, v))[3] - project(cam, h)[3];
  const ear = unit([s.crown[1] * s.face[2] - s.crown[2] * s.face[1], s.crown[2] * s.face[0] - s.crown[0] * s.face[2], s.crown[0] * s.face[1] - s.crown[1] * s.face[0]]);
  const facing = view(s.face), at = (fwd: number, upw: number, sd: number): P3 => add(add(add(h, s.face, fwd), s.crown, upw), ear, sd);
  const blob = (balls: Ball[], color: string, alpha = 1) => out.push({ pts: hull(balls.map(([a, r]) => { const [x, y, k] = project(cam, a); return [x, y, r * k]; })), color, alpha });
  const hair: Ball[] = facing > -0.25 ? [[at(0.03, 0.105, 0.04), 0.042], [at(0.03, 0.105, -0.04), 0.042], [at(-0.05, 0.07, 0.03), 0.078], [at(-0.05, 0.07, -0.03), 0.078], [at(-0.065, -0.01, 0), 0.055]] : [[at(-0.032, 0.06, 0.02), 0.086], [at(-0.032, 0.06, -0.02), 0.086], [at(-0.055, -0.02, 0), 0.06], [at(0.035, 0.105, 0), 0.04]];
  blob(hair, look.hair);
  blob([[at(-0.1, 0.12, 0), 0.046]], mix(look.hair, '#FFFFFF', 0.08));
  if (facing > -0.05)
    for (const k of [1, -1]) {
      const e = at(0.094, 0.012, 0.038 * k);
      if (view(sub(e, h)) > 0.02) blob([[e, 0.013]], '#1B1420');
    }
  if (facing > 0.3) blob([[at(0.088, -0.05, 0.016), 0.006], [at(0.088, -0.05, -0.016), 0.006]], '#A5564A');
  return out;
}
/** A camera that shows a whole exercise: it aims at the middle of everything the body does. */
export function frameFor(poses: Pose[], turn: number, w: number, h: number, tilt = 9): Camera {
  const probe: Camera = { turn, tilt, size: 1, cx: 0, cy: 0, aim: [0, 0, 0] };
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const p of poses) {
    const s = skeleton(p);
    const all: [P3, number][] = [[s.head, 0.17], [s.hip, 0.13], ...(['l', 'r'] as const).flatMap((k): [P3, number][] => [[s.fist[k], 0.08], [s.toe[k], 0.05], [s.heel[k], 0.05], [s.knee[k], 0.07], [s.elbow[k], 0.05]])];
    for (const [q, r] of all) {
      const [x, y] = project(probe, q);
      x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r);
    }
  }
  const size = Math.min((w * 0.88) / (x1 - x0), (h * 0.86) / (y1 - y0), h * 0.52);
  return { turn, tilt, size, cx: w / 2 - ((x0 + x1) / 2) * size, cy: h / 2 - ((y0 + y1) / 2) * size, aim: [0, 0, 0] };
}
