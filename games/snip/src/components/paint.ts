/**
 * Draws paper (flat, folding, punched, opening), the tables it lies on and the origami beasts into
 * Skia pictures. Plain TypeScript (no JSX), so tests/paint.test.mjs can draw everything with a strict
 * fake Skia that fails on any bad value, like native Skia does.
 */
import { ClipOp, createPicture, FillType, PaintStyle, Skia, type SkCanvas, type SkPaint, type SkPath } from '@shopify/react-native-skia';
import { apply, beyond, cut, isDiagonal, type Built, type Fold, type Hole, type Piece, type Shape, type V } from '../engine/paper.ts';
import { PAPERS, type Paper } from '../theme.ts';

let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
const colors = new Map<string, Float32Array>();
const col = (hex: string) => {
  // a missing colour must never reach native Skia (it crashes the app there)
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) hex = '#FF00FF';
  let c = colors.get(hex);
  if (!c) {
    if (colors.size > 1000) colors.clear();
    c = Skia.Color(hex);
    colors.set(hex, c);
  }
  return c;
};
function setup() {
  if (fillP) return;
  fillP = Skia.Paint();
  fillP.setAntiAlias(true);
  strokeP = Skia.Paint();
  strokeP.setAntiAlias(true);
  strokeP.setStyle(PaintStyle.Stroke);
  strokeP.setStrokeCap(1); // round
}
const a01 = (a: number) => (Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1);
const fill = (hex: string, a = 1) => {
  fillP!.setColor(col(hex));
  fillP!.setAlphaf(a01(a));
  return fillP!;
};
const stroke = (hex: string, width: number, a = 1) => {
  strokeP!.setColor(col(hex));
  strokeP!.setStrokeWidth(Number.isFinite(width) ? Math.max(0.5, width) : 1);
  strokeP!.setAlphaf(a01(a));
  return strokeP!;
};
export function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1, 7), 16), pb = parseInt(b.slice(1, 7), 16);
  return '#' + [16, 8, 0].map((sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t).toString(16).padStart(2, '0')).join('');
}
const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, Math.max(0.01, w), Math.max(0.01, h));
const rrect = (x: number, y: number, w: number, h: number, r: number) => Skia.RRectXY(rect(x, y, w, h), Math.max(0, r), Math.max(0, r));
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
function shape(polys: V[][]): SkPath {
  const pb = Skia.PathBuilder.Make();
  for (const p of polys) {
    if (p.length < 3) continue;
    p.forEach(([x, y], i) => (i ? pb.lineTo(x, y) : pb.moveTo(x, y)));
    pb.close();
  }
  pb.setFillType(FillType.EvenOdd);
  return pb.build();
}

/* ---------- punch shapes, as outlines around (0, 0), pointing up ---------- */
const ring = (n: number, f: (a: number) => V): V[] => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
const OUTLINES: Record<Shape, V[]> = {
  circle: ring(20, (a) => [Math.cos(a) * 0.27, Math.sin(a) * 0.27]),
  square: [[-0.24, -0.24], [0.24, -0.24], [0.24, 0.24], [-0.24, 0.24]],
  diamond: [[0, -0.34], [0.34, 0], [0, 0.34], [-0.34, 0]],
  clover: ring(32, (a) => { const r = 0.19 + 0.12 * Math.abs(Math.cos(2 * a)); return [Math.cos(a) * r, Math.sin(a) * r]; }),
  heart: ring(28, (a) => [0.02 * 16 * Math.sin(a) ** 3, -0.02 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]),
  arrow: [[0, -0.36], [0.32, 0.02], [0.13, 0.02], [0.13, 0.33], [-0.13, 0.33], [-0.13, 0.02], [-0.32, 0.02]],
  drop: [[0, -0.36], ...Array.from({ length: 15 }, (_, i): V => { const a = -0.42 + (i / 14) * (Math.PI + 0.84); return [Math.cos(a) * 0.24, 0.08 + Math.sin(a) * 0.24]; })],
};
/** The outline of a hole on the opened sheet. */
export const outline = (h: { x: number; y: number; shape: Shape; up: V }, grow = 1): V[] =>
  OUTLINES[h.shape].map(([a, b]) => [h.x + 0.5 + (-h.up[1] * a - h.up[0] * b) * grow, h.y + 0.5 + (h.up[0] * a - h.up[1] * b) * grow]);
const inside = (poly: V[], x: number, y: number) => {
  let pos = false, neg = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (c > 1e-7) pos = true;
    if (c < -1e-7) neg = true;
  }
  return !(pos && neg);
};

/* ---------- the paper ---------- */
export type Spot = { x: number; y: number; shape?: Shape; color: string; pulse?: boolean };
export type PaperLook = {
  paper: number;
  /** which holes to draw: those punched so far, all of them, or none */
  holes: 'made' | 'all' | 'none';
  dots?: boolean; // little dots in every square, to aim at
  spots?: Spot[]; // marks on top (chosen squares, hints)
  creases?: boolean; // show the fold lines on the opened sheet
  clock?: number;
};
type Box = { x: number; y: number; size: number };
const ease = (t: number) => t * t * (3 - 2 * t);

/** Draws the paper at a moment of its story: progress 0 = open sheet, 1 = after the first step, 1.5 = halfway through the second … */
export function drawPaper(c: SkCanvas, b: Built, progress: number, at: Box, lk: PaperLook) {
  setup();
  const ink: Paper = PAPERS[lk.paper] ?? PAPERS[0];
  const p = Math.max(0, Math.min(b.ops.length, Number.isFinite(progress) ? progress : 0));
  const step = Math.min(b.ops.length - 1, Math.floor(p));
  const raw = b.ops.length ? p - step : 0;
  const t = ease(raw);
  const st = b.states[b.ops.length && raw >= 1 ? step + 1 : Math.max(0, step)];
  const op = b.ops.length && raw > 0 && raw < 1 ? b.ops[step] : null;
  const k = at.size / b.n;
  const px = ([x, y]: V): V => [at.x + x * k, at.y + y * k];
  const holes = lk.holes === 'none' ? [] : lk.holes === 'all' ? b.holes : b.holes.filter((h) => h.op < step || (h.op === step && raw > 0.5));

  // the place of the whole sheet
  c.drawRRect(rrect(at.x - k * 0.08, at.y - k * 0.08, at.size + k * 0.16, at.size + k * 0.16, k * 0.16), fill('#000000', 0.16));
  c.drawRRect(rrect(at.x - k * 0.08, at.y - k * 0.08, at.size + k * 0.16, at.size + k * 0.16, k * 0.16), stroke('#FFFFFF', Math.max(1, k * 0.02), 0.22));

  c.save();
  if (op?.k === 'turn') c.rotate((op.cw ? 90 : -90) * t, at.x + at.size / 2, at.y + at.size / 2);
  const put = (q: Piece, move: Fold | null) => {
    const lie = (v: V): V => {
      const w = apply(q.m, q.t, v);
      if (!move) return px(w);
      // the flap swings over the fold line: its distance from the line shrinks, then grows on the other side
      const len = Math.hypot(move.nx, move.ny), d = beyond(move, w[0], w[1]) / len;
      const slide = -d * (1 - Math.cos(Math.PI * t)) * move.s;
      const [sx, sy] = px([w[0] + (move.nx / len) * slide, w[1] + (move.ny / len) * slide]);
      return [sx, sy - d * Math.sin(Math.PI * t) * k * 0.28];
    };
    let front = q.m[0] * q.m[3] - q.m[1] * q.m[2] > 0;
    if (move && t > 0.5) front = !front;
    const base = front ? ink.front : ink.back;
    const color = move ? mix(base, t < 0.5 ? '#000000' : '#FFFFFF', 0.16 * Math.sin(Math.PI * t)) : base;
    const body = q.orig.map(lie);
    const mine = holes.filter((h) => inside(q.orig, h.x + 0.5, h.y + 0.5));
    const cuts = mine.map((h) => outline(h).map(lie));
    c.drawPath(shape([body.map(([x, y]): V => [x + k * 0.05, y + k * 0.07]), ...cuts.map((s) => s.map(([x, y]): V => [x + k * 0.05, y + k * 0.07]))]), fill('#000000', 0.2));
    const path = shape([body, ...cuts]);
    c.drawPath(path, fill(color));
    if (front && ink.mark !== 'none') {
      c.save();
      c.clipPath(path, ClipOp.Intersect, true);
      print(c, ink, b.n, q, lie, k);
      c.restore();
    }
    c.drawPath(path, stroke(mix(base, '#3A2030', 0.55), Math.max(0.8, k * 0.028), 0.9));
  };
  if (op?.k === 'fold') {
    const parts = st.pieces.map((q) => cut(q, op.f));
    for (const q of parts) if (q.stay) put(q.stay, null);
    const flap = parts.map((q) => q.move).filter((q): q is Piece => !!q);
    if (t > 0.5) flap.reverse();
    for (const q of flap) put(q, op.f);
  } else for (const q of st.pieces) put(q, null);

  if (lk.creases && p < 0.02) for (const q of b.states[b.states.length - 1].pieces) c.drawPath(shape([q.orig.map(px)]), stroke(mix(ink.front, '#3A2030', 0.5), Math.max(0.6, k * 0.02), 0.45));
  if (lk.dots && !op) {
    const seen = new Set<string>();
    for (const q of st.cells) {
      const key = `${q.x},${q.y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const [x, y] = px([q.x, q.y]);
      c.drawCircle(x, y, Math.max(1.2, k * 0.05), fill('#3A2030', 0.35));
    }
  }
  for (const s of lk.spots ?? []) {
    const h = { x: s.x, y: s.y, shape: s.shape ?? 'circle', up: [0, -1] as V };
    const beat = s.pulse ? 1.15 + 0.2 * Math.sin((lk.clock ?? 0) * 6) : 1;
    c.drawPath(shape([outline(h, 1.5 * beat).map(px)]), fill(s.color, s.pulse ? 0.45 : 0.95));
    if (!s.pulse) c.drawPath(shape([outline(h).map(px)]), fill('#24163F'));
  }
  c.restore();

  // the punch comes down, and little pieces of paper fly
  if (op?.k === 'punch') {
    const [x, y] = px([op.x + 0.5, op.y + 0.5]);
    const down = raw < 0.5 ? raw * 2 : 1;
    const h = { x: op.x, y: op.y, shape: op.shape, up: [0, -1] as V };
    if (raw < 0.75) {
      const g = 2.6 - 1.5 * ease(down);
      c.drawCircle(x, y, k * 0.42 * g, fill('#FFFFFF', 0.25 * down));
      c.drawPath(shape([outline(h, g).map(px)]), fill('#3E4660', 0.35 + 0.6 * down));
      c.drawPath(shape([outline(h, g * 0.72).map(px)]), fill('#8E9AC0', 0.9 * down));
    }
    if (raw > 0.5) for (let i = 0; i < 8; i++) {
      const u = (raw - 0.5) * 2, a = (i / 8) * Math.PI * 2 + 0.3;
      c.drawCircle(x + Math.cos(a) * k * 0.95 * u, y + Math.sin(a) * k * 0.95 * u + k * u * u * 0.5, k * 0.075, fill(i % 2 ? ink.front : ink.back, 1 - u));
    }
  }
}
/** The print on the front of the paper: it turns and flips with the piece it is on. */
function print(c: SkCanvas, ink: Paper, n: number, q: Piece, lie: (v: V) => V, k: number) {
  const m = ink.mark;
  if (m === 'stripes' || m === 'checks' || m === 'waves') {
    for (let i = 0; i < n * 2; i++) {
      const y = i / 2 + 0.12;
      if (m === 'stripes') c.drawPath(shape([[[-1, y + 1], [n + 1, y - 1], [n + 1, y - 0.8], [-1, y + 1.2]].map((v) => lie(v as V))]), fill(ink.print, 0.55));
      else if (m === 'checks') {
        c.drawPath(shape([[[0, y], [n, y], [n, y + 0.24], [0, y + 0.24]].map((v) => lie(v as V))]), fill(ink.print, 0.3));
        c.drawPath(shape([[[y, 0], [y, n], [y + 0.24, n], [y + 0.24, 0]].map((v) => lie(v as V))]), fill(ink.print, 0.3));
      } else {
        const top = Array.from({ length: n * 4 + 1 }, (_, j): V => [j / 4, y + 0.1 * Math.sin((j / 4) * Math.PI * 2)]);
        c.drawPath(shape([[...top, ...top.map(([a, d]): V => [a, d + 0.07]).reverse()].map(lie)]), fill(ink.print, 0.45));
      }
    }
    return;
  }
  for (let y = 0; y <= n; y++)
    for (let x = 0; x <= n; x++) {
      if ((x + y) % 2 && m !== 'dots' && m !== 'sky') continue;
      const [px, py] = lie([x, y]);
      if (m === 'dots') c.drawCircle(px, py, k * 0.1, fill(ink.print, 0.75));
      else if (m === 'rings') c.drawCircle(px, py, k * 0.3, stroke(ink.print, k * 0.05, 0.5));
      else if (m === 'sky') c.drawCircle(lie([x + hash(x * 7 + y) * 0.7, y])[0], lie([x, y + hash(x + y * 9) * 0.7])[1], k * (0.03 + 0.05 * hash(x * 3 + y * 5)), fill(ink.print, 0.8));
      else if (m === 'hearts') c.drawPath(shape([outline({ x: x - 0.5, y: y - 0.5, shape: 'heart', up: [0, -1] }, 0.55).map(lie)]), fill(ink.print, 0.55));
      else if (m === 'leaves') c.drawPath(shape([[[0, -0.3], [0.13, -0.05], [0, 0.25], [-0.13, -0.05]].map(([a, d]) => lie([x + a + d * 0.4, y + d]))]), fill(ink.print, 0.55));
      else if (m === 'stars') c.drawPath(shape([ring(10, (a) => [0, a]).map((_, i) => { const r = i % 2 ? 0.09 : 0.21, a = (i / 10) * Math.PI * 2 - Math.PI / 2; return lie([x + Math.cos(a) * r, y + Math.sin(a) * r]); })]), fill(ink.print, 0.85));
    }
}
export const paperPicture = (b: Built, progress: number, size: number, lk: PaperLook) => createPicture((c) => drawPaper(c, b, progress, { x: size * 0.06, y: size * 0.06, size: size * 0.88 }, lk), rect(0, 0, Math.max(1, size), Math.max(1, size)));
/** Several moments of one folding next to each other, in one picture (one drawing surface is much lighter than six). */
export const stepsPicture = (b: Built, at: number[], size: number, gap: number, lk: PaperLook) =>
  createPicture((c) => at.forEach((p, i) => drawPaper(c, b, p, { x: i * (size + gap) + size * 0.06, y: size * 0.06, size: size * 0.88 }, lk)), rect(0, 0, Math.max(1, at.length * (size + gap)), Math.max(1, size)));
/** Many small pictures in a grid: paper designs or beasts. `spots` are the centres. */
export const shelfPicture = (b: Built, kind: 'papers' | 'beasts', spots: { x: number; y: number; on: boolean }[], size: number, w: number, h: number) =>
  createPicture(
    (c) =>
      spots.forEach((s, i) => {
        if (kind === 'papers') drawPaper(c, b, 0, { x: s.x - size / 2, y: s.y - size / 2, size }, { paper: i, holes: 'none' });
        else drawBeast(c, i, s.x, s.y, size / 2, 0, 0, !s.on);
      }),
    rect(0, 0, Math.max(1, w), Math.max(1, h)),
  );
/** Which square of the sheet a touch is on, for a picture made by paperPicture. */
export const cellAt = (x: number, y: number, size: number, n: number) => ({ x: Math.floor(((x / size - 0.06) / 0.88) * n), y: Math.floor(((y / size - 0.06) / 0.88) * n) });

/* ---------- the tables ---------- */
/** The table under the paper: one look per world. */
export function drawTable(c: SkCanvas, world: number, w: number, h: number) {
  setup();
  const kind = ((world % 8) + 8) % 8;
  const line = Math.min(w, h);
  if (kind === 0) {
    c.drawRect(rect(0, 0, w, h), fill('#7A4B2E'));
    for (let i = 0; i * 74 < h; i++) {
      c.drawRect(rect(0, i * 74, w, 72), fill(i % 2 ? '#80502F' : '#744629'));
      for (let q = 0; q < 3; q++) c.drawLine(hash(i * 5 + q) * w, i * 74 + 14 + q * 20, hash(i * 5 + q) * w + w * 0.3, i * 74 + 14 + q * 20 + 3, stroke('#5C361E', 2, 0.35));
    }
  } else if (kind === 1) {
    c.drawRect(rect(0, 0, w, h), fill('#3E7B4F'));
    for (let x = 0; x < w; x += 64) c.drawRect(rect(x, 0, 32, h), fill('#FFFFFF', 0.1));
    for (let y = 0; y < h; y += 64) c.drawRect(rect(0, y, w, 32), fill('#FFFFFF', 0.1));
  } else if (kind === 2) {
    c.drawRect(rect(0, 0, w, h), fill('#1E2440'));
    for (let i = 0; i < 5; i++) c.drawCircle(w * 0.85, h * 0.12, line * (0.2 + i * 0.16), fill('#FFD98A', 0.05));
    for (let i = 0; i < 26; i++) c.drawLine(0, i * 40, w, i * 40, stroke('#FFFFFF', 1, 0.05));
  } else if (kind === 3) {
    c.drawRect(rect(0, 0, w, h), fill('#7C3F5E'));
    for (let i = 0; i < 40; i++) {
      const x = hash(i * 3) * w, y = hash(i * 7 + 1) * h, a = hash(i) * 180, s = 7 + hash(i * 2) * 8;
      c.save();
      c.rotate(a, x, y);
      c.drawOval(rect(x - s, y - s * 0.55, s * 2, s * 1.1), fill('#FFC4D8', 0.32));
      c.restore();
    }
  } else if (kind === 4) {
    c.drawRect(rect(0, 0, w, h), fill('#2F5878'));
    for (let i = 0; i < 60; i++) c.drawCircle(hash(i * 3) * w, hash(i * 7 + 1) * h, 2 + hash(i) * 5, fill('#FFFFFF', 0.2));
  } else if (kind === 5) {
    c.drawRect(rect(0, 0, w, h), fill('#1F7F8C'));
    c.drawRect(rect(0, h * 0.72, w, h * 0.28), fill('#C79A5B'));
    for (let i = 0; i < 9; i++) c.drawOval(rect(i * (w / 7) - 40, h * 0.7 - 6, w / 5, 26), fill('#F4FBFF', 0.5));
    for (let i = 0; i < 24; i++) c.drawCircle(hash(i * 3) * w, h * (0.75 + 0.24 * hash(i + 4)), 2.5, fill('#8A6432', 0.5));
  } else if (kind === 6) {
    c.drawRect(rect(0, 0, w, h), fill('#8C3A78'));
    for (let i = -Math.ceil(h / 70); i * 70 < w; i++) {
      const pb = Skia.PathBuilder.Make();
      pb.moveTo(i * 70, 0);
      pb.lineTo(i * 70 + 34, 0);
      pb.lineTo(i * 70 + 34 + h, h);
      pb.lineTo(i * 70 + h, h);
      pb.close();
      c.drawPath(pb.build(), fill('#FFFFFF', 0.08));
    }
  } else {
    c.drawRect(rect(0, 0, w, h), fill('#141A38'));
    for (let i = 0; i < 80; i++) c.drawCircle(hash(i * 3) * w, hash(i * 7 + 1) * h, 0.8 + hash(i) * 1.8, fill('#FFFFFF', 0.35 + 0.4 * hash(i * 9)));
    c.drawCircle(w * 0.9, h * 0.86, line * 0.2, fill('#7A5AE0', 0.45));
    c.drawOval(rect(w * 0.9 - line * 0.34, h * 0.86 - line * 0.05, line * 0.68, line * 0.1), stroke('#C9B8FF', 4, 0.5));
  }
  // darker towards the edges, so everything on top is easy to read
  c.drawRect(rect(0, 0, w, h), fill('#150C28', 0.28));
}
export const tablePicture = (world: number, w: number, h: number) => createPicture((c) => drawTable(c, world, w, h), rect(0, 0, Math.max(1, w), Math.max(1, h)));

/* ---------- origami beasts: flat triangles in light and dark tones ---------- */
type Tri = [number, number, number, number, number, number, number]; // three corners and a tone (0 dark … 3 light)
const BEASTS: { color: string; eye: V; tris: Tri[] }[] = [
  { color: '#F2F2FA', eye: [0.86, -0.52], tris: [[-0.1, 0.1, 0.45, 0.1, 0.05, -0.95, 1], [-0.1, 0.1, 0.25, 0.1, -0.55, -0.8, 2], [-0.35, 0.05, 0.5, 0.05, 0.1, 0.5, 0], [0.4, 0.15, 0.55, 0.05, 0.8, -0.6, 2], [0.74, -0.5, 0.86, -0.66, 1.12, -0.42, 3], [-0.3, 0.15, -0.2, 0, -1, -0.45, 1]] }, // crane
  { color: '#FF8A3C', eye: [0.5, -0.28], tris: [[0.2, -0.45, 0.4, -0.9, 0.55, -0.4, 0], [0.55, -0.4, 0.8, -0.9, 0.9, -0.42, 1], [0.15, -0.45, 0.95, -0.45, 0.55, 0.2, 2], [0.4, -0.05, 0.7, -0.05, 0.55, 0.22, 3], [-0.5, 0.6, 0.55, 0.6, 0.35, -0.15, 1], [-0.5, 0.6, -0.1, 0.05, 0.35, -0.15, 2], [-0.4, 0.6, -1.05, 0.3, -0.85, -0.45, 0], [-0.85, -0.45, -1.05, 0.3, -1.12, -0.2, 3]] }, // fox
  { color: '#4FA8F0', eye: [0.62, -0.02], tris: [[-0.5, 0.35, 1, 0.1, 0.35, -0.55, 2], [-0.5, 0.35, 0.35, -0.55, -0.45, -0.3, 1], [-0.5, 0.35, 1, 0.1, 0.45, 0.55, 3], [-0.45, 0.1, -0.9, -0.55, -1.1, -0.1, 0], [-0.45, 0.1, -0.7, -0.6, -0.95, -0.65, 1], [0.1, 0.4, 0.3, 0.8, 0.5, 0.42, 0]] }, // whale
  { color: '#E85BC8', eye: [0.05, -0.42], tris: [[0, 0, 0.95, -0.85, 0.95, -0.05, 1], [0, 0, -0.95, -0.85, -0.95, -0.05, 2], [0, 0.02, 0.8, 0.1, 0.5, 0.75, 0], [0, 0.02, -0.8, 0.1, -0.5, 0.75, 1], [-0.08, -0.45, 0.08, -0.45, 0, 0.6, 3], [-0.02, -0.45, 0.02, -0.45, 0.28, -0.85, 0], [-0.02, -0.45, 0.02, -0.45, -0.28, -0.85, 0]] }, // butterfly
  { color: '#5BCB6B', eye: [0.36, -0.48], tris: [[-0.7, 0.25, 0.7, 0.25, 0, -0.5, 2], [-0.7, 0.25, 0.7, 0.25, 0, 0.55, 3], [-0.55, -0.1, -0.2, -0.32, -0.42, -0.65, 1], [0.55, -0.1, 0.2, -0.32, 0.42, -0.65, 1], [-0.6, 0.2, -1.1, 0.6, -0.4, 0.55, 0], [0.6, 0.2, 1.1, 0.6, 0.4, 0.55, 0]] }, // frog
  { color: '#E0394E', eye: [0.75, -0.55], tris: [[-0.35, 0.35, 0.45, 0.3, 0.1, -0.2, 1], [0.05, 0, 0.35, 0.2, -0.45, -1, 2], [0.05, 0, -0.45, -1, -0.75, -0.35, 0], [0.3, 0.2, 0.5, 0, 0.6, -0.6, 2], [0.5, -0.45, 0.68, -0.8, 1.15, -0.45, 3], [0.55, -0.7, 0.62, -0.62, 0.42, -0.98, 0], [-0.3, 0.3, -1.05, 0.62, -0.25, 0.1, 1], [-1.05, 0.62, -1.18, 0.3, -0.85, 0.5, 0], [-0.2, 0.33, 0, 0.33, -0.12, 0.7, 0], [0.2, 0.32, 0.4, 0.3, 0.32, 0.7, 0]] }, // dragon
];
export function drawBeast(c: SkCanvas, kind: number, x: number, y: number, s: number, clock: number, hurt: number, shadow = false) {
  setup();
  const b = BEASTS[((kind % 6) + 6) % 6];
  const flap = 1 + 0.06 * Math.sin(clock * 5), sway = Math.sin(clock * 2.2) * s * 0.05 + hurt * Math.sin(clock * 70) * s * 0.12;
  c.drawOval(rect(x - s * 0.8, y + s * 0.72, s * 1.6, s * 0.16), fill('#000000', 0.25));
  b.tris.forEach(([ax, ay, bx, by, cx, cy, tone]) => {
    const color = shadow ? '#5A4385' : hurt > 0.1 ? mix(b.color, '#FFFFFF', 0.6) : tone < 2 ? mix(b.color, '#2A1038', tone === 0 ? 0.42 : 0.2) : mix(b.color, '#FFFFFF', tone === 3 ? 0.4 : 0.06);
    c.drawPath(shape([[[ax, ay], [bx, by], [cx, cy]].map(([u, v]): V => [x + sway + u * s, y + v * s * (v < -0.3 ? flap : 1)])]), fill(color));
  });
  if (!shadow) c.drawCircle(x + sway + b.eye[0] * s, y + b.eye[1] * s, s * 0.055, fill('#1A1020'));
}
export const beastPicture = (kind: number, w: number, h: number, clock: number, hurt: number) => createPicture((c) => drawBeast(c, kind, w / 2, h * 0.52, Math.min(w, h) * 0.42, clock, hurt), rect(0, 0, Math.max(1, w), Math.max(1, h)));
export const hasDiagonal = (b: Built) => b.ops.some((o) => o.k === 'fold' && isDiagonal(o.f));
export type { Hole };
