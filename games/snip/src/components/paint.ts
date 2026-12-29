/**
 * Draws paper (flat, folding, punched, opening), the tables it lies on and the origami beasts into
 * Skia pictures. Plain TypeScript (no JSX), so tests/paint.test.mjs can draw everything with a strict
 * fake Skia that fails on any bad value, like native Skia does.
 */
import { ClipOp, createPicture, FillType, Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import { apply, beyond, cut, isDiagonal, type Built, type Hole, type Piece, type Shape, type V } from '../engine/paper.ts';
import { PAPERS, type Paper } from '../theme.ts';
import { ball, ballPaint, cornerPaint, darker, downPaint, fill, glow, lighter, linePaint, mix, pillarPaint, rect, rrect, setup, shape as kept, stroke, tube, unit } from './light.ts';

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
/** One shape that covers all the pieces together (for their shadow): every outline has to run the same way round. */
function cover(polys: V[][]): SkPath {
  const pb = Skia.PathBuilder.Make();
  for (const p of polys) {
    let area = 0;
    p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; area += x * v - u * y; });
    (area < 0 ? [...p].reverse() : p).forEach(([x, y], i) => (i ? pb.lineTo(x, y) : pb.moveTo(x, y)));
    pb.close();
  }
  pb.setFillType(FillType.Winding);
  return pb.build();
}
/** A soft shadow without blur: the same shape a few times, each a little larger and very faint. */
function softShadow(c: SkCanvas, polys: V[][], dx: number, dy: number, soft: number, a: number, layers = 5) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), path = cover(polys);
  for (let i = 0; i < layers; i++) {
    const e = soft * ((i / (layers - 1)) * 2 - 1);
    c.save();
    c.translate((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy);
    c.scale(Math.max(0.05, (w + 2 * e) / w), Math.max(0.05, (h + 2 * e) / h));
    c.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    c.drawPath(path, fill('#0A0414', (a * 1.35) / layers));
    c.restore();
  }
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
  bare?: boolean; // no mat under the sheet (for the icon)
};
type Box = { x: number; y: number; size: number };
const ease = (t: number) => t * t * (3 - 2 * t);

/** The part of an outline whose distance from the fold line is between lo and hi. */
function slice(poly: V[], dist: (v: V) => number, lo: number, hi: number): V[] {
  let out = poly;
  for (const inn of [(v: V) => dist(v) - lo, (v: V) => hi - dist(v)]) {
    const src = out;
    out = [];
    src.forEach((a, i) => {
      const b = src[(i + 1) % src.length], da = inn(a), db = inn(b);
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) { const u = da / (da - db); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
    });
  }
  return out;
}
/** More points along the edges, so a flap can bend. */
const dense = (poly: V[]): V[] => poly.flatMap((a, i) => { const b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2)); return Array.from({ length: n }, (_, j): V => [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); });

/**
 * Draws the paper at a moment of its story: progress 0 = open sheet, 1 = after the first step, 1.5 = halfway
 * through the second … A flap really bends: its base turns first and its edge follows.
 */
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
  const big = at.size > 120; // the fine details only show on a big sheet
  const px = ([x, y]: V): V => [at.x + x * k, at.y + y * k];
  const holes = lk.holes === 'none' ? [] : lk.holes === 'all' ? b.holes : b.holes.filter((h) => h.op < step || (h.op === step && raw > 0.5));

  // the mat under the sheet: a shallow tray, dark at the top where its edge throws a shadow
  const m = k * 0.1, mx = at.x - m, my = at.y - m, ms = at.size + m * 2;
  if (!lk.bare) {
    unit(c, mx, my, ms, ms, () => c.drawRRect(rrect(0, 0, 1, 1, 0.04), downPaint(['#0A0414', '#0A041499', '#0A041466'], 0.42, [0, 0.12, 1])));
    c.drawRRect(rrect(mx, my, ms, ms, ms * 0.04), stroke('#FFFFFF', Math.max(1, k * 0.02), 0.24));
  }

  c.save();
  if (op?.k === 'turn') c.rotate((op.cw ? 90 : -90) * t, at.x + at.size / 2, at.y + at.size / 2);

  // ---- how the moving flap bends ----
  const move = op?.k === 'fold' ? op.f : null;
  const parts = move ? st.pieces.map((q) => cut(q, move)) : [];
  const resting = move ? parts.map((q) => q.stay).filter((q): q is Piece => !!q) : st.pieces;
  const flap = parts.map((q) => q.move).filter((q): q is Piece => !!q);
  const len = move ? Math.hypot(move.nx, move.ny) : 1;
  const away = (q: Piece) => (v: V) => { const w = apply(q.m, q.t, v); return move ? beyond(move, w[0], w[1]) / len : 0; };
  let far = 0.01;
  for (const q of flap) for (const v of q.orig) far = Math.max(far, away(q)(v));
  const turn = Math.PI * t; // the angle at the fold line; it gets less towards the edge
  const lag = (0.95 * Math.sin(Math.PI * t)) / far;
  const reach = (d: number) => (d < 0 ? d : lag * far < 0.01 ? d * Math.cos(turn) : (Math.sin(turn) - Math.sin(turn - lag * d)) / lag);
  const height = (d: number) => (d < 0 ? 0 : lag * far < 0.01 ? d * Math.sin(turn) : (Math.cos(turn - lag * d) - Math.cos(turn)) / lag);
  const lieOf = (q: Piece, moving: boolean) => (v: V): V => {
    const w = apply(q.m, q.t, v);
    if (!moving || !move) return px(w);
    const d = beyond(move, w[0], w[1]) / len, slide = (reach(d) - d) * move.s;
    const [sx, sy] = px([w[0] + (move.nx / len) * slide, w[1] + (move.ny / len) * slide]);
    return [sx, sy - height(d) * k * 0.3];
  };

  /** One layer of paper. lo and hi: only the part of a flap between these distances from the fold line. */
  const put = (q: Piece, moving = false, flipped = false, lo = -1, hi = 1e3) => {
    const lie = lieOf(q, moving), part = (o: V[]) => (moving ? slice(dense(o), away(q), lo, hi) : o);
    const body = part(q.orig).map(lie);
    if (body.length < 3) return;
    let front = q.m[0] * q.m[3] - q.m[1] * q.m[2] > 0;
    if (flipped) front = !front;
    const base = front ? ink.front : ink.back;
    const cuts = holes.filter((h) => inside(q.orig, h.x + 0.5, h.y + 0.5)).map((h) => part(outline(h)).map(lie)).filter((s) => s.length > 2);
    const path = shape([body, ...cuts]);
    // the shade it throws on the layer below, then the thickness of the paper, then the paper itself
    c.save();
    c.translate(k * 0.045, k * 0.07);
    c.drawPath(path, fill('#1A0A20', 0.2));
    c.translate(-k * 0.045, -k * 0.035);
    c.drawPath(path, fill(darker(base, 0.34)));
    c.restore();
    c.drawPath(path, linePaint(at.x, at.y, at.x + at.size, at.y + at.size, [lighter(base, 0.3), base, darker(base, 0.13)]));
    if (big || (front && ink.mark !== 'none')) {
      c.save();
      c.clipPath(path, ClipOp.Intersect, true);
      if (front && ink.mark !== 'none') print(c, ink, b.n, q, lie, k);
      if (big) {
        // fibres in the paper
        c.translate(at.x, at.y);
        c.scale(at.size, at.size);
        c.drawPath(fibres(0), fill('#FFFFFF', 0.22));
        c.drawPath(fibres(1), fill(darker(base, 0.6), 0.1));
      }
      c.restore();
    }
    if (moving && move) {
      // light runs over the bend: shade in the fold, a bright band, shade at the lifted edge
      const n: V = [(move.nx / len) * move.s, (move.ny / len) * move.s];
      const mid = body.reduce((s, v): V => [s[0] + v[0] / body.length, s[1] + v[1] / body.length], [0, 0] as V);
      let a = Infinity, z = -Infinity;
      for (const [x, y] of body) { const d = (x - mid[0]) * n[0] + (y - mid[1]) * n[1]; a = Math.min(a, d); z = Math.max(z, d); }
      if (z - a > 1) c.drawPath(path, linePaint(mid[0] + n[0] * a, mid[1] + n[1] * a, mid[0] + n[0] * z, mid[1] + n[1] * z, flipped ? ['#2A143899', '#FFFFFF66', '#2A143833'] : ['#2A143866', '#2A143808', '#FFFFFF77'], Math.sin(Math.PI * t), false));
    }
    c.drawPath(path, stroke(mix(base, '#2A1028', 0.6), Math.max(0.7, k * 0.02), 0.6));
  };

  // the whole stack throws one soft shadow on the table
  if (resting.length) softShadow(c, resting.map((q) => q.orig.map(lieOf(q, false))), k * 0.09, k * 0.13, k * 0.13, 0.5, big ? 5 : 3);
  for (const q of resting) put(q);
  if (move && flap.length) {
    // the higher the flap, the further away and the softer its shadow
    const up = Math.sin(Math.PI * t);
    softShadow(c, flap.map((q) => dense(q.orig).map(lieOf(q, true))), k * (0.05 + 0.35 * up), k * (0.08 + (0.3 * height(far) + 0.25) * up), k * (0.1 + 0.3 * up), 0.42 - 0.12 * up, k > 90 ? 22 : 9);
    // where the bent flap stands upright: nearer to the fold you see its other side
    const edge = turn <= Math.PI / 2 ? 0 : lag * far < 0.01 ? 1e3 : (turn - Math.PI / 2) / lag;
    if (edge > 0) for (const q of [...flap].reverse()) put(q, true, true, -1, edge);
    if (edge < far) for (const q of flap) put(q, true, false, edge > 0 ? edge : -1, 1e3);
  }

  if (lk.creases && p < 0.02) {
    // every fold leaves a groove; the fields between them catch the light a little differently
    const last = b.states[b.states.length - 1].pieces;
    for (const q of last) c.drawPath(shape([q.orig.map(px), ...holes.filter((h) => inside(q.orig, h.x + 0.5, h.y + 0.5)).map((h) => outline(h).map(px))]), q.m[0] * q.m[3] - q.m[1] * q.m[2] > 0 ? fill('#FFFFFF', 0.09) : fill('#2A1028', 0.07));
    const lines = shape(last.map((q) => q.orig.map(px)));
    c.save();
    c.translate(k * 0.022, k * 0.022);
    c.drawPath(lines, stroke('#FFFFFF', Math.max(0.6, k * 0.02), 0.4));
    c.restore();
    c.drawPath(lines, stroke(mix(ink.front, '#3A2030', 0.6), Math.max(0.6, k * 0.02), 0.45));
  }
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
  if (op?.k === 'punch') punch(c, ink, op, raw, k, px);
}
/** Tiny fibres all over the sheet, as one kept shape. */
const fibres = (kind: number) =>
  kept('fibres' + kind, () => {
    const out: number[] = [0, 0];
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 3 + kind * 500), y = hash(i * 7 + 1 + kind * 500), a = hash(i * 5 + kind) * 3, l = 0.008 + 0.018 * hash(i);
      // out to the fibre, round it, and back the same way: only the fibre itself has an area
      out.push(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a) * l + 0.002, y + Math.sin(a) * l + 0.002, x + 0.002, y + 0.002, x, y, 0, 0);
    }
    return out;
  }, true);
/** A steel punch comes down, bites, lifts off again, and little cut-out pieces of paper fly. */
function punch(c: SkCanvas, ink: Paper, op: { x: number; y: number; shape: Shape }, raw: number, k: number, px: (v: V) => V) {
  const [x, y] = px([op.x + 0.5, op.y + 0.5]);
  if (raw > 0.5)
    for (let i = 0; i < 9; i++) {
      const u = (raw - 0.5) * 2, a = (i / 9) * Math.PI * 2 + 0.3, r = k * (0.7 + 0.5 * hash(i)) * u;
      c.save();
      c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r + k * u * u * 0.6 - k * 0.35 * Math.sin(Math.PI * u));
      c.rotate(u * (220 + 200 * hash(i * 3)) * (i % 2 ? 1 : -1), 0, 0);
      const s = k * (0.24 + 0.14 * hash(i * 7));
      c.scale(s, s * Math.max(0.2, Math.abs(Math.cos(u * 6 + i))));
      c.drawPath(shape([outline({ x: -0.5, y: -0.5, shape: op.shape, up: [0, -1] }, 1.6)]), fill(i % 2 ? darker(ink.front, 0.1) : ink.back, Math.min(1, (1 - u) * 2.5)));
      c.restore();
    }
  if (raw >= 0.8) return;
  const down = raw < 0.45 ? ease(raw / 0.45) : raw < 0.55 ? 1 : 1 - (raw - 0.55) / 0.25;
  const lift = (1 - down) * k * 1.5, see = Math.min(1, raw < 0.45 ? raw * 8 : down * 1.6), r = k * (0.62 + 0.16 * (1 - down));
  glow(c, x + lift * 0.35 + k * 0.1, y + k * 0.16, r * (1.35 + 0.5 * (1 - down)), '#0A0414', 0.55 * see);
  const top = y - lift - k * 0.55;
  // the steel barrel, its collar, and the round knob you press
  tube(c, x, y - lift, x, top, r * 0.72, r * 0.72, '#A9B4CC', see);
  unit(c, x, y - lift - k * 0.02, r * 0.78, r * 0.3, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.3, 0.8), pillarPaint('#6B7690', see)));
  ball(c, x, top - k * 0.08, r, '#F2496B', r * 0.8, see);
  c.drawPath(shape([outline({ x: op.x, y: op.y, shape: op.shape, up: [0, -1] }).map(([u, v]): V => { const [ax, ay] = px([u, v]); return [ax, ay - (y - top) - k * 0.1]; })]), fill('#7A1030', 0.75 * see));
  c.drawOval(rect(x - r * 0.55, top - k * 0.08 - r * 0.62, r * 0.6, r * 0.26), fill('#FFFFFF', 0.55 * see));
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
/** `room` = extra pixels on every side, so a lifted flap or the punch is never cut off. */
export const paperPicture = (b: Built, progress: number, size: number, lk: PaperLook, room = 0) =>
  createPicture((c) => drawPaper(c, b, progress, { x: room + size * 0.06, y: room + size * 0.06, size: size * 0.88 }, lk), rect(0, 0, Math.max(1, size + room * 2), Math.max(1, size + room * 2)));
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
const GRAIN = (i: number) =>
  kept('grain' + (i & 3), () => {
    // long thin veins of wood, bent around a knot
    const out: number[] = [0, 0];
    for (let q = 0; q < 7; q++) {
      const y = 0.1 + q * 0.13, x0 = hash(i * 9 + q) * 0.35, x1 = 0.6 + hash(i * 5 + q) * 0.4, bend = 0.05 * Math.sin(q * 2 + i);
      const line: number[] = [];
      for (let j = 0; j <= 8; j++) { const u = j / 8; line.push(x0 + (x1 - x0) * u, y + bend * Math.sin(u * Math.PI)); }
      const back: number[] = [];
      for (let j = 8; j >= 0; j--) back.push(line[j * 2], line[j * 2 + 1] + 0.014 + 0.016 * Math.sin((j / 8) * Math.PI));
      out.push(...line, ...back, line[0], line[1], 0, 0);
    }
    return out;
  }, true);
function wood(c: SkCanvas, w: number, h: number, hex: string, tall = 78) {
  for (let i = 0; i * tall < h; i++) {
    const tone = mix(hex, i % 3 === 1 ? '#FFFFFF' : '#000000', i % 3 === 2 ? 0 : 0.06), y = i * tall;
    unit(c, 0, y, w, tall, () => c.drawRect(rect(0, 0, 1, 1), downPaint([lighter(tone, 0.16), tone, darker(tone, 0.18)], 1, [0, 0.1, 1])));
    for (const part of [0, 1]) unit(c, part * w * 0.5 - hash(i) * 60, y + 4, w * 0.6 + 60, tall - 8, () => c.drawPath(GRAIN(i + part), fill(darker(hex, 0.7), 0.28)));
    const kx = hash(i * 17) * w, ky = y + tall * (0.35 + 0.3 * hash(i * 3));
    if (i % 2) { unit(c, kx, ky, 17, 8, () => c.drawCircle(0, 0, 1, fill(darker(hex, 0.7), 0.35))); unit(c, kx, ky, 9, 4, () => c.drawCircle(0, 0, 1, fill(darker(hex, 0.8), 0.5))); }
    // the gap to the next plank, and where two planks meet
    c.drawRect(rect(0, y + tall - 2.5, w, 2.5), fill('#0A0410', 0.55));
    const jx = (0.15 + 0.7 * hash(i * 11)) * w;
    c.drawRect(rect(jx, y, 1.8, tall - 2), fill('#0A0410', 0.45));
    for (const e of [-9, 10]) for (const f of [0.22, 0.76]) ball(c, jx + e, y + tall * f, 2.4, '#8C8078');
  }
}
/** Soft folds in a cloth: wide bands of light and shade that run across it. */
function folds(c: SkCanvas, w: number, h: number, a: number) {
  const n = Math.ceil((w + h) / 260);
  for (let i = 0; i < n; i++) {
    const x = i * 260 - h * 0.35 + hash(i) * 90, wide = 110 + hash(i * 3) * 90;
    c.drawPath(shape([[[x, 0], [x + wide, 0], [x + wide + h * 0.35, h], [x + h * 0.35, h]]]), linePaint(x + h * 0.17, h / 2, x + h * 0.17 + wide, h / 2 - wide * 0.35, ['#FFFFFF00', '#FFFFFF', '#00000000', '#000000', '#00000000'], a, false, [0, 0.3, 0.5, 0.72, 1]));
  }
}
/** The table under the paper: one look per world. It is drawn once, so it can be rich. */
export function drawTable(c: SkCanvas, world: number, w: number, h: number) {
  setup();
  const kind = ((world % 8) + 8) % 8;
  const line = Math.min(w, h);
  const wash = (top: string, bottom: string) => unit(c, 0, 0, w, h, () => c.drawRect(rect(0, 0, 1, 1), downPaint([top, bottom])));
  if (kind === 0) wood(c, w, h, '#80502F');
  else if (kind === 1) {
    // a checked picnic cloth with soft folds and woven threads
    wash('#4B8F5E', '#2F6B41');
    for (let x = 0; x < w; x += 64) c.drawRect(rect(x, 0, 32, h), fill('#F4FFF0', 0.17));
    for (let y = 0; y < h; y += 64) c.drawRect(rect(0, y, w, 32), fill('#F4FFF0', 0.17));
    for (let y = 0; y < h; y += 4) c.drawRect(rect(0, y, w, 1), fill('#0A2412', 0.09));
    folds(c, w, h, 0.13);
  } else if (kind === 2) {
    // a desk at night, in the light of a lamp
    wood(c, w, h, '#3A3560', 96);
    glow(c, w * 0.82, h * 0.08, line * 1.15, '#FFCF7A', 0.5);
    glow(c, w * 0.82, h * 0.08, line * 0.5, '#FFF0C0', 0.45);
  } else if (kind === 3) {
    // satin with fallen cherry petals
    wash('#8E4A6C', '#5E2B4A');
    folds(c, w, h, 0.16);
    for (let i = 0; i < 38; i++) {
      const s = 7 + hash(i * 2) * 9;
      c.save();
      c.translate(hash(i * 3) * w, hash(i * 7 + 1) * h);
      c.rotate(hash(i) * 360, 0, 0);
      const petal = kept('petal', () => [0, -0.9, 0.12, -0.72, 0.42, -0.85, 0.66, -0.2, 0.4, 0.55, 0, 0.95, -0.4, 0.55, -0.66, -0.2, -0.42, -0.85, -0.12, -0.72]);
      c.save();
      c.translate(1.5, 3);
      unit(c, 0, 0, s, s, () => c.drawPath(petal, fill('#1E0A1C', 0.32)));
      c.restore();
      unit(c, 0, 0, s, s, () => c.drawPath(petal, ballPaint(i % 3 ? '#F2AFC8' : '#F9D2DF')));
      c.restore();
    }
  } else if (kind === 4) {
    // a rainy window: every drop is a little lens
    wash('#4A7C9E', '#1E3E5A');
    for (let i = 0; i < 7; i++) glow(c, hash(i * 13) * w, hash(i * 5 + 2) * h, line * (0.12 + 0.12 * hash(i)), ['#FFD98A', '#9FD8FF', '#FFB0A0'][i % 3], 0.32);
    for (let i = 0; i < 90; i++) {
      const x = hash(i * 3) * w, y = hash(i * 7 + 1) * h, r = 2 + hash(i) * hash(i * 2) * 9;
      if (i % 9 === 0) c.drawLine(x, y - r, x + 2, y - r - 40 - hash(i) * 60, stroke('#CFE8F8', r * 0.7, 0.14));
      c.drawCircle(x + r * 0.15, y + r * 0.25, r * 1.05, fill('#061828', 0.35));
      unit(c, x, y, r, r * 1.1, () => c.drawCircle(0, 0, 1, downPaint(['#1E4A68', '#8CC4E4', '#DDF3FF'], 0.75, [0, 0.6, 1])));
      if (r > 3) c.drawCircle(x - r * 0.35, y - r * 0.4, r * 0.22, fill('#FFFFFF', 0.9));
    }
  } else if (kind === 5) {
    // the beach: clear water, foam and warm sand
    unit(c, 0, 0, w, h, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#0E5A74', '#1F8F9C', '#5CC4BE', '#C79A5B', '#A87A42'], 1, [0, 0.4, 0.69, 0.73, 1])));
    for (let i = 0; i < 46; i++) { const x = hash(i * 3) * w, y = hash(i * 7) * h * 0.66, l = 14 + hash(i) * 34; c.drawLine(x, y, x + l, y + 1.5, stroke('#DFFFF8', 1.4, 0.2)); }
    for (const [dy, a] of [[0, 0.8], [-16, 0.35], [-34, 0.18]]) {
      const top: V[] = Array.from({ length: 41 }, (_, j) => [(j / 40) * w, h * 0.7 + dy + 7 * Math.sin(j * 0.7 + dy) + 5 * Math.sin(j * 0.31)]);
      c.drawPath(shape([[...top, ...top.map(([x, y], j): V => [x, y + 7 + 4 * Math.sin(j * 1.3)]).reverse()]]), fill('#F6FFFC', a));
    }
    for (let i = 0; i < 120; i++) c.drawCircle(hash(i * 3) * w, h * (0.74 + 0.26 * hash(i + 4)), 0.8 + hash(i) * 1.2, fill(i % 2 ? '#6E4A20' : '#FFE9BE', 0.45));
    for (let i = 0; i < 6; i++) { const x = hash(i * 31) * w, y = h * (0.8 + 0.17 * hash(i * 5)); glow(c, x + 2, y + 5, 13, '#3A2208', 0.45, 7); ball(c, x, y, 6 + hash(i) * 4, ['#F2D9C4', '#C98A74', '#E9B7A0'][i % 3], 5); }
  } else if (kind === 6) {
    // shiny candy wrapping
    wash('#A0468A', '#6E2A60');
    for (let i = -Math.ceil(h / 76) - 1; i * 76 < w; i++) {
      const x = i * 76;
      c.drawPath(shape([[[x, 0], [x + 36, 0], [x + 36 + h, h], [x + h, h]]]), linePaint(x + 18, 18, x + 36, 0, ['#FFFFFF22', '#FFFFFF88', '#FFFFFF18'], 0.42, false));
    }
    folds(c, w, h, 0.14);
  } else {
    // space, with a ringed planet
    wash('#0C1030', '#1E1444');
    for (const [x, y, r, hex] of [[0.2, 0.3, 0.7, '#5A3CC0'], [0.8, 0.55, 0.6, '#1F6FB0'], [0.35, 0.85, 0.5, '#B0408E']] as const) glow(c, w * x, h * y, line * r, hex, 0.35);
    for (let i = 0; i < 110; i++) { const x = hash(i * 3) * w, y = hash(i * 7 + 1) * h, r = 0.6 + hash(i) * 1.5; if (i % 14 === 0) glow(c, x, y, r * 7, '#CFE0FF', 0.6); c.drawCircle(x, y, r, fill('#FFFFFF', 0.4 + 0.5 * hash(i * 9))); }
    const x = w * 0.88, y = h * 0.86, r = line * 0.17;
    glow(c, x, y, r * 2, '#9A7AFF', 0.4);
    ball(c, x, y, r, '#8A6AE8');
    for (const e of [-0.3, 0.12, 0.42]) unit(c, x, y + e * r, r * Math.sqrt(1 - e * e) * 0.96, r * 0.07, () => c.drawCircle(0, 0, 1, fill('#3A2480', 0.3)));
    // the ring passes in front of the planet
    const ringOf = (R: number): V[] => Array.from({ length: 25 }, (_, i): V => { const a = -0.12 + (i / 24) * (Math.PI + 0.24); return [x + Math.cos(a) * r * R, y + Math.sin(a) * r * R * 0.24]; });
    c.drawPath(shape([[...ringOf(1.75), ...ringOf(1.3).reverse()]]), linePaint(x - r * 1.75, y, x + r * 1.75, y, ['#F4E8FF', '#B9A0F0', '#5A44A0'], 0.9, false));
  }
  // light falls in from the upper left; darker towards the edges, so everything on top is easy to read
  if (kind !== 2 && kind !== 7) glow(c, w * 0.15, h * 0.05, line * 1.3, '#FFF1CF', 0.16);
  c.drawRect(rect(0, 0, w, h), fill('#150C28', 0.3));
  unit(c, w / 2, h / 2, w * 0.78, h * 0.78, () => c.drawRect(rect(-1, -1, 2, 2), cornerPaint()));
}
export const tablePicture = (world: number, w: number, h: number) => createPicture((c) => drawTable(c, world, w, h), rect(0, 0, Math.max(1, w), Math.max(1, h)));

/* ---------- origami beasts: folded triangles, each one with its own light ---------- */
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
  const flap = 1 + 0.09 * Math.sin(clock * 5), sway = Math.sin(clock * 2.2) * s * 0.05 + hurt * Math.sin(clock * 70) * s * 0.12;
  const float = shadow ? 0 : 0.05 * Math.sin(clock * 2.6) - 0.03;
  // it hovers over the table: the higher it is, the paler its shadow
  glow(c, x + s * 0.08, y + s * 0.8, s * (0.95 - float), '#0A0414', 0.6 + float * 2, s * 0.17);
  if (!shadow) glow(c, x, y - s * 0.1, s * 1.35, b.color, 0.2 + 0.05 * Math.sin(clock * 3) + hurt * 0.4);
  if (s < 2) return;
  unit(c, x + sway, y + float * s, s, s, () => {
    const corners = b.tris.map(([ax, ay, bx, by, cx, cy]) => [[ax, ay], [bx, by], [cx, cy]].map(([u, v]): V => [u, v * (v < -0.3 ? flap : 1)]));
    b.tris.forEach(([ax, ay, bx, by, cx, cy, tone], i) => {
      const plain = shadow ? '#5A4385' : hurt > 0.1 ? mix(b.color, '#FFFFFF', 0.6) : tone < 2 ? darker(b.color, tone === 0 ? 0.42 : 0.22) : lighter(b.color, tone === 3 ? 0.45 : 0.08);
      // each folded side is brightest at its upper left corner
      const v: V[] = [[ax, ay], [bx, by], [cx, cy]], lit = (p: V) => p[0] * 0.6 + p[1];
      v.sort((p, q) => lit(p) - lit(q));
      const path = shape([corners[i]]);
      c.drawPath(path, linePaint(v[0][0] * 100, v[0][1] * 100, v[2][0] * 100, v[2][1] * 100, [lighter(plain, 0.4), plain, darker(plain, 0.26)], 1, true, [0, 0.45, 1], 0.01));
      c.drawPath(path, stroke(lighter(plain, 0.75), 0.012, 0.75)); // the white edge of the folded paper
    });
    if (!shadow) {
      c.drawCircle(b.eye[0], b.eye[1], 0.075, fill('#FFFFFF', 0.9));
      c.drawCircle(b.eye[0], b.eye[1], 0.055, fill('#1A1020'));
      c.drawCircle(b.eye[0] - 0.018, b.eye[1] - 0.02, 0.018, fill('#FFFFFF'));
    }
  });
}
export const beastPicture = (kind: number, w: number, h: number, clock: number, hurt: number) => createPicture((c) => drawBeast(c, kind, w / 2, h * 0.52, Math.min(w, h) * 0.42, clock, hurt), rect(0, 0, Math.max(1, w), Math.max(1, h)));
export const hasDiagonal = (b: Built) => b.ops.some((o) => o.k === 'fold' && isDiagonal(o.f));
export type { Hole };
