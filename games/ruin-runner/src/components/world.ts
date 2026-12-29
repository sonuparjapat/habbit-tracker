/**
 * Draws one frame of a run into a Skia picture, seen from behind the hero in real perspective.
 * The path is a line that bends 90 degrees at every corner; every point of the world is given as
 * (z along the path, x sideways, y up), turned into a real place, and projected onto the screen.
 * The light, the soft shadows and the round shading come from light.ts.
 * Plain TypeScript (no JSX), so tests/world.test.mjs can draw every place with a strict fake Skia
 * that fails on any bad value, like native Skia does.
 */
import { createPicture, Skia, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { BEAST_T, cornerAhead, floorY, LW, placeOf, RAMP, ROOF, timeOf, zoneAt, type Ev, type Level, type Ob, type Pick, type Run } from '../engine/run.ts';
import { HEROES, SKINS, TRAILS } from '../theme.ts';
import { ball, ballPaint, block, cloudShape, cornerPaint, darker, downPaint, fill, FLAME, glow, groundPaint, leaves, lighter, mix, pillarPaint, rect, rock, rrect, setLight, setup, shape, speckles, stroke, tube, tunnelPaint, unit } from './light.ts';

export type Look = { hero: number; trail: number; skin: number };
export type View3 = { w: number; h: number; lowFx: boolean; shake: number; flagZ?: number };

const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ====================================================================================== */
/*                                         places                                         */
/* ====================================================================================== */
type Place = { sky: [string, string]; ground: string; road: string; tile: string; edge: string; pit: string; stone: string; stone2: string; wood: string; wagon: string; glow: string; plant: string };
const PLACES: Place[] = [
  { sky: ['#4FB3D9', '#D8F3D0'], ground: '#3C7D3E', road: '#B5A27C', tile: '#A3906A', edge: '#6E7F4A', pit: '#12281C', stone: '#8E9A86', stone2: '#6C7868', wood: '#8A5A2E', wagon: '#7C6A4A', glow: '#5CF2D0', plant: '#2F9447' }, // jungle ruins
  { sky: ['#6FA8DC', '#F3E3C8'], ground: '#8B8272', road: '#6F6A66', tile: '#5E5955', edge: '#C9B458', pit: '#26221F', stone: '#B0564A', stone2: '#87392F', wood: '#D8A23C', wagon: '#2F7FC2', glow: '#FFD23F', plant: '#6E8B4A' }, // rail yard
  { sky: ['#3FA7E0', '#FFE7B5'], ground: '#E3BC74', road: '#D3A45C', tile: '#C4944D', edge: '#8F6230', pit: '#4A2A12', stone: '#D9B071', stone2: '#A97B40', wood: '#8A5327', wagon: '#B5743A', glow: '#33D6E0', plant: '#4E9A4E' }, // sand tombs
  { sky: ['#5C93D6', '#EAF6FF'], ground: '#E4F0FA', road: '#A9C8E4', tile: '#96B8D8', edge: '#FFFFFF', pit: '#1E3C6A', stone: '#8FC3EA', stone2: '#5E97C8', wood: '#6D5A78', wagon: '#4F79B0', glow: '#8CF5FF', plant: '#3B7F86' }, // frost palace
  { sky: ['#3A1420', '#E8602A'], ground: '#3A2226', road: '#6A5558', tile: '#5A4649', edge: '#FF7A2A', pit: '#FF5A1A', stone: '#7A5A5C', stone2: '#4E3639', wood: '#A5482A', wagon: '#8C3A2A', glow: '#FFC23F', plant: '#8A3A2A' }, // lava forge
  { sky: ['#3C8CF0', '#CDEBFF'], ground: '#BFE2FF', road: '#D8CDB8', tile: '#C8BBA2', edge: '#FFFFFF', pit: '#7FC0F5', stone: '#C9BFE6', stone2: '#9A8CC8', wood: '#B8834A', wagon: '#E06A8A', glow: '#FF9DE0', plant: '#57B86A' }, // sky bridges
  { sky: ['#0A5C7E', '#4FC9C0'], ground: '#1C7F86', road: '#5E9C9A', tile: '#4E8B8A', edge: '#F2D28A', pit: '#062A3E', stone: '#6FB0A8', stone2: '#3F7E80', wood: '#C46A4A', wagon: '#C2557A', glow: '#B8FFF0', plant: '#F0748C' }, // sunken halls
  { sky: ['#1E1450', '#B0408E'], ground: '#1A1638', road: '#34305A', tile: '#2A264A', edge: '#FF3DD8', pit: '#07040F', stone: '#5A4FA0', stone2: '#3A3274', wood: '#FF7A3A', wagon: '#2B6FD0', glow: '#3DF5FF', plant: '#8A3DFF' }, // neon city
];
type Pal = Place & { night: boolean; fog: string; place: number };
const palCache = new Map<number, Pal>();
/** A place's colours at its time of day: day as drawn, dusk warmer, night darker with stars. */
export function palette(world: number): Pal {
  const hit = palCache.get(world);
  if (hit) return hit;
  const p = PLACES[placeOf(world)];
  const t = timeOf(world);
  const to = t === 1 ? '#7A2E55' : '#0A1030';
  const k = t === 0 ? 0 : t === 1 ? 0.22 : 0.42;
  const shade = (c: string, m = 1) => mix(c, to, k * m);
  const sky: [string, string] = t === 0 ? p.sky : t === 1 ? [mix(p.sky[0], '#4A2670', 0.6), mix(p.sky[1], '#FF9050', 0.6)] : [mix(p.sky[0], '#050820', 0.8), mix(p.sky[1], '#1C2A66', 0.7)];
  const out: Pal = {
    ...p, sky, ground: shade(p.ground), road: shade(p.road, 0.8), tile: shade(p.tile, 0.8), pit: p.pit, stone: shade(p.stone, 0.7), stone2: shade(p.stone2, 0.7), wood: shade(p.wood, 0.5), wagon: shade(p.wagon, 0.5), plant: shade(p.plant),
    night: t === 2 || placeOf(world) === 7, fog: sky[1], place: placeOf(world),
  };
  palCache.set(world, out);
  return out;
}

/* ====================================================================================== */
/*                               the path, the camera, projecting                         */
/* ====================================================================================== */
/** A straight street: starts at path distance z0 at (X, Y) and goes in direction h (quarter turns to the right). */
type Street = { z0: number; X: number; Y: number; h: number; fx: number; fy: number };
const streetsOf = new WeakMap<Level, { list: Street[]; read: number }>();
function streets(lv: Level) {
  let s = streetsOf.get(lv);
  if (!s) {
    s = { list: [{ z0: -1e9, X: 0, Y: -1e9, h: 0, fx: 0, fy: 1 }], read: 0 };
    streetsOf.set(lv, s);
  }
  for (; s.read < lv.obs.length; s.read++) {
    const o = lv.obs[s.read];
    if (o.k !== 'turn') continue;
    const last = s.list[s.list.length - 1];
    const d = o.z - last.z0;
    const h = last.h + (o.dir === 'R' ? 1 : -1);
    s.list.push({ z0: o.z, X: last.X + last.fx * d, Y: last.Y + last.fy * d, h, fx: Math.round(Math.sin((h * Math.PI) / 2)), fy: Math.round(Math.cos((h * Math.PI) / 2)) });
  }
  return s.list;
}
const NEAR = 0.7;
let list: Street[] = [];
let cam = { X: 0, Y: 0, up: 4, fx: 0, fy: 1, f: 300, cx: 0, hor: 0 };
let fogColor = '#FFFFFF';
let simple = false; // smooth mode: fewer small details
const streetAt = (z: number) => {
  let i = list.length - 1;
  while (i > 0 && list[i].z0 > z) i--;
  return list[i];
};
/** Depth in front of the camera and pixels sideways for a point of a street. */
const P = { d: 0, s: 0 };
function look(s: Street, z: number, x: number) {
  const X = s.X + s.fx * (z - s.z0) + s.fy * x - cam.X;
  const Y = s.Y + s.fy * (z - s.z0) - s.fx * x - cam.Y;
  P.d = X * cam.fx + Y * cam.fy;
  P.s = X * cam.fy - Y * cam.fx;
  return P;
}
/** Where a point is on the screen and how many pixels one metre is there (or null when behind the camera). */
function spot(z: number, x: number, y: number, st = streetAt(z)) {
  look(st, z, x);
  if (P.d < NEAR) return null;
  const k = cam.f / P.d;
  return { x: cam.cx + P.s * k, y: cam.hor + (cam.up - y) * k, k, d: P.d };
}
type PB = ReturnType<typeof Skia.PathBuilder.Make>;
/** The corners of a flat shape on the screen, cut off where it passes the camera. */
const SX: number[] = [], SY: number[] = [];
const D: number[] = [], S: number[] = [], U: number[] = []; // used again and again, so no memory is wasted
function clip(st: Street, pts: number[]) {
  // pts = z, x, y, z, x, y ...
  const n = pts.length / 3;
  let front = 0;
  SX.length = SY.length = 0;
  for (let i = 0; i < n; i++) {
    look(st, pts[i * 3], pts[i * 3 + 1]);
    D[i] = P.d;
    S[i] = P.s;
    U[i] = pts[i * 3 + 2];
    if (P.d >= NEAR) front++;
  }
  if (!front) return false;
  const put = (d: number, s: number, u: number) => {
    const k = cam.f / d;
    SX.push(Math.max(-5000, Math.min(5000, cam.cx + s * k)));
    SY.push(Math.max(-5000, Math.min(5000, cam.hor + (cam.up - u) * k)));
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = D[i] >= NEAR, b = D[j] >= NEAR;
    if (a) put(D[i], S[i], U[i]);
    if (a !== b) {
      const t = (NEAR - D[i]) / (D[j] - D[i]);
      put(NEAR, S[i] + (S[j] - S[i]) * t, U[i] + (U[j] - U[i]) * t);
    }
  }
  return true;
}
/** Adds a flat shape to a path. Returns false if nothing of it is in view. */
function addPoly(pb: PB, st: Street, pts: number[], y0 = 0, tall = 1) {
  if (!clip(st, pts)) return false;
  for (let i = 0; i < SX.length; i++) if (i) pb.lineTo(SX[i], (SY[i] - y0) / tall); else pb.moveTo(SX[i], (SY[i] - y0) / tall);
  pb.close();
  return true;
}
function poly(c: SkCanvas, st: Street, pts: number[], color: string, a = 1) {
  const pb = Skia.PathBuilder.Make();
  if (addPoly(pb, st, pts)) c.drawPath(pb.build(), fill(color, a));
}
/** Several flat shapes in one colour, drawn at once (much faster than one by one). */
function polys(c: SkCanvas, st: Street, all: number[][], color: string, a = 1) {
  const pb = Skia.PathBuilder.Make();
  let any = false;
  for (const pts of all) any = addPoly(pb, st, pts) || any;
  if (any) c.drawPath(pb.build(), fill(color, a));
}
/** A flat shape whose colour changes from its top to its bottom. */
function face(c: SkCanvas, st: Street, pts: number[], top: string, bottom: string, a = 1) {
  if (!clip(st, pts)) return;
  let y0 = Infinity, y1 = -Infinity;
  for (const y of SY) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const small = y1 - y0 < 3 || top === bottom, tall = small ? 1 : y1 - y0, up = small ? 0 : y0;
  const pb = Skia.PathBuilder.Make();
  for (let i = 0; i < SX.length; i++) if (i) pb.lineTo(SX[i], (SY[i] - up) / tall); else pb.moveTo(SX[i], (SY[i] - up) / tall);
  pb.close();
  if (small) c.drawPath(pb.build(), fill(mix(top, bottom, 0.5), a));
  else unit(c, 0, up, 1, tall, () => c.drawPath(pb.build(), downPaint([top, bottom], a)));
}
/** Flat shapes lying on the ground: they fade into the haze exactly as far away as they are. */
function ground(c: SkCanvas, st: Street, all: number[][], color: string, a = 1) {
  const pb = Skia.PathBuilder.Make();
  const tall = cam.f * cam.up;
  let any = false;
  for (const pts of all) any = addPoly(pb, st, pts, cam.hor, tall) || any;
  if (any) unit(c, 0, cam.hor, 1, tall, () => c.drawPath(pb.build(), groundPaint(color, fogColor, a)));
}
const flat = (z0: number, z1: number, x0: number, x1: number, y = 0) => [z0, x0, y, z1, x0, y, z1, x1, y, z0, x1, y];
/** Colours fade into the haze far away. */
const fogOf = (d: number) => Math.max(0, Math.min(0.75, (d - 30) / 55));
const hazy = (hex: string, d: number) => mix(hex, fogColor, fogOf(d));

/** A box standing on a street: only the sides the camera can see are drawn, each with its own light. */
function box(c: SkCanvas, st: Street, z0: number, z1: number, x0: number, x1: number, y0: number, y1: number, color: string, topColor?: string, noFront = false) {
  // the camera seen from this street
  const X = cam.X - st.X, Y = cam.Y - st.Y;
  const cz = X * st.fx + Y * st.fy + st.z0;
  const cx = X * st.fy - Y * st.fx;
  look(st, z0, (x0 + x1) / 2);
  const d = Math.max(0, P.d);
  const base = hazy(color, d);
  if (cam.up < y0) poly(c, st, [z0, x0, y0, z0, x1, y0, z1, x1, y0, z1, x0, y0], darker(base, 0.6));
  // the light comes from the left: left sides are bright, right sides are in the shade
  if (cx < x0) face(c, st, [z0, x0, y0, z1, x0, y0, z1, x0, y1, z0, x0, y1], lighter(base, 0.2), darker(base, 0.2));
  if (cx > x1) face(c, st, [z0, x1, y0, z1, x1, y0, z1, x1, y1, z0, x1, y1], darker(base, 0.34), darker(base, 0.58));
  if (cz < z0 && !noFront) face(c, st, [z0, x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1], lighter(base, 0.1), darker(base, 0.36));
  else if (cz > z1) face(c, st, [z1, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1], base, darker(base, 0.36));
  if (cam.up > y1) poly(c, st, [z0, x0, y1, z0, x1, y1, z1, x1, y1, z1, x0, y1], topColor ? hazy(topColor, d) : lighter(base, 0.36));
}
type Rect4 = [x0: number, x1: number, y0: number, y1: number];
/** Flat panels facing the hero (windows, stripes, carved eyes), all in one colour. */
const panels = (c: SkCanvas, st: Street, z: number, list4: Rect4[], color: string, a = 1) => polys(c, st, list4.map(([x0, x1, y0, y1]) => [z, x0, y0, z, x1, y0, z, x1, y1, z, x0, y1]), color, a);
const panel = (c: SkCanvas, st: Street, z: number, x0: number, x1: number, y0: number, y1: number, color: string, a = 1) => panels(c, st, z, [[x0, x1, y0, y1]], color, a);
/** The gaps between the stones of a wall: a dark line with a bright edge under it. */
function seams(c: SkCanvas, st: Street, z: number, x0: number, x1: number, y0: number, y1: number, rows: number, cols: number) {
  if (simple) return;
  const dark: Rect4[] = [];
  const rh = (y1 - y0) / rows, cw = (x1 - x0) / cols;
  for (let q = 0; q < rows; q++) {
    if (q) dark.push([x0, x1, y0 + q * rh - 0.025, y0 + q * rh + 0.025]);
    for (let j = q % 2 ? 0.5 : 1; j < cols; j++) dark.push([x0 + j * cw - 0.025, x0 + j * cw + 0.025, y0 + q * rh, y0 + (q + 1) * rh]);
  }
  panels(c, st, z, dark, '#0C0A18', 0.42);
  panels(c, st, z, dark.filter((r) => r[1] - r[0] > 0.1).map(([a, b, , t]) => [a, b, t, t + 0.03]), '#FFFFFF', 0.22);
}
/** The shadow a standing thing throws on the ground, away from the light. */
function cast(c: SkCanvas, st: Street, z0: number, z1: number, x0: number, x1: number, tall: number, a = 0.3) {
  if (simple) return;
  const s = Math.min(1.3, tall * 0.5);
  poly(c, st, [z0 - 0.12, x0 - 0.06, 0.01, z0 - 0.12, x1 + 0.06, 0.01, z0 + s * 0.35, x1 + s, 0.01, z1 + s * 0.45, x1 + s, 0.01, z1 + 0.1, x0, 0.01], '#0A0818', a);
}
function shadow(c: SkCanvas, z: number, x: number, rad: number, a = 0.4, y = 0.01) {
  const s = spot(z, x, y);
  if (s) glow(c, s.x + rad * 0.2 * s.k, s.y, rad * 1.3 * s.k, '#0A0818', a, rad * 1.3 * s.k * Math.min(0.5, cam.up / s.d));
}
/** A flame with its light around it. s = height in pixels. */
function flame(c: SkCanvas, x: number, y: number, s: number, i: number) {
  const f = 1 + 0.12 * Math.sin(clock * 13 + i) + 0.08 * Math.sin(clock * 23 + i * 2);
  glow(c, x, y - s * 0.4, s * 1.7 * f, '#FF8A2A', 0.5);
  unit(c, x, y - s * f, s * 0.85, s * f, () => c.drawPath(FLAME(), downPaint(['#FF5A1A', '#FF9A2A', '#FFF3B0'])));
}

/* ---------- sparks and dust ---------- */
type Bit = { z: number; x: number; y: number; vz: number; vx: number; vy: number; t: number; life: number; r: number; color: string; g: number };
let bits: Bit[] = [];
let throws: { t: number }[] = []; // orbs flying at the giant
let bossHit = 0;
let clock = 0;
export function resetWorld() {
  bits = [];
  throws = [];
  bossHit = 0;
}
const burst = (r: Run, n: number, cols: string[], pow = 3, y = 0.8) => {
  for (let i = 0; i < n; i++) bits.push({ z: r.z + 0.2, x: r.x + (Math.random() - 0.5) * 0.6, y: r.y + y, vz: r.v * 0.9 + (Math.random() - 0.3) * pow, vx: (Math.random() - 0.5) * pow * 1.6, vy: Math.random() * pow + 1, t: 0, life: 0.35 + Math.random() * 0.35, r: 0.05 + Math.random() * 0.07, color: cols[i % cols.length], g: 9 });
};
/** Turns what just happened into sparks, and moves the ones already flying. */
export function emit(r: Run, evs: Ev[], lk: Look, lowFx: boolean, dt: number) {
  clock += dt;
  bossHit = Math.max(0, bossHit - dt * 2.2);
  const trail = TRAILS[lk.trail] ?? TRAILS[0];
  if (!r.over && !r.won && (!r.air || r.fly > 0) && Math.random() < (lowFx ? 0.12 : 0.45))
    bits.push({ z: r.z - 0.3, x: r.x + (Math.random() - 0.5) * 0.5, y: r.y + 0.08, vz: r.v * 0.35, vx: (Math.random() - 0.5) * 0.8, vy: 0.6 + Math.random(), t: 0, life: 0.45, r: 0.07 + Math.random() * 0.07, color: trail.colors[Math.floor(Math.random() * trail.colors.length)], g: 0 });
  const few = lowFx ? 0.4 : 1;
  for (const e of evs) {
    if (e.type === 'coin') burst(r, Math.ceil(3 * few), ['#FFE45C', '#FFFFFF'], 2);
    else if (e.type === 'hit' || e.type === 'bump') burst(r, Math.ceil(16 * few), ['#FFFFFF', '#FF8A5C', '#C9B79A'], 5);
    else if (e.type === 'block') burst(r, Math.ceil(20 * few), ['#7CE8FF', '#FFFFFF'], 5);
    else if (e.type === 'land' || e.type === 'roof') burst(r, Math.ceil(5 * few), ['#E9DCC0'], 1.6, 0.05);
    else if (e.type === 'magnet' || e.type === 'shield' || e.type === 'wings' || e.type === 'heart') burst(r, Math.ceil(18 * few), ['#5CF2D0', '#FFE45C', '#FFFFFF'], 4);
    else if (e.type === 'orb') throws.push({ t: 0 });
  }
  for (const b of bits) {
    b.t += dt;
    b.vy -= b.g * dt;
    b.z += b.vz * dt;
    b.x += b.vx * dt;
    b.y = Math.max(0.03, b.y + b.vy * dt);
  }
  bits = bits.filter((b) => b.t < b.life).slice(-120);
  for (const t of throws) {
    t.t += dt / 0.55;
    if (t.t >= 1) bossHit = 1;
  }
  throws = throws.filter((t) => t.t < 1);
}

/* ====================================================================================== */
/*                                          a frame                                       */
/* ====================================================================================== */
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const VIEW = 78; // metres drawn ahead

function aim(r: Run, v: View3) {
  list = streets(r.lv);
  const here = streetAt(r.z);
  // the camera swings round while the hero takes the corner
  let h = here.h;
  const into = r.z - here.z0;
  const swing = 5; // metres
  const i = list.indexOf(here);
  if (into < swing && i > 0) h = list[i - 1].h + (here.h - list[i - 1].h) * ease((into + 1.5) / (swing + 1.5));
  else {
    const next = list[i + 1];
    const c = next && next.z0 - r.z < 1.5 ? cornerDone(r, next.z0) : false;
    if (c) h = here.h + (next.h - here.h) * ease((r.z - next.z0 + 1.5) / (swing + 1.5));
  }
  const ang = (h * Math.PI) / 2;
  const fx = Math.sin(ang), fy = Math.cos(ang);
  const upright = v.h > v.w;
  const back = upright ? 4.6 : 4.7;
  const d = r.z - here.z0;
  const shake = v.shake * (Math.random() - 0.5);
  const side = r.x * 0.62 + shake * 0.35;
  cam = {
    X: here.X + here.fx * d + fy * side - fx * back,
    Y: here.Y + here.fy * d - fx * side - fy * back,
    up: (upright ? 4 : 3.5) + Math.max(0, r.y) * 0.55 + shake * 0.25,
    fx, fy,
    f: upright ? Math.min(v.w * 0.78, v.h * 0.46) : Math.min(v.h * 0.82, v.w * 0.5),
    cx: v.w / 2,
    hor: v.h * (upright ? 0.35 : 0.22),
  };
  // where the hero stands, turning smoothly with the camera
  return { X: here.X + here.fx * d + fy * r.x, Y: here.Y + here.fy * d - fx * r.x };
}
const cornerDone = (r: Run, z: number) => {
  for (let i = r.firstOb; i < r.lv.obs.length && r.lv.obs[i].z <= z; i++) if (r.lv.obs[i].k === 'turn' && r.lv.obs[i].z === z) return r.done[i];
  return false;
};

export function drawWorld(r: Run, v: View3, lk: Look): SkPicture {
  setup();
  return createPicture((c) => paint(c, r, v, lk), Skia.XYWHRect(0, 0, Math.max(1, v.w), Math.max(1, v.h)));
}

let hillPics = new Map<string, SkPicture>();
/** The far hills, pyramids or towers of a place, drawn once and kept. The picture repeats after `wide` pixels. */
function hillsOf(world: number, w: number, hor: number, wide: number, pal: Pal) {
  const key = `${world},${w},${hor}`;
  let pic = hillPics.get(key);
  if (!pic) {
    if (hillPics.size > 12) hillPics = new Map();
    pic = createPicture((c) => hills(c, w, hor, wide, pal), Skia.XYWHRect(0, 0, wide, Math.max(1, hor + 4)));
    hillPics.set(key, pic);
  }
  return pic;
}
function hills(c: SkCanvas, w: number, hor: number, wide: number, pal: Pal) {
  // two rows of hills, pyramids or towers: the far row is almost lost in the haze
  const city = pal.place === 7 || pal.place === 1;
  for (let i = 0; i < 13; i++) {
    const far = i < 5;
    const wd = w * (0.17 + hash(i * 3) * 0.17) * (far ? 1.3 : 1);
    const place = (far ? i / 5 : (i - 5) / 8) * wide;
    const ht = hor * (0.17 + hash(i * 7) * 0.26) * (far ? 1.35 : 1);
    const tone = mix(pal.place === 3 ? '#9DBFDF' : pal.place === 2 ? pal.stone : darker(pal.ground, 0.2), pal.fog, far ? 0.78 : 0.45);
    // a hill that reaches over the end of the picture is drawn at its start as well
    for (const x of [place - wide, place, place + wide]) {
      if (x + wd < 0 || x - wd > wide) continue;
    if (city) {
      const bw = wd * 0.5, bh = ht * 1.2;
      unit(c, x - bw / 2, hor - bh, bw, bh + 2, () => c.drawRect(rect(0, 0, 1, 1), downPaint([lighter(tone, 0.12), mix(tone, pal.fog, 0.85)])));
      unit(c, x + bw * 0.2, hor - bh, bw * 0.3, bh + 2, () => c.drawRect(rect(0, 0, 1, 1), downPaint([darker(tone, 0.3), mix(tone, pal.fog, 0.85)])));
      if (pal.night && !far) {
        const pb = Skia.PathBuilder.Make();
        for (let q = 0; q < 12; q++)
          if (q === 0 || hash(i * 9 + q) < 0.6) {
            const wx = x - bw * 0.42 + (q % 3) * bw * 0.2, wy = hor - bh * 0.92 + Math.floor(q / 3) * bh * 0.2;
            pb.moveTo(wx, wy).lineTo(wx + bw * 0.11, wy).lineTo(wx + bw * 0.11, wy + bh * 0.08).lineTo(wx, wy + bh * 0.08).close();
          }
        c.drawPath(pb.build(), fill(i % 2 ? pal.glow : '#FFE9A0', 0.8));
      }
      continue;
    }
    // each hill has a sunny side and a side in the shade, with a broken ridge between them
    const kind = i & 3;
    const peak = pal.place === 2 ? [0, 0] : [0.06 + kind * 0.03, -0.05 + kind * 0.02];
    const sun = shape(`hillA${pal.place === 2}${kind}`, () => (peak[0] ? [-1, 1, -0.66, 0.6, -0.5, 0.52, -0.24, 0.16, 0, 0, peak[0], 0.3, peak[1], 0.56, peak[0] + 0.1, 1] : [-1, 1, 0, 0, 0.18, 1]), true);
    const shade = shape(`hillB${pal.place === 2}${kind}`, () => (peak[0] ? [0, 0, 0.2, 0.2, 0.34, 0.24, 0.62, 0.62, 0.76, 0.68, 1, 1, peak[0] + 0.09, 1, peak[1], 0.56, peak[0], 0.3] : [0, 0, 1, 1, 0.17, 1]), true);
    unit(c, x, hor - ht, wd, ht + 2, () => {
      c.drawPath(sun, downPaint([lighter(tone, 0.34), mix(tone, pal.fog, 0.85)]));
      c.drawPath(shade, downPaint([darker(tone, 0.24), mix(tone, pal.fog, 0.85)]));
    });
    }
  }
}
function sky(c: SkCanvas, w: number, h: number, hor: number, pal: Pal, lowFx: boolean, world: number) {
  const haze = mix(pal.sky[1], '#FFFFFF', pal.night ? 0.06 : 0.25);
  unit(c, 0, 0, w, hor + 2, () => c.drawRect(rect(0, 0, 1, 1), downPaint([pal.sky[0], mix(pal.sky[0], pal.sky[1], 0.45), pal.sky[1], haze], 1, [0, 0.45, 0.85, 1])));
  // far things slide sideways when the camera turns
  const yaw = Math.atan2(cam.fx, cam.fy);
  const shift = -yaw * w * 0.9;
  const pan = (x: number, room: number) => ((((x + shift + room) % (w + room * 2)) + (w + room * 2)) % (w + room * 2)) - room;
  if (pal.night)
    for (const part of [0, 1]) {
      const pb = Skia.PathBuilder.Make();
      for (let i = part; i < 46; i += 2) {
        const x = pan(hash(i) * w, 4), y = hash(i + 50) * hor * 0.85, r = 0.9 + hash(i + 9) * 1.5;
        pb.moveTo(x - r, y).lineTo(x, y - r).lineTo(x + r, y).lineTo(x, y + r).close();
      }
      c.drawPath(pb.build(), fill('#FFFFFF', 0.65 + 0.3 * Math.sin(clock * 2 + part * 2.5)));
    }
  // the sun or the moon, on the side the light comes from
  const sunX = pan(w * 0.3, 60), sunY = hor * 0.44, sunR = Math.min(w, h) * 0.06;
  glow(c, sunX, sunY, sunR * (pal.night ? 4 : 6.5), pal.night ? '#BFD2FF' : '#FFF2B8', pal.night ? 0.4 : 0.75);
  if (pal.night) {
    ball(c, sunX, sunY, sunR, '#E6ECFA');
    c.drawCircle(sunX + sunR * 0.25, sunY + sunR * 0.2, sunR * 0.2, fill('#9AA6C4', 0.45));
    c.drawCircle(sunX - sunR * 0.3, sunY + sunR * 0.35, sunR * 0.13, fill('#9AA6C4', 0.4));
  } else c.drawCircle(sunX, sunY, sunR, fill('#FFFBE6'));
  if (pal.place !== 7 && pal.place !== 6)
    for (let i = 0; i < (lowFx ? 3 : 5); i++) {
      const cw = w * (0.13 + hash(i * 11) * 0.12);
      const x = pan(((hash(i * 4) * w * 1.6 + clock * (3 + i)) % (w * 1.6)) - w * 0.2, cw * 2), y = hor * (0.12 + hash(i * 6) * 0.36);
      const top = mix('#FFFFFF', pal.sky[1], pal.night ? 0.75 : 0.06);
      unit(c, x, y, cw, cw * 0.42, () => c.drawPath(cloudShape(i), downPaint([top, mix(top, pal.sky[0], 0.3)], pal.night ? 0.4 : 0.9)));
    }
  if (pal.place === 6 && !lowFx) {
    // light falls through the water
    for (let i = 0; i < 4; i++) {
      const x = pan(w * (0.12 + i * 0.27), 80), sway = Math.sin(clock * 0.7 + i) * 14;
      const pb = Skia.PathBuilder.Make();
      pb.moveTo(x, 0).lineTo(x + 26, 0).lineTo(x + 90 + sway, 1).lineTo(x + 20 + sway, 1).close();
      unit(c, 0, 0, 1, hor * 1.9, () => c.drawPath(pb.build(), downPaint(['#FFFFFF', '#FFFFFF00'], 0.2)));
    }
  }
  // the hills are one kept picture that slides sideways: nothing to work out again in every frame
  const wide = Math.round(w * 1.5);
  const at = (((shift % wide) + wide) % wide) - wide;
  const pic = hillsOf(world, Math.round(w), Math.round(hor), wide, pal);
  for (const x of at + wide * 2 < w ? [at, at + wide, at + wide * 2] : [at, at + wide]) {
    c.save();
    c.translate(x, 0);
    c.drawPicture(pic);
    c.restore();
  }
  return pan;
}

function paint(c: SkCanvas, r: Run, v: View3, lk: Look) {
  // endless travels through all eight places, a new one every 300 m
  const world = r.lv.n < 0 ? r.lv.world + Math.floor(Math.max(0, r.z) / 300) : r.lv.world;
  const pal = palette(world);
  fogColor = pal.fog;
  setLight(pal.night);
  simple = v.lowFx;
  const hero = aim(r, v);
  const { w, h } = v;
  const hor = cam.hor;
  const pan = sky(c, w, h, hor, pal, v.lowFx, world);
  const tall = cam.f * cam.up;
  unit(c, 0, hor, w, tall, () => c.drawRect(rect(0, 0, 1, (h - hor) / tall + 0.01), groundPaint(pal.ground, pal.fog)));
  if (pal.place === 5) for (let i = 0; i < 9; i++) unit(c, pan(hash(i * 5) * w * 1.2, 90), hor + 6 + (h - hor) * hash(i + 3) * 0.7, 80 + hash(i) * 60, 26 + hash(i + 1) * 20, () => c.drawPath(cloudShape(i), downPaint(['#FFFFFF', '#BFDDF6'], 0.75)));
  else if (!v.lowFx)
    // lighter and darker patches: grass, sand and snow are never one colour
    for (let i = Math.floor(r.z / 8); i < r.z / 8 + 5; i++)
      for (const side of [-1, 1]) {
        const p = spot(i * 8 + hash(i + side) * 5, side * (6 + hash(i * 3 + side) * 5), 0);
        if (p) glow(c, p.x, p.y, 3.4 * p.k, i & 1 ? darker(pal.ground, 0.5) : lighter(pal.ground, 0.4), 0.4 * (1 - fogOf(p.d)), 3.4 * p.k * Math.min(0.5, cam.up / p.d));
      }

  // ---- the path itself ----
  const from = r.z - 7, to = Math.min(r.z + (v.lowFx ? 58 : VIEW), r.lv.finish + 24);
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    const end = list[i + 1]?.z0 ?? Infinity;
    if (s.z0 > to || end + 3 < from) continue;
    road(c, s, Math.max(from, s.z0 - 3), Math.min(to, end + 3), pal, i > 0 ? s.z0 : -Infinity, r.z, v.lowFx);
  }

  // ---- everything standing on it, far things first ----
  const items: { z: number; f: () => void }[] = [];
  const obs = r.lv.obs;
  const turnZ: number[] = [];
  for (let i = Math.max(0, r.firstOb); i < obs.length; i++) {
    const o = obs[i];
    if (o.z > to && r.cz[i] > to) break;
    if (o.k === 'turn') turnZ.push(o.z);
    if (r.cz[i] + o.len < r.z - 6) continue;
    if (o.k === 'gap') pit(c, r, o, pal);
    else if (o.k === 'pad') padArt(c, o, r.done[i], pal);
    else if (o.k === 'wagon') {
      // long things are drawn in slices, so the hero and the coins on the roof are never hidden by them
      const end = o.z + o.len;
      for (let q = o.z; q < end; q += 4) if (q + 4 > r.z - 6 && q < to) items.push({ z: q <= r.z && q + 4 > r.z ? r.z + 0.01 : q, f: () => wagonSlice(c, o, q, Math.min(end, q + 4), pal) });
      if (o.ramp && o.z > r.z - 6) items.push({ z: o.z - RAMP, f: () => rampArt(c, o, pal) });
    } else items.push({ z: r.cz[i], f: () => obstacle(c, r, i, o, pal) });
  }
  for (const s of list) if (s.z0 > from - 12 && s.z0 < to && !turnZ.includes(s.z0) && s.z0 > -1e8) turnZ.push(s.z0);
  const every = v.lowFx ? 13 : 6.5;
  for (let i = Math.floor((r.z - 5) / every); i * every < to; i++)
    for (const side of [-1, 1]) {
      const z = i * every + hash(i * 2 + side) * 2;
      if (turnZ.some((t) => Math.abs(t - z) < 7.5)) continue;
      items.push({ z, f: () => scenery(c, z, side, i * 2 + (side > 0 ? 1 : 0), pal, v.lowFx) });
    }
  if (!v.lowFx)
    for (let i = Math.floor((r.z - 3) / 3.3); i * 3.3 < r.z + 26; i++) {
      const side = i & 1 ? 1 : -1, z = i * 3.3;
      if (!turnZ.some((t) => Math.abs(t - z) < 7.5)) items.push({ z, f: () => litter(c, z, side, i, pal) });
    }
  for (let i = r.firstPick; i < r.lv.picks.length; i++) {
    const p = r.lv.picks[i];
    if (p.z > r.z + 55) break;
    if (p.z < r.z - 4 || (r.got[i] && (p.p || r.magnet <= 0 || p.z < r.z + 0.3))) continue;
    if (r.got[i]) continue;
    items.push({ z: p.z, f: () => pickArt(c, r, p, i) });
  }
  if (Number.isFinite(r.lv.finish)) items.push({ z: r.lv.finish, f: () => gate(c, r.lv.finish, pal) });
  if (v.flagZ && v.flagZ > r.z - 3 && v.flagZ < to) items.push({ z: v.flagZ, f: () => flag(c, v.flagZ!) });
  if (r.lv.boss && !r.won) items.push({ z: r.z + 26, f: () => giant(c, r) });
  items.push({ z: r.z, f: () => heroArt(c, r, hero, lk) });
  for (const b of bits) items.push({ z: b.z, f: () => bit(c, b) });
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.f();
  for (const t of throws) {
    // an orb arcs from the hero to the giant's chest
    const s = spot(r.z + 1 + t.t * 25, r.x * (1 - t.t), 1.2 + Math.sin(t.t * Math.PI) * 3 + t.t * 3);
    if (s) {
      glow(c, s.x, s.y, s.k * 1.6, '#7CF2FF', 0.8);
      c.drawCircle(s.x, s.y, s.k * 0.35, fill('#FFFFFF'));
    }
  }

  // ---- moods ----
  if (r.lv.beast && !r.won) beast(c, r, v);
  if (zoneAt(r, 'dark')) {
    const s = Math.max(w, h) * 0.42;
    unit(c, w / 2, h * (h > w ? 0.5 : 0.52), s, s, () => c.drawRect(rect(-4, -4, 8, 8), tunnelPaint()));
  } else unit(c, w / 2, h * 0.52, w * 0.78, h * 0.74, () => c.drawRect(rect(-1, -1, 2, 2), cornerPaint()));
  if (zoneAt(r, 'cursed')) {
    c.drawRect(rect(0, 0, w, h), fill('#7A2BFF', 0.16 + 0.05 * Math.sin(clock * 5)));
    for (let i = 0; i < 10; i++) {
      const a = clock * 0.8 + (i * Math.PI) / 5;
      glow(c, w / 2 + Math.cos(a) * w * 0.52, h / 2 + Math.sin(a) * h * 0.5, 62 + 14 * Math.sin(clock * 3 + i), '#B36BFF', 0.5);
    }
  }
  const fast = r.lv.tw.includes('rush') || r.fly > 0 || r.vBase > 14;
  if (fast && !v.lowFx && !r.over)
    for (let i = 0; i < 12; i++) {
      const a = hash(i * 13 + Math.floor(clock * 14)) * Math.PI * 2;
      const m = Math.max(w, h);
      c.drawLine(w / 2 + Math.cos(a) * m * 0.42, hor + 60 + Math.sin(a) * m * 0.42, w / 2 + Math.cos(a) * m * 0.6, hor + 60 + Math.sin(a) * m * 0.6, stroke('#FFFFFF', 2, 0.28));
    }
  if (r.invuln > 0.9 && r.hits > 0 && r.stumble > 0) c.drawRect(rect(0, 0, w, h), fill('#FF2A2A', 0.3 * (r.stumble / 0.7)));
}

function road(c: SkCanvas, s: Street, z0: number, z1: number, pal: Pal, cornerZ: number, heroZ: number, lowFx: boolean) {
  const W = LW * 1.5;
  const a = cornerZ === -Infinity ? z0 : Math.max(z0, cornerZ - W);
  // kerbs, then the floor lying a little lower between them
  ground(c, s, [flat(a, z1, -W - 0.45, W + 0.45)], pal.edge);
  ground(c, s, [flat(a, z1, -W, W)], pal.road);
  const tiles: number[][] = [], gaps: number[][] = [];
  const step = 3;
  for (let i = Math.floor(a / step); i * step < z1; i++) {
    const q0 = Math.max(a, i * step), q1 = Math.min(z1, (i + 1) * step);
    if (q1 <= q0) continue;
    for (let l = -1; l <= 1; l++) if (!((i + l) & 1)) tiles.push(flat(q0, q1, l * LW - 1, l * LW + 1));
    if (i * step >= a && i * step < heroZ + 34) gaps.push(flat(i * step, i * step + 0.05, -W, W));
  }
  if (tiles.length) ground(c, s, tiles, pal.tile, 0.75);
  if (pal.place === 1 || pal.place === 7) {
    const rails: number[][] = [];
    for (let l = -1; l <= 1; l++) for (const e of [-0.6, 0.6]) rails.push(flat(a, z1, l * LW + e - 0.05, l * LW + e + 0.05, 0.02));
    if (pal.place === 1) ground(c, s, rails.map((p) => p.map((n, i) => (i % 3 === 1 ? n + 0.07 : n))), '#2A2622', 0.6);
    ground(c, s, rails, pal.place === 1 ? '#D5DAE2' : pal.glow, 0.9);
  }
  if (lowFx) return;
  // joints between the slabs, and the shade of the left kerb
  const end = Math.min(z1, heroZ + 34);
  if (end > a) {
    gaps.push(flat(a, end, -1.02, -0.98), flat(a, end, 0.98, 1.02));
    ground(c, s, gaps, mix(pal.tile, '#000000', 0.55), 0.6);
    // chips and stains, so the stones look walked on for a thousand years
    const chips: number[][] = [], worn: number[][] = [];
    for (let i = Math.floor(a / 1.1); i * 1.1 < Math.min(end, heroZ + 18); i++) {
      const z = i * 1.1, x = (hash(i * 1.9) - 0.5) * (W * 2 - 0.8), l = 0.08 + hash(i * 3.1) * 0.22, e = 0.05 + hash(i * 4.3) * 0.16;
      if (z > a) (i & 1 ? chips : worn).push([z, x - e, 0, z + l * 0.6, x - e * 0.3, 0, z + l, x + e * 0.7, 0, z + l * 0.4, x + e, 0, z - l * 0.3, x + e * 0.4, 0]);
    }
    if (chips.length) ground(c, s, chips, mix(pal.tile, '#000000', 0.5), 0.4);
    if (worn.length) ground(c, s, worn, lighter(pal.road, 0.6), 0.4);
    ground(c, s, [flat(a, z1, -W, -W + 0.28)], '#0A0818', 0.32);
  }
}

function pit(c: SkCanvas, r: Run, o: Ob, pal: Pal) {
  const s = streetAt(o.z);
  const d = o.z - r.z;
  const open = !o.crumble || d < 13;
  for (let l = 0; l < 3; l++) {
    if (!((o.mask! >> l) & 1)) continue;
    const all = o.mask === 7;
    if (all && l > 0) break;
    const x0 = all ? -LW * 1.5 - 0.45 : (l - 1.5) * LW, x1 = all ? LW * 1.5 + 0.45 : (l - 0.5) * LW;
    const z0 = o.z, z1 = o.z + o.len;
    if (!open) {
      // cracked and trembling: this floor is about to go
      poly(c, s, flat(z0, z1, x0, x1, 0.01), '#FF5A3C', 0.35 + 0.2 * Math.sin(clock * 10));
      const cracks: number[][] = [];
      for (let q = 0; q < 5; q++) {
        const za = z0 + (o.len * q) / 5, m = (x0 + x1) / 2;
        cracks.push([za, x0 + 0.2, 0.02, za + 0.5, m, 0.02, za + 0.7, m, 0.02, za + 0.25, x0 + 0.2, 0.02], [za + 0.5, m, 0.02, za + 0.2, x1 - 0.2, 0.02, za + 0.4, x1 - 0.2, 0.02, za + 0.7, m, 0.02]);
      }
      polys(c, s, cracks, '#1C100C', 0.85);
      continue;
    }
    // looking down into the hole: dark at the near edge, a little light on the walls far down
    look(s, z0, (x0 + x1) / 2);
    const near = P.d;
    const hot = pal.place === 4;
    face(c, s, flat(z0, z1, x0, x1, 0.01), hot ? '#FFB02A' : mix(pal.pit, pal.stone2, 0.25), hot ? '#E03A0A' : darker(pal.pit, 0.5));
    // the walls inside give the hole its depth; they never reach past the near edge
    const deep = near > 0.5 ? Math.min(1.7, (cam.up * (z1 - z0) * 0.95) / near) : 1.7;
    const wall = hazy(pal.stone2, Math.max(0, near));
    face(c, s, [z1, x0, 0.01, z1, x1, 0.01, z1, x1, -deep, z1, x0, -deep], wall, hot ? '#FF7A1A' : darker(pal.pit, 0.2));
    if (x0 < 0) poly(c, s, [z0, x0, 0.01, z1, x0, 0.01, z1, x0, -deep], darker(wall, 0.45), 0.9);
    if (x1 > 0) poly(c, s, [z0, x1, 0.01, z1, x1, 0.01, z1, x1, -deep], lighter(wall, 0.1), 0.9);
    // the bright broken edge you jump from
    poly(c, s, flat(z0 - 0.2, z0, x0, x1, 0.02), '#FFFFFF', 0.6);
    if (hot) {
      const p = spot((z0 + z1) / 2, (x0 + x1) / 2, 0);
      if (p) glow(c, p.x, p.y, (x1 - x0) * 0.8 * p.k, '#FF9A2A', 0.45 + 0.1 * Math.sin(clock * 4), (x1 - x0) * 0.35 * p.k);
    }
  }
}
function padArt(c: SkCanvas, o: Ob, used: boolean, pal: Pal) {
  const s = streetAt(o.z);
  const x = o.lane * LW;
  cast(c, s, o.z, o.z + o.len, x - 0.85, x + 0.85, 0.5);
  box(c, s, o.z, o.z + o.len, x - 0.85, x + 0.85, 0, used ? 0.08 : 0.28, '#D8344E', '#FF6A7E');
  const p = 0.5 + 0.5 * Math.sin(clock * 8);
  polys(c, s, [0.2, 0.6].map((e) => [o.z + e, x - 0.5, 0.3, o.z + e + 0.35, x, 0.3, o.z + e, x + 0.5, 0.3, o.z + e + 0.18, x, 0.3]), '#FFFFFF', 0.6 + 0.4 * p);
  if (!used) face(c, s, [o.z + 0.5, x - 0.4, 0.3, o.z + 0.5, x + 0.4, 0.3, o.z + 0.5, x + 0.9, 3, o.z + 0.5, x - 0.9, 3], pal.glow + '00', pal.glow + 'FF', 0.45 + 0.2 * p);
}

function rampArt(c: SkCanvas, o: Ob, pal: Pal) {
  const s = streetAt(o.z), z = o.z, x = o.lane * LW;
  look(s, z, x);
  if (P.d > VIEW + 10) return;
  const d = Math.max(0, P.d), under = darker(pal.wagon, 0.5);
  cast(c, s, z - RAMP, z, x - 0.95, x + 0.95, 1.2);
  poly(c, s, [z, x - 0.95, 0, z, x - 0.95, ROOF, z - RAMP, x - 0.95, 0], under);
  poly(c, s, [z, x + 0.95, 0, z, x + 0.95, ROOF, z - RAMP, x + 0.95, 0], under);
  face(c, s, [z - RAMP, x - 0.95, 0, z, x - 0.95, ROOF, z, x + 0.95, ROOF, z - RAMP, x + 0.95, 0], hazy('#FBF0CC', d), hazy('#B79C66', d));
  const arrows: number[][] = [];
  for (let q = 0; q < 3; q++) {
    const a = 0.5 + q * 0.85, ya = (ROOF * a) / RAMP, yb = (ROOF * (a + 0.4)) / RAMP;
    arrows.push([z - RAMP + a, x - 0.55, ya + 0.02, z - RAMP + a + 0.4, x, yb + 0.02, z - RAMP + a, x + 0.55, ya + 0.02, z - RAMP + a + 0.18, x, (ya + yb) / 2 + 0.02]);
  }
  polys(c, s, arrows, '#E8780E');
}
function wagonSlice(c: SkCanvas, o: Ob, z0: number, z1: number, pal: Pal) {
  const s = streetAt(o.z), x = o.lane * LW;
  look(s, z0, x);
  const d = P.d;
  if (d < -5 || d > VIEW + 10) return;
  const first = z0 === o.z;
  if (d < 45) cast(c, s, z0, z1 - 0.3, x - 0.95, x + 0.95, ROOF);
  box(c, s, z0, z1, x - 0.95, x + 0.95, 0.2, ROOF, pal.wagon, lighter(pal.wagon, 0.42), !first);
  if (d < 45) {
    // ribs show how fast you run along the roof; the bright rails show where it ends
    polys(c, s, [flat(z0 + 1.8, z0 + 2, x - 0.95, x + 0.95, ROOF + 0.01), flat(z0 + 3.8, Math.min(z1, z0 + 4), x - 0.95, x + 0.95, ROOF + 0.01)], '#0A0818', 0.26);
    polys(c, s, [flat(z0, z1, x - 0.95, x - 0.86, ROOF + 0.02), flat(z0, z1, x + 0.86, x + 0.95, ROOF + 0.02)], '#FFFFFF', 0.4);
    // windows along the side you can see
    const side = (cam.X - s.X) * s.fy - (cam.Y - s.Y) * s.fx < x ? x - 0.96 : x + 0.96;
    polys(c, s, [[z0 + 0.4, side, 1.1, z0 + 1.7, side, 1.1, z0 + 1.7, side, 1.6, z0 + 0.4, side, 1.6], [z0 + 2.2, side, 1.1, z0 + 3.5, side, 1.1, z0 + 3.5, side, 1.6, z0 + 2.2, side, 1.6]], pal.night ? '#FFE3A0' : '#CFEFFF', 0.7);
  }
  if (!first || o.ramp || d > 42) return;
  const z = z0;
  panel(c, s, z - 0.01, x - 0.76, x + 0.76, 0.99, 1.66, darker(pal.wagon, 0.6));
  face(c, s, [z - 0.02, x - 0.7, 1.05, z - 0.02, x + 0.7, 1.05, z - 0.02, x + 0.7, 1.6, z - 0.02, x - 0.7, 1.6], '#F2FBFF', '#5C9CC8');
  poly(c, s, [z - 0.03, x - 0.45, 1.05, z - 0.03, x - 0.2, 1.05, z - 0.03, x + 0.1, 1.6, z - 0.03, x - 0.15, 1.6], '#FFFFFF', 0.5);
  panels(c, s, z - 0.03, [[x - 0.04, x + 0.04, 1.05, 1.6], [x - 0.95, x + 0.95, 0.2, 0.36], [x - 0.82, x - 0.48, 0.42, 0.74], [x + 0.48, x + 0.82, 0.42, 0.74]], '#1C1D28');
  for (const e of [-0.65, 0.65]) {
    const p = spot(z - 0.05, x + e, 0.58, s);
    if (!p) continue;
    glow(c, p.x, p.y, p.k * 0.55, '#FFE48A', 0.75);
    c.drawCircle(p.x, p.y, p.k * 0.13, fill('#FFFDF0'));
  }
}

/** A stone or a clump of leaves standing on a street. */
function blob(c: SkCanvas, st: Street, z: number, x: number, y: number, rad: number, hex: string, path = rock(0), a = 1) {
  const p = spot(z, x, y, st);
  if (p) unit(c, p.x, p.y, rad * p.k, rad * p.k, () => c.drawPath(path, ballPaint(hazy(hex, p.d), a)));
}

function obstacle(c: SkCanvas, r: Run, i: number, o: Ob, pal: Pal) {
  const z = r.cz[i];
  const s = streetAt(z);
  const x = r.cx[i] * LW;
  look(s, z, x);
  if (P.d < -o.len - 1 || P.d > VIEW + 10) return;
  const d = Math.max(0, P.d);
  const near = d < (simple ? 24 : 42); // small details only when they can be seen
  if (o.k === 'low') {
    cast(c, s, z + 0.1, z + 0.6, x - 0.95, x + 0.95, 0.8);
    if (pal.place === 1 || pal.place === 7) {
      // a striped barrier with a warning lamp
      box(c, s, z + 0.1, z + 0.4, x - 0.85, x - 0.7, 0, 0.8, '#5A5F6B');
      box(c, s, z + 0.1, z + 0.4, x + 0.7, x + 0.85, 0, 0.8, '#5A5F6B');
      box(c, s, z, z + 0.3, x - 0.95, x + 0.95, 0.35, 0.8, '#FFFFFF');
      if (near) {
        polys(c, s, [0, 1, 2, 3].map((q) => { const e = x - 0.93 + q * 0.48; return [z - 0.01, e, 0.36, z - 0.01, e + 0.22, 0.36, z - 0.01, e + 0.36, 0.79, z - 0.01, e + 0.14, 0.79]; }), '#D92B30');
        const p = spot(z + 0.1, x, 0.92, s);
        if (p) {
          if (Math.sin(clock * 9 + i) > 0) glow(c, p.x, p.y, p.k * 0.6, '#FF9A2A', 0.8);
          ball(c, p.x, p.y, p.k * 0.12, '#FFA62A');
        }
      }
    } else {
      // a fallen log, or a fallen stone column
      const stone = pal.place === 3 || pal.place === 5 || pal.place === 6;
      const a = spot(z + 0.2, x - 0.64, 0.36, s), b = spot(z + 0.2, x + 0.64, 0.36, s);
      if (!a || !b) return;
      const hex = hazy(stone ? pal.stone : pal.wood, d), rad = 0.38 * a.k;
      tube(c, a.x, a.y, b.x, b.y, rad, rad, hex);
      if (near) {
        const lines: Rect4[] = stone ? [[x - 0.75, x + 0.75, 0.5, 0.53], [x - 0.8, x + 0.8, 0.34, 0.37], [x - 0.75, x + 0.75, 0.18, 0.21]] : [[x - 0.7, x - 0.1, 0.52, 0.55], [x + 0.05, x + 0.75, 0.42, 0.45], [x - 0.8, x + 0.2, 0.28, 0.31], [x + 0.3, x + 0.8, 0.17, 0.2]];
        panels(c, s, z - 0.15, lines, darker(hex, 0.7), 0.6);
        // the sawn end with its rings
        const e = x > 0 ? a : b, q = x > 0 ? -1 : 1;
        unit(c, e.x + q * rad * 0.62, e.y, rad * 0.42, rad * 0.9, () => {
          c.drawCircle(0, 0, 1, ballPaint(lighter(hex, 0.4)));
          c.drawCircle(0, 0, 0.55, stroke(darker(hex, 0.3), 0.12));
        });
        if (!stone) {
          blob(c, s, z, x - 0.35, 0.68, 0.24, pal.plant, leaves(1));
          blob(c, s, z, x + 0.42, 0.66, 0.2, pal.plant, leaves(2));
        }
      }
    }
  } else if (o.k === 'beam') {
    cast(c, s, z + 0.1, z + 0.5, x - 0.98, x + 0.98, 2.2, 0.24);
    box(c, s, z + 0.1, z + 0.5, x - 0.98, x - 0.78, 0, 2.3, pal.stone2);
    box(c, s, z + 0.1, z + 0.5, x + 0.78, x + 0.98, 0, 2.3, pal.stone2);
    box(c, s, z, z + 0.6, x - 1, x + 1, 1.12, 2.1, pal.stone);
    if (near) {
      seams(c, s, z - 0.01, x - 1, x + 1, 1.25, 2.1, 2, 3);
      // a glowing arrow says: go under
      const p = spot(z, x, 1.6, s);
      if (p) glow(c, p.x, p.y, p.k * 0.75, '#FFB52A', 0.55 + 0.15 * Math.sin(clock * 6));
      polys(c, s, [[z - 0.02, x - 0.95, 1.13, z - 0.02, x + 0.95, 1.13, z - 0.02, x + 0.95, 1.25, z - 0.02, x - 0.95, 1.25], [z - 0.02, x - 0.35, 1.85, z - 0.02, x + 0.35, 1.85, z - 0.02, x, 1.4]], '#FFD35A');
    }
  } else if (o.k === 'wall') {
    const t = i % 3;
    cast(c, s, z, z + 1, x - 0.95, x + 0.95, 2.4);
    if (pal.place === 1) {
      // crates made of planks
      box(c, s, z, z + 1, x - 0.95, x + 0.95, 0, 1.3, pal.wood);
      box(c, s, z + 0.1, z + 0.9, x - 0.7, x + 0.6, 1.3, 2.4, pal.wood);
      if (near) {
        panels(c, s, z - 0.01, [[x - 0.95, x + 0.95, 0.42, 0.45], [x - 0.95, x + 0.95, 0.86, 0.89]], '#1E1206', 0.7);
        panels(c, s, z - 0.02, [[x - 0.95, x - 0.75, 0, 1.3], [x + 0.75, x + 0.95, 0, 1.3], [x - 0.75, x + 0.75, 1.12, 1.3], [x - 0.75, x + 0.75, 0, 0.18]], lighter(pal.wood, 0.25));
        polys(c, s, [[z - 0.02, x - 0.75, 0.18, z - 0.02, x - 0.5, 0.18, z - 0.02, x + 0.75, 1.12, z - 0.02, x + 0.5, 1.12]], darker(pal.wood, 0.25));
        panels(c, s, z + 0.08, [[x - 0.7, x - 0.55, 1.3, 2.4], [x + 0.45, x + 0.6, 1.3, 2.4], [x - 0.55, x + 0.45, 2.25, 2.4]], lighter(pal.wood, 0.25));
      }
    } else {
      // a carved guardian stone with glowing eyes
      const top = t === 1 ? 2.2 : 2.6, f = z + 0.04;
      box(c, s, z, z + 1, x - 0.95, x + 0.95, 0, 0.4, pal.stone2);
      box(c, s, z + 0.05, z + 0.95, x - 0.82, x + 0.82, 0.4, top, pal.stone);
      if (near) {
        const dark = darker(pal.stone2, 0.75);
        // brow, nose and cheeks catch the light; eyes and mouth are cut into the stone
        panels(c, s, f, [[x - 0.6, x - 0.14, 1.48, 1.88], [x + 0.14, x + 0.6, 1.48, 1.88], [x - 0.52, x + 0.52, 0.72, 1.12]], dark);
        face(c, s, [f - 0.01, x - 0.72, 1.88, f - 0.01, x + 0.72, 1.88, f - 0.01, x + 0.62, 2.08, f - 0.01, x - 0.62, 2.08], lighter(pal.stone, 0.45), pal.stone);
        face(c, s, [f - 0.01, x - 0.16, 1.2, f - 0.01, x + 0.16, 1.2, f - 0.01, x + 0.09, 1.88, f - 0.01, x - 0.09, 1.88], lighter(pal.stone, 0.4), darker(pal.stone, 0.25));
        panels(c, s, f - 0.02, t === 0 ? [[x - 0.4, x - 0.2, 0.92, 1.12], [x + 0.2, x + 0.4, 0.92, 1.12], [x - 0.1, x + 0.1, 0.72, 0.9]] : [-1, 0, 1].map((q): Rect4 => [x + q * 0.32 - 0.12, x + q * 0.32 + 0.12, 0.76, 1.08]), lighter(pal.stone, 0.3));
        for (const e of [-0.37, 0.37]) {
          const p = spot(f - 0.02, x + e, 1.68, s);
          if (!p) continue;
          glow(c, p.x, p.y, p.k * 0.42, pal.glow, 0.7 + 0.2 * Math.sin(clock * 4 + i));
          c.drawCircle(p.x, p.y, p.k * 0.09, fill('#FFFFFF'));
        }
        if (pal.place === 0) for (const e of [-0.55, 0.15]) blob(c, s, z, x + e, top + 0.02, 0.32, pal.plant, leaves(i + (e > 0 ? 1 : 0)));
        else if (pal.place === 3) blob(c, s, z, x - 0.2, top + 0.02, 0.5, '#F2F9FF', leaves(i));
      }
    }
  } else if (o.k === 'roller') {
    shadow(c, z, x, 1.05, 0.6);
    const p = spot(z, x, 0.85, s);
    if (!p) return;
    const rad = 0.87 * p.k;
    ball(c, p.x, p.y, rad, hazy(pal.stone, p.d));
    // cracks and pits roll down the front of the stone
    if (near)
      for (let q = 0; q < 5; q++) {
        const a = ((clock * 7 + q * 0.64) % 3.2) - 1.6;
        const yy = Math.sin(a) * rad * 0.85, sq = Math.cos(a), xx = p.x + (hash(q * 7) - 0.5) * rad * 1.1 * sq;
        if (sq < 0.15) continue;
        if (q % 2) c.drawLine(xx - sq * rad * 0.4, p.y + yy, xx + sq * rad * 0.35, p.y + yy + rad * 0.1, stroke('#120E1C', rad * 0.06, 0.6));
        else c.drawOval(rect(xx - rad * 0.16, p.y + yy - rad * 0.12 * sq, rad * 0.32, rad * 0.24 * sq), fill('#120E1C', 0.36));
      }
  } else if (o.k === 'slider') {
    shadow(c, z + 0.4, x, 1.1, 0.6);
    box(c, s, z, z + 1, x - 0.85, x + 0.85, 0.15, 2.1, '#C22E50');
    if (near) {
      for (let q = 0; q < 3; q++) face(c, s, [z - 0.01, x - 0.85, 0.4 + q * 0.6, z - 0.01, x + 0.85, 0.4 + q * 0.6, z - 0.01, x + 0.85, 0.62 + q * 0.6, z - 0.01, x - 0.85, 0.62 + q * 0.6], '#FFE07A', '#C98A1A');
      const dir = o.lane > o.from! ? 1 : -1;
      polys(c, s, [-0.35, 0.15].map((e) => [z - 0.02, x + (e - 0.05) * 1.2, 0.75, z - 0.02, x + (e - 0.05) * 1.2 + dir * 0.45, 1.15, z - 0.02, x + (e - 0.05) * 1.2, 1.55]), '#FFFFFF');
    }
  } else if (o.k === 'drop') {
    const t = r.on[i] < 0 ? 0 : Math.min(1, r.on[i] / 0.75);
    const y = 14 * (1 - t * t);
    // the target on the ground comes first, then the growing shadow, then the stone
    const p = spot(z + 0.5, x, 0.02, s);
    if (p && t < 1) {
      c.drawOval(rect(p.x - p.k, p.y - p.k * 0.3, p.k * 2, p.k * 0.6), fill('#FF2A2A', 0.3 + 0.25 * Math.sin(clock * 16)));
      c.drawOval(rect(p.x - p.k, p.y - p.k * 0.3, p.k * 2, p.k * 0.6), stroke('#FFFFFF', p.k * 0.08, 0.9));
    }
    if (r.on[i] >= 0) {
      shadow(c, z + 0.4, x, 0.5 + 0.7 * t, 0.7 * t);
      box(c, s, z, z + 1, x - 0.85, x + 0.85, y, y + 1.9, pal.stone2);
      if (near && y < 5) seams(c, s, z - 0.01, x - 0.85, x + 0.85, y, y + 1.9, 3, 2);
    }
  } else if (o.k === 'turn') {
    // the street ends at a wall; big arrows show which way to go
    const zz = o.z + LW * 1.5 + 0.6;
    const dir = o.dir === 'R' ? 1 : -1;
    const st = streetAt(o.z - 0.01);
    box(c, st, zz, zz + 1, -4.2, 4.2, 0, 3.4, pal.stone);
    if (near) {
      seams(c, st, zz - 0.01, -4.2, 4.2, 0.35, 3.4, 4, 7);
      panel(c, st, zz - 0.02, -4.2, 4.2, 0, 0.35, darker(pal.stone2, 0.3));
      for (const e of [-3.7, 3.7]) {
        const p = spot(zz - 0.2, e, 2, st);
        if (!p) continue;
        tube(c, p.x, p.y + p.k * 0.5, p.x, p.y, p.k * 0.05, p.k * 0.09, '#6B4526');
        flame(c, p.x, p.y, p.k * 0.6, e);
      }
    }
    const hot = cornerAhead(r) >= 0;
    const blink = hot ? 0.6 + 0.4 * Math.sin(clock * 18) : 0.95;
    const arrows = [-1, 0, 1].map((q) => { const x0 = q * 2.1 - dir * 0.5; return [zz - 0.04, x0, 0.8, zz - 0.04, x0 + dir * 0.45, 0.8, zz - 0.04, x0 + dir * 1.25, 1.7, zz - 0.04, x0 + dir * 0.45, 2.6, zz - 0.04, x0, 2.6, zz - 0.04, x0 + dir * 0.8, 1.7]; });
    if (near) polys(c, st, arrows.map((p) => p.map((n, j) => (j % 3 === 1 ? n + 0.08 : j % 3 === 2 ? n - 0.09 : n))), '#0A0818', 0.5);
    polys(c, st, arrows, hot ? '#FFE45C' : '#F9962A', blink);
    // the side that stays closed has a wall as well
    box(c, st, o.z - 2.6, o.z + 3.2, dir > 0 ? -4.4 : 3.6, dir > 0 ? -3.6 : 4.4, 0, 2.4, pal.stone2);
  }
}

function scenery(c: SkCanvas, z: number, side: number, i: number, pal: Pal, lowFx: boolean) {
  const s = streetAt(z);
  const q = hash(i * 3.7);
  const x = side * (4.9 + q * 3.2);
  look(s, z, x);
  const d = P.d;
  if (d < -2 || d > VIEW + 8) return;
  const kind = Math.floor(hash(i * 9.1) * 3);
  const near = d < 34 && !lowFx;
  if (pal.place !== 5 && d > 1 && d < (simple ? 25 : 60)) shadow(c, z, x + 0.5, 1.7, 0.45 * (1 - fogOf(d)), 0);
  const puff = (dx: number, y: number, rad: number, color: string) => {
    const p = spot(z, x + dx, y, s);
    if (p) ball(c, p.x, p.y, rad * p.k, hazy(color, d));
  };
  const pole = (dx: number, y0: number, dx1: number, y1: number, r0: number, r1: number, color: string) => {
    const a = spot(z, x + dx, y0, s), b = spot(z, x + dx1, y1, s);
    if (a && b) tube(c, a.x, a.y, b.x, b.y, r0 * a.k, r1 * a.k, hazy(color, d));
  };
  const spike = (dx: number, wd: number, ht: number, color: string, y0 = 0) => {
    const h = hazy(color, d);
    face(c, s, [z, x + dx - wd, y0, z, x + dx, y0 + ht, z, x + dx + wd * 0.18, y0], lighter(h, 0.4), h);
    face(c, s, [z, x + dx + wd, y0, z, x + dx, y0 + ht, z, x + dx + wd * 0.15, y0], darker(h, 0.24), darker(h, 0.5));
  };
  const dark = darker(pal.plant, 0.34);
  const tree = (ht: number) => {
    pole(0, 0, 0.1, ht, 0.26, 0.15, '#7A5230');
    blob(c, s, z, x - 0.85, ht + 0.6, 1.2, dark, leaves(i));
    blob(c, s, z, x + 0.85, ht + 0.4, 1.25, dark, leaves(i + 1));
    blob(c, s, z, x - 0.05, ht + 1.35, 1.5, pal.plant, leaves(i + 2));
    const p = near ? spot(z, x - 0.05, ht + 1.2, s) : null;
    if (p) {
      glow(c, p.x - 0.5 * p.k, p.y - 0.6 * p.k, 1.1 * p.k, lighter(pal.plant, 0.55), 0.55);
      unit(c, p.x, p.y, 1.5 * p.k, 1.35 * p.k, () => c.drawPath(speckles(), fill(lighter(pal.plant, 0.45), 0.4)));
      unit(c, p.x + 0.1 * p.k, p.y + 0.45 * p.k, 1.75 * p.k, 1.25 * p.k, () => c.drawPath(speckles(), fill(darker(pal.plant, 0.6), 0.35)));
    }
  };
  if (pal.place === 0) {
    if (kind < 2) tree(2.6 + q * 2);
    else {
      // a broken pillar in the grass
      const ht = 1.8 + q * 2.4;
      pole(0, 0.3, 0, ht, 0.55, 0.52, pal.stone);
      box(c, s, z - 0.5, z + 0.5, x - 0.75, x + 0.75, 0, 0.35, pal.stone2);
      if (near) panels(c, s, z - 0.5, [-0.28, 0, 0.28].map((e): Rect4 => [x + e - 0.03, x + e + 0.03, 0.4, ht - 0.1]), '#0C0A18', 0.35);
      blob(c, s, z, x - 0.1, ht + 0.25, 0.55, pal.plant, leaves(i));
    }
  } else if (pal.place === 1) {
    if (kind === 0) {
      pole(0, 0, 0, 5.3, 0.13, 0.08, '#6A707E');
      pole(0, 5.2, -side * 1.5, 5.25, 0.07, 0.07, '#6A707E');
      const p = spot(z, x - side * 1.5, 5, s);
      if (p) glow(c, p.x, p.y, p.k * 1.2, '#FFE48A', 0.8);
      puff(-side * 1.5, 5, 0.2, '#FFF6D0');
    } else {
      // a steel container with ribs
      const x0 = x - 1 + side * 0.6, x1 = x0 + 2, ht = kind === 1 ? 2.2 : 4.4, hex = ['#D8653A', '#3A8C6E', '#C9A23A', '#4A6FB5'][i & 3];
      box(c, s, z, z + 4.6, x0, x1, 0, ht, hex);
      if (d < 40) {
        panels(c, s, z - 0.01, [0.3, 0.6, 0.9, 1.2, 1.5, 1.8].map((e): Rect4 => [x0 + e - 0.05, x0 + e + 0.05, 0.12, ht - 0.12]), '#0C0A18', 0.28);
        const e = side > 0 ? x0 - 0.01 : x1 + 0.01;
        polys(c, s, [0.6, 1.4, 2.2, 3, 3.8].map((a) => [z + a, e, 0.12, z + a + 0.16, e, 0.12, z + a + 0.16, e, ht - 0.12, z + a, e, ht - 0.12]), '#0C0A18', 0.25);
        if (ht > 3) panel(c, s, z - 0.02, x0, x1, 2.15, 2.25, '#0C0A18', 0.6);
      }
    }
  } else if (pal.place === 2) {
    if (kind === 0) spike(side * 1.5, 2.6, 3 + q * 2, pal.stone);
    else if (kind === 1) {
      const ht = 3.6 + q;
      box(c, s, z, z + 0.9, x - 0.45, x + 0.45, 0, ht, pal.stone);
      spike(0, 0.45, 0.7, lighter(pal.stone, 0.3), ht);
      if (near) panels(c, s, z - 0.01, [[x - 0.15, x + 0.15, 1.2, 1.9], [x - 0.25, x + 0.05, 0.6, 0.75], [x - 0.05, x + 0.25, 0.9, 1.02], [x - 0.2, x + 0.2, 3, 3.1]], '#5A3A1A', 0.7);
      panel(c, s, z - 0.01, x - 0.25, x + 0.25, 2.2, 2.6, pal.glow, 0.85);
    } else {
      pole(-0.62, 1.05, -0.62, 1.75, 0.16, 0.15, pal.plant);
      pole(-0.62, 1.05, 0, 1, 0.16, 0.16, pal.plant);
      pole(0.6, 1.4, 0.6, 2, 0.15, 0.14, pal.plant);
      pole(0.6, 1.4, 0, 1.35, 0.15, 0.15, pal.plant);
      pole(0, 0.05, 0, 2.4, 0.28, 0.25, pal.plant);
    }
  } else if (pal.place === 3) {
    if (kind === 0) {
      spike(0, 0.9, 3.4 + q * 2, pal.stone);
      spike(0.9, 0.5, 1.8, '#C9ECFF');
    } else if (kind === 1) {
      // a fir tree with snow on every branch
      pole(0, 0, 0, 0.9, 0.18, 0.16, '#6B4B3A');
      for (let a = 0; a < 3; a++) {
        const y = 0.7 + a * (0.9 + q * 0.2), wd = 1.4 - a * 0.35;
        spike(0, wd, 1.7, pal.plant, y);
        spike(-wd * 0.08, wd * 0.5, 0.86, '#F6FBFF', y + 0.86);
      }
    } else {
      pole(0, 0, 0, 3.4, 0.5, 0.46, pal.stone);
      puff(0, 3.65, 0.6, '#EAF7FF');
    }
  } else if (pal.place === 4) {
    if (kind === 0) {
      spike(0, 1.6, 3 + q * 2.5, pal.stone2);
      if (d < 50) polys(c, s, [[z - 0.01, x - 0.5, 0, z - 0.01, x - 0.3, 0, z - 0.01, x - 0.12, 1.1, z - 0.01, x - 0.02, 1.9, z - 0.01, x - 0.22, 1.05]], '#FFA02A', 0.7 + 0.25 * Math.sin(clock * 3 + i));
    } else if (kind === 1) {
      box(c, s, z, z + 0.8, x - 0.4, x + 0.4, 0, 1.4, pal.stone);
      const p = spot(z, x, 1.4, s);
      if (p) flame(c, p.x, p.y, p.k * 1.1, i);
    } else {
      box(c, s, z, z + 1.4, x - 0.7, x + 0.7, 0, 4 + q, pal.stone2);
      if (near) seams(c, s, z - 0.01, x - 0.7, x + 0.7, 0, 4 + q, 6, 2);
      face(c, s, [z - 0.02, x - 0.35, 1, z - 0.02, x + 0.35, 1, z - 0.02, x + 0.35, 2.2, z - 0.02, x - 0.35, 2.2], '#FF6A1A', '#FFE08A');
    }
  } else if (pal.place === 5) {
    // a small island floating in the sky
    const y = 0.4 + Math.sin(clock + i) * 0.25 + q * 1.5, e = side * 1.4;
    blob(c, s, z, x + e, y - 0.45, 1.1, '#A98B6A', rock(i));
    blob(c, s, z, x + e - 0.8, y, 0.7, dark, leaves(i));
    blob(c, s, z, x + e + 0.8, y, 0.7, dark, leaves(i + 1));
    blob(c, s, z, x + e, y + 0.3, 0.95, pal.plant, leaves(i + 2));
    if (kind === 0) pole(0, 0, 0, 3.2, 0.24, 0.2, pal.stone);
  } else if (pal.place === 6) {
    if (kind === 0) {
      pole(0, 0, 0, 3.4 + q, 0.48, 0.42, pal.stone);
      box(c, s, z - 0.4, z + 0.5, x - 0.65, x + 0.65, 3.4 + q, 3.8 + q, pal.edge);
    } else if (kind === 1) {
      // branching coral
      const hex = i & 1 ? pal.plant : '#FFA04C';
      pole(0, 0, -0.1, 1.3, 0.2, 0.13, hex);
      pole(-0.05, 0.7, -0.75, 1.6, 0.14, 0.12, hex);
      pole(-0.05, 0.9, 0.6, 1.9, 0.14, 0.12, hex);
      pole(-0.1, 1.3, 0, 2.2, 0.13, 0.11, hex);
    } else for (let b = -1; b <= 1; b++) spike(b * 0.6 + Math.sin(clock * 1.5 + i + b) * 0.2, 0.25, 2.4 + q, '#2FB56A');
    puff(0.6, 2 + ((clock * 0.8 + q * 5) % 4), 0.12, '#E0FFFB');
  } else {
    const ht = 5 + q * 7;
    box(c, s, z, z + 3.4, x - 1.2 + side, x + 1.2 + side, 0, ht, pal.stone2);
    if (d < 55) {
      const cold: Rect4[] = [], warm: Rect4[] = [];
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) if (hash(i * 5 + a * 3 + b) < 0.7 && 1.5 + a * 1.1 < ht) ((a + b) % 2 ? cold : warm).push([x + side - 0.95 + b * 0.7, x + side - 0.5 + b * 0.7, 0.9 + a * 1.1, 1.5 + a * 1.1]);
      panels(c, s, z - 0.01, cold, pal.glow, 0.85);
      panels(c, s, z - 0.01, warm, '#FFD86B', 0.85);
    }
    if (kind === 0) {
      const p = spot(z - 0.02, x + side, ht - 0.8, s);
      if (p && near) glow(c, p.x, p.y, p.k * 1.7, pal.edge, 0.5);
      panel(c, s, z - 0.02, x + side - 1.1, x + side + 1.1, ht - 1.1, ht - 0.5, pal.edge);
    }
  }
}
/** Small things at the edge of the path: tufts of grass and stones. */
function litter(c: SkCanvas, z: number, side: number, i: number, pal: Pal) {
  const x = side * (3.75 + hash(i * 5.3) * 0.7), s = streetAt(z), p = spot(z, x, 0, s);
  if (!p) return;
  const k = p.k * (0.8 + hash(i) * 0.6);
  if (hash(i * 7.7) < 0.55 && (pal.place === 0 || pal.place === 5 || pal.place === 6 || pal.place === 2)) {
    const tuft = shape('tuft', () => [-0.5, 0, -0.75, -0.55, -0.3, -0.12, -0.3, -0.95, -0.02, -0.2, 0.18, -1.05, 0.22, -0.16, 0.7, -0.7, 0.5, 0], true);
    const h = hazy(pal.plant, p.d);
    unit(c, p.x, p.y, k * 0.5, k * 0.5, () => c.drawPath(tuft, pillarPaint(h)));
  } else blob(c, s, z, x, 0.1, 0.12 + hash(i * 2.3) * 0.16, pal.stone, rock(i));
}

function pickArt(c: SkCanvas, r: Run, p: Pick, i: number) {
  let { x, y, z } = p;
  if (r.magnet > 0 && !p.p && z - r.z < 7) {
    // drawn towards the hero while the magnet works
    const t = ease(1 - (z - r.z) / 7);
    x += (r.x - x) * t;
    y += (r.y + 0.9 - y) * t;
  }
  const s = spot(z, x, y);
  if (!s) return;
  if (!p.p) {
    const spin = Math.cos(clock * 4 + i * 0.5);
    const rad = 0.31 * s.k, ww = Math.max(rad * 0.16, rad * Math.abs(spin));
    if (s.d >= 30) return void unit(c, s.x, s.y, ww, rad, () => c.drawCircle(0, 0, 1, ballPaint('#FFC02E')));
    // a thick gold coin: its edge shows behind it while it turns
    const edge = rad * 0.2 * (1 - Math.abs(spin)) * (spin > 0 ? 1 : -1);
    unit(c, s.x + edge, s.y, ww, rad, () => c.drawCircle(0, 0, 1, fill('#8F5400')));
    unit(c, s.x, s.y, ww, rad, () => {
      c.drawCircle(0, 0, 1, ballPaint('#F9B21E'));
      c.drawCircle(0, 0, 0.66, stroke('#FFF0A8', 0.13, 0.9));
    });
    return;
  }
  const bob = Math.sin(clock * 4) * 0.12 * s.k;
  const rad = 0.52 * s.k, cy = s.y + bob - 0.2 * s.k;
  const tint = p.p === 'magnet' ? '#FF5A5F' : p.p === 'shield' ? '#4FC3FF' : p.p === 'wings' ? '#FFFFFF' : p.p === 'heart' ? '#FF4F7B' : '#7CF2FF';
  // a glass ball with the power inside
  glow(c, s.x, cy, rad * (2.1 + 0.2 * Math.sin(clock * 6)), tint, 0.65);
  ball(c, s.x, cy, rad, '#14505A', rad, 0.92);
  if (p.p === 'magnet') magnetArt(c, s.x, cy, rad * 0.55);
  else if (p.p === 'shield') shieldArt(c, s.x, cy, rad * 0.6);
  else if (p.p === 'wings') wingsArt(c, s.x, cy, rad * 0.7, 0.2);
  else if (p.p === 'heart') unit(c, s.x, cy + rad * 0.05, rad * 0.55, rad * 0.55, () => c.drawPath(shape('heart', () => [0, 0.95, -0.55, 0.5, -0.95, -0.05, -0.85, -0.6, -0.42, -0.78, 0, -0.42, 0.42, -0.78, 0.85, -0.6, 0.95, -0.05, 0.55, 0.5]), ballPaint(tint)));
  else {
    glow(c, s.x, cy, rad * 0.95, '#C8FBFF', 0.9);
    ball(c, s.x, cy, rad * 0.5, '#7CF2FF');
  }
  c.drawCircle(s.x, cy, rad, stroke(tint, rad * 0.1, 0.9));
  c.drawOval(rect(s.x - rad * 0.62, cy - rad * 0.8, rad * 0.7, rad * 0.34), fill('#FFFFFF', 0.5));
}
function magnetArt(c: SkCanvas, x: number, y: number, s: number) {
  tube(c, x - s * 0.62, y + s * 0.5, x + s * 0.62, y + s * 0.5, s * 0.3, s * 0.3, '#FF5A5F');
  for (const d of [-1, 1]) {
    tube(c, x + d * s * 0.68, y - s * 0.5, x + d * s * 0.68, y + s * 0.4, s * 0.27, s * 0.27, '#FF5A5F');
    tube(c, x + d * s * 0.68, y - s * 0.85, x + d * s * 0.68, y - s * 0.6, s * 0.27, s * 0.27, '#F4F6FA');
  }
}
function shieldArt(c: SkCanvas, x: number, y: number, s: number) {
  unit(c, x, y, s, s, () => c.drawPath(shape('shield', () => [-0.8, -0.7, 0, -1, 0.8, -0.7, 0.65, 0.4, 0, 1, -0.65, 0.4], true), ballPaint('#4FC3FF')));
  c.drawLine(x, y - s * 0.6, x, y + s * 0.5, stroke('#FFFFFF', s * 0.18));
  c.drawLine(x - s * 0.4, y - s * 0.15, x + s * 0.4, y - s * 0.15, stroke('#FFFFFF', s * 0.18));
}
function wingsArt(c: SkCanvas, x: number, y: number, s: number, flap: number) {
  for (const d of [-1, 1])
    for (let q = 3; q >= 0; q--) {
      const a = -0.8 + q * 0.36 + flap, len = 1.35 - q * 0.2;
      tube(c, x + d * s * 0.12, y, x + d * s * len * Math.cos(a), y + s * len * Math.sin(a), s * 0.17, s * 0.09, q % 2 ? '#D3E9FA' : '#FFFFFF');
    }
}

function gate(c: SkCanvas, z: number, pal: Pal) {
  const s = streetAt(z);
  const m = spot(z + 0.6, 0, 2.2, s);
  if (m) glow(c, m.x, m.y, m.k * 6.5, '#FFF0A8', 0.75 + 0.1 * Math.sin(clock * 4));
  box(c, s, z, z + 1, -3.7, -2.9, 0, 5.2, '#E0A92E');
  box(c, s, z, z + 1, 2.9, 3.7, 0, 5.2, '#E0A92E');
  // light pours out of the open gate
  face(c, s, [z + 0.6, -2.9, 0, z + 0.6, 2.9, 0, z + 0.6, 2.9, 4.4, z + 0.6, -2.9, 4.4], '#FFFFFF', '#FFE48A', 0.55 + 0.1 * Math.sin(clock * 4));
  box(c, s, z - 0.1, z + 1.1, -4, 4, 4.4, 5.6, '#F6BE36');
  if (m && m.d < 45)
    for (let q = -2; q <= 2; q++) {
      const p = spot(z - 0.12, q * 1.3, 5, s);
      if (p) ball(c, p.x, p.y, p.k * 0.34, q % 2 ? pal.glow : '#FFFFFF');
    }
}
function flag(c: SkCanvas, z: number) {
  const s = streetAt(z);
  poly(c, s, flat(z, z + 0.5, -3, 3, 0.02), '#FFE45C', 0.8);
  box(c, s, z, z + 0.15, 3.3, 3.45, 0, 3.4, '#FFFFFF');
  face(c, s, [z, 3.3, 3.4, z, 1.9 + 0.1 * Math.sin(clock * 6), 3, z, 3.3, 2.5], '#FF7A7E', '#B8262C');
}
function bit(c: SkCanvas, b: Bit) {
  const s = spot(b.z, b.x, b.y);
  if (s) glow(c, s.x, s.y, b.r * 1.5 * s.k * (0.8 + (b.t / b.life) * 0.7), b.color, 0.85 * (1 - b.t / b.life));
}

/** The stone giant runs ahead of the hero, facing them, and throws boulders. Four looks, one after another. */
function giant(c: SkCanvas, r: Run) {
  const kind = Math.floor(r.lv.n / 10) % 4;
  const z = r.z + 26 + r.orbs * 0.4;
  const s = spot(z, Math.sin(clock * 0.9) * 1.1, 0);
  if (!s) return;
  const k = s.k * 1.15, step = Math.sin(clock * 8);
  const y = s.y - Math.abs(step) * 0.25 * k;
  const x = s.x + bossHit * Math.sin(clock * 60) * 0.25 * k;
  const white = (h: string) => mix(h, '#FFFFFF', bossHit * 0.75);
  const body = white(['#8C8F98', '#C4703A', '#5F9ED0', '#7C5AB8'][kind]);
  const dark = white(darker(['#8C8F98', '#C4703A', '#5F9ED0', '#7C5AB8'][kind], 0.25));
  const eye = ['#5CF2D0', '#FFE45C', '#FFFFFF', '#FF5AD8'][kind];
  const stone = (dx: number, dy: number, rx: number, ry: number, hex: string, i = 0) => unit(c, x + dx * k, y - dy * k, rx * k, ry * k, () => c.drawPath(rock(i), ballPaint(hex)));
  const limb = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, hex: string) => tube(c, x + x0 * k, y - y0 * k, x + x1 * k, y - y1 * k, r0 * k, r1 * k, hex);
  glow(c, s.x + 0.6 * k, s.y, 3.6 * k, '#0A0818', 0.75, 0.75 * k);
  // dust flies up where a foot comes down
  for (const d of [-1, 1]) if (d * step > 0.2) glow(c, s.x + d * 1.1 * k, s.y - 0.1 * k, (0.7 + d * step * 0.8) * k, '#E9DCC0', 0.6 * (1 - d * step) + 0.1, 0.5 * k);
  // heavy legs: a thigh, a shin and a flat foot, each one its own stone
  for (const d of [-1, 1]) {
    const up = 0.3 * d * -step;
    limb(d * 0.85, 1.75, d * 1, 0.8 - up * 0.4, 0.55, 0.5, dark);
    stone(d * 1.02, 0.42 - up, 0.68, 0.46, dark, d + 1);
  }
  // arms: one is raised, ready to throw
  const lift = 1.6 * Math.max(0, Math.sin(clock * 3)), swing = 1.2 * Math.max(0, -Math.sin(clock * 3));
  limb(-1.95, 4.1, -2.75, 3.6 + lift * 0.5, 0.52, 0.45, dark);
  limb(-2.75, 3.6 + lift * 0.5, -3, 4.6 + lift, 0.45, 0.42, body);
  stone(-3.02, 4.95 + lift, 0.62, 0.6, body, 1);
  limb(1.95, 4.1, 2.7, 3.3, 0.52, 0.45, dark);
  limb(2.7, 3.3, 3, 2.5 + swing, 0.45, 0.42, body);
  stone(3.05, 2.2 + swing, 0.62, 0.6, body, 2);
  // a chest like a cliff, on a smaller belly
  stone(0, 1.95, 1.35, 0.85, dark, 3);
  const chest = shape('chest', () => [-0.98, -0.5, -0.78, -0.92, -0.2, -1, 0.35, -0.95, 0.85, -0.88, 1, -0.4, 0.86, 0.2, 0.55, 0.86, 0.05, 1, -0.5, 0.9, -0.84, 0.3], true);
  unit(c, x, y - 3.2 * k, 2.2 * k, 1.6 * k, () => {
    c.drawPath(chest, ballPaint(body));
    c.drawPath(shape('plateA', () => [-0.9, -0.48, -0.3, -0.7, -0.08, -0.3, -0.42, 0.05, -0.82, -0.05], true), fill(lighter(body, 0.6), 0.3));
    c.drawPath(shape('plateB', () => [0.2, -0.3, 0.8, -0.55, 0.85, -0.02, 0.5, 0.28], true), fill('#0A0818', 0.18));
    c.drawPath(shape('plateC', () => [-0.42, 0.45, 0.4, 0.45, 0.22, 0.86, -0.3, 0.82], true), fill('#0A0818', 0.2));
  });
  stone(-1.95, 4.35, 0.85, 0.72, body, 0);
  stone(1.95, 4.3, 0.85, 0.72, body, 2);
  // the glowing core: every orb cracks it further
  const hurtBy = r.lv.orbs ? r.orbs / r.lv.orbs : 0;
  c.drawCircle(x, y - 3 * k, 0.62 * k, fill('#120E1C', 0.85));
  glow(c, x, y - 3 * k, 1.35 * k, eye, 0.75 + 0.2 * Math.sin(clock * 6));
  c.drawCircle(x, y - 3 * k, 0.36 * k, fill('#FFFFFF', 0.95 - hurtBy * 0.5));
  for (let q = 0; q < Math.ceil(hurtBy * 5); q++) {
    const a = q * 1.26 + 0.4;
    const mx = x + Math.cos(a + 0.25) * 1.05 * k, my = y - 3 * k + Math.sin(a + 0.25) * k;
    c.drawLine(x + Math.cos(a) * 0.6 * k, y - 3 * k + Math.sin(a) * 0.6 * k, mx, my, stroke(eye, 0.12 * k));
    c.drawLine(mx, my, x + Math.cos(a - 0.05) * 1.6 * k, y - 3 * k + Math.sin(a - 0.05) * 1.4 * k, stroke(eye, 0.07 * k));
  }
  // head: horns, ice, a crown or moss, then a heavy brow over burning eyes
  if (kind === 1) for (const d of [-1, 1]) {
    limb(d * 0.95, 6.1, d * 1.65, 6.5, 0.34, 0.26, '#F0DDAA');
    limb(d * 1.65, 6.5, d * 1.8, 7.8, 0.26, 0.05, '#F0DDAA');
  }
  else if (kind === 2) for (let q = -2; q <= 2; q++) unit(c, x + q * 0.5 * k, y - (7.6 + (q ? 0 : 0.5)) * k, 0.3 * k, 1.4 * k, () => c.drawPath(shape('ice', () => [0, 0, 1, 1, -1, 1], true), pillarPaint('#BFEAFF')));
  const jaw = 0.12 + 0.22 * Math.max(0, step);
  stone(0, 4.75 - jaw * 0.3, 0.95, 0.5, dark, 1);
  unit(c, x, y - 5.65 * k, 1.35 * k, 1.1 * k, () => c.drawPath(shape('skull', () => [-0.9, -0.35, -0.7, -0.88, 0, -1, 0.68, -0.9, 0.92, -0.3, 0.84, 0.4, 0.5, 0.82, -0.5, 0.82, -0.85, 0.4], true), ballPaint(lighter(body, 0.1))));
  c.drawRRect(rrect(x - 0.62 * k, y - (4.98 + jaw) * k, 1.24 * k, (0.12 + jaw) * k, 0.08 * k), fill('#120E1C'));
  for (const d of [-1, 1]) {
    c.drawOval(rect(x + d * 0.55 * k - 0.36 * k, y - 5.92 * k, 0.72 * k, 0.5 * k), fill('#120E1C', 0.9));
    glow(c, x + d * 0.53 * k, y - 5.68 * k, 0.55 * k, eye, 0.9);
    c.drawCircle(x + d * 0.53 * k, y - 5.68 * k, 0.13 * k, fill('#FFFFFF'));
  }
  limb(-1.05, 6.12, -0.12, 5.92, 0.17, 0.2, body);
  limb(0.12, 5.92, 1.05, 6.12, 0.2, 0.17, body);
  if (kind === 0) for (const d of [-1, 0, 1]) unit(c, x + d * 0.72 * k, y - (6.6 + (d ? 0 : 0.15)) * k, 0.6 * k, 0.45 * k, () => c.drawPath(leaves(d + 1), ballPaint(white('#4F9A4E'))));
  else if (kind === 3) {
    unit(c, x, y - 7.05 * k, 1.4 * k, 0.75 * k, () => c.drawPath(shape('crown', () => [-1, 0.9, -1.1, -0.6, -0.55, 0.1, 0, -1, 0.55, 0.1, 1.1, -0.6, 1, 0.9], true), pillarPaint('#FFC93C')));
    ball(c, x, y - 6.75 * k, 0.2 * k, '#FF3D7A');
  }
}

/** The beast behind the hero: only its horns show at first; after a stumble it looms over the bottom of the screen. */
function beast(c: SkCanvas, r: Run, v: View3) {
  const near = r.near / BEAST_T;
  const u = Math.min(v.w, v.h) * 0.26;
  const up = near > 0 ? 0.55 + 0.45 * ease(Math.min(1, near * 3)) : 0.5;
  const x = v.w / 2 + Math.sin(clock * 3) * u * 0.18 + r.x * u * 0.15;
  const y = v.h + u * 1.25 - up * u * 1.55 + Math.abs(Math.sin(clock * 9)) * u * 0.06;
  const a = near > 0 ? 1 : 0.94;
  glow(c, x, y + u * 0.3, u * 2.1, '#0A0610', 0.7);
  for (const d of [-1, 1]) {
    // curved horns
    tube(c, x + d * u * 0.55, y - u * 0.4, x + d * u * 1.05, y - u * 0.55, u * 0.17, u * 0.13, '#D9C595', a);
    tube(c, x + d * u * 1.05, y - u * 0.55, x + d * u * 1.18, y - u * 1.2, u * 0.13, u * 0.02, '#D9C595', a);
    // claws reach in from the sides
    if (near > 0)
      for (let q = 0; q < 3; q++) tube(c, x + d * u * (1.6 + q * 0.22), v.h + u * 0.05, x + d * u * (1.46 + q * 0.2), v.h - u * (0.5 + 0.15 * Math.sin(clock * 10 + q)) * near, u * 0.09, u * 0.015, '#E9D9B0', a);
  }
  // shaggy fur around a round head
  const fur = shape('fur', () => {
    const out: number[] = [];
    for (let i = 0; i < 52; i++) {
      const t = (i / 52) * Math.PI * 2, rr = i % 2 ? 1.12 + 0.05 * Math.sin(i * 5) : 0.95;
      out.push(Math.cos(t) * rr, Math.sin(t) * rr);
    }
    return out;
  }, true);
  unit(c, x, y + u * 0.25, u, u, () => c.drawPath(fur, ballPaint('#3A2C4C', a)));
  ball(c, x, y + u * 0.42, u * 0.52, '#54426A', u * 0.36, a);
  for (const d of [-1, 1]) {
    glow(c, x + d * u * 0.42, y - u * 0.18, u * 0.42, '#FF3A1A', 0.75 + 0.2 * Math.sin(clock * 7));
    c.drawOval(rect(x + d * u * 0.42 - u * 0.17, y - u * 0.29, u * 0.34, u * 0.22), fill('#FFC23A', a));
    c.drawOval(rect(x + d * u * 0.42 - u * 0.04, y - u * 0.29, u * 0.08, u * 0.22), fill('#1A0508', a));
    tube(c, x + d * u * 0.68, y - u * 0.42, x + d * u * 0.2, y - u * 0.24, u * 0.09, u * 0.07, '#2A1F38', a);
    c.drawOval(rect(x + d * u * 0.17 - u * 0.07, y + u * 0.3, u * 0.14, u * 0.1), fill('#120A18', a));
  }
}

/** The hero from behind. */
function heroArt(c: SkCanvas, r: Run, at: { X: number; Y: number }, lk: Look) {
  const X = at.X - cam.X, Y = at.Y - cam.Y;
  const d = Math.max(NEAR, X * cam.fx + Y * cam.fy);
  const k = cam.f / d;
  const sx = cam.cx + (X * cam.fy - Y * cam.fx) * k;
  const base = cam.hor + cam.up * k;
  const H = HEROES[lk.hero] ?? HEROES[0];
  const skin = SKINS[lk.skin] ?? SKINS[1];
  const y = base - r.y * k;
  if (r.respawn <= 0 && r.y > -0.2) {
    // the shadow lies on the path, on a ramp or on a wagon's roof, and grows softer as the hero jumps
    const floor = Math.max(0, floorY(r));
    const far = Math.min(1, Math.max(0, r.y - floor) * 0.25);
    glow(c, sx + (0.12 + far * 0.3) * k, base - floor * k, (0.62 + far * 0.3) * k, '#0A0818', 0.75 - far * 0.35, (0.24 + far * 0.08) * k);
  }
  if (r.invuln > 0 && Math.floor(clock * 14) % 2 === 0 && !r.over && r.hits + (r.shield ? 1 : 0) > 0) return; // blinks while safe
  const lean = Math.max(-1, Math.min(1, (r.lane * LW - r.x) / LW));
  const ph = r.z * 1.9;
  const slide = r.slideT > 0 && !r.air;
  c.save();
  c.translate(sx, y);
  c.rotate(r.over ? Math.min(80, r.endT * 260) : lean * 16, 0, 0);
  const s = k;
  /** An arm or leg from one joint to the next: w0 and w1 are how thick it is there. */
  const limb = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, color: string) => tube(c, x0 * s, -y0 * s, x1 * s, -y1 * s, (w0 / 2) * s, (w1 / 2) * s, color);
  const hand = (x: number, yy: number) => ball(c, x * s, -yy * s, 0.065 * s, skin);
  const shoe = (x: number, yy: number, up: number) => {
    // seen from behind; when the foot kicks up its sole shows
    block(c, (x - 0.095) * s, -(yy + 0.13 + up * 0.12) * s, 0.19 * s, (0.15 + up * 0.14) * s, 0.065 * s, H.shoes);
    c.drawRRect(rrect((x - 0.095) * s, -(yy + 0.02 - up * 0.02) * s, 0.19 * s, 0.045 * s, 0.02 * s), fill('#1C1822', 0.75));
  };
  const dark = darker(H.pants, 0.3);
  let hip = 0.82, chest = 1.32, head = 1.64;
  let turn = 0;
  if (slide) {
    // sliding: low, legs stretched ahead
    limb(-0.12, 0.2, -0.3, 0.42, 0.21, 0.15, dark);
    limb(0.12, 0.2, 0.3, 0.38, 0.21, 0.15, H.pants);
    shoe(-0.33, 0.4, 0.3);
    shoe(0.33, 0.36, 0.3);
    hip = 0.18;
    chest = 0.42;
    head = 0.73;
    limb(-0.24, 0.47, -0.42, 0.3, 0.15, 0.12, H.shirt);
    limb(0.24, 0.47, 0.42, 0.3, 0.15, 0.12, H.shirt);
    limb(-0.42, 0.3, -0.52, 0.1, 0.11, 0.08, skin);
    limb(0.42, 0.3, 0.52, 0.1, 0.11, 0.08, skin);
  } else if (r.air) {
    const t = r.fly > 0 ? 0.12 : 0.3;
    limb(-0.12, hip, -0.21, hip - t, 0.22, 0.17, dark);
    limb(-0.21, hip - t, -0.16, hip - t - 0.24, 0.16, 0.11, dark);
    limb(0.12, hip, 0.22, hip - 0.38, 0.22, 0.17, H.pants);
    limb(0.22, hip - 0.38, 0.16, hip - 0.66, 0.16, 0.11, H.pants);
    shoe(-0.16, hip - t - 0.36, 0.8);
    shoe(0.16, hip - 0.8, 0.4);
    for (const e of [-1, 1]) {
      limb(e * 0.25, chest, e * 0.43, chest + 0.08, 0.16, 0.13, H.shirt);
      limb(e * 0.43, chest + 0.08, e * 0.51, chest + 0.33, 0.11, 0.08, skin);
      hand(e * 0.52, chest + 0.39);
    }
  } else {
    const bob = Math.abs(Math.cos(ph)) * 0.05;
    turn = Math.sin(ph) * 3.2; // the shoulders turn against the hips
    for (const d2 of [-1, 1]) {
      // each foot: up behind, then forward and down
      const p = Math.sin(ph + (d2 > 0 ? 0 : Math.PI));
      const lift = Math.max(0, p) * 0.42;
      const knee = hip * 0.52 + lift * 0.35, leg = d2 < 0 ? dark : H.pants;
      limb(d2 * 0.12, hip + bob, d2 * 0.165, knee, 0.23, 0.17, leg);
      limb(d2 * 0.165, knee, d2 * 0.14, 0.14 + lift, 0.17, 0.1, leg);
      shoe(d2 * 0.14, 0.03 + lift, lift * 1.6);
      const q = Math.sin(ph + (d2 > 0 ? Math.PI : 0));
      const el = chest + bob - 0.27, hy = chest + bob - 0.2 + 0.26 * q;
      limb(d2 * 0.27, chest + bob, d2 * 0.4, el, 0.16, 0.12, H.shirt);
      limb(d2 * 0.4, el, d2 * (0.34 + 0.06 * q), hy, 0.115, 0.08, skin);
      hand(d2 * (0.335 + 0.06 * q), hy + (q > 0 ? 0.05 : -0.05));
    }
    hip += bob;
    chest += bob;
    head += bob;
  }
  if (r.fly > 0) wingsArt(c, 0, -chest * s, 0.95 * s, Math.sin(clock * 11) * 0.35);
  // body: wide shoulders, a narrow waist
  const top = chest + 0.14, tall = top - hip + 0.1;
  c.save();
  c.rotate(turn, 0, -chest * s);
  const torso = shape('torso', () => [-0.35, 0, 0.35, 0, 0.86, 0.09, 1, 0.3, 0.8, 0.62, 0.74, 0.98, 0, 1.02, -0.74, 0.98, -0.8, 0.62, -1, 0.3, -0.86, 0.09]);
  unit(c, 0, -top * s, 0.31 * s, tall * s, () => c.drawPath(torso, pillarPaint(H.shirt)));
  block(c, -0.23 * s, -(hip + 0.05) * s, 0.46 * s, 0.11 * s, 0.045 * s, H.trim);
  if (!slide) {
    // the backpack: straps, a rolled blanket, a lid, a pocket with a buckle
    c.drawLine(-0.16 * s, -(top - 0.02) * s, -0.17 * s, -(top - 0.3) * s, stroke(darker(H.pack, 0.45), 0.05 * s));
    c.drawLine(0.16 * s, -(top - 0.02) * s, 0.17 * s, -(top - 0.3) * s, stroke(darker(H.pack, 0.45), 0.05 * s));
    glow(c, 0.05 * s, -(top - 0.3) * s, 0.32 * s, '#0A0818', 0.45);
    block(c, -0.2 * s, -(top - 0.07) * s, 0.4 * s, 0.42 * s, 0.09 * s, H.pack);
    block(c, -0.21 * s, -(top - 0.06) * s, 0.42 * s, 0.17 * s, 0.07 * s, lighter(H.pack, 0.12));
    block(c, -0.135 * s, -(top - 0.27) * s, 0.27 * s, 0.17 * s, 0.045 * s, lighter(H.pack, 0.2));
    c.drawRRect(rrect(-0.03 * s, -(top - 0.19) * s, 0.06 * s, 0.075 * s, 0.015 * s), fill('#F3D27A'));
    tube(c, -0.19 * s, -(top + 0.01) * s, 0.19 * s, -(top + 0.01) * s, 0.065 * s, 0.065 * s, H.trim);
  }
  c.restore();
  headArt(c, 0, -head * s, 0.2 * s, H, skin, ph);
  c.restore();
  // what the hero carries right now
  const mid = y - (slide ? 0.45 : 0.95) * k;
  if (r.shield) {
    ball(c, sx, mid, 1.05 * k, '#7CD4FF', 1.05 * k, 0.24);
    c.drawCircle(sx, mid, 1.05 * k, stroke('#C8F1FF', 0.05 * k, 0.6 + 0.3 * Math.sin(clock * 5)));
    c.drawOval(rect(sx - 0.72 * k, mid - 0.82 * k, 0.6 * k, 0.3 * k), fill('#FFFFFF', 0.4));
  }
  if (r.magnet > 0) for (let q = 0; q < 3; q++) {
    const t = (clock * 1.4 + q / 3) % 1;
    c.drawCircle(sx, mid, (1.8 - 1.5 * t) * k, stroke('#FF8A8F', 0.05 * k, t * 0.6 * Math.min(1, r.magnet)));
  }
}
function headArt(c: SkCanvas, x: number, y: number, R: number, H: (typeof HEROES)[number], skin: string, ph: number) {
  tube(c, x, y + R * 0.6, x, y + R * 1.25, R * 0.38, R * 0.42, darker(skin, 0.16));
  for (const d of [-1, 1]) ball(c, x + d * R * 0.98, y + R * 0.12, R * 0.2, skin, R * 0.27);
  // hair: a full head with a few strands at the neck
  const hair = shape('hair', () => [0, -1.05, 0.62, -0.88, 1, -0.3, 0.96, 0.35, 0.72, 0.86, 0.45, 0.72, 0.2, 1, -0.05, 0.76, -0.3, 0.98, -0.5, 0.74, -0.75, 0.84, -0.97, 0.35, -1, -0.3, -0.62, -0.88]);
  unit(c, x, y, R, R, () => c.drawPath(hair, ballPaint(H.hair)));
  const k = H.hat;
  /** A hat pulled over the head: w and h in heads, dy up from the middle. */
  const cap = (name: string, w: number, h: number, dy: number, hex: string) => unit(c, x, y - dy * R, w * R, h * R, () => c.drawPath(shape('cap' + name, () => [0, -1, 0.7, -0.76, 0.98, -0.1, 1, 0.7, 0.5, 0.92, 0, 0.97, -0.5, 0.92, -1, 0.7, -0.98, -0.1, -0.7, -0.76]), ballPaint(hex)));
  if (k === 'band') {
    tube(c, x + R * 0.25, y - R * 0.02, x + R * (0.95 + 0.3 * Math.sin(ph)), y + R * 1.05, R * 0.16, R * 0.09, H.hatColor);
    tube(c, x + R * 0.1, y - R * 0.02, x + R * (0.35 + 0.3 * Math.sin(ph + 1)), y + R * 1.3, R * 0.15, R * 0.08, darker(H.hatColor, 0.2));
    unit(c, x, y - R * 0.05, R * 1.02, R * 0.22, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.12, 0.7), pillarPaint(H.hatColor)));
    ball(c, x + R * 0.16, y - R * 0.04, R * 0.2, lighter(H.hatColor, 0.15));
  } else if (k === 'explorer') {
    cap('soft', 0.98, 0.72, 0.68, lighter(H.hatColor, 0.12));
    unit(c, x, y - R * 0.1, R * 1.72, R * 0.42, () => c.drawCircle(0, 0, 1, ballPaint(H.hatColor)));
    unit(c, x, y - R * 0.42, R * 0.99, R * 0.13, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.1, 0.5), pillarPaint('#4A2C17')));
  } else if (k === 'cap') {
    cap('soft', 1.06, 0.72, 0.5, H.hatColor);
    ball(c, x, y - R * 1.2, R * 0.15, H.trim);
    c.drawLine(x, y - R * 1.1, x, y + R * 0.05, stroke('#0A0818', R * 0.05, 0.4));
  } else if (k === 'hood') {
    unit(c, x, y, R, R, () => c.drawPath(shape('hood', () => [0.25, -1.75, 0.75, -1, 1.2, -0.3, 1.25, 0.5, 0.9, 1.1, 0, 1.25, -0.9, 1.1, -1.25, 0.5, -1.2, -0.3, -0.7, -1.05]), ballPaint(H.hatColor)));
    c.drawLine(x + R * 0.2, y - R * 1.3, x, y + R * 1.05, stroke('#0A0818', R * 0.06, 0.35));
  } else if (k === 'bun') {
    ball(c, x, y - R * 1.2, R * 0.5, H.hair);
    tube(c, x - R * 0.42, y - R * 0.86, x + R * 0.42, y - R * 0.86, R * 0.13, R * 0.13, H.hatColor);
  } else if (k === 'goggles') {
    cap('soft', 1.08, 0.8, 0.42, H.hatColor);
    unit(c, x, y - R * 0.22, R * 1.1, R * 0.13, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.1, 0.5), pillarPaint('#E9C25C')));
  } else if (k === 'horns') {
    for (const d of [-1, 1]) {
      tube(c, x + d * R * 0.85, y - R * 0.45, x + d * R * 1.45, y - R * 0.6, R * 0.24, R * 0.18, '#F0E2BE');
      tube(c, x + d * R * 1.45, y - R * 0.6, x + d * R * 1.65, y - R * 1.35, R * 0.18, R * 0.03, '#F0E2BE');
    }
    cap('soft', 1.08, 0.78, 0.45, H.hatColor);
    unit(c, x, y + R * 0.12, R * 1.1, R * 0.14, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.1, 0.5), pillarPaint(darker(H.hatColor, 0.2))));
  } else if (k === 'mask') {
    for (let q = -2; q <= 2; q++) tube(c, x + q * 0.3 * R, y - R * 0.6, x + q * 0.6 * R, y - (1.85 - Math.abs(q) * 0.25) * R, R * 0.19, R * 0.05, q % 2 ? '#FFD23F' : H.hatColor);
    unit(c, x, y - R * 0.15, R * 1.03, R * 0.16, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.1, 0.6), pillarPaint('#FFD23F')));
  } else if (k === 'crown') {
    unit(c, x, y - R * 1.12, R, R * 0.62, () => c.drawPath(shape('crown', () => [-1, 0.9, -1.1, -0.6, -0.55, 0.1, 0, -1, 0.55, 0.1, 1.1, -0.6, 1, 0.9], true), pillarPaint(H.hatColor)));
    ball(c, x, y - R * 0.84, R * 0.16, '#E5383B');
  } else {
    // a robot head
    c.drawLine(x, y - R * 0.9, x, y - R * 1.6, stroke('#5E6E82', R * 0.16));
    block(c, x - R * 1.02, y - R * 0.95, R * 2.04, R * 1.9, R * 0.45, H.hatColor);
    c.drawLine(x - R * 0.6, y + R * 0.35, x + R * 0.6, y + R * 0.35, stroke('#5E6E82', R * 0.12));
    const on = Math.sin(clock * 8) > 0;
    if (on) glow(c, x, y - R * 1.7, R * 0.8, '#FF4FA3', 0.8);
    ball(c, x, y - R * 1.7, R * 0.24, on ? '#FF4FA3' : '#C77FA0');
  }
}

/** For scripts/make-art.mjs, which draws the icon, the hero cards and the menu picture with the same code. */
export const forArt = { aim, heroArt, giant };
