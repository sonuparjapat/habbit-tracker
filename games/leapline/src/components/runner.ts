/**
 * The runner, seen from the side: real joints, round arms and legs, a shirt with folds, and a face.
 * `poseOf` says where every joint is, `drawRunner` puts the body on it.
 */
import { type SkCanvas } from '@shopify/react-native-skia';
import type { Run } from '../engine/run.ts';
import { HAIR, type Outfit } from '../theme.ts';
import { ball, ballPaint, darker, fill, lighter, linePaint, mix, pillarPaint, shape, stroke, tube, unit } from './light.ts';

type Pt = { x: number; y: number };
export type Pose = { hip: Pt; sh: Pt; head: Pt; legs: [Pt, Pt, Pt][]; arms: [Pt, Pt, Pt][]; spin: number; lean: number };
const at = (p: Pt, ang: number, len: number): Pt => ({ x: p.x + Math.sin(ang) * len, y: p.y - Math.cos(ang) * len });

/** Where every joint is (metres, feet at y = 0, y up) for what the runner is doing now. */
export function poseOf(r: Pick<Run, 'mode' | 'vy' | 'x' | 'stumble' | 'flipT' | 'done' | 'over' | 't' | 'landT' | 'y'>): Pose {
  const phase = (r.x / 1.9) * Math.PI * 2;
  let lean = 0.2;
  let hipY = 0.93;
  let legA: [number, number][] = [];
  let armA: [number, number][] = [];
  if (r.over) {
    lean = 1.25;
    hipY = 0.3;
    legA = [[-1.35, 0.2], [-1.05, 0.9]];
    armA = [[1.9, 0.3], [1.2, 0.5]];
  } else if (r.mode === 'slide') {
    lean = -0.78;
    hipY = 0.3;
    legA = [[1.42, 0.04], [2.0, 2.05]];
    armA = [[-0.75, 0.25], [1.15, 0.75]];
  } else if (r.mode === 'air') {
    const up = Math.max(-1, Math.min(1, r.vy / 9));
    lean = 0.12;
    legA = [[0.95 + up * 0.25, 1.5], [-0.35, 0.7 + up * 0.2]];
    armA = [[2.3 + up * 0.3, 0.6], [-0.9, 0.9]];
    hipY = 0.93;
  } else {
    for (let i = 0; i < 2; i++) {
      const s = Math.sin(phase + i * Math.PI);
      legA.push([0.62 * s, 0.25 + 0.95 * Math.max(0, -Math.cos(phase + i * Math.PI))]);
      armA.push([-0.8 * s, 1.45]);
    }
    hipY = 0.93 + 0.04 * Math.abs(Math.cos(phase));
    if (r.stumble > 0) {
      lean = 0.75;
      armA = [[1.6 + Math.sin(r.t * 22) * 0.5, 0.3], [1.9 + Math.cos(r.t * 20) * 0.5, 0.2]];
    }
    if (r.done) armA = [[2.85, 0.15], [2.6, 0.15]];
    // a quick squash just after landing
    if (r.landT < 0.12) hipY -= 0.12 * (1 - r.landT / 0.12);
  }
  const hip = { x: 0, y: hipY };
  const sh = at(hip, Math.PI - lean, 0.55); // the torso goes up from the hip and leans forward (or back in a slide)
  const head = at(sh, Math.PI - lean * 0.6, 0.23);
  const legs = legA.map(([a, b]) => {
    const knee = at(hip, a, 0.46);
    return [hip, knee, at(knee, a - b, 0.46)] as [Pt, Pt, Pt];
  });
  const arms = armA.map(([a, b]) => {
    const el = at(sh, a, 0.3);
    return [sh, el, at(el, a + b, 0.28)] as [Pt, Pt, Pt];
  });
  // lift or drop the whole body so the lowest foot touches y = 0 (keeps the drawing true to the hit box)
  let low = 9;
  for (const l of legs) low = Math.min(low, l[2].y - 0.05);
  if (r.mode === 'slide' || r.over) low = Math.min(low, hip.y - 0.16);
  const dy = r.mode === 'run' && !r.over ? Math.min(0, -low) : -low;
  const lift = (p: Pt) => ({ x: p.x, y: p.y + dy });
  const spin = r.flipT > 0 ? (1 - r.flipT / 0.42) * Math.PI * 2 : 0;
  return { hip: lift(hip), sh: lift(sh), head: lift(head), legs: legs.map((l) => l.map(lift) as [Pt, Pt, Pt]), arms: arms.map((l) => l.map(lift) as [Pt, Pt, Pt]), spin, lean };
}

/** Draws the runner with the feet at screen point (sx, sy), `k` pixels per metre. */
export function drawRunner(c: SkCanvas, pose: Pose, sx: number, sy: number, k: number, o: Outfit, skin: string, alpha = 1, t = 0) {
  const X = (p: Pt) => sx + p.x * k, Y = (p: Pt) => sy - p.y * k;
  const limb = (a: Pt, b: Pt, r0: number, r1: number, hex: string) => tube(c, X(a), Y(a), X(b), Y(b), r0 * k, r1 * k, hex, alpha);
  const mid = (a: Pt, b: Pt, u: number): Pt => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const angle = (a: Pt, b: Pt) => Math.atan2(b.x - a.x, a.y - b.y); // 0 = pointing down, plus = forward
  /** Draws in centimetres at a joint, turned with the body part. */
  const part = (p: Pt, turn: number, draw: () => void) => {
    c.save();
    c.translate(X(p), Y(p));
    c.rotate((turn * 180) / Math.PI, 0, 0);
    c.scale(k / 100, k / 100);
    draw();
    c.restore();
  };
  c.save();
  if (pose.spin) {
    c.translate(sx, sy - 0.85 * k);
    c.rotate((pose.spin * 180) / Math.PI, 0, 0);
    c.translate(-sx, -(sy - 0.85 * k));
  }

  const leg = ([hip, knee, foot]: [Pt, Pt, Pt], far: boolean) => {
    const f = (hex: string) => (far ? darker(hex, 0.32) : hex), sk = f(skin);
    limb(knee, foot, 0.062, 0.04, sk);
    limb(mid(knee, foot, 0.12), mid(knee, foot, 0.55), 0.066, 0.05, sk); // the calf
    limb(mid(knee, foot, 0.7), foot, 0.047, 0.045, f('#F4F6FA')); // the sock
    limb(hip, knee, 0.095, 0.066, sk);
    limb(hip, mid(hip, knee, 0.56), 0.112, 0.105, f(o.shorts));
    // the shoe: a sole, a body that fits round the ankle, and a stripe
    part(foot, -angle(knee, foot), () => {
      unit(c, 6, 3, 15, 7.4, () => c.drawPath(shape('shoe', () => [-1, -0.7, -0.55, -1.15, -0.1, -0.95, 0.35, -0.2, 0.9, 0.05, 1.02, 0.55, 0.7, 0.85, -0.85, 0.85, -1.05, 0.2]), ballPaint(f(o.shoes), alpha)));
      c.drawPath(shape('sole', () => [-9.4, 7.4, 21, 7.4, 22, 9.4, 19, 11.6, -7, 11.6, -10, 9.8]), fill(far ? '#9A9DAA' : '#FFFFFF', alpha));
      c.drawLine(-3, 4.5, 6, -1, stroke(mix(o.shoes, darker(o.stripe, 0.2), 0.75), 2.4, alpha));
    });
  };
  const arm = ([sh, el, hand]: [Pt, Pt, Pt], far: boolean) => {
    const f = (hex: string) => (far ? darker(hex, 0.32) : hex), sk = f(skin);
    limb(sh, el, 0.056, 0.044, sk);
    limb(el, hand, 0.045, 0.032, sk);
    limb(sh, mid(sh, el, 0.5), 0.072, 0.064, f(o.shirt));
    limb(mid(el, hand, 0.78), mid(el, hand, 0.92), 0.038, 0.037, f(o.band)); // a wristband
    ball(c, X(hand), Y(hand), 0.046 * k, sk, 0.046 * k, alpha);
  };

  leg(pose.legs[1], true);
  arm(pose.arms[1], true);

  // the body, drawn along the line from hip to shoulders
  const lean = Math.atan2(pose.sh.x - pose.hip.x, pose.sh.y - pose.hip.y);
  part(pose.hip, lean, () => {
    unit(c, 0, -1, 13.4, 11, () => c.drawPath(shape('seat', () => [-1, -0.7, 0, -1, 0.95, -0.75, 0.95, 0.3, 0.4, 0.95, -0.5, 0.95, -1.06, 0.3]), pillarPaint(o.shorts, alpha)));
    unit(c, 0, -32, 16, 32, () => {
      c.drawPath(shape('shirt', () => [-0.74, 0.86, -0.72, 0.3, -0.98, -0.3, -0.92, -0.72, -0.5, -0.98, 0.1, -1.02, 0.62, -0.9, 0.98, -0.52, 0.98, -0.1, 0.78, 0.4, 0.76, 0.86, 0, 0.93]), pillarPaint(o.shirt, alpha));
      // a stripe down the side, folds in the cloth
      c.drawPath(shape('shirtside', () => [-0.32, 0.9, -0.3, 0.2, -0.46, -0.4, -0.2, -0.42, -0.02, 0.2, -0.04, 0.91]), fill(o.stripe, 0.92 * alpha));
      for (const y of [0.42, 0.62]) c.drawPath(shape(`fold${y}`, () => [0.74, y, 0.3, y + 0.12, -0.1, y + 0.06, 0.3, y + 0.06]), fill('#000000', 0.16 * alpha));
      // the number plate: just a clean white patch
      c.drawPath(shape('bib', () => [0.12, -0.5, 0.8, -0.44, 0.76, 0.12, 0.12, 0.1], true), linePaint(0, 0, 0.9, 0, ['#FFFFFF', '#D5DAE6'], alpha));
      for (const x of [0.28, 0.5]) c.drawPath(shape(`digit${x}`, () => [x, -0.34, x + 0.12, -0.33, x + 0.12, -0.04, x, -0.05], true), fill('#2A3046', 0.85 * alpha));
    });
  });
  // neck and head: the head stays more upright than the body, so the runner looks ahead
  limb(mid(pose.sh, pose.head, -0.1), mid(pose.sh, pose.head, 0.6), 0.052, 0.046, darker(skin, 0.16));
  const nod = pose.lean < -0.6 ? -0.35 : Math.min(0.5, pose.lean * 0.35);
  part(pose.head, nod, () => {
    const flap = Math.sin(t * 18) * 3.4;
    c.drawPath(shape('hairback', () => [-3, -14.5, -11, -11.5, -15, -4, -13.6, 4, -10, 8.4, -4, 7, -2, -4]), ballOf(HAIR, 16, alpha));
    unit(c, 0, 0, 13, 14.6, () => c.drawPath(shape('face', () => [-0.9, -0.5, -0.3, -1, 0.5, -0.94, 0.9, -0.52, 0.94, -0.16, 1.2, 0.12, 0.96, 0.24, 0.98, 0.46, 0.82, 0.86, 0.42, 1.02, -0.1, 0.72, -0.62, 0.5, -0.92, 0.1]), ballPaint(skin, alpha)));
    // ear, eye, eyebrow, mouth, cheek
    unit(c, -3.4, 1.4, 2.8, 3.8, () => c.drawCircle(0, 0, 1, ballPaint(lighter(skin, 0.06), alpha)));
    c.drawCircle(-3, 1.8, 1.2, fill(darker(skin, 0.45), 0.7 * alpha));
    unit(c, 7.6, -1.2, 2, 2, () => c.drawCircle(0, 0, 1, fill('#FFFFFF', alpha)));
    c.drawCircle(8.4, -1.1, 1.45, fill('#1A1420', alpha));
    c.drawCircle(8, -1.9, 0.55, fill('#FFFFFF', alpha));
    c.drawLine(5, -4.4, 7.6, -5.2, stroke(HAIR, 1.3, alpha));
    c.drawLine(7.6, -5.2, 10.4, -4.4, stroke(HAIR, 1.3, alpha));
    c.drawLine(6.6, 6.2, 10.6, 6.6, stroke(darker(skin, 0.6), 1.2, 0.9 * alpha));
    // hair on top, then the headband with two tails in the wind
    c.drawPath(shape('hairtop', () => [11.4, -8.4, 9, -14, 1, -18, -8, -16.4, -13.6, -10, -12.4, -4.4, -6, -6.8, 2, -8.8]), ballOf(HAIR, 16, alpha));
    c.drawPath(shape('hairshine', () => [-7, -14, -1, -16.4, 5, -15.4, 0, -14.6]), fill('#FFFFFF', 0.2 * alpha));
    for (const [len, dy, w] of [[-31, 1 + flap, 3], [-28, 8 - flap, 2.6]]) {
      c.drawLine(-12.4, -5.6, -21, -4 + dy * 0.3, stroke(darker(o.band, 0.12), w, alpha));
      c.drawLine(-21, -4 + dy * 0.3, len, dy, stroke(o.band, w, alpha));
    }
    c.drawPath(shape('band', () => [-13, -8.4, -4, -9.6, 5, -10.6, 12, -10, 12.4, -6.4, 4, -6.6, -4, -5.6, -12.6, -4], true), linePaint(-13, 0, 12, 0, [darker(o.band, 0.12), lighter(o.band, 0.4), o.band, darker(o.band, 0.22)], alpha));
  });

  leg(pose.legs[0], false);
  arm(pose.arms[0], false);
  c.restore();
}
/** Paint for a round shape that is `r` big instead of 1. */
const ballOf = (hex: string, r: number, a: number) => linePaint(-r * 0.7, -r, r * 0.6, r * 0.8, [lighter(hex, 0.34), hex, darker(hex, 0.4)], a);
