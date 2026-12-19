import { Skia, type SkCanvas, type SkPaint } from '@shopify/react-native-skia';
import type { StageKey } from '../engine/hill';

/**
 * Scenery for every place: far mountains, things in the middle distance (houses, pyramids, domes…),
 * trees and props beside the road, and birds in the sky. It is only decoration: nothing here
 * touches the car. Everything is placed by a fixed hash, so a hill always looks the same.
 */
export type Look = { w: number; h: number; k: number; camX: number; camY: number; t: number; lowFx: boolean };
type Paint = (hex: string, a?: number) => SkPaint;

/** 0..1 from a whole number: the same input always gives the same answer. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The item at position i, counting round and round; also safe for negative i (in JavaScript -1 % 3 is -1). */
export const pick = <T>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length];

type Theme = {
  far: string; // mountain colour
  cap: string | null; // snow caps on far peaks
  mid: ('house' | 'windmill' | 'hut' | 'pyramid' | 'pine' | 'dome' | 'cone' | 'crater' | 'tower')[];
  near: ('tree' | 'bush' | 'palm' | 'cactus' | 'pine' | 'rock' | 'deadtree' | 'flag' | 'antenna' | 'person')[];
  leaf: string;
  trunk: string;
  birds: boolean;
};

const THEMES: Record<StageKey, Theme> = {
  hills: { far: '#8FB8D8', cap: '#FFFFFF', mid: ['house', 'windmill', 'house'], near: ['tree', 'bush', 'tree', 'person'], leaf: '#3E9B4F', trunk: '#7A4A1F', birds: true },
  jungle: { far: '#6FAF8F', cap: null, mid: ['hut', 'hut'], near: ['palm', 'tree', 'bush', 'palm'], leaf: '#2E8B57', trunk: '#6B3F1A', birds: true },
  desert: { far: '#E8B87A', cap: null, mid: ['pyramid', 'pyramid'], near: ['cactus', 'rock', 'cactus', 'palm'], leaf: '#4E9F5A', trunk: '#8A5A2B', birds: true },
  snow: { far: '#B8C8E8', cap: '#FFFFFF', mid: ['pine', 'house'], near: ['pine', 'pine', 'rock', 'person'], leaf: '#2F6B4F', trunk: '#5A3A1A', birds: true },
  mars: { far: '#B8553A', cap: null, mid: ['dome', 'tower'], near: ['rock', 'antenna', 'rock'], leaf: '#C96A45', trunk: '#7A3A22', birds: false },
  volcano: { far: '#5A2A22', cap: null, mid: ['cone', 'cone'], near: ['deadtree', 'rock', 'deadtree'], leaf: '#3A2A22', trunk: '#2A1A14', birds: false },
  moon: { far: '#6E6A8A', cap: null, mid: ['crater', 'dome'], near: ['rock', 'flag', 'rock'], leaf: '#9A96B8', trunk: '#555', birds: false },
  comet: { far: '#3A3A6E', cap: null, mid: ['crater', 'tower'], near: ['rock', 'antenna'], leaf: '#8A8AD8', trunk: '#444', birds: false },
};

/** Jagged far mountains that scroll very slowly. */
export function mountains(c: SkCanvas, v: Look, stage: StageKey, fill: Paint) {
  const th = THEMES[stage];
  const par = 0.12;
  const span = 9; // metres between peaks (in the slow layer)
  const base = v.h * 0.6 + v.camY * v.k * 0.03;
  const ox = v.camX * par;
  const first = Math.floor((ox - v.w / 2 / v.k) / span) - 1;
  const last = Math.ceil((ox + v.w / 2 / v.k) / span) + 1;
  const sx = (wx: number) => (wx - ox) * v.k + v.w / 2;
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(sx(first * span), v.h);
  const peaks: { x: number; y: number; hw: number }[] = [];
  for (let i = first; i <= last; i++) {
    const hgt = (0.16 + hash(i * 3.1) * 0.16) * v.h;
    const px = sx(i * span + hash(i) * 4);
    pb.lineTo(px - span * v.k * 0.5, base);
    pb.lineTo(px, base - hgt);
    peaks.push({ x: px, y: base - hgt, hw: span * v.k * 0.5 });
  }
  pb.lineTo(sx(last * span) + span * v.k, base);
  pb.lineTo(sx(last * span) + span * v.k, v.h);
  pb.close();
  c.drawPath(pb.build(), fill(th.far, 0.75));
  if (th.cap) {
    for (const p of peaks) {
      // the cap follows the slope of the peak: a small triangle at the top
      const d = 0.22;
      const cap = Skia.PathBuilder.Make();
      cap.moveTo(p.x, p.y);
      cap.lineTo(p.x + p.hw * d, p.y + (base - p.y) * d);
      cap.lineTo(p.x, p.y + (base - p.y) * d * 0.7);
      cap.lineTo(p.x - p.hw * d, p.y + (base - p.y) * d);
      cap.close();
      c.drawPath(cap.build(), fill(th.cap, 0.95));
    }
  }
}

/** Things in the middle distance. `hillY` gives the height of the near hill line at a screen x. */
export function midProps(c: SkCanvas, v: Look, stage: StageKey, fill: Paint, par: number, hillY: (sx: number) => number) {
  const th = THEMES[stage];
  const span = 6;
  const ox = v.camX * par;
  const first = Math.floor((ox - v.w / 2 / v.k) / span) - 1;
  const last = Math.ceil((ox + v.w / 2 / v.k) / span) + 1;
  const s = v.k * 0.55; // things far away look smaller
  for (let i = first; i <= last; i++) {
    if (hash(i * 7.7 + 1) < 0.35) continue; // leave gaps
    const kind = th.mid[Math.floor(hash(i * 1.3) * th.mid.length)];
    const x = (i * span + hash(i * 2.9) * 3 - ox) * v.k + v.w / 2;
    if (x < -80 || x > v.w + 80) continue;
    const y = hillY(x) + 2; // sit on the hill, a little sunk in
    drawMid(c, kind, x, y, s, fill, v, i);
  }
}

function drawMid(c: SkCanvas, kind: Theme['mid'][number], x: number, y: number, s: number, fill: Paint, v: Look, i: number) {
  switch (kind) {
    case 'house': {
      const wall = pick(['#F4E3C1', '#FFD8B0', '#E8F0FF'], i);
      c.drawRect(Skia.XYWHRect(x - 0.9 * s, y - 1.1 * s, 1.8 * s, 1.1 * s), fill(wall));
      roof(c, x, y - 1.1 * s, 1.1 * s, 0.75 * s, fill(pick(['#C8553D', '#7A4A9F', '#3D6FC8'], i)));
      c.drawRect(Skia.XYWHRect(x - 0.2 * s, y - 0.65 * s, 0.4 * s, 0.65 * s), fill('#7A4A1F'));
      c.drawRect(Skia.XYWHRect(x + 0.4 * s, y - 0.85 * s, 0.3 * s, 0.3 * s), fill('#9FD8FF'));
      break;
    }
    case 'windmill': {
      c.drawRect(Skia.XYWHRect(x - 0.25 * s, y - 2.2 * s, 0.5 * s, 2.2 * s), fill('#F4E3C1'));
      const a = v.t * 1.2 + i;
      for (let b = 0; b < 4; b++) {
        const ang = a + (b * Math.PI) / 2;
        const ex = x + Math.cos(ang) * 1.3 * s;
        const ey = y - 2.2 * s + Math.sin(ang) * 1.3 * s;
        line(c, x, y - 2.2 * s, ex, ey, Math.max(2, 0.18 * s), fill('#FFFFFF', 0.95));
      }
      c.drawCircle(x, y - 2.2 * s, 0.14 * s, fill('#7A4A1F'));
      break;
    }
    case 'hut': {
      c.drawRect(Skia.XYWHRect(x - 0.7 * s, y - 0.8 * s, 1.4 * s, 0.8 * s), fill('#B9874F'));
      roof(c, x, y - 0.8 * s, 1.0 * s, 0.8 * s, fill('#8A6A2F'));
      break;
    }
    case 'pyramid': {
      const p = Skia.PathBuilder.Make();
      p.moveTo(x - 2.2 * s, y);
      p.lineTo(x, y - 2.0 * s);
      p.lineTo(x + 2.2 * s, y);
      p.close();
      c.drawPath(p.build(), fill('#D9A45F'));
      const q = Skia.PathBuilder.Make();
      q.moveTo(x, y - 2.0 * s);
      q.lineTo(x + 2.2 * s, y);
      q.lineTo(x + 0.6 * s, y);
      q.close();
      c.drawPath(q.build(), fill('#B9844A'));
      break;
    }
    case 'pine':
      pine(c, x, y, s * 1.1, fill, '#2F6B4F', true);
      break;
    case 'dome': {
      c.drawCircle(x, y, 1.1 * s, fill('#DDE6F5'));
      c.drawRect(Skia.XYWHRect(x - 1.3 * s, y - 0.05 * s, 2.6 * s, 0.3 * s), fill('#8A93A8'));
      c.drawCircle(x - 0.35 * s, y - 0.5 * s, 0.18 * s, fill('#9FD8FF'));
      break;
    }
    case 'tower': {
      c.drawRect(Skia.XYWHRect(x - 0.12 * s, y - 2.6 * s, 0.24 * s, 2.6 * s), fill('#8A93A8'));
      const blink = Math.sin(v.t * 4 + i) > 0 ? 1 : 0.25;
      c.drawCircle(x, y - 2.7 * s, 0.16 * s, fill('#FF4F4F', blink));
      break;
    }
    case 'cone': {
      // a small volcano with a glowing top
      const p = Skia.PathBuilder.Make();
      p.moveTo(x - 2.4 * s, y);
      p.lineTo(x - 0.5 * s, y - 2.0 * s);
      p.lineTo(x + 0.5 * s, y - 2.0 * s);
      p.lineTo(x + 2.4 * s, y);
      p.close();
      c.drawPath(p.build(), fill('#3A1E1A'));
      c.drawCircle(x, y - 2.0 * s, 0.6 * s, fill('#FF6A2F', 0.35 + 0.2 * Math.sin(v.t * 3 + i)));
      line(c, x - 0.2 * s, y - 2.0 * s, x - 0.6 * s, y - 1.0 * s, Math.max(2, 0.15 * s), fill('#FF8A3D', 0.8));
      break;
    }
    case 'crater': {
      c.drawOval(Skia.XYWHRect(x - 1.2 * s, y - 0.35 * s, 2.4 * s, 0.5 * s), fill('#000000', 0.18));
      break;
    }
  }
}

/** Trees and props standing right beside the road (behind the car). `groundY` is the road height at a world x. */
export function nearProps(c: SkCanvas, v: Look, stage: StageKey, fill: Paint, groundY: (wx: number) => number | null, slope: (wx: number) => number) {
  const th = THEMES[stage];
  const span = 4.5;
  const x0 = v.camX - v.w / 2 / v.k - 3;
  const x1 = v.camX + v.w / 2 / v.k + 3;
  const s = v.k * 0.8;
  for (let i = Math.floor(x0 / span); i <= Math.ceil(x1 / span); i++) {
    if (i < 2) continue; // keep the start clear
    if (hash(i * 5.3 + 2) < 0.4) continue;
    const wx = i * span + hash(i * 4.1) * 3;
    const gy = groundY(wx);
    if (gy === null || Math.abs(slope(wx)) > 0.45) continue; // nothing on steep slopes: it would look like it floats
    const kind = th.near[Math.floor(hash(i * 2.2) * th.near.length)];
    const x = (wx - v.camX) * v.k + v.w / 2;
    const y = (v.camY - gy) * v.k + v.h / 2 + 0.25 * v.k; // a little into the ground
    drawNear(c, kind, x, y, s, fill, th, v, i);
  }
}

function drawNear(c: SkCanvas, kind: Theme['near'][number], x: number, y: number, s: number, fill: Paint, th: Theme, v: Look, i: number) {
  switch (kind) {
    case 'tree':
      c.drawRect(Skia.XYWHRect(x - 0.12 * s, y - 1.3 * s, 0.24 * s, 1.3 * s), fill(th.trunk));
      c.drawCircle(x, y - 1.6 * s, 0.65 * s, fill(th.leaf));
      c.drawCircle(x - 0.4 * s, y - 1.3 * s, 0.45 * s, fill(th.leaf));
      c.drawCircle(x + 0.42 * s, y - 1.35 * s, 0.45 * s, fill(th.leaf));
      c.drawCircle(x - 0.2 * s, y - 1.85 * s, 0.25 * s, fill('#FFFFFF', 0.12));
      break;
    case 'bush':
      c.drawCircle(x - 0.3 * s, y - 0.25 * s, 0.35 * s, fill(th.leaf));
      c.drawCircle(x + 0.15 * s, y - 0.35 * s, 0.42 * s, fill(th.leaf));
      c.drawCircle(x + 0.5 * s, y - 0.2 * s, 0.28 * s, fill(th.leaf));
      break;
    case 'palm': {
      // a gently curved trunk and fronds that sway
      line(c, x, y, x + 0.25 * s, y - 2.0 * s, Math.max(3, 0.2 * s), fill(th.trunk));
      const tx = x + 0.25 * s;
      const ty = y - 2.0 * s;
      const sway = Math.sin(v.t * 1.5 + i) * 0.08;
      for (let f = 0; f < 5; f++) {
        const a = -Math.PI / 2 + (f - 2) * 0.62 + sway;
        line(c, tx, ty, tx + Math.cos(a) * 1.0 * s, ty + Math.sin(a) * 1.0 * s + 0.35 * s, Math.max(3, 0.22 * s), fill(th.leaf));
      }
      break;
    }
    case 'cactus':
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x - 0.17 * s, y - 1.5 * s, 0.34 * s, 1.5 * s), 0.17 * s, 0.17 * s), fill('#4E9F5A'));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x - 0.6 * s, y - 1.1 * s, 0.24 * s, 0.6 * s), 0.12 * s, 0.12 * s), fill('#4E9F5A'));
      c.drawRect(Skia.XYWHRect(x - 0.5 * s, y - 0.62 * s, 0.4 * s, 0.18 * s), fill('#4E9F5A'));
      break;
    case 'pine':
      pine(c, x, y, s, fill, th.leaf, th.far === '#B8C8E8');
      break;
    case 'rock':
      c.drawOval(Skia.XYWHRect(x - 0.5 * s, y - 0.45 * s, 1.0 * s, 0.6 * s), fill(th.far, 0.95));
      c.drawOval(Skia.XYWHRect(x - 0.25 * s, y - 0.42 * s, 0.4 * s, 0.18 * s), fill('#FFFFFF', 0.18));
      break;
    case 'deadtree':
      line(c, x, y, x, y - 1.6 * s, Math.max(2, 0.16 * s), fill(th.trunk));
      line(c, x, y - 1.0 * s, x - 0.5 * s, y - 1.5 * s, Math.max(2, 0.1 * s), fill(th.trunk));
      line(c, x, y - 1.3 * s, x + 0.45 * s, y - 1.75 * s, Math.max(2, 0.1 * s), fill(th.trunk));
      break;
    case 'flag': {
      line(c, x, y, x, y - 1.5 * s, Math.max(2, 0.06 * s), fill('#DDDDDD'));
      c.drawRect(Skia.XYWHRect(x, y - 1.5 * s, 0.7 * s, 0.42 * s), fill(pick(['#4FD8FF', '#FF7A3D', '#5CF2A6'], i)));
      break;
    }
    case 'antenna':
      line(c, x, y, x, y - 1.4 * s, Math.max(2, 0.06 * s), fill('#B8C0D0'));
      c.drawOval(Skia.XYWHRect(x - 0.4 * s, y - 1.6 * s, 0.8 * s, 0.35 * s), fill('#DDE6F5'));
      c.drawCircle(x, y - 1.45 * s, 0.07 * s, fill('#FF4F4F', Math.sin(v.t * 5 + i) > 0 ? 1 : 0.3));
      break;
    case 'person': {
      // a little fan who waves as you drive past
      const shirt = pick(['#FF7A3D', '#4FC3FF', '#C77DFF', '#FFD23D'], i);
      const wave = Math.sin(v.t * 8 + i) * 0.35;
      line(c, x - 0.1 * s, y, x - 0.05 * s, y - 0.45 * s, Math.max(2, 0.09 * s), fill('#2B3A67'));
      line(c, x + 0.1 * s, y, x + 0.05 * s, y - 0.45 * s, Math.max(2, 0.09 * s), fill('#2B3A67'));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x - 0.16 * s, y - 0.9 * s, 0.32 * s, 0.5 * s), 0.1 * s, 0.1 * s), fill(shirt));
      line(c, x + 0.12 * s, y - 0.8 * s, x + 0.4 * s, y - 1.15 * s + wave * s * 0.3, Math.max(2, 0.08 * s), fill('#FFD3A6'));
      c.drawCircle(x, y - 1.08 * s, 0.17 * s, fill('#FFD3A6'));
      break;
    }
  }
}

/** A flock of birds crossing the sky (day places only). */
export function birds(c: SkCanvas, v: Look, stage: StageKey, fill: Paint) {
  if (!THEMES[stage].birds || v.lowFx) return;
  const n = 5;
  const loop = v.w + 300;
  for (let i = 0; i < n; i++) {
    const x = ((((v.t * 38 + i * 34 + (i % 2) * 18 - v.camX * v.k * 0.05) % loop) + loop) % loop) - 150;
    const y = v.h * 0.18 + (i % 3) * 14 + Math.sin(v.t * 2 + i) * 5 - i * 3;
    const flap = Math.sin(v.t * 10 + i * 1.7) * 5;
    const sz = 7;
    line(c, x - sz, y - flap, x, y, 2, fill('#2B3A4A', 0.75));
    line(c, x, y, x + sz, y - flap, 2, fill('#2B3A4A', 0.75));
  }
}

/** Earth hanging in the black sky over the moon and the comet trail. */
export function planet(c: SkCanvas, v: Look, stage: StageKey, fill: Paint) {
  if (stage !== 'moon' && stage !== 'comet') return;
  const x = v.w * 0.22;
  const y = v.h * 0.2;
  const r = Math.min(34, v.h * 0.09);
  if (stage === 'moon') {
    c.drawCircle(x, y, r, fill('#3F7FE0'));
    c.drawCircle(x - r * 0.3, y - r * 0.2, r * 0.4, fill('#5BBE5A'));
    c.drawCircle(x + r * 0.35, y + r * 0.3, r * 0.3, fill('#5BBE5A'));
    c.drawCircle(x, y, r * 1.25, fill('#9FD8FF', 0.12));
  } else {
    c.drawCircle(x, y, r * 0.9, fill('#D9A45F'));
    c.drawOval(Skia.XYWHRect(x - r * 1.6, y - r * 0.25, r * 3.2, r * 0.5), fill('#F4E3C1', 0.55));
  }
}

function roof(c: SkCanvas, x: number, y: number, hw: number, hgt: number, p: SkPaint) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(x - hw, y);
  pb.lineTo(x, y - hgt);
  pb.lineTo(x + hw, y);
  pb.close();
  c.drawPath(pb.build(), p);
}

function pine(c: SkCanvas, x: number, y: number, s: number, fill: Paint, leaf: string, snow: boolean) {
  c.drawRect(Skia.XYWHRect(x - 0.1 * s, y - 0.4 * s, 0.2 * s, 0.4 * s), fill('#5A3A1A'));
  for (let l = 0; l < 3; l++) {
    const w = (0.75 - l * 0.18) * s;
    const top = y - (0.4 + l * 0.5) * s;
    roof(c, x, top, w, 0.8 * s, fill(leaf));
    if (snow) roof(c, x, top - 0.5 * s, w * 0.38, 0.3 * s, fill('#FFFFFF', 0.95));
  }
}

function line(c: SkCanvas, x1: number, y1: number, x2: number, y2: number, width: number, p: SkPaint) {
  // a fill paint is turned into a round-capped line for a moment
  p.setStyle(1);
  p.setStrokeWidth(width);
  p.setStrokeCap(1);
  c.drawLine(x1, y1, x2, y2, p);
  p.setStyle(0);
  p.setStrokeWidth(0);
}
