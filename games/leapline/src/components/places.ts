/**
 * Everything around the track in the eight places: the sky, the far view, the things that stand
 * beside the track, and the ground itself. Only decoration: nothing here changes the game.
 *
 * How it stays fast: far views and pieces of ground are drawn once as pictures (see `stamp`) and
 * then only slid along. All of them are drawn in centimetres: 100 = 1 metre, y goes down.
 */
import { ClipOp, Skia, type SkCanvas } from '@shopify/react-native-skia';
import { placeOf, timeOf } from '../engine/run.ts';
import { ball, block, cloudShape, darker, downPaint, fill, glow, lighter, linePaint, mix, outline, rect, rrect, setLight, stamp, stroke, tube, unit } from './light.ts';
import { crown, hash, pick, poly, propArt, shadow, stone, type PropKind, type PropLook } from './props.ts';

type C = SkCanvas;
/** What the camera sees: screen size, pixels per metre, the world x at the left edge, the screen y of the ground. */
export type View2 = { w: number; h: number; k: number; camX: number; groundY: number; lowFx: boolean; shake: number; flagX?: number };

/** The track is seen a little from above: its surface reaches from BACK metres behind the runner to FRONT metres before him. */
export const BACK = 0.14;
export const FRONT = 0.2;
const SLANT = 0.45; // edges that go away from us lean to the right

/* ====================================================================================== */
/*                                     colours of a place                                 */
/* ====================================================================================== */
type Base = { sky: [string, string]; haze: string; far: string; mid: string; top: string; body: string; pit: string; bird: string; leaf: string; trunk: string; stone: string };
const PLACES: Base[] = [
  // rooftops
  { sky: ['#4E9FF0', '#CFE9FF'], haze: '#DCEBF7', far: '#7F9CC4', mid: '#A9714F', top: '#B9B3A8', body: '#A65A41', pit: '#1B2036', bird: '#3B3F4A', leaf: '#4F9A4A', trunk: '#7A4A24', stone: '#8E8E99' },
  // park
  { sky: ['#4FB4F5', '#D9F4FF'], haze: '#DDF2EC', far: '#7DB88A', mid: '#5FA85C', top: '#6CBF4A', body: '#8A5C36', pit: '#2E1D11', bird: '#2F3A4A', leaf: '#4CA647', trunk: '#7A4A24', stone: '#9A948C' },
  // stadium
  { sky: ['#3E9BF2', '#BFE4FF'], haze: '#D6E6F5', far: '#54648F', mid: '#4FA84A', top: '#CF4A33', body: '#C24029', pit: '#241513', bird: '#2E2E38', leaf: '#4CA647', trunk: '#6A5A50', stone: '#8E8E99' },
  // forest
  { sky: ['#86C9DE', '#E9F6DD'], haze: '#D5EBD3', far: '#5F9A76', mid: '#3C7A4C', top: '#6F8F3E', body: '#5E4129', pit: '#160E08', bird: '#232323', leaf: '#3F8A44', trunk: '#6B4A30', stone: '#7B7F72' },
  // canyon
  { sky: ['#4FA8EE', '#FFE3B8'], haze: '#FFE4C2', far: '#C97A48', mid: '#C0703F', top: '#E9B673', body: '#C4753F', pit: '#4A200E', bird: '#3A2A20', leaf: '#4E9F5A', trunk: '#7A5230', stone: '#B87A4C' },
  // snow
  { sky: ['#6FAEEE', '#E9F4FF'], haze: '#EAF1FF', far: '#7C90BC', mid: '#C3D3EC', top: '#F2F7FF', body: '#8FA8CE', pit: '#2F4A78', bird: '#2C3440', leaf: '#2F7055', trunk: '#5A3A1A', stone: '#7F8FAE' },
  // beach
  { sky: ['#35AEF5', '#D6F3FF'], haze: '#DDF5FF', far: '#1F8FD0', mid: '#EFD9A4', top: '#CFA06A', body: '#1E86BE', pit: '#12669E', bird: '#F2F2F2', leaf: '#3FA050', trunk: '#8A6238', stone: '#A79C8C' },
  // neon city
  { sky: ['#2A1E70', '#B04AA8'], haze: '#A24FB0', far: '#4B3A9E', mid: '#332868', top: '#4A4670', body: '#2A2745', pit: '#0C0920', bird: '#1A1A2A', leaf: '#3F8A6A', trunk: '#4A3A50', stone: '#5E5A88' },
];
export type Pal = Base & { world: number; place: number; night: boolean; dusk: boolean; glowing: boolean };
const palCache = new Map<number, Pal>();
/** A place's colours at its time of day: day as listed, dusk warm, night dark and blue. */
export function palette(world: number): Pal {
  const hit = palCache.get(world);
  if (hit) return hit;
  const place = placeOf(world), time = timeOf(world), b = PLACES[place];
  const tone = (hex: string) => (time === 1 ? mix(mix(hex, '#4A2050', 0.25), '#FF9A5A', 0.12) : time === 2 ? mix(hex, '#0B1238', 0.56) : hex);
  const out: Pal = { ...b, world, place, night: time === 2, dusk: time === 1, glowing: time > 0 || place === 7 };
  for (const key of ['haze', 'far', 'mid', 'top', 'body', 'pit', 'leaf', 'trunk', 'stone'] as const) out[key] = tone(b[key]);
  if (time === 1) {
    out.sky = [mix(b.sky[0], '#3E2C7A', 0.6), mix(b.sky[1], '#FF9A5A', 0.62)];
    out.haze = mix(b.haze, '#FF9A6A', 0.55);
  }
  if (time === 2) {
    out.sky = [mix(b.sky[0], '#05081E', 0.86), mix(b.sky[1], '#1C2660', 0.8)];
    out.haze = mix(b.haze, '#1C2660', 0.82);
    out.top = mix(b.top, '#1A2050', 0.36);
  }
  if (world === 11) out.leaf = '#B8622E'; // Autumn Forest
  palCache.set(world, out);
  return out;
}

// ---------- small helpers ----------
/** One path made of many little boxes (x, y, w, h …): hundreds of windows or bricks cost one drawing call. */
function boxes(list: number[]) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(0, 0);
  for (let i = 0; i < list.length; i += 4) {
    const [x, y, w, h] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
    pb.moveTo(x, y).lineTo(x + w, y).lineTo(x + w, y + h).lineTo(x, y + h).close();
  }
  return pb.build();
}
/** One path made of many small round shapes (x, y, rx, ry …). */
function dots(list: number[], sides = 8) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(0, 0);
  for (let i = 0; i < list.length; i += 4) {
    for (let q = 0; q < sides; q++) {
      const a = (q / sides) * Math.PI * 2, x = list[i] + Math.cos(a) * list[i + 2], y = list[i + 1] + Math.sin(a) * list[i + 3];
      if (q) pb.lineTo(x, y);
      else pb.moveTo(x, y);
    }
    pb.close();
  }
  return pb.build();
}
/** Slides a long picture sideways (slower than the track, so it looks far away) and repeats it across the screen. */
function slide(c: C, name: string, v: View2, speed: number, y: number, period: number, draw: (c: C) => void) {
  const wide = (period / 100) * v.k;
  const from = -((((v.camX * speed * v.k) % wide) + wide) % wide);
  for (let x = from; x < v.w; x += wide) stamp(c, name, x, y, v.k, draw, { box: [-60, -1100, period + 120, 1500] });
}
/** Repeats a drawing so that things sticking out at one end of a long picture come back at the other end. */
const wrap = (x: number, room: number, period: number, draw: (x: number) => void) => {
  for (const dx of [-period, 0, period]) if (x + dx > -room && x + dx < period + room) draw(x + dx);
};

/* ====================================================================================== */
/*                                           sky                                          */
/* ====================================================================================== */
export function sky(c: C, v: View2, p: Pal, t: number) {
  setLight(p.night);
  unit(c, 0, 0, v.w, v.groundY + 2, () => c.drawRect(rect(0, 0, 1, 1), downPaint([p.sky[0], mix(p.sky[0], p.sky[1], 0.45), p.sky[1], p.haze], 1, [0, 0.35, 0.72, 1])));
  const k = v.k;
  if (p.night || p.place === 7) {
    stamp(c, 'stars', 0, 0, k, (s) => {
      glow(s, 700, 120, 520, '#5A6AE0', 0.28, 170);
      for (let i = 0; i < 90; i++) s.drawCircle(hash(i) * 2600, hash(i * 2.3) * 480, 1 + 2.2 * hash(i * 5.1) ** 3, fill(i % 7 ? '#FFFFFF' : '#FFE3B0', 0.35 + 0.6 * hash(i * 3)));
    }, { box: [-20, -20, 2700, 560] });
    if (!v.lowFx) for (let i = 0; i < 5; i++) glow(c, hash(i + 60) * v.w, hash(i * 9 + 1) * v.h * 0.3, 0.13 * k, '#FFFFFF', 0.5 + 0.5 * Math.sin(t * 2 + i * 2));
    stamp(c, 'moon', v.w * 0.8, v.h * 0.24, k, (s) => {
      glow(s, 0, 0, 190, '#DAD4FF', 0.4);
      ball(s, 0, 0, 46, '#E6E2F6');
      for (const [x, y, r] of [[-14, -12, 10], [16, 7, 12], [-10, 20, 7], [12, -23, 6], [-28, 7, 5]]) {
        s.drawCircle(x, y, r, fill('#A7A1C8', 0.55));
        s.drawCircle(x + r * 0.2, y + r * 0.24, r * 0.8, fill('#D8D3EC', 0.7));
      }
    }, { box: [-200, -200, 400, 400] });
  } else {
    stamp(c, `sun${p.dusk}`, v.w * 0.8, v.h * (p.dusk ? 0.36 : 0.22), k, (s) => {
      glow(s, 0, 0, 420, p.dusk ? '#FF9A4A' : '#FFF3C4', 0.7);
      glow(s, 0, 0, 130, p.dusk ? '#FFC98A' : '#FFFBE8', 0.95);
      s.drawCircle(0, 0, p.dusk ? 46 : 40, fill(p.dusk ? '#FFE6B8' : '#FFFDF2'));
    }, { box: [-430, -430, 860, 860] });
  }
  if (v.lowFx) return;
  if (p.place === 5 && p.night)
    // northern lights
    for (let i = 0; i < 9; i++) {
      const u = i / 9, x = v.w * (0.05 + u * 0.75), y = v.h * (0.26 + 0.07 * Math.sin(u * 7 + t * 0.4));
      glow(c, x, y, v.w * 0.09, i % 3 === 2 ? '#8A6AF0' : '#4FF0B0', 0.26 + 0.12 * Math.sin(t * 0.9 + i), v.h * 0.2);
    }
  const top = p.night || p.place === 7 ? mix(p.sky[1], '#FFFFFF', 0.12) : p.dusk ? '#FFE0C4' : '#FFFFFF';
  const low = p.night || p.place === 7 ? mix(p.sky[0], p.sky[1], 0.5) : p.dusk ? '#C87A96' : mix(p.sky[1], '#8FB2D6', 0.35);
  for (let i = 0; i < 5; i++) {
    const wide = v.w + 6 * k, x = ((((i * 0.23 * wide - v.camX * k * (0.02 + 0.015 * (i % 3)) - t * 3) % wide) + wide) % wide) - 3 * k;
    stamp(c, `cloud${i & 1}${p.world}`, x, v.h * (0.17 + (i % 3) * 0.09), k * (0.8 + 0.5 * hash(i * 4.4)), (s) => {
      unit(s, 0, -80, 150, 100, () => s.drawPath(cloudShape(i), linePaint(-0.2, 0.2, 0.1, 1, [top, mix(top, low, 0.3), low], p.night ? 0.5 : 0.94)));
      for (const [cx, cy, r] of i & 1 ? [[-84, -14, 36], [-16, -34, 46], [58, -20, 40]] : [[-46, -24, 42], [30, -38, 46], [94, -8, 30]]) glow(s, cx - 6, cy, r, top, p.night ? 0.2 : 0.6);
    }, { box: [-190, -110, 380, 200] });
  }
}

/* ====================================================================================== */
/*                                        the far view                                    */
/* ====================================================================================== */
/** One building: a lit front, a side in shade, rows of windows, and something on its roof. */
function building(c: C, x: number, w: number, h: number, hex: string, p: Pal, seed: number, depth: number) {
  const side = w * 0.24, front = w - side, wall = mix(hex, p.haze, depth);
  c.drawRect(rect(x, -h, front, h + 20), linePaint(x, -h, x + front * 0.6, 0, [lighter(wall, 0.26), wall, mix(wall, p.haze, 0.35)]));
  c.drawPath(outline([x + front, -h, x + w, -h + side * 0.4, x + w, 20, x + front, 20]), linePaint(x, -h, x, 0, [darker(wall, 0.34), mix(darker(wall, 0.2), p.haze, 0.35)]));
  c.drawRect(rect(x - 3, -h - 5, front + 4, 9), fill(lighter(wall, 0.45)));
  // windows: some lit when it is dark
  const day: number[] = [], on: number[] = [], shade: number[] = [];
  const cols = Math.max(2, Math.floor(front / 34)), rows = Math.floor((h - 30) / 40), gap = front / cols;
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) (p.glowing && hash(seed + r * 7.3 + q * 3.1) > 0.45 ? on : day).push(x + (q + 0.25) * gap, -h + 22 + r * 40, gap * 0.5, 22);
    shade.push(x + front + side * 0.3, -h + 24 + side * 0.2 + r * 40, side * 0.4, 20);
  }
  if (day.length) c.drawPath(boxes(day), linePaint(x, -h, x + front, 0, p.glowing ? [darker(wall, 0.45), darker(wall, 0.3)] : [mix(p.sky[1], wall, 0.2), mix(p.sky[0], wall, 0.5), mix(p.sky[1], wall, 0.45)]));
  if (on.length) c.drawPath(boxes(on), fill(p.place === 7 ? pick(['#7DF0FF', '#FFB8F4', '#FFE9A0'], Math.floor(seed)) : '#FFDF94', 0.92 - depth * 0.4));
  if (shade.length) c.drawPath(boxes(shade), fill(darker(wall, 0.5), 0.5));
  // on the roof
  const kind = Math.floor(hash(seed + 5) * 4);
  if (kind === 0) {
    tube(c, x + front * 0.5, -h, x + front * 0.5, -h - 70, 2.6, 1.4, darker(wall, 0.3));
    if (p.glowing) glow(c, x + front * 0.5, -h - 72, 22, '#FF4F4F', 0.9);
  } else if (kind === 1) {
    c.drawRect(rect(x + front * 0.2, -h - 26, front * 0.4, 24), linePaint(x, 0, x + front, 0, [lighter(wall, 0.25), darker(wall, 0.25)]));
  } else if (kind === 2) {
    c.drawPath(outline([x + front * 0.1, -h - 2, x + front * 0.1, -h - 40, x + front * 0.75, -h - 40, x + front * 0.75, -h - 2]), linePaint(x, 0, x + front, 0, [lighter(wall, 0.2), darker(wall, 0.15)]));
  }
}
function skyline(c: C, p: Pal, period: number, near: boolean) {
  const n = near ? 15 : 13;
  for (let i = 0; i < n; i++) {
    const s = i * 11.3 + (near ? 200 : 7), w = (near ? 150 : 180) * (0.8 + 0.6 * hash(s)), h = (near ? 130 : 230) + (near ? 210 : 300) * hash(s + 1);
    const hex = near ? pick([p.far, mix(p.far, '#C9A08A', 0.35), mix(p.far, '#8A8FB8', 0.4)], i) : p.far;
    wrap(((i + 0.3 * hash(s + 2)) / n) * period, w, period, (x) => building(c, x, w, h, hex, p, s, near ? 0.12 : 0.5));
  }
  // the air gets thicker towards the ground
  c.drawRect(rect(-10, -200, period + 20, 220), linePaint(0, -200, 0, 20, [p.haze + '00', p.haze + (near ? '70' : 'C8')]));
  // neon signs glow in front of the buildings
  if (near && p.place === 7)
    for (let i = 0; i < 9; i++) {
      const x = ((i + 0.4) / 9) * period, y = -110 - 170 * hash(i * 3.3), hex = pick(['#FF4FF0', '#4FF0FF', '#C8FF4F', '#FFD23F'], i);
      glow(c, x, y, 90, hex, 0.5);
      if (i % 3 === 0) for (const r of [26, 15]) c.drawCircle(x, y, r, stroke(hex, 5));
      else {
        c.drawRRect(rrect(x - 16, y - 46, 32, 92, 8), fill('#120C2A'));
        c.drawRRect(rrect(x - 16, y - 46, 32, 92, 8), stroke(hex, 4));
        for (let q = 0; q < 3; q++) c.drawCircle(x, y - 28 + q * 28, 7, stroke(lighter(hex, 0.4), 4));
      }
    }
}

const zig = (x0: number, y0: number, x1: number, y1: number, n: number, rough: number, seed: number) => {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, off = i === 0 || i === n ? 0 : (hash(seed + i * 3.7) - 0.5) * rough;
    out.push(x0 + (x1 - x0) * t + off, y0 + (y1 - y0) * Math.pow(t, 0.92) + off * 0.4);
  }
  return out;
};
const back = (pts: number[]) => {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i], pts[i + 1]);
  return out;
};
/** A snowy mountain with a lit side, a dark side and gullies. */
function alp(c: C, x: number, w: number, h: number, p: Pal, seed: number, depth: number) {
  const r = mix(p.far, p.haze, depth), foot = mix(p.far, p.haze, Math.min(0.94, depth + 0.42));
  const left = zig(x - w / 2, 10, x, -h, 9, w * 0.05, seed), ridge = zig(x, -h, x + w * 0.1, 10, 8, w * 0.09, seed + 40), right = zig(x, -h, x + w / 2, 10, 9, w * 0.05, seed + 80);
  c.drawPath(outline([...left, ...ridge]), linePaint(0, -h, 0, 0, [lighter(r, 0.38), lighter(r, 0.12), foot]));
  c.drawPath(outline([...right, ...back(ridge)]), linePaint(0, -h, 0, 0, [darker(r, 0.34), darker(r, 0.18), foot]));
  for (let i = 0; i < 6; i++) {
    const rx = ridge[(1 + i) * 2], ry = ridge[(1 + i) * 2 + 1], len = (4 - ry) * (0.45 + 0.4 * hash(seed + i * 7));
    const lx = rx - len * (0.5 + 0.3 * hash(seed + i)), dx = rx + len * (0.5 + 0.3 * hash(seed + i * 2));
    c.drawPath(outline([rx, ry, lx, ry + len * 0.92, lx + len * 0.13, ry + len * 0.96, rx - len * 0.12, ry + len * 0.5]), fill(darker(r, 0.3), 0.32));
    c.drawPath(outline([rx, ry, dx, ry + len * 0.9, dx - len * 0.1, ry + len * 0.97, rx + len * 0.14, ry + len * 0.55]), fill(lighter(r, 0.1), 0.35));
  }
  const cap = (side: number, cols: string[]) => {
    const ex = x + side * w * 0.18, pts = [x, -h - 1, ex, -h * 0.66];
    for (let i = 1; i <= 6; i++) pts.push(ex + (x + w * 0.03 - ex) * (i / 6), -h * (1 - 0.36 * (i % 2 ? 0.72 : 1.08 + 0.3 * hash(seed + i + side))));
    c.drawPath(outline(pts), linePaint(0, -h, 0, -h * 0.6, cols));
  };
  const white = p.night ? '#A9B8E0' : p.dusk ? '#FFD9C4' : '#FFFFFF';
  cap(-1, [white, mix(white, p.haze, 0.2)]);
  cap(1, [mix(white, p.far, 0.4), mix(white, p.far, 0.55)]);
}
/** A flat table mountain with layers of stone. */
function mesa(c: C, x: number, w: number, h: number, p: Pal, seed: number, depth: number) {
  const r = mix(p.far, p.haze, depth), foot = mix(p.far, p.haze, Math.min(0.94, depth + 0.42)), top = w * 0.2, y1 = -h * 0.78;
  c.drawPath(outline([x - w * 0.42, 10, x - w * 0.3, -h * 0.34, x - top * 1.12, -h * 0.42, x - top, y1, x - top * 0.4, y1 - 6, x + top * 0.35, y1 + 3, x + top * 0.42, -h * 0.4, x + w * 0.12, 10]), linePaint(0, y1, 0, 0, [lighter(r, 0.38), lighter(r, 0.12), foot]));
  c.drawPath(outline([x + top * 0.35, y1 + 3, x + top, y1 - 5, x + top * 1.1, -h * 0.42, x + w * 0.3, -h * 0.32, x + w * 0.42, 10, x + w * 0.12, 10, x + top * 0.42, -h * 0.4]), linePaint(0, y1, 0, 0, [darker(r, 0.34), darker(r, 0.18), foot]));
  for (let i = 0; i < 5; i++) {
    const y = y1 + 12 + (i + 0.4 * hash(seed + i)) * h * 0.075;
    c.drawLine(x - top * 1.02, y, x + top * 0.37, y + 2, stroke(i % 2 ? lighter(r, 0.45) : darker(r, 0.3), 4, 0.4));
    c.drawLine(x + top * 0.37, y + 2, x + top * 1.03, y - 2, stroke(darker(r, 0.55), 4, 0.35));
  }
  for (let i = 0; i < 7; i++) {
    const gx = x - top * 0.94 + (i + 0.6 * hash(seed + i)) * top * 0.27, gw = top * (0.04 + 0.09 * hash(seed + i * 3)), gy = y1 + 4 + h * 0.1 * hash(seed + i * 5);
    c.drawPath(outline([gx, gy, gx + gw, -h * 0.5, gx + gw * 1.9, -h * 0.36, gx - gw * 0.5, -h * 0.37, gx - gw * 0.2, -h * 0.55]), fill(darker(r, gx > x + top * 0.32 ? 0.6 : 0.42), 0.42));
  }
}
function range(c: C, p: Pal, period: number, one: typeof alp) {
  for (const row of [0, 1])
    for (let i = 0; i < 6; i++) {
      const s = i * 17 + row * 100 + 5, w = (row ? 640 : 780) * (0.85 + 0.5 * hash(s + 1)), h = (row ? 210 : 340) * (0.75 + 0.5 * hash(s + 2));
      wrap(((i + 0.3 + 0.4 * hash(s)) / 6) * period, w, period, (x) => one(c, x, w, h, p, s, row ? 0.2 : 0.5));
    }
  c.drawRect(rect(-10, -160, period + 20, 180), linePaint(0, -160, 0, 20, [p.haze + '00', p.haze + 'C8']));
}
/** Rolling hills with little trees on them. Whole waves only, so both ends meet. */
function hills(c: C, p: Pal, period: number, near: boolean, wood: PropKind) {
  const y = (x: number) => {
    const a = (x / period) * Math.PI * 2;
    return near ? -70 - Math.sin(a * 3) * 26 - Math.sin(a * 7 + 1.7) * 9 : -190 - Math.sin(a * 2 + 0.6) * 50 - Math.sin(a * 5 + 2.4) * 18;
  };
  const hex = mix(near ? p.mid : p.far, p.haze, near ? 0.16 : 0.42), pts: number[] = [];
  for (let x = -10; x <= period + 10; x += 40) pts.push(x, y(x));
  c.drawPath(outline([...pts, period + 10, 30, -10, 30]), linePaint(0, near ? -110 : -260, 0, 30, [lighter(hex, 0.3), hex, near ? darker(hex, 0.2) : mix(hex, p.haze, 0.6)]));
  const look: PropLook = { leaf: mix(p.leaf, p.haze, near ? 0.18 : 0.46), trunk: mix(p.trunk, p.haze, near ? 0.2 : 0.5), stone: mix(p.stone, p.haze, near ? 0.2 : 0.5), snowy: p.place === 5 };
  const n = near ? 20 : 26;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.8 * hash(i * 3.3 + (near ? 1 : 9))) / n) * period;
    if (x < 70 || x > period - 70) continue;
    stamp(c, `w${p.world}${near}${wood}${i % 2}`, x, y(x) + 8, (near ? 62 : 36) * (0.8 + 0.5 * hash(i * 1.9)), propArt(wood, i % 2 ? 0 : 2, look));
  }
}
/** The stands of a stadium, full of people, under a roof. */
function stands(c: C, p: Pal, period: number) {
  const wall = p.far;
  c.drawRect(rect(-10, -430, period + 20, 450), linePaint(0, -430, 0, 10, [darker(wall, 0.55), darker(wall, 0.2), wall]));
  const rows = 9, shirts: number[][] = [[], [], [], [], []], skins: number[][] = [[], [], []], hair: number[] = [];
  for (let r = rows - 1; r >= 0; r--) {
    const y = -46 - r * 36;
    c.drawRect(rect(-10, y + 12, period + 20, 6), fill(lighter(wall, 0.18 - r * 0.015), 0.8)); // the edge of a step
    for (let i = 0; i < period / 32; i++) {
      const s = r * 61 + i * 1.7;
      if (hash(s) < 0.09) continue; // an empty seat
      const x = i * 32 + 8 + 9 * hash(s + 1), up = 5 * hash(s + 2);
      shirts[Math.floor(hash(s + 3) * 5)].push(x, y + 2 - up, 11, 13);
      skins[Math.floor(hash(s + 4) * 3)].push(x, y - 17 - up, 7, 8);
      hair.push(x - 1, y - 21 - up, 7, 5.4);
    }
  }
  const dim = (hex: string) => mix(hex, wall, p.night ? 0.62 : 0.45); // quieter than the runner in front
  ['#E8503A', '#F2C23A', '#3F8FE0', '#EFF2F8', '#3FAF78'].forEach((hex, i) => c.drawPath(dots(shirts[i]), linePaint(0, -380, 0, -20, [darker(dim(hex), 0.5), dim(hex)])));
  ['#F0BE94', '#C98A5C', '#7E4E30'].forEach((hex, i) => c.drawPath(dots(skins[i]), linePaint(0, -380, 0, -20, [darker(dim(hex), 0.4), dim(hex)])));
  c.drawPath(dots(hair, 6), fill('#2A1C18', 0.75));
  // stairs between the blocks
  for (let i = 0; i < 4; i++) {
    const x = (i + 0.5) * (period / 4);
    c.drawPath(outline([x - 13, -372, x + 13, -372, x + 20, 10, x - 20, 10]), linePaint(0, -372, 0, 10, [darker(wall, 0.3), lighter(wall, 0.3)]));
    for (let q = 0; q < 14; q++) c.drawLine(x - 14 - q * 0.4, -360 + q * 27, x + 14 + q * 0.4, -360 + q * 27, stroke(darker(wall, 0.4), 3, 0.5));
  }
  // the roof with its beams and a row of lamps
  c.drawRect(rect(-10, -400, period + 20, 50), linePaint(0, -400, 0, -350, ['#00000090', '#00000000']));
  c.drawPath(outline([-10, -470, period + 10, -470, period + 10, -396, -10, -396]), linePaint(0, -470, 0, -396, [lighter(p.stone, 0.55), mix(p.stone, '#FFFFFF', 0.2), darker(p.stone, 0.3)]));
  for (let x = 0; x < period; x += 100) {
    c.drawLine(x, -396, x + 50, -440, stroke(darker(p.stone, 0.25), 5, 0.6));
    c.drawLine(x + 50, -440, x + 100, -396, stroke(darker(p.stone, 0.25), 5, 0.6));
    block(c, x + 34, -400, 32, 12, 4, '#E8ECF4');
    glow(c, x + 50, -390, p.night ? 60 : 26, '#FFFDE0', p.night ? 0.8 : 0.5);
  }
  // the wall in front of the first row
  c.drawRect(rect(-10, -28, period + 20, 48), linePaint(0, -28, 0, 12, [lighter(p.stone, 0.5), p.stone]));
}
/** The sea with its light on the water, an island and a few sails. */
function sea(c: C, p: Pal, period: number) {
  const top = -200;
  for (const [x, w, h] of [[420, 420, 70], [1500, 620, 110], [2500, 360, 60]]) {
    const hex = mix(p.leaf, p.haze, 0.5);
    c.drawPath(outline([x - w / 2, top + 4, x - w * 0.36, top - h * 0.5, x - w * 0.15, top - h * 0.8, x, top - h, x + w * 0.14, top - h * 0.7, x + w * 0.34, top - h * 0.55, x + w / 2, top + 4]), linePaint(x - w / 2, 0, x + w / 2, 0, [lighter(hex, 0.35), hex, darker(hex, 0.25)]));
  }
  c.drawRect(rect(-10, top, period + 20, 230), linePaint(0, top, 0, 20, [mix(p.far, p.haze, 0.6), p.far, darker(p.far, 0.18)], 1, [0, 0.35, 1]));
  const light: number[] = [], dark: number[] = [];
  for (let i = 0; i < 90; i++) {
    const d = hash(i * 1.3), y = top + 8 + 190 * d * d, w = 20 + 90 * d;
    (i % 3 ? light : dark).push(hash(i * 4.7) * period, y, w, 1.6 + 2.6 * d);
  }
  c.drawPath(dots(light), fill(p.night ? '#9FB4F0' : '#FFFFFF', 0.4));
  c.drawPath(dots(dark), fill(darker(p.far, 0.4), 0.35));
  const white = p.night ? '#8A94B8' : p.dusk ? '#FFE0C8' : '#FFFFFF';
  for (const [x, s] of [[260, 1], [1130, 0.7], [2130, 1.2]]) {
    const y = top + 24 * s;
    c.drawPath(outline([x, y - 6, x, y - 100 * s, x + 56 * s, y - 12 * s]), linePaint(x, 0, x + 56 * s, 0, [white, mix(white, p.far, 0.3)]));
    c.drawPath(outline([x - 5, y - 6, x - 5, y - 84 * s, x - 34 * s, y - 12 * s]), fill(mix(white, p.far, 0.18)));
    c.drawPath(outline([x - 42 * s, y - 8, x + 60 * s, y - 8, x + 42 * s, y + 8 * s, x - 30 * s, y + 8 * s]), linePaint(0, y - 8, 0, y + 8, ['#B0683A', '#5A3018']));
    c.drawOval(rect(x - 50 * s, y + 7 * s, 104 * s, 5), fill('#FFFFFF', 0.5));
  }
}

const LONG = 3200;
/** The far view: one or two long pictures that move slower than the track. */
export function farAway(c: C, v: View2, p: Pal, t: number) {
  const y = v.groundY - BACK * v.k, low = v.lowFx;
  const layer = (name: string, speed: number, draw: (s: C) => void, up = 0) => slide(c, `${name}${p.world}`, v, speed, y - up * v.k, LONG, draw);
  switch (p.place) {
    case 0:
    case 7:
      layer('skyA', 0.08, (s) => skyline(s, p, LONG, false), 0.5);
      if (!low) layer('skyB', 0.18, (s) => skyline(s, p, LONG, true), 0.2);
      break;
    case 1:
      layer('hillA', 0.08, (s) => hills(s, p, LONG, false, 'tree'));
      if (!low) layer('hillB', 0.2, (s) => hills(s, p, LONG, true, 'tree'));
      break;
    case 2:
      slide(c, `stands${p.world}`, v, 0.2, y - 0.2 * v.k, LONG / 2, (s) => stands(s, p, LONG / 2));
      // flashes of cameras in the crowd
      if (!low)
        for (let i = 0; i < 7; i++) {
          const beat = Math.floor(t * 1.4 + i * 0.37), a = 1 - ((t * 1.4 + i * 0.37) % 1) * 3;
          if (a > 0) glow(c, hash(beat * 3.1 + i) * v.w, y - (0.9 + 2.8 * hash(beat * 1.7 + i * 5)) * v.k, 0.32 * v.k, '#FFFFFF', a);
        }
      break;
    case 3:
      layer('hillA', 0.08, (s) => hills(s, p, LONG, false, 'pine'));
      if (!low) layer('wood', 0.2, (s) => woods(s, p, LONG));
      break;
    case 4:
      layer('mesa', 0.08, (s) => range(s, p, LONG, mesa));
      break;
    case 5:
      layer('alps', 0.07, (s) => range(s, p, LONG, alp));
      if (!low) layer('hillB', 0.2, (s) => hills(s, p, LONG, true, 'pine'));
      break;
    case 6:
      layer('sea', 0.06, (s) => sea(s, p, LONG));
      break;
  }
}
/** A misty wall of tall trunks, deep in the forest. */
function woods(c: C, p: Pal, period: number) {
  for (const row of [0, 1])
    for (let i = 0; i < 15; i++) {
      const s = i * 5.3 + row * 40, x = ((i + 0.7 * hash(s)) / 15) * period, r = (row ? 19 : 13) * (0.8 + 0.6 * hash(s + 1)), hex = mix(p.trunk, p.haze, row ? 0.36 : 0.62);
      if (x < 60 || x > period - 60) continue;
      tube(c, x, 20, x + 14 * (hash(s + 2) - 0.5), -640, r, r * 0.7, hex);
      tube(c, x, -240 - 120 * hash(s + 3), x + (hash(s + 4) > 0.5 ? 90 : -90), -380 - 60 * hash(s + 5), r * 0.36, r * 0.12, hex);
    }
  for (let i = 0; i < 22; i++) {
    const x = ((i + 0.5 * hash(i)) / 22) * period;
    if (x > 90 && x < period - 90) crown(c, x, -590 + 60 * hash(i * 3), 105 + 40 * hash(i * 7), mix(p.leaf, p.haze, 0.32), i, 80);
  }
  c.drawRect(rect(-10, -300, period + 20, 330), linePaint(0, -300, 0, 20, [p.haze + '00', p.haze + 'B0']));
}

/* ====================================================================================== */
/*                                things that stand beside the track                      */
/* ====================================================================================== */
type Item = PropKind | 'tank' | 'cooler' | 'stairs' | 'aerial' | 'washing' | 'lamp' | 'bench' | 'board' | 'flood' | 'giant' | 'fern' | 'log' | 'parasol' | 'shop' | 'neonsign' | 'blossom';
const ITEMS: { list: Item[]; every: number }[] = [
  { list: ['tank', 'cooler', 'aerial', 'washing', 'stairs', 'cooler', 'aerial'], every: 3.4 },
  { list: ['tree', 'lamp', 'bush', 'blossom', 'bench', 'tree', 'bush'], every: 2.6 },
  { list: ['board', 'flood', 'board', 'fan', 'board'], every: 4.4 },
  { list: ['giant', 'fern', 'giant', 'log', 'fern', 'giant', 'rock'], every: 2.3 },
  { list: ['cactus', 'rock', 'deadtree', 'cactus', 'rock'], every: 3.1 },
  { list: ['pine', 'pine', 'house', 'pine', 'snowman', 'rock'], every: 3 },
  { list: ['palm', 'parasol', 'palm', 'bush', 'palm'], every: 3.6 },
  { list: ['shop', 'lamp', 'neonsign', 'shop', 'lamp'], every: 3.6 },
];
const NEON = ['#FF4FF0', '#4FF0FF', '#C8FF4F', '#FFD23F'];

function item(c: C, kind: Item, i: number, p: Pal) {
  const metal = p.night ? '#5A6480' : '#8E98AA', wood = p.trunk;
  switch (kind) {
    case 'tank': {
      // a wooden water tank on steel legs
      shadow(c, 100);
      for (const x of [-46, 46]) tube(c, x, 0, x * 0.86, -92, 5, 4, darker(metal, x > 0 ? 0.35 : 0.1));
      c.drawLine(-44, -10, 42, -84, stroke(darker(metal, 0.3), 5));
      c.drawLine(44, -10, -42, -84, stroke(darker(metal, 0.45), 5));
      block(c, -60, -100, 120, 12, 4, metal);
      const w = mix(wood, '#B07A4A', 0.4);
      c.drawRect(rect(-54, -214, 108, 116), linePaint(-54, 0, 54, 0, [darker(w, 0.1), lighter(w, 0.4), w, darker(w, 0.45), darker(w, 0.3)], 1, [0, 0.22, 0.5, 0.88, 1]));
      for (let x = -46; x < 54; x += 12) c.drawLine(x, -214, x, -98, stroke(darker(w, 0.55), 1.6, 0.5));
      for (const y of [-196, -156, -116]) c.drawLine(-55, y, 55, y, stroke(darker(metal, 0.5), 4, 0.85));
      poly(c, 'tankroof', [-64, -212, 0, -258, 64, -212], linePaint(-64, 0, 64, 0, [lighter(metal, 0.4), metal, darker(metal, 0.45)]));
      break;
    }
    case 'cooler':
      shadow(c, 74);
      block(c, -56, -76, 112, 78, 7, lighter(metal, 0.45));
      c.drawCircle(-18, -38, 28, fill(darker(metal, 0.65)));
      for (let q = 0; q < 6; q++) c.drawLine(-18, -38, -18 + Math.cos(q * 1.05) * 26, -38 + Math.sin(q * 1.05) * 26, stroke(metal, 5, 0.8));
      ball(c, -18, -38, 7, metal);
      for (let q = 0; q < 6; q++) c.drawLine(20, -62 + q * 10, 46, -62 + q * 10, stroke(darker(metal, 0.4), 3, 0.7));
      break;
    case 'stairs': {
      // the little house over the stairs, its door ajar and warm light inside
      shadow(c, 130);
      const wall = lighter(p.mid, 0.3);
      c.drawPath(outline([-80, 2, -80, -170, 60, -170, 60, 2]), linePaint(-80, -170, 60, 0, [lighter(wall, 0.35), wall, darker(wall, 0.15)]));
      c.drawPath(outline([60, -170, 96, -156, 96, 2, 60, 2]), linePaint(0, -170, 0, 0, [darker(wall, 0.35), darker(wall, 0.5)]));
      block(c, -90, -184, 162, 16, 4, p.stone);
      c.drawRect(rect(-50, -118, 58, 120), linePaint(0, -118, 0, 0, ['#FFE6A8', '#E09A4A']));
      c.drawPath(outline([-22, -118, 8, -118, 8, 2, -22, 2]), linePaint(-22, 0, 8, 0, ['#4F7A6A', '#2F5248']));
      ball(c, -14, -56, 4, '#FFD36B');
      break;
    }
    case 'aerial':
      shadow(c, 30);
      tube(c, 0, 0, 0, -230, 3.6, 2, metal);
      for (const [y, w] of [[-222, 26], [-204, 36], [-184, 46]]) c.drawLine(-w, y + 4, w, y - 4, stroke(lighter(metal, 0.2), 4));
      unit(c, 26, -110, 26, 30, () => c.drawCircle(0, 0, 1, linePaint(-1, -1, 1, 1, ['#FFFFFF', '#9AA6B8'])));
      tube(c, 0, -104, 34, -112, 2.4, 2, metal);
      break;
    case 'washing':
      for (const x of [-110, 110]) { shadow(c, 20); tube(c, x, 0, x, -150, 4, 3.4, wood); }
      c.drawLine(-110, -146, 110, -146, stroke('#E8E8F0', 2.4));
      [['#F4F6FA', -92, 48, 74], ['#E8604A', -36, 40, 50], ['#4F9FE0', 12, 42, 56], ['#FFD25A', 62, 36, 66]].forEach(([hex, x, w, h], q) => {
        const [a, b, d] = [Number(x), Number(w), Number(h)], col = p.night ? mix(String(hex), '#0B1238', 0.4) : String(hex);
        c.drawPath(outline([a, -146, a + b, -146, a + b + 3, -146 + d, a + b * 0.6, -146 + d - 6, a + b * 0.3, -146 + d + 2, a - 3, -146 + d - 3]), linePaint(a, 0, a + b, 0, [lighter(col, 0.3), darker(col, 0.14), col, darker(col, 0.24)]));
        c.drawCircle(a + 6, -146, 3, fill(q % 2 ? '#C98A4B' : '#E8B878'));
      });
      break;
    case 'lamp': {
      const on = p.glowing;
      shadow(c, 30);
      tube(c, 0, 0, 0, -262, 6, 4, darker(metal, 0.3));
      block(c, -11, -18, 22, 20, 5, darker(metal, 0.35));
      tube(c, 0, -258, 34, -272, 3.6, 3, darker(metal, 0.3));
      if (on) {
        c.drawPath(outline([22, -258, 58, -258, 120, 0, -40, 0]), linePaint(0, -258, 0, 0, ['#FFE9A070', '#FFE9A000']));
        glow(c, 40, -262, 90, '#FFE9A0', 0.75);
      }
      unit(c, 40, -266, 24, 12, () => c.drawCircle(0, 0, 1, linePaint(0, -1, 0, 1, [lighter(metal, 0.2), on ? '#FFFBE0' : '#F4F2E4'])));
      break;
    }
    case 'bench':
      shadow(c, 84);
      for (const x of [-52, 52]) { tube(c, x, 0, x, -36, 4, 4, '#3A4050'); tube(c, x, -36, x - 8, -78, 4, 3, '#3A4050'); }
      for (const y of [-78, -62]) block(c, -72, y, 136, 12, 3, mix(wood, '#C98A4B', 0.5));
      block(c, -68, -42, 140, 11, 3, mix(wood, '#D89A5A', 0.55));
      break;
    case 'blossom': {
      shadow(c, 90);
      tube(c, 0, 2, -6, -112, 14, 8, p.trunk);
      tube(c, -4, -84, 38, -132, 6, 3, p.trunk);
      const pink = p.night ? '#7A4E78' : '#F29AC0';
      crown(c, 44, -140, 46, darker(pink, 0.15), i + 1);
      crown(c, -44, -136, 48, darker(pink, 0.12), i + 2);
      crown(c, 0, -178, 62, pink, i, 54);
      break;
    }
    case 'board': {
      // a sponsor board with only shapes and colours, no real brand
      const hex = pick(['#2E7BE0', '#E8A21C', '#1FA06A', '#D8452F'], i), col = p.night ? mix(hex, '#0B1238', 0.2) : hex;
      c.drawRect(rect(-150, -6, 310, 10), fill('#04060F', 0.25));
      c.drawPath(outline([-150, 0, -146, -82, 150, -82, 150, 0]), linePaint(0, -82, 0, 0, [lighter(col, 0.35), col, darker(col, 0.3)]));
      c.drawRect(rect(-146, -84, 296, 5), fill('#FFFFFF', 0.75));
      if (i % 2) for (let q = 0; q < 5; q++) c.drawPath(outline([-110 + q * 46, -20, -86 + q * 46, -62, -66 + q * 46, -62, -90 + q * 46, -20]), fill('#FFFFFF', 0.88));
      else {
        for (const x of [-94, 94]) c.drawPath(outline([x - 22, -28, x, -64, x + 22, -28]), fill('#FFFFFF', 0.9));
        c.drawRRect(rrect(-54, -52, 108, 20, 10), fill('#FFFFFF', 0.9));
      }
      break;
    }
    case 'flood':
      shadow(c, 40);
      tube(c, 0, 0, 0, -470, 9, 5, metal);
      block(c, -74, -532, 148, 72, 8, darker(metal, 0.4));
      for (let q = 0; q < 8; q++) {
        const x = -52 + (q % 4) * 35, y = -514 + Math.floor(q / 4) * 34;
        glow(c, x, y, p.night ? 46 : 26, '#FFFDE0', p.night ? 0.9 : 0.55);
        ball(c, x, y, 12, '#FFFEF0');
      }
      break;
    case 'giant': {
      // a very big old tree: only its trunk and lowest leaves fit in the picture
      shadow(c, 90);
      tube(c, 0, 6, 8 * (i - 1), -560, 42, 32, p.trunk);
      for (const x of [-48, 46]) tube(c, x, 4, x * 0.35, -56, 10, 18, darker(p.trunk, x > 0 ? 0.3 : 0.02));
      for (let q = 0; q < 15; q++) {
        const x = -30 + 60 * hash(q + i), y = -30 - q * 34;
        c.drawLine(x, y, x + 5 * (hash(q * 3) - 0.5), y - 40 - 40 * hash(q * 2), stroke(q % 3 ? darker(p.trunk, 0.55) : lighter(p.trunk, 0.35), 3, 0.5));
      }
      unit(c, 4, -200, 12, 17, () => c.drawCircle(0, 0, 1, linePaint(-1, -1, 1, 1, [darker(p.trunk, 0.8), darker(p.trunk, 0.35)])));
      for (let q = 0; q < 5; q++) crown(c, -34 + 12 * q, -6 - 9 * hash(q), 16, mix(p.leaf, '#8FAF3E', 0.4), q, 10);
      crown(c, -70, -520, 96, darker(p.leaf, 0.12), i, 66);
      crown(c, 84, -500, 90, darker(p.leaf, 0.28), i + 1, 62);
      break;
    }
    case 'fern':
      shadow(c, 64);
      for (let q = 0; q < 9; q++) {
        const a = -Math.PI / 2 + (q - 4) * 0.33, len = 78 + 24 * hash(q + i), hex = q % 2 ? p.leaf : lighter(p.leaf, 0.16), pts: number[] = [], under: number[] = [];
        for (let s = 0; s <= 7; s++) {
          const u = s / 7, x = Math.cos(a) * len * u, y = Math.sin(a) * len * u + 34 * u * u, w = 11 * Math.sin(Math.PI * Math.min(1, u + 0.14)) * (s % 2 ? 1 : 0.55);
          pts.push(x - Math.sin(a) * w, y + Math.cos(a) * w);
          under.push(x + Math.sin(a) * w, y - Math.cos(a) * w);
        }
        c.drawPath(outline([...pts, ...back(under)]), linePaint(0, -90, 0, 10, [lighter(hex, 0.3), hex, darker(hex, 0.4)]));
      }
      break;
    case 'log':
      shadow(c, 96);
      tube(c, -74, -24, 68, -24, 25, 23, p.trunk);
      for (let q = 0; q < 6; q++) c.drawLine(-66 + q * 20, -34 + 8 * hash(q), -40 + q * 20, -34 + 8 * hash(q), stroke(darker(p.trunk, 0.5), 2.6, 0.5));
      unit(c, 70, -24, 12, 23, () => c.drawCircle(0, 0, 1, linePaint(-1, -1, 1, 1, ['#EBC996', '#A9794A'])));
      for (const r of [0.66, 0.34]) c.drawOval(rect(70 - 12 * r, -24 - 23 * r, 24 * r, 46 * r), stroke('#8A5A30', 2, 0.7));
      for (const [x, s] of [[-40, 1], [-22, 0.7]]) { tube(c, x, -44, x, -60 * s - 6, 4, 3.4, '#F4E6CC'); unit(c, x, -62 * s - 6, 14 * s, 9 * s, () => c.drawCircle(0, 0, 1, linePaint(-1, -1, 1, 1, ['#FF7A5A', '#B02A1C']))); }
      break;
    case 'parasol': {
      shadow(c, 96);
      tube(c, 0, 0, 10, -196, 4, 3.4, '#E8DCC8');
      const [a, b] = pick([['#FF5A4A', '#FFF4E4'], ['#2F9FE0', '#FFF4E4'], ['#FFC23A', '#FF7A3A']], i);
      for (let q = 0; q < 6; q++) {
        const at = (n: number) => 10 - 104 * Math.cos((Math.PI * n) / 6), hex = p.night ? mix(q % 2 ? a : b, '#0B1238', 0.45) : q % 2 ? a : b;
        c.drawPath(outline([10, -218, (at(q) + 10) / 2 - (3 - q) * 6, -200, at(q), -150, (at(q) + at(q + 1)) / 2, -157, at(q + 1), -150, (at(q + 1) + 10) / 2 - (2 - q) * 6, -200]), fill(darker(hex, 0.05 + q * 0.055)));
      }
      ball(c, 10, -220, 5, '#FFFFFF');
      // a towel and a ball in the sand
      c.drawPath(outline([-86, -8, -20, -8, -30, 6, -98, 6]), fill(p.night ? '#3E5A8A' : '#5AC8E8'));
      ball(c, 62, -15, 16, p.night ? '#8A5A70' : '#FF6A8A');
      c.drawOval(rect(55, -31, 14, 32), fill('#FFFFFF', 0.7));
      break;
    }
    case 'shop': {
      // a small night shop: its window lights up the street
      const hex = pick(NEON, i);
      c.drawRect(rect(-120, -290, 240, 292), linePaint(-120, -290, 120, 0, [lighter(p.mid, 0.2), p.mid, darker(p.mid, 0.4)]));
      glow(c, 0, -80, 190, hex, 0.35);
      c.drawRect(rect(-96, -128, 122, 108), linePaint(0, -128, 0, -20, [lighter(hex, 0.7), mix(hex, '#FFE9B0', 0.5), darker(hex, 0.35)]));
      for (let q = 0; q < 5; q++) block(c, -88 + q * 23, -62 - 26 * hash(q + i), 16, 40 + 26 * hash(q + i), 3, darker(pick(NEON, q + 1), 0.45));
      c.drawLine(-35, -128, -35, -20, stroke('#1A1430', 5));
      c.drawRect(rect(44, -128, 52, 130), linePaint(44, 0, 96, 0, ['#2A2450', '#151030']));
      c.drawRect(rect(52, -118, 36, 70), fill(lighter(hex, 0.5), 0.5));
      for (let q = 0; q < 8; q++) c.drawPath(outline([-110 + q * 27, -160, -83 + q * 27, -160, -80 + q * 28, -132, -108 + q * 28, -132]), fill(q % 2 ? '#F4F0FF' : darker(hex, 0.12)));
      c.drawRRect(rrect(-84, -226, 168, 46, 12), fill('#0E0A22'));
      c.drawRRect(rrect(-84, -226, 168, 46, 12), stroke(hex, 5));
      for (let q = 0; q < 4; q++) c.drawCircle(-48 + q * 32, -203, 10, stroke(lighter(hex, 0.5), 5));
      break;
    }
    case 'neonsign': {
      const hex = pick(NEON, i + 1);
      shadow(c, 40);
      tube(c, 0, 0, 0, -250, 6, 5, '#3A3560');
      glow(c, 0, -210, 150, hex, 0.55);
      c.drawRRect(rrect(-52, -290, 104, 120, 18), linePaint(0, -290, 0, -170, ['#1E1840', '#0C0820']));
      c.drawRRect(rrect(-52, -290, 104, 120, 18), stroke(hex, 6));
      // an arrow that says: keep running
      for (const x of [-26, 2]) { c.drawLine(x, -254, x + 24, -230, stroke(lighter(hex, 0.55), 8)); c.drawLine(x + 24, -230, x, -206, stroke(lighter(hex, 0.55), 8)); }
      break;
    }
    default:
      propArt(kind, i, { leaf: p.leaf, trunk: p.trunk, stone: p.stone, snowy: p.place === 5 })(c);
  }
}

/** Trees, benches, water tanks… right behind the track, moving at half its speed. */
export function beside(c: C, v: View2, p: Pal, t: number) {
  const { list, every } = ITEMS[p.place], par = p.place === 2 ? 0.6 : 0.5, k = v.k, y = v.groundY - BACK * k;
  // the strip they stand on
  if (p.place !== 6 || !v.lowFx) {
    const strip = p.place === 0 ? p.mid : p.place === 2 ? p.mid : p.place === 7 ? p.stone : p.place === 5 ? mix(p.top, p.haze, 0.25) : p.mid, tall = 0.24 * k;
    unit(c, 0, y - tall, v.w, tall + 2, () => c.drawRect(rect(0, 0, 1, 1), downPaint([lighter(strip, 0.22), strip, darker(strip, 0.3)])));
  }
  // a little paler than the track, so what you must jump over stands out
  const pale: Pal = { ...p };
  for (const key of ['mid', 'leaf', 'trunk', 'stone'] as const) pale[key] = mix(p[key], p.haze, 0.2);
  const step = every * k, off = v.camX * par * k;
  for (let j = Math.floor(off / step) - 1; j <= Math.ceil((off + v.w) / step) + 1; j++) {
    const x = j * step - off + hash(j + 11) * step * 0.35;
    if (x < -3 * k || x > v.w + 3 * k) continue;
    const kind = pick(list, j), n = Math.floor(hash(j * 9.1) * 3), sways = kind === 'tree' || kind === 'palm' || kind === 'pine' || kind === 'blossom';
    const size = k * (sways ? 1.15 + 0.3 * hash(j * 6.6) : 1);
    stamp(c, `it${p.world}${kind}${n}`, x, y - 0.1 * k, size, (s) => item(s, kind, n, pale), { turn: sways && !v.lowFx ? Math.sin(t * 1.3 + j * 2) * 0.014 : 0, box: [-360, -640, 720, 760] });
    if (kind === 'fan') {
      const a = -1.1 + Math.sin(t * 9 + j) * 0.42, fy = y - 0.87 * k;
      tube(c, x + 0.12 * k, fy, x + (0.12 + 0.36 * Math.cos(a)) * k, fy + 0.36 * Math.sin(a) * k, 0.055 * k, 0.045 * k, pick(['#FF7A3D', '#2F9FE8', '#B060F0'], n));
      ball(c, x + (0.12 + 0.4 * Math.cos(a)) * k, fy + 0.4 * Math.sin(a) * k, 0.055 * k, pick(['#F0BE94', '#C98A5C', '#8A5636'], n));
    }
  }
}

/** What moves in the air: snow, falling leaves, or light between the trees. */
export function air(c: C, v: View2, p: Pal, t: number) {
  if (v.lowFx) return;
  const k = v.k;
  if (p.place === 5)
    for (let i = 0; i < 34; i++) {
      const wide = v.w + 40, x = ((((hash(i) * wide - v.camX * k * (0.3 + 0.5 * hash(i * 3)) + Math.sin(t + i) * 14) % wide) + wide) % wide) - 20;
      c.drawCircle(x, (hash(i * 7) * v.groundY + t * (30 + 40 * hash(i * 5))) % v.groundY, 0.02 * k + 0.05 * k * hash(i * 2), fill('#FFFFFF', 0.75));
    }
  else if (p.place === 1 || p.place === 3)
    for (let i = 0; i < 7; i++) {
      const wide = v.w + 60, x = ((((hash(i) * wide - v.camX * k * 0.7 + Math.sin(t * 1.4 + i) * 20) % wide) + wide) % wide) - 30, y = (hash(i * 7) * v.groundY + t * 26) % v.groundY;
      c.save();
      c.translate(x, y);
      c.rotate(Math.sin(t * 2 + i) * 70, 0, 0);
      c.drawOval(rect(-0.07 * k, -0.03 * k, 0.14 * k, 0.06 * k), fill(p.place === 1 ? '#F7B0CC' : pick(['#D9A03A', '#9FBF4A'], i), 0.85));
      c.restore();
    }
  if (p.place === 1 && p.night)
    // fireflies
    for (let i = 0; i < 12; i++) {
      const wide = v.w + 60, x = ((((hash(i * 3) * wide - v.camX * k * 0.6 + Math.sin(t * 0.7 + i) * 30) % wide) + wide) % wide) - 30;
      glow(c, x, v.groundY - (0.5 + 2.4 * hash(i * 5) + 0.3 * Math.sin(t + i * 2)) * k, 0.2 * k, '#E8FF7A', 0.45 + 0.45 * Math.sin(t * 3 + i * 1.7));
    }
  if (p.place === 3 && !p.night)
    for (let i = 0; i < 3; i++) {
      const x = v.w * (0.2 + i * 0.3) + Math.sin(t * 0.3 + i) * 10;
      c.save();
      c.translate(x, 0);
      c.scale(k, v.groundY);
      c.drawPath(outline([0.9, 0, 2, 0, 0.4, 1, -1.7, 1]), linePaint(0, 0, 0, 1, ['#FFF6C860', '#FFF6C800']));
      c.restore();
    }
}

/* ====================================================================================== */
/*                                        the ground                                      */
/* ====================================================================================== */
const TILE = 400; // each piece of ground is 4 metres long
const B = -BACK * 100, F = FRONT * 100, DEEP = 900;

/** One piece of ground: the surface (from B to F) and what is below it. */
function groundTile(c: C, p: Pal) {
  const full = (y: number, h: number, paint: ReturnType<typeof fill>) => c.drawRect(rect(-1, y, TILE + 2, h), paint);
  const surface = (hex: string) => full(B, F - B + 1, linePaint(0, B, 0, F, [darker(hex, 0.12), hex, lighter(hex, 0.3)]));
  const below = (hex: string) => full(F, DEEP, linePaint(0, F, 0, F + 420, [lighter(hex, 0.06), hex, darker(hex, 0.4), darker(hex, 0.7)], 1, [0, 0.16, 0.6, 1]));
  /** Rough earth or rock: layers, stones and cracks. */
  const earth = (stones: string, n: number) => {
    for (let i = 0; i < 4; i++) {
      const y = F + 46 + i * 62, pts: number[] = [];
      for (let x = 0; x <= TILE; x += 40) pts.push(x, y + 9 * Math.sin((x / TILE) * Math.PI * 4 + i * 2));
      c.drawPath(outline([-1, y, ...pts, TILE + 1, y, TILE + 1, y + 24, -1, y + 24]), fill(i % 2 ? lighter(p.body, 0.25) : darker(p.body, 0.45), 0.2));
    }
    for (let i = 0; i < n; i++) {
      const r = 6 + 13 * hash(i * 3.1), x = 24 + (TILE - 48) * hash(i * 1.7);
      stone(c, x, F + 34 + 210 * hash(i * 2.9), r, stones, i);
    }
  };
  const tufts = (hex: string, n: number, y: number, tall: number) => {
    const a: number[][] = [[], []];
    for (let i = 0; i < n; i++) a[i & 1].push(hash(i * 1.9) * (TILE - 8) + 4, y + 3 * hash(i), 1.8 + 1.4 * hash(i * 5), tall * (0.6 + 0.8 * hash(i * 3)));
    c.drawPath(dots(a[0], 4), fill(lighter(hex, 0.32)));
    c.drawPath(dots(a[1], 4), fill(darker(hex, 0.16)));
  };
  switch (p.place) {
    case 0: {
      // the edge of a roof: stone slabs on a brick wall
      below(p.body);
      const rows = 24, lines: number[] = [], tints: number[][] = [[], [], []];
      for (let r = 0; r < rows; r++) {
        const y = F + 26 + r * 15;
        lines.push(-1, y, TILE + 2, 2);
        for (let q = 0; q < 10; q++) {
          const x = q * 40 + (r % 2 ? 20 : 0);
          lines.push(x, y, 2, 15);
          const t = hash(r * 13 + q * 3.7);
          if (t > 0.45 && x + 40 <= TILE) tints[Math.floor((t - 0.45) * 5.4)].push(x + 2, y + 2, 38, 13);
        }
      }
      [lighter(p.body, 0.35), darker(p.body, 0.35), mix(p.body, '#E0A070', 0.4)].forEach((hex, i) => c.drawPath(boxes(tints[i]), fill(hex, 0.36)));
      c.drawPath(boxes(lines), fill(darker(p.body, 0.55), 0.42));
      // a window in the wall
      const wy = F + 74;
      block(c, 236, wy - 10, 92, 126, 4, lighter(p.stone, 0.3));
      c.drawRect(rect(244, wy, 76, 104), linePaint(244, wy, 320, wy + 104, p.glowing ? ['#FFE9A8', '#FFB85A'] : ['#CFE8FA', '#6FA0CC', '#A9CDE8']));
      c.drawLine(282, wy, 282, wy + 104, stroke('#F4F0E8', 5));
      c.drawLine(244, wy + 46, 320, wy + 46, stroke('#F4F0E8', 5));
      block(c, 228, wy + 112, 108, 12, 3, p.stone);
      full(F + 14, 26, linePaint(0, F + 14, 0, F + 40, ['#04060F88', '#04060F00']));
      surface(p.top);
      full(F, 16, linePaint(0, F, 0, F + 16, [lighter(p.top, 0.1), darker(p.top, 0.4)]));
      for (let x = 0; x < TILE; x += 100) {
        c.drawLine(x + 10, B, x - 6, F, stroke(darker(p.top, 0.5), 2.4, 0.6));
        c.drawLine(x - 6, F, x - 6, F + 16, stroke(darker(p.top, 0.6), 2.4, 0.6));
      }
      for (let i = 0; i < 14; i++) c.drawOval(rect(hash(i) * 380, B + 4 + 24 * hash(i * 3), 8 + 10 * hash(i * 5), 3), fill(i % 2 ? '#FFFFFF' : '#1B1436', 0.1));
      break;
    }
    case 2: {
      // a running track seen from the side and a little from above: rubber with white lanes
      full(B, DEEP, linePaint(0, B, 0, 420, [darker(p.top, 0.12), p.top, lighter(p.top, 0.1), p.body, darker(p.body, 0.45)], 1, [0, 0.06, 0.16, 0.45, 1]));
      const light: number[] = [], dark: number[] = [];
      for (let i = 0; i < 260; i++) {
        const d = hash(i * 2.7), y = B + 4 + 300 * d;
        (i & 1 ? light : dark).push(hash(i * 1.3) * TILE, y, 1.6 + 3 * d, 0.9 + 1.6 * d);
      }
      c.drawPath(dots(light, 4), fill(lighter(p.top, 0.6), 0.3));
      c.drawPath(dots(dark, 4), fill(darker(p.body, 0.6), 0.3));
      for (const [y, w] of [[B + 2, 2.4], [F + 8, 4], [F + 66, 6], [F + 146, 8], [F + 250, 10]]) full(y, w, fill(p.night ? '#C9CDE4' : '#FFF8F0', 0.86));
      break;
    }
    case 5: {
      below(p.body);
      earth(p.stone, 9);
      // icy light inside the rock, then a thick cap of snow hanging over the edge
      for (let i = 0; i < 6; i++) c.drawPath(outline([i * 66 + 14, F + 60 + 90 * hash(i), i * 66 + 48, F + 40 + 90 * hash(i), i * 66 + 34, F + 90 + 90 * hash(i)]), fill('#DFF2FF', 0.24));
      surface(p.top);
      const edge: number[] = [];
      for (let x = 0; x <= TILE; x += 10) edge.push(x, F + 22 + 9 * Math.sin((x / TILE) * Math.PI * 10) + 6 * Math.sin((x / TILE) * Math.PI * 4 + 1));
      c.drawPath(outline([-1, F - 2, TILE + 1, F - 2, TILE + 1, edge[edge.length - 1], ...back(edge), -1, edge[1]]), linePaint(0, F, 0, F + 36, [lighter(p.top, 0.2), mix(p.top, p.body, 0.3), mix(p.top, p.body, 0.6)]));
      const spark: number[] = [];
      for (let i = 0; i < 30; i++) spark.push(hash(i * 1.7) * TILE, B + 3 + 40 * hash(i * 2.1), 1.3, 1.3);
      c.drawPath(dots(spark, 4), fill('#FFFFFF', 0.95));
      break;
    }
    case 6: {
      // a wooden pier over the water
      full(F, DEEP, linePaint(0, F, 0, F + 380, [darker(p.body, 0.5), darker(p.body, 0.25), p.body, darker(p.body, 0.5)], 1, [0, 0.2, 0.45, 1]));
      const wave: number[] = [];
      for (let i = 0; i < 26; i++) wave.push(hash(i * 1.3) * TILE, F + 96 + 210 * hash(i * 3.7), 16 + 26 * hash(i), 2.4);
      c.drawPath(dots(wave), fill('#CFF0FF', 0.3));
      const w = p.trunk;
      for (const x of [60, 260]) {
        tube(c, x + 60, F, x + 60, F + 330, 12, 12, darker(w, 0.45));
        tube(c, x, F, x, F + 380, 17, 17, w);
        c.drawOval(rect(x - 34, F + 150, 68, 10), fill('#E6F8FF', 0.55));
        for (let q = 0; q < 5; q++) c.drawLine(x - 8 + q * 4, F + 40 + q * 9, x - 8 + q * 4, F + 90 + q * 11, stroke(darker(w, 0.5), 2, 0.4));
      }
      surface(p.top);
      for (let x = 0; x < TILE; x += 25) {
        c.drawPath(outline([x + 14, B, x + 39, B, x + 24, F, x - 1, F]), fill(hash(x) > 0.5 ? lighter(p.top, 0.3) : darker(p.top, 0.3), 0.18 + 0.2 * hash(x * 3)));
        c.drawLine(x + 14, B, x - 1, F, stroke(darker(p.top, 0.6), 2.4, 0.7));
        c.drawCircle(x + 14, F - 7, 1.6, fill('#3A2A1C', 0.7));
      }
      full(F, 26, linePaint(0, F, 0, F + 26, [lighter(p.top, 0.12), p.top, darker(p.top, 0.45)]));
      for (let i = 0; i < 9; i++) c.drawLine(i * 44 + 6, F + 6 + 13 * hash(i), i * 44 + 36, F + 6 + 13 * hash(i), stroke(darker(p.top, 0.5), 1.6, 0.45));
      break;
    }
    case 7: {
      // a wet street that mirrors the lights, with a glowing strip along its edge
      below(p.body);
      for (let i = 0; i < 5; i++) block(c, i * 80 + 5, F + 34, 70, 84, 6, lighter(p.body, 0.08));
      for (let i = 0; i < 5; i++) for (let q = 0; q < 4; q++) c.drawLine(i * 80 + 20, F + 54 + q * 14, i * 80 + 60, F + 54 + q * 14, stroke('#0C0920', 4, 0.6));
      full(F + 134, 8, linePaint(0, F + 134, 0, F + 142, [lighter(p.body, 0.3), darker(p.body, 0.4)]));
      surface(p.top);
      for (let i = 0; i < 4; i++) glow(c, i * 100 + 50, 4, 62, pick(NEON, i), 0.42, 14);
      for (let x = 0; x < TILE; x += 100) c.drawLine(x + 10, B, x - 6, F, stroke('#141028', 2.4, 0.7));
      full(F - 26, 64, linePaint(0, F - 26, 0, F + 38, ['#FF4FF000', '#FF4FF070', '#FF4FF000']));
      full(F + 3, 7, fill('#FF9AF6'));
      full(F + 5, 3, fill('#FFFFFF'));
      break;
    }
    default: {
      // park, forest and canyon: a natural edge over earth or rock
      below(p.body);
      earth(p.place === 4 ? darker(p.stone, 0.05) : p.stone, p.place === 4 ? 6 : 13);
      if (p.place === 4) for (let i = 0; i < 6; i++) c.drawPath(outline([i * 64 + 20, F + 14, i * 64 + 26, F + 60 + 80 * hash(i), i * 64 + 17, F + 110 + 90 * hash(i), i * 64 + 21, F + 60]), fill(darker(p.body, 0.6), 0.5));
      else for (let i = 0; i < 5; i++) { const x = 30 + i * 78; tube(c, x, F + 4, x + 22 * (hash(i) - 0.5), F + 50 + 40 * hash(i * 3), 4, 1.4, lighter(p.trunk, 0.1)); }
      surface(p.top);
      const lip: number[] = [];
      for (let x = 0; x <= TILE; x += 8) lip.push(x, F + (p.place === 4 ? 9 + 5 * hash((x % TILE) + 1) : 8 + 9 * hash((x % TILE) * 1.3 + 1)));
      c.drawPath(outline([-1, F - 2, TILE + 1, F - 2, TILE + 1, lip[1], ...back(lip), -1, lip[1]]), linePaint(0, F, 0, F + 18, [lighter(p.top, 0.14), darker(p.top, 0.4)]));
      if (p.place === 4) for (let i = 0; i < 16; i++) c.drawOval(rect(hash(i) * 380, B + 4 + 26 * hash(i * 3), 5 + 10 * hash(i * 5), 3), fill(i % 2 ? '#FFFFFF' : '#5A2A10', 0.22));
      else {
        tufts(p.top, 70, B + 2, 9);
        tufts(p.top, 60, F, 11);
        if (p.place === 1) for (let i = 0; i < 9; i++) ball(c, 20 + hash(i * 2.2) * 360, F - 2 - 26 * hash(i * 4), 3.4, pick(['#FFFFFF', '#FFD23D', '#FF9AC4'], i));
        else for (let i = 0; i < 18; i++) c.drawOval(rect(hash(i * 1.4) * 385, B + 4 + 30 * hash(i * 3), 10, 4), fill(pick(['#C98A3A', '#A9602C', '#D9B04A'], i), 0.8));
      }
    }
  }
}

/** The hole itself: deep and dark, with water under the pier and street lights far below the roofs. */
function pit(c: C, x: number, w: number, v: View2, p: Pal, t: number, seed: number) {
  const k = v.k, y = v.groundY - BACK * k, h = v.h - y;
  unit(c, x, y, w, Math.max(1, h), () => c.drawRect(rect(0, 0, 1, 1), p.place === 6 ? downPaint([mix(p.pit, p.haze, 0.3), p.pit, darker(p.pit, 0.4)]) : downPaint([lighter(p.pit, 0.08), p.pit, darker(p.pit, 0.7)])));
  if (p.place === 6) {
    for (let q = 0; q < 6; q++) {
      const yy = y + (0.5 + q * 0.32) * k + Math.sin(t * 2.4 + q) * 0.04 * k;
      c.drawOval(rect(x + (0.12 + 0.3 * hash(q + seed)) * w, yy, w * 0.45, 0.05 * k), fill('#DFF6FF', 0.45));
    }
  } else if (p.place === 0 || p.place === 7) {
    for (let q = 0; q < 6; q++) glow(c, x + hash(q + seed) * w, y + (1.2 + 1 * hash(q * 3 + seed)) * k, 0.17 * k, p.place === 7 ? pick(NEON, q) : '#FFD98A', 0.55);
  }
}

/**
 * The ground on screen: whole pieces between the holes. `parts` are the solid stretches (metres),
 * `gaps` the holes. The edges of a hole lean away from us, and we see the side of the left piece.
 */
export function ground(c: C, v: View2, p: Pal, parts: [number, number][], gaps: [number, number][], X: (x: number) => number, t: number) {
  const k = v.k, y0 = v.groundY;
  const bk = BACK * SLANT * k, fr = FRONT * SLANT * k; // how far the back and front corner lean
  const yb = y0 - BACK * k, yf = y0 + FRONT * k;
  for (const [a, b] of gaps) pit(c, X(a) - fr - 1, (b - a) * k + bk + fr * 2 + 2, v, p, t, a);
  for (const [a, b] of parts) {
    const xa = X(a), xb = X(b);
    c.save();
    c.clipPath(outline([xa + bk, yb, xb + bk, yb, xb - fr, yf, xb - fr, v.h + 2, xa - fr, v.h + 2, xa - fr, yf]), ClipOp.Intersect, true);
    const from = Math.floor(a / 4) - 1, to = Math.ceil(b / 4);
    for (let i = from; i <= to; i++) {
      const x = X(i * 4);
      if (x < v.w + 2 && x + 4 * k > -2) stamp(c, `ground${p.world}`, x, y0, k, (s) => groundTile(s, p), { box: [-4, -20, TILE + 8, DEEP + 40] });
    }
    c.restore();
  }
  // the side of the earth at the left end of each hole, in shade
  for (const [a] of gaps) {
    const x = X(a), side = outline([x - fr, yf, x + bk, yb, x + bk, v.h + 2, x - fr, v.h + 2]);
    c.drawPath(side, fill(p.place === 6 ? darker(p.trunk, 0.4) : darker(p.body, 0.45)));
    c.save();
    c.translate(0, yb);
    c.scale(1, Math.max(1, v.h - yb));
    c.drawPath(outline([x - fr, 0, x + bk, 0, x + bk, 1, x - fr, 1]), downPaint(['#00000000', '#000000A0']));
    c.restore();
    c.drawLine(x - fr, yf, x + bk, yb, stroke(lighter(p.top, 0.5), 0.035 * k, 0.9));
  }
  // a bright line where the far side begins, so the landing place is easy to see
  for (const [, b] of gaps) c.drawLine(X(b) - fr, yf, X(b) + bk, yb, stroke(lighter(p.top, 0.65), 0.05 * k));
}
