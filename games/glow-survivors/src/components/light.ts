/**
 * Realistic light for everything that is drawn. One light shines from the upper left: round things
 * get a bright side, a dark side and a little light bounced back at the far edge.
 *
 * How it stays fast: every gradient is made once for a shape of size 1 ("unit" shape) and kept.
 * To draw, the canvas is moved and stretched so the unit shape lands in the right place.
 * There is no blur anywhere (blur is slow on simple phones); soft shadows and glows are gradients.
 */
import { createPicture, PaintStyle, Skia, TileMode, type SkCanvas, type SkPaint, type SkPath, type SkPicture, type SkShader } from '@shopify/react-native-skia';

// ---------- paints (made once, reused every frame) ----------
let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
let gradP: SkPaint | null = null;
const colors = new Map<string, Float32Array>();
const col = (hex: string) => {
  // a missing colour must never reach native Skia (it crashes the app there)
  if (typeof hex !== 'string' || !/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex)) hex = '#FF00FF';
  let c = colors.get(hex);
  if (!c) {
    if (colors.size > 4000) colors.clear();
    c = Skia.Color(hex);
    colors.set(hex, c);
  }
  return c;
};
export function setup() {
  if (fillP) return;
  fillP = Skia.Paint();
  fillP.setAntiAlias(true);
  strokeP = Skia.Paint();
  strokeP.setAntiAlias(true);
  strokeP.setStyle(PaintStyle.Stroke);
  strokeP.setStrokeCap(1); // round
  gradP = Skia.Paint();
  gradP.setAntiAlias(true);
}
const a01 = (a: number) => (Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1);
export const fill = (hex: string, a = 1) => {
  fillP!.setColor(col(hex));
  fillP!.setAlphaf(a01(a));
  return fillP!;
};
export const stroke = (hex: string, width: number, a = 1) => {
  strokeP!.setColor(col(hex));
  strokeP!.setStrokeWidth(Number.isFinite(width) ? Math.max(0.01, width) : 1);
  strokeP!.setAlphaf(a01(a));
  return strokeP!;
};
export const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, Math.max(0.0001, w), Math.max(0.0001, h));
export const rrect = (x: number, y: number, w: number, h: number, rx: number, ry = rx) => Skia.RRectXY(rect(x, y, w, h), Math.max(0, rx), Math.max(0, ry));

/** Mix two colours (t = 0 gives a, 1 gives b). Always a valid #RRGGBB. */
const mixCache = new Map<string, string>();
export function mix(a: string, b: string, t: number) {
  const k = Math.round(a01(t) * 16);
  if (k === 0) return a;
  const key = a + b + k;
  let out = mixCache.get(key);
  if (!out) {
    const pa = parseInt(a.slice(1, 7), 16), pb = parseInt(b.slice(1, 7), 16);
    const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k / 16) + ((pb >> sh) & 255) * (k / 16));
    out = '#' + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('');
    if (mixCache.size > 6000) mixCache.clear();
    mixCache.set(key, out);
  }
  return out;
}

// ---------- the light: warm by day, cool moonlight at night ----------
let lit = '#FFF4DC';
let dim = '#1B1436';
export function setLight(night: boolean) {
  lit = night ? '#CFDCFF' : '#FFF4DC';
  dim = night ? '#070A20' : '#1B1436';
}
export const lighter = (hex: string, t: number) => mix(hex, lit, t);
export const darker = (hex: string, t: number) => mix(hex, dim, t);

// ---------- gradients for shapes of size 1 ----------
const shaders = new Map<string, SkShader>();
function shaderPaint(key: string, make: () => SkShader, a: number) {
  let sh = shaders.get(key);
  if (!sh) {
    if (shaders.size > 900) shaders.clear();
    sh = make();
    shaders.set(key, sh);
  }
  gradP!.setShader(sh);
  gradP!.setAlphaf(a01(a));
  return gradP!;
}
const linear = (x0: number, y0: number, x1: number, y1: number, hexes: string[], pos: number[]) =>
  Skia.Shader.MakeLinearGradient({ x: x0, y: y0 }, { x: x1, y: y1 }, hexes.map(col), pos, TileMode.Clamp);
const ROUND = [0, 0.2, 0.46, 0.74, 0.91, 1];
const roundCols = (h: string) => [lighter(h, 0.16), lighter(h, 0.42), h, darker(h, 0.4), darker(h, 0.56), darker(h, 0.4)];
/** Round like a pipe lying along x (lit at y = -1, dark at y = 1). */
export const pipePaint = (hex: string, a = 1) => shaderPaint('p' + hex + lit, () => linear(0, -1, 0, 1, roundCols(hex), ROUND), a);
/** Round like a standing pillar (lit at x = -1, dark at x = 1). */
export const pillarPaint = (hex: string, a = 1) => shaderPaint('v' + hex + lit, () => linear(-1, -0.15, 1, 0.15, roundCols(hex), ROUND), a);
/** Round like a ball of radius 1. */
export const ballPaint = (hex: string, a = 1) =>
  shaderPaint('b' + hex + lit, () => Skia.Shader.MakeRadialGradient({ x: -0.38, y: -0.45 }, 1.58, [lighter(hex, 0.62), lighter(hex, 0.24), hex, darker(hex, 0.4), darker(hex, 0.6), darker(hex, 0.45)].map(col), [0, 0.18, 0.44, 0.72, 0.9, 1], TileMode.Clamp), a);
/** Soft light or soft shadow: full in the middle, nothing at radius 1. */
export const glowPaint = (hex: string, a = 1) =>
  shaderPaint('g' + hex, () => Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, [col(hex), col(hex + 'A0'), col(hex + '38'), col(hex + '00')], [0, 0.35, 0.7, 1], TileMode.Clamp), a);
/** Colours from the top (y = 0) to the bottom (y = 1). */
export const downPaint = (hexes: string[], a = 1, pos?: number[]) => shaderPaint('d' + hexes.join() + (pos ?? ''), () => linear(0, 0, 0, 1, hexes, pos ?? hexes.map((_, i) => i / (hexes.length - 1))), a);
/** Clear in the middle, a touch darker at the picture's corners. */
export const cornerPaint = () => shaderPaint('corner', () => Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, [col('#04061200'), col('#04061200'), col('#04061238')], [0, 0.7, 1], TileMode.Clamp), 1);

/** Colours along a straight line between two points. For pictures that are drawn once (see `stamp`) or whose points never change. */
export const linePaint = (x0: number, y0: number, x1: number, y1: number, hexes: string[], a = 1, pos = hexes.map((_, i) => i / (hexes.length - 1))) =>
  shaderPaint(`l${x0.toFixed(1)},${y0.toFixed(1)},${x1.toFixed(1)},${y1.toFixed(1)}${hexes.join()}${pos.join()}`, () => linear(x0, y0, x1, y1, hexes, pos), a);

// ---------- drawing with them ----------
/** Moves and stretches the canvas so that a shape of size 1 lands at (x, y) with size (sx, sy). */
export function unit(c: SkCanvas, x: number, y: number, sx: number, sy: number, draw: () => void) {
  c.save();
  c.translate(x, y);
  c.scale(Math.max(0.01, sx), Math.max(0.01, sy));
  draw();
  c.restore();
}
export function ball(c: SkCanvas, x: number, y: number, rx: number, hex: string, ry = rx, a = 1) {
  if (rx < 2) c.drawCircle(x, y, Math.max(0.3, rx), fill(hex, a));
  else unit(c, x, y, rx, ry, () => c.drawCircle(0, 0, 1, ballPaint(hex, a)));
}
export const glow = (c: SkCanvas, x: number, y: number, r: number, hex: string, a = 1, ry = r) => unit(c, x, y, r, ry, () => c.drawCircle(0, 0, 1, glowPaint(hex, a)));
/** A rounded block, shaded like a ball. */
export const block = (c: SkCanvas, x: number, y: number, w: number, h: number, r: number, hex: string, a = 1) =>
  unit(c, x + w / 2, y + h / 2, w / 2, h / 2, () => c.drawRRect(rrect(-1, -1, 2, 2, (2 * r) / Math.max(0.1, w), (2 * r) / Math.max(0.1, h)), ballPaint(hex, a)));
/** A rounded arm, leg, pipe or log from one point to another, r0 thick at the start and r1 at the end. */
export function tube(c: SkCanvas, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, hex: string, a = 1) {
  const R = Math.max(r0, r1);
  if (R < 1) return void c.drawLine(x0, y0, x1, y1, stroke(hex, R * 2, a));
  let ang = Math.atan2(y1 - y0, x1 - x0);
  if (0.8 * Math.cos(ang) - 0.6 * Math.sin(ang) < 0) {
    // turn it round, so its bright side always faces the light
    [x0, y0, x1, y1, r0, r1] = [x1, y1, x0, y0, r1, r0];
    ang += Math.PI;
  }
  const len = Math.hypot(x1 - x0, y1 - y0) / R, p0 = r0 / R, p1 = r1 / R;
  const pb = Skia.PathBuilder.Make(), n = R > 24 ? 16 : 6; // big ones get rounder ends
  for (let i = 0; i <= n; i++) {
    const t = Math.PI / 2 + (i * Math.PI) / n;
    if (i) pb.lineTo(Math.cos(t) * p0, Math.sin(t) * p0);
    else pb.moveTo(0, p0);
  }
  for (let i = 0; i <= n; i++) {
    const t = -Math.PI / 2 + (i * Math.PI) / n;
    pb.lineTo(len + Math.cos(t) * p1, Math.sin(t) * p1);
  }
  pb.close();
  c.save();
  c.translate(x0, y0);
  c.rotate((ang * 180) / Math.PI, 0, 0);
  c.scale(R, R);
  c.drawPath(pb.build(), pipePaint(hex, a));
  c.restore();
}

// ---------- shapes of size 1 that are built once ----------
const shapes = new Map<string, SkPath>();
/** A closed shape through the points x, y, x, y ... : with soft curves, or with sharp corners. */
export function shape(name: string, pts: () => number[], sharp = false) {
  let p = shapes.get(name);
  if (!p) {
    const q = pts(), n = q.length / 2, pb = Skia.PathBuilder.Make();
    const at = (i: number, k: number) => q[(((i % n) + n) % n) * 2 + k];
    pb.moveTo(q[0], q[1]);
    for (let i = 0; i < n; i++)
      for (let s = 1; s <= (sharp ? 1 : 6); s++) {
        const t = sharp ? 1 : s / 6;
        const cr = (k: number) => {
          const a = at(i - 1, k), b = at(i, k), d = at(i + 1, k), e = at(i + 2, k);
          return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
        };
        pb.lineTo(sharp ? at(i + 1, 0) : cr(0), sharp ? at(i + 1, 1) : cr(1));
      }
    pb.close();
    p = pb.build();
    shapes.set(name, p);
  }
  return p;
}
/** A closed shape with sharp corners that is not kept: for things that are different every time, like rocks on the road. */
export function outline(pts: number[]) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) pb.lineTo(pts[i], pts[i + 1]);
  pb.close();
  return pb.build();
}
const wave = (n: number) => Math.abs(Math.sin(n * 91.7 + 3.1)) % 1;
/** A bushy crown of leaves with a bumpy edge (4 kinds). */
export const leaves = (kind: number) =>
  shape('leaf' + (kind & 3), () => {
    const out: number[] = [];
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      const r = 0.84 + 0.12 * Math.abs(Math.sin(t * (4 + (kind & 1)) + kind)) + 0.07 * wave(i + kind * 50);
      out.push(Math.cos(t) * r, Math.sin(t) * r);
    }
    return out;
  }, true);
/** Many little leaves inside a crown, drawn over it to give it texture. */
export const speckles = () => {
  const p = shapes.get('speckles');
  if (p) return p;
  const pb = Skia.PathBuilder.Make();
  for (let i = 0; i < 46; i++) {
    const t = i * 2.4 + 1.6 * wave(i * 5), d = 0.84 * Math.sqrt((i + wave(i * 2)) / 46), x = Math.cos(t) * d, y = Math.sin(t) * d, s = 0.05 + 0.05 * wave(i);
    pb.moveTo(x - s, y).lineTo(x, y - s * 0.6).lineTo(x + s, y + s * 0.2).lineTo(x + s * 0.1, y + s * 0.7).close();
  }
  const out = pb.build();
  shapes.set('speckles', out);
  return out;
};
/** A rock with flat sides (4 kinds). */
export const rock = (kind: number) =>
  shape('rock' + (kind & 3), () => {
    const out: number[] = [];
    for (let i = 0; i < 11; i++) {
      const t = (i / 11) * Math.PI * 2 + 0.2 * wave(i + kind * 9), r = 0.86 + 0.16 * wave(i * 3 + kind * 7);
      out.push(Math.cos(t) * r, Math.sin(t) * r);
    }
    return out;
  }, true);
export const cloudShape = (kind: number) =>
  shape('cloud' + (kind & 1), () => {
    const puffs = kind & 1 ? [[-0.55, 0.38, 0.4], [-0.1, 0.62, 0.45], [0.4, 0.48, 0.42], [0.72, 0.22, 0.28]] : [[-0.7, 0.25, 0.3], [-0.3, 0.55, 0.42], [0.2, 0.7, 0.42], [0.62, 0.35, 0.36]];
    const out: number[] = [];
    for (let i = 0; i <= 44; i++) {
      const x = -1 + i / 22;
      let y = 0.06;
      for (const [px, h, r] of puffs) if (Math.abs(x - px) < r) y = Math.max(y, h * 0.4 + h * 0.75 * Math.sqrt(1 - ((x - px) / r) ** 2));
      out.push(x, 1 - y);
    }
    out.push(0.8, 1.02, -0.8, 1.02);
    return out;
  }, true);

// ---------- stamps: detailed little pictures that are drawn once and then only placed ----------
const stamps = new Map<string, SkPicture>();
export type Place = { turn?: number; sx?: number; sy?: number; box?: number[] };
/**
 * Places a picture at (x, y). It is drawn the first time only and kept under its name, so a car with
 * 60 parts costs one call per frame. Stamps are drawn in centimetres (100 = 1 metre); `size` is pixels per metre.
 */
export function stamp(c: SkCanvas, name: string, x: number, y: number, size: number, draw: (c: SkCanvas) => void, at: Place = {}) {
  const key = name + lit;
  let p = stamps.get(key);
  if (!p) {
    if (stamps.size > 500) stamps.clear();
    const b = at.box ?? [-320, -520, 640, 640];
    p = createPicture(draw, rect(b[0], b[1], b[2], b[3]));
    stamps.set(key, p);
  }
  c.save();
  c.translate(x, y);
  if (at.turn) c.rotate((at.turn * 180) / Math.PI, 0, 0);
  c.scale((size / 100) * (at.sx ?? 1), (size / 100) * (at.sy ?? 1));
  c.drawPicture(p);
  c.restore();
}
