/**
 * Draws the trainer, the rooms they train in and the timer ring into Skia pictures.
 * Plain TypeScript (no JSX), so tests/paint.test.mjs can draw everything with a strict fake Skia
 * that fails on any bad value, like native Skia does on a phone.
 */
import { createPicture, PaintStyle, Skia, type SkCanvas, type SkPaint } from '@shopify/react-native-skia';
import type { Pose } from '../trainer/body.ts';
import type { Gear, Muscle, Section } from '../trainer/moves.ts';
import { drawTrainer, mix, project, type Camera, type Look } from '../trainer/shape.ts';

let fillP: SkPaint | null = null, strokeP: SkPaint | null = null;
const colors = new Map<string, Float32Array>();
const col = (hex: string) => {
  // a missing colour must never reach native Skia (it crashes the app there)
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) hex = '#FF00FF';
  let c = colors.get(hex);
  if (!c) {
    if (colors.size > 1500) colors.clear();
    c = Skia.Color(hex);
    colors.set(hex, c);
  }
  return c;
};
const a01 = (a: number) => (Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1);
function fill(hex: string, a = 1) {
  if (!fillP) {
    fillP = Skia.Paint();
    fillP.setAntiAlias(true);
  }
  fillP.setColor(col(hex));
  fillP.setAlphaf(a01(a));
  return fillP;
}
function stroke(hex: string, width: number, a = 1) {
  if (!strokeP) {
    strokeP = Skia.Paint();
    strokeP.setAntiAlias(true);
    strokeP.setStyle(PaintStyle.Stroke);
    strokeP.setStrokeCap(1); // round
  }
  strokeP.setColor(col(hex));
  strokeP.setStrokeWidth(width);
  strokeP.setAlphaf(a01(a));
  return strokeP;
}
const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);
/** One path through one or more closed lists of points [x, y, x, y …]. */
function shape(lists: number[][], closed = true) {
  const pb = Skia.PathBuilder.Make();
  for (const p of lists) {
    pb.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) pb.lineTo(p[i], p[i + 1]);
    if (closed) pb.close();
  }
  return pb.build();
}
const box = (c: SkCanvas, x: number, y: number, w: number, h: number, r: number, hex: string, a = 1) => c.drawRRect(Skia.RRectXY(rect(x, y, w, h), r, r), fill(hex, a));

/* ---------- the trainer ---------- */

export function trainerPicture(pose: Pose, cam: Camera, look: Look, muscles: Muscle[], gear: Gear | undefined, w: number, h: number, mat: string) {
  return createPicture((c) => {
    // the mat, with a lighter edge
    const at = (x: number, z: number) => project(cam, [x, 0, z]).slice(0, 2);
    const quad = (a: number, b: number) => [...at(-a, -b), ...at(a, -b), ...at(a, b), ...at(-a, b)];
    c.drawPath(shape([quad(0.47, 1.08)]), fill(mix(mat, '#0D1128', 0.25)));
    c.drawPath(shape([quad(0.43, 1.04)]), fill(mat));
    const shapes = drawTrainer(pose, cam, look, muscles, gear);
    const dark = shapes.filter((s) => s.shadow);
    if (dark.length) c.drawPath(shape(dark.map((s) => s.pts)), fill('#0B1020', 0.34));
    for (const s of shapes) if (!s.shadow) c.drawPath(shape([s.pts]), fill(s.color, s.alpha));
  }, rect(0, 0, Math.max(1, w), Math.max(1, h)));
}

/* ---------- rooms ---------- */

const ROOM: Record<Section, { sky: [string, string]; floor: [string, string]; mat: string }> = {
  home: { sky: ['#3B3170', '#8A4F7D'], floor: ['#7A4B5E', '#4A3050'], mat: '#F2A65A' },
  gym: { sky: ['#151D44', '#26367A'], floor: ['#2C3868', '#1A2247'], mat: '#3E5AB8' },
  yoga: { sky: ['#4A3D8F', '#F29A8E'], floor: ['#6C5A9E', '#43397A'], mat: '#C98BE0' },
  stretch: { sky: ['#1E5C7A', '#8FD8B0'], floor: ['#3E9C78', '#23665C'], mat: '#F2D06B' },
};
export const matOf = (s: Section) => ROOM[s].mat;
function bands(c: SkCanvas, x: number, y: number, w: number, h: number, a: string, b: string, n = 14) {
  for (let i = 0; i < n; i++) c.drawRect(rect(x, y + (h * i) / n, w, h / n + 1), fill(mix(a, b, i / (n - 1))));
}
/** A soft hill from left to right. */
const hill = (w: number, base: number, high: number, bend: number, shift: number) => {
  const p = [0, base];
  for (let i = 0; i <= 24; i++) p.push((w * i) / 24, base - high * (0.55 + 0.45 * Math.sin((i / 24) * Math.PI * bend + shift)));
  return [...p, w, base];
};
const glowBall = (c: SkCanvas, x: number, y: number, r: number, hex: string, n = 5) => {
  for (let i = n; i > 0; i--) c.drawCircle(x, y, r * (1 + i * 0.45), fill(hex, 0.06));
  c.drawCircle(x, y, r, fill(hex));
};
function tree(c: SkCanvas, x: number, y: number, s: number) {
  c.drawRect(rect(x - s * 0.05, y - s * 0.5, s * 0.1, s * 0.5), fill('#5A4A4A'));
  for (const [a, b, r, k] of [[-0.18, 0.62, 0.24, 0], [0.18, 0.66, 0.24, 0.08], [0, 0.88, 0.3, 0.14]]) c.drawCircle(x + a * s, y - b * s, r * s, fill(mix('#2E8A6B', '#8FE0A0', k * 2)));
}
export function roomPicture(section: Section, w: number, h: number) {
  const R = ROOM[section], y = h * 0.46, u = Math.min(w, h * 0.9) / 100;
  return createPicture((c) => {
    bands(c, 0, 0, w, y, R.sky[0], R.sky[1]);
    if (section === 'home') {
      // a window with the evening sky, a picture, a lamp and a plant
      const x = w * 0.08, ww = 34 * u, wh = Math.min(32 * u, y * 0.72), wy = y * 0.12;
      box(c, x - 1.5 * u, wy - 1.5 * u, ww + 3 * u, wh + 3 * u, 2 * u, '#F3E3DC');
      bands(c, x, wy, ww, wh, '#4C5FC4', '#FFB48A', 8);
      glowBall(c, x + ww * 0.68, wy + wh * 0.62, 4 * u, '#FFE3A8', 3);
      for (let i = 0; i < 6; i++) c.drawRect(rect(x + (ww * i) / 6, wy + wh * (0.72 - 0.1 * ((i * 7) % 3)), ww / 6 + 0.5, wh * (0.28 + 0.1 * ((i * 7) % 3))), fill(mix('#3B2F66', '#6A4A80', (i % 3) / 2)));
      c.drawRect(rect(x + ww / 2 - 0.6 * u, wy, 1.2 * u, wh), fill('#F3E3DC'));
      box(c, w * 0.93 - 15 * u, wy + 2 * u, 15 * u, 11 * u, u, '#FFCB4A', 0.9);
      c.drawCircle(w * 0.93 - 9 * u, wy + 7.5 * u, 3 * u, fill('#FF7A4D'));
      const px = w * 0.93;
      for (const [dx, dy, r] of [[-5, 17, 4], [0, 21, 5], [5, 16, 4], [-2, 13, 4.4], [3, 12, 4]]) c.drawCircle(px + dx * u, y + 4 * u - dy * u, r * u, fill(mix('#2E9A72', '#7FE0A0', dy / 40)));
      box(c, px - 4.5 * u, y - 3 * u, 9 * u, 9 * u, 2 * u, '#F0705A');
    } else if (section === 'gym') {
      // light bars, a mirror wall and a rack of weights
      for (const k of [0.16, 0.5, 0.84]) {
        box(c, w * k - 11 * u, y * 0.1, 22 * u, 1.4 * u, 0.7 * u, '#9FF0FF');
        c.drawPath(shape([[w * k - 11 * u, y * 0.1 + 1.4 * u, w * k + 11 * u, y * 0.1 + 1.4 * u, w * k + 20 * u, y, w * k - 20 * u, y]]), fill('#6FE0FF', 0.06));
      }
      for (const [k, n] of [[0.02, 5], [0.7, 5]]) {
        const x = w * k, rw = 28 * u;
        for (const f of [0.55, 0.8]) {
          c.drawRect(rect(x, y * f + 3 * u, rw, 1.2 * u), fill('#55649F'));
          for (let i = 0; i < n; i++) {
            const bx = x + (i + 0.5) * (rw / n), r = (1.8 + (i % 3) * 0.5) * u;
            c.drawCircle(bx, y * f + 3 * u - r, r, fill(i % 2 ? '#FF7A4D' : '#7C8CD0'));
            c.drawCircle(bx, y * f + 3 * u - r, r * 0.4, fill('#1A2247'));
          }
        }
        for (const e of [0, rw - 1.2 * u]) c.drawRect(rect(x + e, y * 0.5, 1.2 * u, y * 0.5 + 2 * u), fill('#55649F'));
      }
    } else if (section === 'yoga') {
      glowBall(c, w * 0.72, y * 0.66, 9 * u, '#FFE0B0');
      c.drawPath(shape([hill(w, y + 1, y * 0.36, 2.2, 0.4)]), fill('#B56E9E'));
      c.drawPath(shape([hill(w, y + 1, y * 0.24, 3.1, 2.2)]), fill('#8A5AA0'));
      c.drawPath(shape([hill(w, y + 1, y * 0.12, 2.4, 4)]), fill('#6C4C94'));
      for (const [a, b] of [[0.14, 0.3], [0.22, 0.24], [0.3, 0.33]]) c.drawPath(shape([[w * a - 2.4 * u, y * b - 0.9 * u, w * a, y * b, w * a + 2.4 * u, y * b - 0.9 * u]], false), stroke('#3B2F66', 0.6 * u));
    } else {
      glowBall(c, w * 0.2, y * 0.34, 6 * u, '#FFF3C0');
      for (const [a, b, s] of [[0.55, 0.24, 1], [0.82, 0.4, 0.8]]) for (const [dx, r] of [[-5, 3], [0, 4.4], [5, 3.2]]) c.drawCircle(w * a + dx * u * s, y * b, r * u * s, fill('#FFFFFF', 0.5));
      c.drawPath(shape([hill(w, y + 1, y * 0.3, 2, 1)]), fill('#5FBF98'));
      c.drawPath(shape([hill(w, y + 1, y * 0.15, 3, 3)]), fill('#4BAA86'));
      tree(c, w * 0.08, y + 2 * u, 26 * u);
      tree(c, w * 0.94, y + 3 * u, 32 * u);
    }
    bands(c, 0, y, w, h - y, R.floor[0], R.floor[1]);
    // the floor: boards at home and in the gym, a path of light outside
    if (section === 'home' || section === 'gym') {
      for (let i = -8; i <= 8; i++) c.drawPath(shape([[w / 2 + i * w * 0.09, y, w / 2 + i * w * 0.3, h]], false), stroke('#FFFFFF', 1, 0.05));
      c.drawRect(rect(0, y, w, 1.6 * u), fill(section === 'gym' ? '#6FE0FF' : '#F3E3DC', section === 'gym' ? 0.5 : 0.35));
    } else for (let i = 0; i < 26; i++) {
      const gx = ((i * 0.381) % 1) * w, gy = y + ((i * 0.617) % 1) * (h - y);
      c.drawPath(shape([[gx - 0.8 * u, gy, gx - 1.4 * u, gy - 2 * u], [gx, gy, gx, gy - 2.6 * u], [gx + 0.8 * u, gy, gx + 1.4 * u, gy - 2 * u]], false), stroke(section === 'yoga' ? '#B58CE0' : '#8FE0A0', 0.5 * u, 0.35));
    }
    c.drawOval(rect(w * 0.12, h * 0.52, w * 0.76, h * 0.44), fill('#FFFFFF', 0.05));
  }, rect(0, 0, Math.max(1, w), Math.max(1, h)));
}

/* ---------- the timer ring and the plate ---------- */

const arc = (x: number, y: number, r: number, from: number, to: number) => {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) * 60)), p: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (from + ((to - from) * i) / n) * Math.PI * 2 - Math.PI / 2;
    p.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  return p;
};
export const ringPicture = (size: number, part: number, color: string, thick: number, back = '#FFFFFF') =>
  createPicture((c) => {
    const r = Math.max(1, (size - thick) / 2), v = a01(part);
    c.drawPath(shape([arc(size / 2, size / 2, r, 0, 1)], false), stroke(back, thick, 0.14));
    if (v > 0.002) c.drawPath(shape([arc(size / 2, size / 2, r, 0, v)], false), stroke(color, thick));
  }, rect(0, 0, Math.max(1, size), Math.max(1, size)));

/** The balanced plate. `lit` parts are bright (they are in this meal). */
export const platePicture = (size: number, lit: string[]) =>
  createPicture((c) => {
    const m = size / 2, r = size * 0.36;
    c.drawCircle(m, m + size * 0.02, size * 0.47, fill('#000000', 0.25));
    c.drawCircle(m, m, size * 0.47, fill('#F4F6FF'));
    c.drawCircle(m, m, size * 0.41, fill('#DDE3FA'));
    const slice = (id: string, from: number, to: number, hex: string) => c.drawPath(shape([[m, m, ...arc(m, m, r, from, to)]]), fill(lit.includes(id) ? hex : mix(hex, '#C9D0EA', 0.72)));
    slice('plants', 0.505, 0.995, '#4CC97B');
    slice('grain', 0.255, 0.495, '#F2B84B');
    slice('protein', 0.005, 0.245, '#F0705A');
    const on = (id: string) => lit.includes(id);
    // leaves, grains and beans
    for (const [x, y, k] of [[-0.2, -0.14, 0], [-0.24, 0.03, 1], [-0.12, 0.17, 0], [-0.1, -0.02, 1]]) c.drawCircle(m + x * size, m + y * size, size * 0.055, fill(on('plants') ? (k ? '#FF8A7A' : '#2F9E5B') : '#AFC4C0'));
    for (let i = 0; i < 9; i++) c.drawOval(rect(m + size * (0.05 + (i % 3) * 0.07), m + size * (0.06 + Math.floor(i / 3) * 0.06), size * 0.045, size * 0.026), fill('#FFFFFF', on('grain') ? 0.75 : 0.3));
    for (const [x, y] of [[0.1, -0.2], [0.19, -0.13], [0.09, -0.09], [0.22, -0.04]]) c.drawCircle(m + x * size, m + y * size, size * 0.034, fill('#B5402E', on('protein') ? 0.8 : 0.2));
  }, rect(0, 0, Math.max(1, size), Math.max(1, size)));
