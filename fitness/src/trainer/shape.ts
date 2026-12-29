/**
 * Turns a skeleton into a picture: every body part is a set of balls in 3D, and its outline is the
 * tight band around those balls as the camera sees them. That gives a solid-looking body from every side.
 * It only returns shapes and colours, so the app (Skia) and the tests can both use it.
 */
import { add, dot, len, skeleton, sub, unit, type P3, type Pose } from './body.ts';
import type { Gear, Muscle } from './moves.ts';

export type Look = { skin: string; hair: string; top: string; bottom: string; shoe: string; eye: string; lips: string; man?: boolean };
export const LOOK: Look = { skin: '#E0A47C', hair: '#2E1D18', top: '#18B8A6', bottom: '#27304F', shoe: '#F5F6FA', eye: '#6B4226', lips: '#D2555A' };
/** The two trainers. */
export const TRAINERS: { name: string; look: Look }[] = [
  { name: 'Maya', look: LOOK },
  { name: 'Leo', look: { skin: '#B97A50', hair: '#1B1412', top: '#3F7DF6', bottom: '#2B2F3A', shoe: '#F4F6FF', eye: '#3E2618', lips: '#9C5444', man: true } },
];
/** `shadow` shapes come first and are painted together as one shape, so they never look spotted;
 * three `layer`s of different size make the edge of the shadow soft. */
export type Shape2 = { pts: number[]; color: string; alpha: number; shadow?: boolean; shade?: Shade; layer?: number };
/** Soft light across a shape: a colour blend from one point to another. */
export type Shade = { a: [number, number]; b: [number, number]; colors: string[] };
type Ball = [P3, number];
type Part = { balls: Ball[]; color: string; head?: boolean; near?: number; glow?: boolean; gloss?: number; body?: boolean };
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
const ROUND = Array.from({ length: 36 }, (_, i) => [Math.cos((i / 36) * Math.PI * 2), Math.sin((i / 36) * Math.PI * 2)]);
/** The tight band around some circles: in every direction, the point of the circle that sticks out the most. Fast enough for 30 pictures a second. */
function hull(circles: [number, number, number][]): number[] {
  const out: number[] = [];
  for (const [c, s] of ROUND) {
    let best = circles[0], far = -Infinity;
    for (const o of circles) {
      const d = o[0] * c + o[1] * s + o[2];
      if (d > far) { far = d; best = o; }
    }
    out.push(best[0] + best[2] * c, best[1] + best[2] * s);
  }
  return out;
}
/** The exact outline of a few corner points (for the bench). */
function corners(pts: [number, number, number][]): number[] {
  const list = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l: number[][]) => {
    const h: number[][] = [];
    for (const p of l) {
      while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h.flatMap((p) => [p[0], p[1]]);
  };
  return [...half(list), ...half(list.reverse())];
}
/** The light comes from the upper left and a little from the front (screen directions, y goes down). */
const LIGHT = [-0.42, -0.6, 0.68];
export const STOPS = [0, 0.12, 0.28, 0.45, 0.62, 0.8, 0.92, 1];
/** How strong the glow is from edge to edge (two hex digits of transparency). */
const GLOW = ['00', '50', 'B8', 'F0', 'F0', 'A8', '48', '00'];
type Dot2 = { x: number; y: number; r: number };
/**
 * Lights a body part like a real round form. A long part (an arm) is lit like a tube, across its length;
 * a short one (a fist) like a ball. The colour is worked out at eight places from the light side to the dark side.
 */
function shadeOf(c: Dot2[], base: string, gloss = 0.22): Shade {
  let p = c[0], q = c[0], far = 0, big = 0;
  for (const o of c) big = Math.max(big, o.r);
  for (const o of c) for (const o2 of c) { const d = Math.hypot(o.x - o2.x, o.y - o2.y); if (d > far) { far = d; p = o; q = o2; } }
  let gx = LIGHT[0], gy = LIGHT[1];
  const tube = Math.max(0, Math.min(1, (far / (big || 1) - 0.4) / 1.4));
  if (tube > 0) {
    const nx = -(q.y - p.y) / (far || 1), ny = (q.x - p.x) / (far || 1), to = nx * LIGHT[0] + ny * LIGHT[1], way = to < 0 ? -1 : 1;
    gx = gx * (1 - tube) + nx * way * tube; gy = gy * (1 - tube) + ny * way * tube;
  }
  const l = Math.hypot(gx, gy) || 1;
  gx /= l; gy /= l;
  let hi = -Infinity, lo = Infinity;
  for (const o of c) { const m = o.x * gx + o.y * gy; hi = Math.max(hi, m + o.r); lo = Math.min(lo, m - o.r); }
  const m = (p.x + q.x) / 2 * gx + (p.y + q.y) / 2 * gy, cx = (p.x + q.x) / 2, cy = (p.y + q.y) / 2;
  const side = gx * LIGHT[0] + gy * LIGHT[1];
  const colors = STOPS.map((t) => {
    const s = 1 - 2 * t, up = Math.sqrt(Math.max(0, 1 - s * s)), lit = Math.max(0, s * side + up * LIGHT[2]);
    // the dark side is a deep, slightly cool version of the colour, with a little light coming back from the floor
    const dark = mix(base, '#1A1030', 0.62), v = Math.min(1, 0.12 + lit * 1.02 + (t > 0.9 ? 0.08 : 0));
    return mix(mix(dark, base, Math.min(1, v * 1.12)), '#FFF3E4', gloss * Math.pow(lit, 5));
  });
  return { a: [cx + gx * (hi - m), cy + gy * (hi - m)], b: [cx + gx * (lo - m), cy + gy * (lo - m)], colors };
}
const mid = (a: P3, b: P3, t = 0.5): P3 => add(a, sub(b, a), t);

export function drawTrainer(p: Pose, cam: Camera, look: Look = LOOK, muscles: Muscle[] = [], gear?: Gear, glow = 1): Shape2[] {
  const s = skeleton(p), out: Shape2[] = [], parts: Part[] = [];
  const on = (m: Muscle) => muscles.includes(m);
  const side = unit(sub(s.shoulder.l, s.shoulder.r)), hipSide = unit(sub(s.hipJ.l, s.hipJ.r));
  const up = unit(sub(s.chest, s.waist)), arm = look.man ? 1.18 : 0.92, wide = look.man ? 0.02 : -0.012, slim = look.man ? 1 : 0.88;
  for (const k of ['l', 'r'] as const) {
    const sg = k === 'l' ? 1 : -1, calf = add(mid(s.knee[k], s.ankle[k], 0.3), unit(sub(mid(s.hipJ[k], s.ankle[k]), s.knee[k])), 0.012);
    parts.push({ balls: [[s.hipJ[k], 0.088], [mid(s.hipJ[k], s.knee[k], 0.35), 0.082], [s.knee[k], look.man ? 0.064 : 0.056]], color: look.bottom, glow: on('legs') });
    parts.push({ balls: [[s.knee[k], 0.053], [calf, 0.055], [mid(s.knee[k], s.ankle[k], 0.75), 0.038]], color: look.man ? look.skin : look.bottom });
    parts.push({ balls: [[mid(s.knee[k], s.ankle[k], 0.72), 0.036], [s.ankle[k], 0.033]], color: look.skin });
    parts.push({ balls: [[s.ankle[k], 0.037], [s.heel[k], 0.036], [s.toe[k], 0.03]], color: look.shoe });
    parts.push({ balls: [[add(s.heel[k], unit(sub(s.heel[k], s.ankle[k])), 0.014), 0.03], [add(s.toe[k], unit(sub(s.heel[k], s.ankle[k])), 0.012), 0.024]], color: look.top, near: -0.012 });
    // sleeve, arm, forearm and hand
    const cap = add(s.shoulder[k], side, 0.012 * sg);
    parts.push({ balls: [[cap, 0.062 * arm], [mid(s.shoulder[k], s.elbow[k], 0.42), 0.05 * arm]], color: look.top, glow: on('shoulders') });
    parts.push({ balls: [[mid(s.shoulder[k], s.elbow[k], 0.36), 0.046 * arm], [s.elbow[k], 0.037 * arm]], color: look.skin, glow: on('arms') });
    parts.push({ balls: [[s.elbow[k], 0.037 * arm], [mid(s.elbow[k], s.wrist[k], 0.3), 0.039 * arm], [s.wrist[k], 0.025 * arm]], color: look.skin });
    parts.push({ balls: [[s.wrist[k], 0.026 * arm], [mid(s.wrist[k], s.fist[k], 0.7), 0.036]], color: look.skin });
    if (gear?.hold === 'dumbbells') {
      const bar = gear.along || Math.abs(dot(unit(sub(s.wrist[k], s.elbow[k])), side)) > 0.8 ? s.chestFwd : side, g = s.fist[k];
      const e = (q: number): P3 => add(g, bar, q);
      parts.push({ balls: [[e(-0.1), 0.014], [e(0.1), 0.014]], color: '#C9D2E0', gloss: 0.8 });
      for (const q of [-1, 1]) parts.push({ balls: [[e(q * 0.085), 0.052], [e(q * 0.14), 0.052]], color: '#3B4460', gloss: 0.4, near: 0.01 });
    }
  }
  if (gear?.hold === 'barbell' || gear?.hold === 'one') {
    const a = s.fist.l, b = s.fist.r, m = mid(a, b), bar = gear.hold === 'barbell' ? unit(sub(a, b)) : unit(sub(m, mid(s.shoulder.l, s.shoulder.r)));
    const e = (q: number): P3 => add(m, bar, q);
    if (gear.hold === 'barbell') {
      parts.push({ balls: [[e(-0.56), 0.013], [e(0.56), 0.013]], color: '#D5DCE8', gloss: 0.8 });
      for (const q of [-1, 1]) {
        const flat: P3 = unit([bar[2], 0, -bar[0]]);
        const rim = (at: number, r: number): Ball[] => Array.from({ length: 16 }, (_, i) => [add(add(e(q * at), flat, Math.cos((i / 8) * Math.PI) * r), [0, 1, 0], Math.sin((i / 8) * Math.PI) * r), 0.016]);
        parts.push({ balls: rim(0.45, 0.13), color: '#2E3A66', near: 0.02 }, { balls: rim(0.5, 0.09), color: '#FF5A3C', near: 0.03 });
      }
    } else {
      parts.push({ balls: [[e(-0.1), 0.017], [e(0.1), 0.017]], color: '#D5DCE8', gloss: 0.8 });
      for (const q of [-1, 1]) parts.push({ balls: [[e(q * 0.08), 0.065], [e(q * 0.13), 0.065]], color: '#3B4460', gloss: 0.4, near: 0.02 });
    }
  }
  if (gear?.hold === 'handle') {
    const m = mid(s.fist.l, s.fist.r), way = unit(sub(s.fist.l, s.fist.r)), half = len(sub(s.fist.l, s.fist.r)) / 2 + 0.07;
    parts.push({ balls: [[add(m, way, -half), 0.016], [add(m, way, half), 0.016]], color: '#D5DCE8', near: 0.02 });
  }
  if (gear?.hold === 'bag') {
    const m = add(mid(s.fist.l, s.fist.r), [0, 1, 0], -0.16);
    parts.push({ balls: [[add(m, side, 0.1), 0.1], [add(m, side, -0.1), 0.1], [add(add(m, side, 0.08), [0, 1, 0], -0.12), 0.1], [add(add(m, side, -0.08), [0, 1, 0], -0.12), 0.1]], color: '#8C5BD6', near: 0.02 });
  }
  if (gear?.cable) parts.push({ balls: [[mid(s.fist.l, s.fist.r), 0.006], [gear.cable, 0.006]], color: '#C9D2E0' });
  const f = s.chestFwd, hf = s.hipFwd;
  parts.push({ balls: [[add(s.hipJ.l, hf, -0.01), 0.088], [add(s.hipJ.r, hf, -0.01), 0.088], [add(s.hip, unit(sub(s.waist, s.hip)), 0.08), 0.1], [add(add(s.hip, hf, -0.05), hipSide, 0.05), 0.085], [add(add(s.hip, hf, -0.05), hipSide, -0.05), 0.085]], color: look.bottom, glow: on('glutes') });
  parts.push({ balls: [[add(s.waist, hipSide, 0.055 * slim), 0.092 * slim], [add(s.waist, hipSide, -0.055 * slim), 0.092 * slim], [add(add(s.hip, unit(sub(s.waist, s.hip)), 0.07), hipSide, 0.06), 0.092], [add(add(s.hip, unit(sub(s.waist, s.hip)), 0.07), hipSide, -0.06), 0.092]], color: look.top, glow: on('core'), near: 0.01, body: true });
  const ch = add(s.chest, up, -0.1);
  parts.push({ balls: [[add(add(ch, side, 0.075 + wide / 2), f, 0.015), 0.098], [add(add(ch, side, -0.075 - wide / 2), f, 0.015), 0.098], [add(s.shoulder.l, side, -0.045 + wide), 0.062], [add(s.shoulder.r, side, 0.045 - wide), 0.062], [add(add(s.waist, up, 0.02), side, 0.045 * slim), 0.092 * slim], [add(add(s.waist, up, 0.02), side, -0.045 * slim), 0.092 * slim]], color: look.top, glow: on('chest') || on('back'), near: 0.02, body: true });
  parts.push({ balls: [[add(s.chest, up, 0.0), 0.054], [add(s.neck, s.crown, 0.04), 0.046]], color: look.skin });
  const hd = s.head;
  parts.push({ balls: [[add(hd, s.crown, 0.03), 0.1], [add(add(hd, s.crown, -0.045), s.face, 0.022), 0.072]], color: look.skin, near: 0.03, head: true });

  // the shadow on the floor
  for (const [layer, wide] of [1.25, 0.9, 0.55].entries())
    for (const q of parts) out.push({ pts: hull(q.balls.map(([c, r]) => { const [x, y, k] = project(cam, [c[0], 0, c[2]]); return [x, y, r * k * wide]; })), color: '#0B1020', alpha: 0.16, shadow: true, layer });

    // furniture stands behind or under the trainer, so it is drawn first
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) => {
      const c = (x: number, y: number, z: number): [number, number, number] => { const [a, b] = project(cam, [x, y, z]); return [a, b, 1]; };
      out.push({ pts: corners([x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => c(x, y, z))))), color: mix(color, '#0E1230', 0.3), alpha: 1 });
      out.push({ pts: corners([c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)]), color, alpha: 1 });
    };
  if (gear?.wall !== undefined) box(-0.75, 0.75, 0, 1.95, gear.wall - 0.03, gear.wall + 0.03, '#56639C');
  if (gear?.bar) {
    const [y, z] = gear.bar;
    for (const x of [-0.78, 0.78]) box(x - 0.03, x + 0.03, 0, y, z - 0.03, z + 0.03, '#7C88B4');
    box(-0.8, 0.8, y - 0.02, y + 0.02, z - 0.02, z + 0.02, '#D5DCE8');
  }
  if (gear?.cable) {
    const [x, y, z] = gear.cable;
    box(x - 0.09, x + 0.09, 0, Math.max(1.5, y + 0.06), z - 0.06, z + 0.06, '#4A5790');
  }
  if (gear?.bench) {
    const [bx, bz, w, l, h] = gear.bench;
    out.push({ pts: corners([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [x, y] = project(cam, [bx + (a * w) / 2, 0, bz + (b * l) / 2]); return [x, y, 4]; })), color: '#0B1020', alpha: 0.2, shadow: true, layer: 1 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(bx + a * (w / 2 - 0.05) - 0.02, bx + a * (w / 2 - 0.05) + 0.02, 0, h - 0.05, bz + b * (l / 2 - 0.05) - 0.02, bz + b * (l / 2 - 0.05) + 0.02, '#8D97B5');
    box(bx - w / 2, bx + w / 2, h - 0.08, h, bz - l / 2, bz + l / 2, '#3F4B7A');
  }
  const seen = parts.map((q) => {
    const c = q.balls.map(([a, r]) => { const [x, y, k, d] = project(cam, a); return { x, y, r: r * k, d }; });
    return { q, c, d: c.reduce((a, b) => a + b.d, 0) / c.length + (q.near ?? 0) };
  }).sort((a, b) => a.d - b.d);
  // chest and belly are one body: the same light runs over both, so no line shows between them
  const trunk = seen.filter((x) => x.q.body).flatMap((x) => x.c);
  for (const { q, c, d } of seen) {
    // far parts are a little darker
    const base = mix(q.color, '#101428', q.body ? 0.04 : Math.max(0, Math.min(0.28, 0.1 - d * 0.35)));
    const outline = hull(c.map((o) => [o.x, o.y, o.r]));
    out.push({ pts: outline, color: base, alpha: 1, shade: shadeOf(q.body ? trunk : c, base, q.gloss) });
    // a working muscle glows warm from the inside, with soft edges
    if (q.glow) {
      const light = shadeOf(c, '#FF5A30'), colors = light.colors.map((_, i) => '#FF5A30' + GLOW[i]);
      out.push({ pts: hull(c.map((o) => [o.x, o.y, o.r * 0.94])), color: '#FF5A30', alpha: 0.86 * glow, shade: { ...light, colors } });
    }
    if (q.head) addHead(out, s, cam, look);
  }
  return out;
}
/** Hair and a simple face, only where the camera can see them. */
function addHead(out: Shape2[], s: ReturnType<typeof skeleton>, cam: Camera, look: Look): Shape2[] {
  const h = s.head, view = (v: P3) => project(cam, add(h, v))[3] - project(cam, h)[3];
  const ear = unit([s.crown[1] * s.face[2] - s.crown[2] * s.face[1], s.crown[2] * s.face[0] - s.crown[0] * s.face[2], s.crown[0] * s.face[1] - s.crown[1] * s.face[0]]);
  const facing = view(s.face), at = (fwd: number, upw: number, sd: number): P3 => add(add(add(h, s.face, fwd), s.crown, upw), ear, sd);
  const blob = (balls: Ball[], color: string, alpha = 1, lit = false) => {
    const c = balls.map(([a, r]) => { const [x, y, k] = project(cam, a); return { x, y, r: r * k }; });
    out.push({ pts: hull(c.map((o) => [o.x, o.y, o.r])), color, alpha, ...(lit ? { shade: shadeOf(c, color, 0.16) } : {}) });
  };
  const short: Ball[] = [[at(-0.02, 0.075, 0.03), 0.082], [at(-0.02, 0.075, -0.03), 0.082], [at(0.045, 0.115, 0), 0.036], [at(-0.055, 0.01, 0), 0.055]];
  const hair: Ball[] = look.man ? short : facing > -0.25 ? [[at(0.03, 0.105, 0.04), 0.042], [at(0.03, 0.105, -0.04), 0.042], [at(-0.05, 0.07, 0.03), 0.078], [at(-0.05, 0.07, -0.03), 0.078], [at(-0.065, -0.01, 0), 0.055], [at(-0.012, 0.01, 0.078), 0.032], [at(-0.012, 0.01, -0.078), 0.032], [at(-0.03, -0.075, 0.062), 0.03], [at(-0.03, -0.075, -0.062), 0.03]] : [[at(-0.045, -0.085, 0.045), 0.04], [at(-0.045, -0.085, -0.045), 0.04], [at(-0.032, 0.06, 0.02), 0.086], [at(-0.032, 0.06, -0.02), 0.086], [at(-0.055, -0.02, 0), 0.06], [at(0.035, 0.105, 0), 0.04]];
  blob(hair, look.hair, 1, true);
  if (facing > 0) {
    // seen from the front the face covers the hair, and only the fringe lies over the face
    const f = Math.min(1, facing * 2);
    blob([[at(0.03, 0.012, 0.022), 0.076 * f + 0.004], [at(0.03, 0.012, -0.022), 0.076 * f + 0.004], [at(0.03, -0.045, 0), 0.066 * f + 0.004]], look.skin, 1, true);
    blob([[at(0.045, 0.1, 0.045), 0.036], [at(0.055, 0.108, 0), 0.036], [at(0.045, 0.1, -0.045), 0.036]], look.hair, 1, true);
  }
  if (!look.man) blob([[at(-0.1, 0.12, 0), 0.046]], mix(look.hair, '#FFFFFF', 0.08), 1, true);
  if (facing > -0.05)
    for (const k of [1, -1]) {
      const e = at(0.094, 0.012, 0.038 * k);
      if (view(sub(e, h)) < 0.02) continue;
      // almond eyes: white, iris, pupil, a spark of light and the upper lid
      blob([[at(0.091, 0.012, 0.027 * k), 0.0085], [at(0.084, 0.013, 0.049 * k), 0.007], [at(0.092, 0.013, 0.038 * k), 0.0105]], '#F4EFEA');
      blob([[e, 0.0092]], look.eye);
      blob([[at(0.0955, 0.012, 0.038 * k), 0.0048]], '#140E12');
      blob([[at(0.097, 0.0155, 0.0355 * k), 0.0022]], '#FFFFFF');
      blob([[at(0.0925, 0.02, 0.026 * k), 0.0024], [at(0.094, 0.0235, 0.038 * k), 0.0027], [at(0.084, 0.0185, 0.0545 * k), 0.0024]], mix(look.hair, '#000000', 0.3));
      const thin = look.man ? 1 : 0.62, lift = look.man ? 0 : 0.004;
      blob([[at(0.09, 0.041 + lift, 0.022 * k), 0.005 * thin], [at(0.09, 0.0455 + lift, 0.04 * k), 0.0048 * thin], [at(0.08, 0.042 + lift, 0.057 * k), 0.0032 * thin]], look.man ? look.hair : mix(look.hair, look.skin, 0.25), 0.92);
    }
  if (facing > 0) {
    // the nose: a soft bridge, the tip and the shade under it; then two lips
    const dim = mix(look.skin, '#5A2418', 0.24), light = mix(look.skin, '#FFF0E0', 0.28);
    blob([[at(0.1, 0.012, 0.003), 0.0055], [at(0.109, -0.012, 0.002), 0.008]], light, 0.55);
    blob([[at(0.104, -0.0225, 0.009), 0.0042], [at(0.107, -0.0225, 0), 0.0048], [at(0.104, -0.0225, -0.009), 0.0042]], dim, 0.85);
    if (facing > 0.2) {
      blob([[at(0.093, -0.0425, 0.0205), 0.0022], [at(0.1, -0.0455, 0.005), 0.0042], [at(0.1, -0.0455, -0.005), 0.0042], [at(0.093, -0.0425, -0.0205), 0.0022]], mix(look.lips, '#4A1418', 0.18));
      blob([[at(0.095, -0.0485, 0.014), 0.0032], [at(0.0985, -0.0535, 0), 0.0055], [at(0.095, -0.0485, -0.014), 0.0032]], look.lips);
      blob([[at(0.1, -0.0525, 0.004), 0.0018], [at(0.1, -0.0525, -0.004), 0.0018]], mix(look.lips, '#FFFFFF', 0.35), 0.7);
    }
  }
  for (const k of [1, -1]) if (view(sub(at(0, 0, 0.09 * k), h)) > 0.02) blob([[at(-0.005, 0.002, 0.092 * k), 0.017], [at(0, -0.012, 0.088 * k), 0.013]], mix(look.skin, '#7A3020', 0.16));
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
