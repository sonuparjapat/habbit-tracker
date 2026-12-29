/**
 * Draws one frame of a run into a Skia picture, seen from behind the hero in real perspective.
 * The path is a line that bends 90 degrees at every corner; every point of the world is given as
 * (z along the path, x sideways, y up), turned into a real place, and projected onto the screen.
 * Plain TypeScript (no JSX), so tests/world.test.mjs can draw every place with a strict fake Skia
 * that fails on any bad value, like native Skia does.
 */
import { createPicture, PaintStyle, Skia, TileMode, type SkCanvas, type SkPaint, type SkPicture, type SkShader } from '@shopify/react-native-skia';
import { BEAST_T, cornerAhead, LW, placeOf, RAMP, ROOF, timeOf, zoneAt, type Ev, type Level, type Ob, type Pick, type Run } from '../engine/run.ts';
import { HEROES, SKINS, TRAILS } from '../theme.ts';

export type Look = { hero: number; trail: number; skin: number };
export type View3 = { w: number; h: number; lowFx: boolean; shake: number; flagZ?: number };

// ---------- paints (made once, reused every frame) ----------
let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
let gradP: SkPaint | null = null;
const colors = new Map<string, Float32Array>();
const col = (hex: string) => {
  // a missing colour must never reach native Skia (it crashes the app there)
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) hex = '#FF00FF';
  let c = colors.get(hex);
  if (!c) {
    if (colors.size > 4000) colors.clear();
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
  gradP = Skia.Paint();
  gradP.setAntiAlias(true);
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
const gradCache = new Map<string, SkShader>();
function grad(y0: number, y1: number, a: string, b: string) {
  const key = `${Math.round(y0)},${Math.round(y1)},${a},${b}`;
  let sh = gradCache.get(key);
  if (!sh) {
    if (gradCache.size > 60) gradCache.clear();
    sh = Skia.Shader.MakeLinearGradient({ x: 0, y: y0 }, { x: 0, y: y1 }, [col(a), col(b)], null, TileMode.Clamp);
    gradCache.set(key, sh);
  }
  gradP!.setShader(sh);
  gradP!.setAlphaf(1);
  return gradP!;
}
let holeShader: SkShader | null = null;
/** Darkness with a soft hole of light: one shader, moved and scaled by the canvas. */
function hole() {
  holeShader ??= Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 100, [Skia.Color('rgba(4,6,18,0)'), Skia.Color('rgba(4,6,18,0.15)'), Skia.Color('rgba(4,6,18,0.94)')], [0, 0.45, 1], TileMode.Clamp);
  gradP!.setShader(holeShader);
  gradP!.setAlphaf(1);
  return gradP!;
}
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
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, Math.max(0.01, w), Math.max(0.01, h));
const rrect = (x: number, y: number, w: number, h: number, r: number) => Skia.RRectXY(rect(x, y, w, h), Math.max(0, r), Math.max(0, r));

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
/** A flat shape on a street, cut off where it passes the camera. Returns false if nothing is in view. */
function addPoly(pb: PB, st: Street, pts: number[]) {
  // pts = z, x, y, z, x, y ...
  const n = pts.length / 3;
  const D: number[] = [], S: number[] = [], U: number[] = [];
  let front = 0;
  for (let i = 0; i < n; i++) {
    look(st, pts[i * 3], pts[i * 3 + 1]);
    D.push(P.d);
    S.push(P.s);
    U.push(pts[i * 3 + 2]);
    if (P.d >= NEAR) front++;
  }
  if (!front) return false;
  let first = true;
  const put = (d: number, s: number, u: number) => {
    const k = cam.f / d;
    const sx = Math.max(-5000, Math.min(5000, cam.cx + s * k)), sy = Math.max(-5000, Math.min(5000, cam.hor + (cam.up - u) * k));
    if (first) pb.moveTo(sx, sy);
    else pb.lineTo(sx, sy);
    first = false;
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
  pb.close();
  return true;
}
function poly(c: SkCanvas, st: Street, pts: number[], color: string, a = 1) {
  const pb = Skia.PathBuilder.Make();
  if (addPoly(pb, st, pts)) c.drawPath(pb.build(), fill(color, a));
}
/** Colours fade into the haze far away. */
const fogOf = (d: number) => Math.max(0, Math.min(0.75, (d - 30) / 55));
const hazy = (hex: string, d: number) => mix(hex, fogColor, fogOf(d));

/** A box standing on a street: only the sides the camera can see are drawn. */
function box(c: SkCanvas, st: Street, z0: number, z1: number, x0: number, x1: number, y0: number, y1: number, color: string, topColor?: string, noFront = false) {
  // the camera seen from this street
  const X = cam.X - st.X, Y = cam.Y - st.Y;
  const cz = X * st.fx + Y * st.fy + st.z0;
  const cx = X * st.fy - Y * st.fx;
  look(st, z0, (x0 + x1) / 2);
  const base = hazy(color, Math.max(0, P.d));
  const dark = mix(base, '#000000', 0.25);
  if (cam.up < y0) poly(c, st, [z0, x0, y0, z0, x1, y0, z1, x1, y0, z1, x0, y0], mix(base, '#000000', 0.45));
  if (cx < x0) poly(c, st, [z0, x0, y0, z1, x0, y0, z1, x0, y1, z0, x0, y1], dark);
  if (cx > x1) poly(c, st, [z0, x1, y0, z1, x1, y0, z1, x1, y1, z0, x1, y1], dark);
  if (cz < z0 && !noFront) poly(c, st, [z0, x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1], base);
  else if (cz > z1) poly(c, st, [z1, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1], base);
  if (cam.up > y1) poly(c, st, [z0, x0, y1, z0, x1, y1, z1, x1, y1, z1, x0, y1], topColor ? hazy(topColor, Math.max(0, P.d)) : mix(base, '#FFFFFF', 0.22));
}
/** A flat panel facing the hero (windows, stripes, carved eyes). */
const panel = (c: SkCanvas, st: Street, z: number, x0: number, x1: number, y0: number, y1: number, color: string, a = 1) => poly(c, st, [z, x0, y0, z, x1, y0, z, x1, y1, z, x0, y1], color, a);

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

function paint(c: SkCanvas, r: Run, v: View3, lk: Look) {
  // endless travels through all eight places, a new one every 300 m
  const world = r.lv.n < 0 ? r.lv.world + Math.floor(Math.max(0, r.z) / 300) : r.lv.world;
  const pal = palette(world);
  fogColor = pal.fog;
  const hero = aim(r, v);
  const { w, h } = v;
  const hor = cam.hor;

  // ---- sky ----
  c.drawRect(rect(0, 0, w, hor + 2), grad(0, hor, pal.sky[0], pal.sky[1]));
  // far things slide sideways when the camera turns
  const yaw = Math.atan2(cam.fx, cam.fy);
  const shift = -yaw * w * 0.9;
  const pan = (x: number, room: number) => ((((x + shift + room) % (w + room * 2)) + (w + room * 2)) % (w + room * 2)) - room;
  if (pal.night) for (let i = 0; i < 34; i++) c.drawCircle(pan(hash(i) * w, 4), hash(i + 50) * hor * 0.85, 0.8 + hash(i + 9) * 1.3, fill('#FFFFFF', 0.5 + 0.5 * Math.sin(clock * 2 + i)));
  const sunX = pan(w * 0.72, 60), sunY = hor * 0.42, sunR = Math.min(w, h) * 0.075;
  c.drawCircle(sunX, sunY, sunR * 1.7, fill(pal.night ? '#DCE8FF' : '#FFF3B0', 0.22));
  c.drawCircle(sunX, sunY, sunR, fill(pal.night ? '#EEF3FF' : '#FFF6C8'));
  if (!pal.night || pal.place === 5)
    for (let i = 0; i < 5; i++) {
      const cw = w * (0.1 + hash(i * 11) * 0.09);
      const x = pan(((hash(i * 4) * w * 1.6 + clock * (3 + i)) % (w * 1.6)) - w * 0.2, cw * 2), y = hor * (0.18 + hash(i * 6) * 0.4);
      const white = mix('#FFFFFF', pal.sky[1], 0.25);
      c.drawOval(rect(x - cw, y - cw * 0.16, cw * 2, cw * 0.4), fill(white, 0.75));
      c.drawCircle(x - cw * 0.25, y - cw * 0.12, cw * 0.36, fill(white, 0.75));
      c.drawCircle(x + cw * 0.3, y - cw * 0.05, cw * 0.27, fill(white, 0.75));
    }
  // hills, pyramids, towers on the horizon
  const farCol = mix(pal.ground, pal.fog, 0.55);
  for (let i = 0; i < 9; i++) {
    const wd = w * (0.16 + hash(i * 3) * 0.16);
    const x = pan((i / 9) * (w * 1.3), wd);
    const ht = hor * (0.16 + hash(i * 7) * 0.26);
    const pb = Skia.PathBuilder.Make();
    if (pal.place === 7 || pal.place === 1) {
      const bw = wd * 0.5;
      c.drawRect(rect(x - bw / 2, hor - ht * 1.2, bw, ht * 1.2 + 2), fill(farCol));
      if (pal.night) for (let q = 0; q < 8; q++) if (hash(i * 9 + q) < 0.6) c.drawRect(rect(x - bw / 2 + 4 + (q % 3) * (bw / 3.4), hor - ht * 1.1 + Math.floor(q / 3) * ht * 0.32, bw * 0.13, ht * 0.12), fill(q % 2 ? pal.glow : '#FFE9A0', 0.8));
    } else {
      pb.moveTo(x - wd, hor + 2);
      if (pal.place === 0 || pal.place === 6) pb.lineTo(x - wd * 0.6, hor - ht * 0.7);
      pb.lineTo(x, hor - ht);
      if (pal.place === 0 || pal.place === 6) pb.lineTo(x + wd * 0.6, hor - ht * 0.6);
      pb.lineTo(x + wd, hor + 2);
      pb.close();
      c.drawPath(pb.build(), fill(farCol));
    }
  }
  c.drawRect(rect(0, hor, w, h - hor), grad(hor, hor + (h - hor) * 0.5, mix(pal.ground, pal.fog, 0.6), pal.ground));
  if (pal.place === 5) for (let i = 0; i < 12; i++) c.drawOval(rect(pan(hash(i * 5) * w * 1.2, 80) - 50, hor + 12 + (h - hor) * hash(i + 3) * 0.8, 110 + hash(i) * 80, 26 + hash(i + 1) * 16), fill('#FFFFFF', 0.5));

  // ---- the path itself ----
  const from = r.z - 7, to = Math.min(r.z + (v.lowFx ? 58 : VIEW), r.lv.finish + 24);
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    const end = list[i + 1]?.z0 ?? Infinity;
    if (s.z0 > to || end + 3 < from) continue;
    road(c, s, Math.max(from, s.z0 - 3), Math.min(to, end + 3), pal, i > 0 ? s.z0 : -Infinity);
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
      items.push({ z, f: () => scenery(c, z, side, i * 2 + (side > 0 ? 1 : 0), pal) });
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
  if (r.lv.boss && !r.won) items.push({ z: r.z + 26, f: () => giant(c, r, pal) });
  items.push({ z: r.z, f: () => heroArt(c, r, hero, lk) });
  for (const b of bits) items.push({ z: b.z, f: () => bit(c, b) });
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.f();
  for (const t of throws) {
    // an orb arcs from the hero to the giant's chest
    const s = spot(r.z + 1 + t.t * 25, r.x * (1 - t.t), 1.2 + Math.sin(t.t * Math.PI) * 3 + t.t * 3);
    if (s) {
      c.drawCircle(s.x, s.y, s.k * 0.7, fill('#7CF2FF', 0.35));
      c.drawCircle(s.x, s.y, s.k * 0.4, fill('#FFFFFF'));
    }
  }

  // ---- moods ----
  if (r.lv.beast && !r.won) beast(c, r, v);
  if (zoneAt(r, 'dark')) {
    const s = Math.max(w, h) * 0.0042;
    c.save();
    c.translate(w / 2, h * (h > w ? 0.5 : 0.52));
    c.scale(s, s);
    c.drawRect(rect(-400, -400, 800, 800), hole());
    c.restore();
  }
  if (zoneAt(r, 'cursed')) {
    c.drawRect(rect(0, 0, w, h), fill('#7A2BFF', 0.16 + 0.05 * Math.sin(clock * 5)));
    for (let i = 0; i < 10; i++) {
      const a = clock * 0.8 + (i * Math.PI) / 5;
      c.drawCircle(w / 2 + Math.cos(a) * w * 0.52, h / 2 + Math.sin(a) * h * 0.5, 26 + 8 * Math.sin(clock * 3 + i), fill('#B36BFF', 0.22));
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

function road(c: SkCanvas, s: Street, z0: number, z1: number, pal: Pal, cornerZ: number) {
  const W = LW * 1.5;
  const a = cornerZ === -Infinity ? z0 : Math.max(z0, cornerZ - W);
  // kerbs and the thickness of the floor
  poly(c, s, [a, -W - 0.45, 0, z1, -W - 0.45, 0, z1, W + 0.45, 0, a, W + 0.45, 0], pal.edge);
  poly(c, s, [a, -W, 0, z1, -W, 0, z1, W, 0, a, W, 0], pal.road);
  const tiles = Skia.PathBuilder.Make();
  let any = false;
  const step = 3;
  for (let i = Math.floor(a / step); i * step < z1; i++) {
    for (let l = -1; l <= 1; l++) {
      if ((i + l) & 1) continue;
      const q0 = Math.max(a, i * step), q1 = Math.min(z1, (i + 1) * step);
      if (q1 <= q0) continue;
      any = addPoly(tiles, s, [q0, l * LW - 1, 0, q1, l * LW - 1, 0, q1, l * LW + 1, 0, q0, l * LW + 1, 0]) || any;
    }
  }
  if (any) c.drawPath(tiles.build(), fill(pal.tile));
  if (pal.place === 1 || pal.place === 7) {
    const lines = Skia.PathBuilder.Make();
    let some = false;
    for (let l = -1; l <= 1; l++) for (const e of [-0.6, 0.6]) some = addPoly(lines, s, [a, l * LW + e - 0.05, 0.02, z1, l * LW + e - 0.05, 0.02, z1, l * LW + e + 0.05, 0.02, a, l * LW + e + 0.05, 0.02]) || some;
    if (some) c.drawPath(lines.build(), fill(pal.place === 1 ? '#C9CED6' : pal.glow, 0.8));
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
      poly(c, s, [z0, x0, 0.01, z1, x0, 0.01, z1, x1, 0.01, z0, x1, 0.01], '#FF5A3C', 0.35 + 0.2 * Math.sin(clock * 10));
      for (let q = 0; q < 5; q++) {
        const za = z0 + (o.len * q) / 5;
        poly(c, s, [za, x0 + 0.2, 0.02, za + 0.5, (x0 + x1) / 2, 0.02, za + 0.7, (x0 + x1) / 2, 0.02, za + 0.25, x0 + 0.2, 0.02], '#2A1A14', 0.8);
      }
      continue;
    }
    poly(c, s, [z0, x0, 0.01, z1, x0, 0.01, z1, x1, 0.01, z0, x1, 0.01], pal.pit);
    // the far inner wall gives the hole its depth
    poly(c, s, [z1, x0, 0.01, z1, x1, 0.01, z1, x1, -1.6, z1, x0, -1.6], mix(pal.pit, pal.stone2, 0.55));
    poly(c, s, [z0 - 0.18, x0, 0.02, z0, x0, 0.02, z0, x1, 0.02, z0 - 0.18, x1, 0.02], '#FFFFFF', 0.55);
  }
}
function padArt(c: SkCanvas, o: Ob, used: boolean, pal: Pal) {
  const s = streetAt(o.z);
  const x = o.lane * LW;
  box(c, s, o.z, o.z + o.len, x - 0.85, x + 0.85, 0, used ? 0.08 : 0.28, '#D8344E', '#FF6A7E');
  const p = 0.5 + 0.5 * Math.sin(clock * 8);
  for (const e of [0.2, 0.6]) poly(c, s, [o.z + e, x - 0.5, 0.3, o.z + e + 0.35, x, 0.3, o.z + e, x + 0.5, 0.3, o.z + e + 0.18, x, 0.3], '#FFFFFF', 0.6 + 0.4 * p);
  if (!used) poly(c, s, [o.z + 0.5, x - 0.06, 0.3, o.z + 0.5, x + 0.06, 0.3, o.z + 0.5, x + 0.5, 3, o.z + 0.5, x - 0.5, 3], pal.glow, 0.18 + 0.12 * p);
}

function shadow(c: SkCanvas, z: number, x: number, rad: number, a = 0.28, y = 0.01) {
  const s = spot(z, x, y);
  if (s) c.drawOval(rect(s.x - rad * s.k, s.y - rad * s.k * 0.28, rad * 2 * s.k, rad * s.k * 0.56), fill('#000000', a));
}

function rampArt(c: SkCanvas, o: Ob, pal: Pal) {
  const s = streetAt(o.z), z = o.z, x = o.lane * LW;
  look(s, z, x);
  if (P.d > VIEW + 10) return;
  const under = mix(pal.wagon, '#000000', 0.45);
  poly(c, s, [z, x - 0.95, 0, z, x - 0.95, ROOF, z - RAMP, x - 0.95, 0], under);
  poly(c, s, [z, x + 0.95, 0, z, x + 0.95, ROOF, z - RAMP, x + 0.95, 0], under);
  look(s, z, x);
  poly(c, s, [z - RAMP, x - 0.95, 0, z, x - 0.95, ROOF, z, x + 0.95, ROOF, z - RAMP, x + 0.95, 0], hazy('#E8D9B0', Math.max(0, P.d)));
  for (let q = 0; q < 3; q++) {
    const a = 0.5 + q * 0.85, ya = (ROOF * a) / RAMP, yb = (ROOF * (a + 0.4)) / RAMP;
    poly(c, s, [z - RAMP + a, x - 0.55, ya + 0.02, z - RAMP + a + 0.4, x, yb + 0.02, z - RAMP + a, x + 0.55, ya + 0.02, z - RAMP + a + 0.18, x, (ya + yb) / 2 + 0.02], '#F08A1D');
  }
}
function wagonSlice(c: SkCanvas, o: Ob, z0: number, z1: number, pal: Pal) {
  const s = streetAt(o.z), x = o.lane * LW;
  look(s, z0, x);
  const d = P.d;
  if (d < -5 || d > VIEW + 10) return;
  const first = z0 === o.z;
  box(c, s, z0, z1, x - 0.95, x + 0.95, 0.2, ROOF, pal.wagon, mix(pal.wagon, '#FFFFFF', 0.35), !first);
  // a rib on every slice shows how fast you run along the roof
  if (d < 45) poly(c, s, [z0 + 1.8, x - 0.95, ROOF + 0.01, z0 + 2, x - 0.95, ROOF + 0.01, z0 + 2, x + 0.95, ROOF + 0.01, z0 + 1.8, x + 0.95, ROOF + 0.01], '#000000', 0.18);
  if (!first || o.ramp || d > 42) return;
  const z = z0;
  panel(c, s, z - 0.01, x - 0.7, x + 0.7, 1.05, 1.6, '#BFE8FF', 0.85);
  panel(c, s, z - 0.01, x - 0.04, x + 0.04, 1.05, 1.6, mix(pal.wagon, '#000000', 0.4));
  panel(c, s, z - 0.02, x - 0.8, x - 0.5, 0.45, 0.7, '#FFE45C');
  panel(c, s, z - 0.02, x + 0.5, x + 0.8, 0.45, 0.7, '#FFE45C');
  panel(c, s, z - 0.01, x - 0.95, x + 0.95, 0.2, 0.34, '#22242C');
}

function obstacle(c: SkCanvas, r: Run, i: number, o: Ob, pal: Pal) {
  const z = r.cz[i];
  const s = streetAt(z);
  const x = r.cx[i] * LW;
  look(s, z, x);
  if (P.d < -o.len - 1 || P.d > VIEW + 10) return;
  const near = P.d < 42; // small details only when they can be seen
  if (o.k === 'low') {
    if (pal.place === 1 || pal.place === 7) {
      // a striped barrier
      box(c, s, z + 0.1, z + 0.4, x - 0.85, x - 0.7, 0, 0.8, '#5A5F6B');
      box(c, s, z + 0.1, z + 0.4, x + 0.7, x + 0.85, 0, 0.8, '#5A5F6B');
      box(c, s, z, z + 0.3, x - 0.95, x + 0.95, 0.35, 0.8, '#FFFFFF');
      if (near) for (let q = 0; q < 4; q++) panel(c, s, z - 0.01, x - 0.9 + q * 0.48, x - 0.68 + q * 0.48, 0.36, 0.79, '#E5383B');
    } else {
      // a fallen log or column
      box(c, s, z, z + 0.6, x - 0.98, x + 0.98, 0, 0.7, pal.place === 3 || pal.place === 5 || pal.place === 6 ? pal.stone : pal.wood);
      if (near) {
        panel(c, s, z - 0.01, x - 0.98, x + 0.98, 0.42, 0.5, mix(pal.wood, '#000000', 0.35), 0.6);
        panel(c, s, z - 0.01, x - 0.6, x - 0.2, 0.55, 0.78, pal.plant);
        panel(c, s, z - 0.01, x + 0.3, x + 0.55, 0.5, 0.76, pal.plant);
      }
    }
  } else if (o.k === 'beam') {
    box(c, s, z + 0.1, z + 0.5, x - 0.98, x - 0.78, 0, 2.3, pal.stone2);
    box(c, s, z + 0.1, z + 0.5, x + 0.78, x + 0.98, 0, 2.3, pal.stone2);
    box(c, s, z, z + 0.6, x - 1, x + 1, 1.12, 2.1, pal.stone);
    if (near) {
      // a glowing arrow says: go under
      panel(c, s, z - 0.01, x - 0.95, x + 0.95, 1.13, 1.25, '#FFCF4A');
      poly(c, s, [z - 0.02, x - 0.35, 1.85, z - 0.02, x + 0.35, 1.85, z - 0.02, x, 1.4], '#FFCF4A');
    }
  } else if (o.k === 'wall') {
    const t = i % 3;
    if (pal.place === 1) {
      // crates
      box(c, s, z, z + 1, x - 0.95, x + 0.95, 0, 1.3, pal.wood);
      box(c, s, z + 0.1, z + 0.9, x - 0.7, x + 0.6, 1.3, 2.4, pal.wood);
      if (near) {
        panel(c, s, z - 0.01, x - 0.85, x + 0.85, 0.15, 0.3, '#6B4312', 0.8);
        panel(c, s, z - 0.01, x - 0.85, x + 0.85, 1, 1.15, '#6B4312', 0.8);
        panel(c, s, z - 0.01, x - 0.1, x + 0.1, 0.3, 1, '#6B4312', 0.5);
      }
    } else {
      // a carved guardian stone with glowing eyes
      box(c, s, z, z + 1, x - 0.95, x + 0.95, 0, 0.4, pal.stone2);
      box(c, s, z + 0.05, z + 0.95, x - 0.82, x + 0.82, 0.4, t === 1 ? 2.2 : 2.6, pal.stone);
      if (near) {
        panel(c, s, z + 0.03, x - 0.55, x - 0.18, 1.55, 1.85, '#1A1A22');
        panel(c, s, z + 0.03, x + 0.18, x + 0.55, 1.55, 1.85, '#1A1A22');
        panel(c, s, z + 0.02, x - 0.45, x - 0.28, 1.62, 1.78, pal.glow);
        panel(c, s, z + 0.02, x + 0.28, x + 0.45, 1.62, 1.78, pal.glow);
        if (t === 0) panel(c, s, z + 0.03, x - 0.5, x + 0.5, 0.85, 1.1, '#1A1A22');
        else for (let q = -1; q <= 1; q++) panel(c, s, z + 0.03, x + q * 0.32 - 0.1, x + q * 0.32 + 0.1, 0.8, 1.15, '#1A1A22');
      }
    }
  } else if (o.k === 'roller') {
    shadow(c, z, x, 0.9);
    const p = spot(z, x, 0.85, s);
    if (!p) return;
    const rad = 0.85 * p.k;
    c.drawCircle(p.x, p.y, rad, fill(hazy(pal.stone2, p.d)));
    c.drawCircle(p.x - rad * 0.12, p.y - rad * 0.14, rad * 0.82, fill(hazy(pal.stone, p.d)));
    // cracks roll down the front of the stone
    for (let q = 0; q < 4; q++) {
      const a = ((clock * 7 + q * 0.8) % 3.2) - 1.6;
      const yy = Math.sin(a) * rad * 0.8, ww = Math.cos(a) * rad * 0.6;
      if (ww > 1) c.drawLine(p.x - ww, p.y + yy, p.x + ww * (q % 2 ? 0.5 : 1), p.y + yy + rad * 0.08, stroke('#2A2424', rad * 0.09, 0.55));
    }
  } else if (o.k === 'slider') {
    shadow(c, z + 0.4, x, 1);
    box(c, s, z, z + 1, x - 0.85, x + 0.85, 0.15, 2.1, '#C22E50');
    if (near) {
      for (let q = 0; q < 3; q++) panel(c, s, z - 0.01, x - 0.85, x + 0.85, 0.4 + q * 0.6, 0.62 + q * 0.6, '#FFCF4A');
      const dir = o.lane > o.from! ? 1 : -1;
      for (const e of [-0.35, 0.15]) poly(c, s, [z - 0.02, x + (e - 0.05) * 1.2, 0.75, z - 0.02, x + (e - 0.05) * 1.2 + dir * 0.45, 1.15, z - 0.02, x + (e - 0.05) * 1.2, 1.55], '#FFFFFF');
    }
  } else if (o.k === 'drop') {
    const t = r.on[i] < 0 ? 0 : Math.min(1, r.on[i] / 0.75);
    const y = 14 * (1 - t * t);
    // the target on the ground comes first, then the stone
    const p = spot(z + 0.5, x, 0.02, s);
    if (p && t < 1) {
      c.drawOval(rect(p.x - p.k, p.y - p.k * 0.3, p.k * 2, p.k * 0.6), fill('#FF2A2A', 0.3 + 0.25 * Math.sin(clock * 16)));
      c.drawOval(rect(p.x - p.k, p.y - p.k * 0.3, p.k * 2, p.k * 0.6), stroke('#FFFFFF', p.k * 0.08, 0.9));
    }
    if (r.on[i] >= 0) {
      box(c, s, z, z + 1, x - 0.85, x + 0.85, y, y + 1.9, pal.stone2);
      if (near && y < 1) {
        panel(c, s, z - 0.01, x - 0.5, x + 0.1, 0.9, 1, '#1A1A22', 0.6);
        panel(c, s, z - 0.01, x - 0.1, x + 0.6, 0.5, 0.6, '#1A1A22', 0.6);
      }
    }
  } else if (o.k === 'turn') {
    // the street ends at a wall; big arrows show which way to go
    const zz = o.z + LW * 1.5 + 0.6;
    const dir = o.dir === 'R' ? 1 : -1;
    const st = streetAt(o.z - 0.01);
    box(c, st, zz, zz + 1, -4.2, 4.2, 0, 3.4, pal.stone);
    panel(c, st, zz - 0.01, -4.2, 4.2, 0, 0.35, pal.stone2);
    const hot = cornerAhead(r) >= 0;
    const blink = hot ? 0.6 + 0.4 * Math.sin(clock * 18) : 0.9;
    for (let q = -1; q <= 1; q++) {
      const x0 = q * 2.1 - dir * 0.5;
      poly(c, st, [zz - 0.02, x0, 0.8, zz - 0.02, x0 + dir * 0.45, 0.8, zz - 0.02, x0 + dir * 1.25, 1.7, zz - 0.02, x0 + dir * 0.45, 2.6, zz - 0.02, x0, 2.6, zz - 0.02, x0 + dir * 0.8, 1.7], hot ? '#FFE45C' : '#F08A1D', blink);
    }
    // the side that stays closed has a wall as well
    box(c, st, o.z - 2.6, o.z + 3.2, dir > 0 ? -4.4 : 3.6, dir > 0 ? -3.6 : 4.4, 0, 2.4, pal.stone2);
  }
}

function scenery(c: SkCanvas, z: number, side: number, i: number, pal: Pal) {
  const s = streetAt(z);
  const q = hash(i * 3.7);
  const x = side * (4.9 + q * 3.2);
  look(s, z, x);
  const d = P.d;
  if (d < -2 || d > VIEW + 8) return;
  const kind = Math.floor(hash(i * 9.1) * 3);
  if (pal.place !== 5 && d > 1) shadow(c, z, x, 1.5, 0.2 * (1 - fogOf(d)), 0);
  const puff = (dx: number, y: number, rad: number, color: string) => {
    const p = spot(z, x + dx, y, s);
    if (p) c.drawCircle(p.x, p.y, rad * p.k, fill(hazy(color, d)));
  };
  const spike = (dx: number, wd: number, ht: number, color: string) => {
    poly(c, s, [z, x + dx - wd, 0, z, x + dx, ht, z, x + dx, 0], hazy(color, d));
    poly(c, s, [z, x + dx + wd, 0, z, x + dx, ht, z, x + dx, 0], mix(hazy(color, d), '#000000', 0.2));
  };
  const dark = mix(pal.plant, '#000000', 0.25);
  if (pal.place === 0) {
    if (kind < 2) {
      box(c, s, z, z + 0.4, x - 0.2, x + 0.2, 0, 2.6 + q * 2, '#6B4526');
      puff(-0.8, 3.2 + q * 2, 1.2, dark);
      puff(0.8, 3 + q * 2, 1.2, dark);
      puff(0, 3.9 + q * 2, 1.5, pal.plant);
    } else {
      box(c, s, z, z + 1, x - 0.6, x + 0.6, 0, 1.8 + q * 2.4, pal.stone);
      puff(0, 1.9 + q * 2.4, 0.5, pal.plant);
    }
  } else if (pal.place === 1) {
    if (kind === 0) {
      box(c, s, z, z + 0.2, x - 0.1, x + 0.1, 0, 5.4, '#5A5F6B');
      box(c, s, z, z + 0.2, side > 0 ? x - 1.6 : x, side > 0 ? x : x + 1.6, 5.1, 5.3, '#5A5F6B');
      puff(-side * 1.5, 4.9, 0.28, '#FFE45C');
    } else box(c, s, z, z + 4.6, x - 1 + side * 0.6, x + 1 + side * 0.6, 0, kind === 1 ? 2.2 : 4.4, ['#D8653A', '#3A8C6E', '#C9A23A', '#4A6FB5'][i & 3]);
  } else if (pal.place === 2) {
    if (kind === 0) spike(side * 1.5, 2.6, 3 + q * 2, pal.stone);
    else if (kind === 1) {
      box(c, s, z, z + 0.9, x - 0.45, x + 0.45, 0, 3.6 + q, pal.stone);
      panel(c, s, z - 0.01, x - 0.25, x + 0.25, 2.2, 2.6, pal.glow, 0.8);
      panel(c, s, z - 0.01, x - 0.15, x + 0.15, 1.2, 1.9, '#5A3A1A', 0.6);
    } else {
      box(c, s, z, z + 0.3, x - 0.25, x + 0.25, 0, 2.2, pal.plant);
      box(c, s, z, z + 0.3, x - 0.9, x - 0.25, 0.9, 1.2, pal.plant);
      box(c, s, z, z + 0.3, x - 0.9, x - 0.6, 1.2, 1.8, pal.plant);
    }
  } else if (pal.place === 3) {
    if (kind === 0) {
      spike(0, 0.9, 3.4 + q * 2, pal.stone);
      spike(0.9, 0.5, 1.8, '#C9ECFF');
    } else if (kind === 1) {
      box(c, s, z, z + 0.3, x - 0.15, x + 0.15, 0, 0.9, '#6B4B3A');
      spike(0, 1.3, 3.6 + q, pal.plant);
      spike(0, 0.7, 3.7 + q, '#F4FAFF');
    } else {
      box(c, s, z, z + 0.9, x - 0.5, x + 0.5, 0, 3.4, pal.stone);
      puff(0, 3.7, 0.55, '#E4F6FF');
    }
  } else if (pal.place === 4) {
    if (kind === 0) spike(0, 1.6, 3 + q * 2.5, pal.stone2);
    else if (kind === 1) {
      box(c, s, z, z + 0.8, x - 0.4, x + 0.4, 0, 1.4, pal.stone);
      puff(0, 1.8 + 0.1 * Math.sin(clock * 9 + i), 0.5, '#FF7A2A');
      puff(0, 1.75, 0.28, '#FFE45C');
    } else {
      box(c, s, z, z + 1.4, x - 0.7, x + 0.7, 0, 4 + q, pal.stone2);
      panel(c, s, z - 0.01, x - 0.35, x + 0.35, 1, 2.2, '#FF8A2A', 0.9);
    }
  } else if (pal.place === 5) {
    const y = 0.4 + Math.sin(clock + i) * 0.25 + q * 1.5;
    puff(side * 1.4, y - 0.4, 1.1, '#A98B6A');
    puff(side * 1.4 - 0.8, y, 0.7, pal.plant);
    puff(side * 1.4 + 0.8, y, 0.7, pal.plant);
    puff(side * 1.4, y + 0.3, 0.95, pal.plant);
    if (kind === 0) box(c, s, z, z + 0.5, x - 0.2, x + 0.2, 0, 3.2, pal.stone);
  } else if (pal.place === 6) {
    if (kind === 0) {
      box(c, s, z, z + 0.9, x - 0.45, x + 0.45, 0, 3.4 + q, pal.stone);
      box(c, s, z - 0.1, z + 1, x - 0.65, x + 0.65, 3.4 + q, 3.8 + q, pal.edge);
    } else if (kind === 1) for (let b = 0; b < 3; b++) puff((b - 1) * 0.7, 0.6 + b * 0.5, 0.6, b % 2 ? pal.plant : '#FFB05C');
    else for (let b = -1; b <= 1; b++) spike(b * 0.6 + Math.sin(clock * 1.5 + i + b) * 0.2, 0.25, 2.4 + q, '#2FB56A');
    puff(0.6, 2 + ((clock * 0.8 + q * 5) % 4), 0.12, '#E0FFFB');
  } else {
    const ht = 5 + q * 7;
    box(c, s, z, z + 3.4, x - 1.2 + side, x + 1.2 + side, 0, ht, pal.stone2);
    if (d < 55) for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) if (hash(i * 5 + a * 2 + b) < 0.7) panel(c, s, z - 0.01, x + side - 0.8 + b * 0.9, x + side - 0.2 + b * 0.9, 0.9 + a * 1.2, 1.5 + a * 1.2, (a + b) % 2 ? pal.glow : '#FFD86B', 0.85);
    if (kind === 0) panel(c, s, z - 0.02, x + side - 1.1, x + side + 1.1, ht - 1.1, ht - 0.5, pal.edge);
  }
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
    const spin = Math.abs(Math.cos(clock * 4 + i * 0.5));
    const rad = 0.3 * s.k, ww = Math.max(rad * 0.2, rad * spin);
    if (s.d < 26) c.drawOval(rect(s.x - ww * 1.25, s.y - rad * 1.2, ww * 2.5, rad * 2.4), fill('#8A5200'));
    c.drawOval(rect(s.x - ww, s.y - rad, ww * 2, rad * 2), fill('#FFC83D'));
    if (s.d < 26) c.drawOval(rect(s.x - ww * 0.55, s.y - rad * 0.6, ww * 1.1, rad * 1.2), fill('#FFEFA0'));
    return;
  }
  const bob = Math.sin(clock * 4) * 0.12 * s.k;
  const rad = 0.52 * s.k, cy = s.y + bob - 0.2 * s.k;
  const tint = p.p === 'magnet' ? '#FF5A5F' : p.p === 'shield' ? '#4FC3FF' : p.p === 'wings' ? '#FFFFFF' : p.p === 'heart' ? '#FF4F7B' : '#7CF2FF';
  c.drawCircle(s.x, cy, rad * (1.5 + 0.15 * Math.sin(clock * 6)), fill(tint, 0.3));
  c.drawCircle(s.x, cy, rad, fill('#10343A'));
  c.drawCircle(s.x, cy, rad, stroke(tint, rad * 0.16));
  if (p.p === 'magnet') magnetArt(c, s.x, cy, rad * 0.55);
  else if (p.p === 'shield') shieldArt(c, s.x, cy, rad * 0.6);
  else if (p.p === 'wings') wingsArt(c, s.x, cy, rad * 0.7, 0.2);
  else if (p.p === 'heart') {
    c.drawCircle(s.x - rad * 0.22, cy - rad * 0.14, rad * 0.28, fill(tint));
    c.drawCircle(s.x + rad * 0.22, cy - rad * 0.14, rad * 0.28, fill(tint));
    tri(c, s.x - rad * 0.46, cy, s.x + rad * 0.46, cy, s.x, cy + rad * 0.52, tint);
  } else {
    c.drawCircle(s.x, cy, rad * 0.6, fill('#7CF2FF'));
    c.drawCircle(s.x - rad * 0.15, cy - rad * 0.15, rad * 0.25, fill('#FFFFFF'));
  }
}
function tri(c: SkCanvas, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, color: string, a = 1) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(x0, y0);
  pb.lineTo(x1, y1);
  pb.lineTo(x2, y2);
  pb.close();
  c.drawPath(pb.build(), fill(color, a));
}
function magnetArt(c: SkCanvas, x: number, y: number, s: number) {
  c.drawLine(x - s * 0.7, y - s * 0.7, x - s * 0.7, y + s * 0.2, stroke('#FF5A5F', s * 0.5));
  c.drawLine(x + s * 0.7, y - s * 0.7, x + s * 0.7, y + s * 0.2, stroke('#FF5A5F', s * 0.5));
  c.drawLine(x - s * 0.6, y + s * 0.5, x + s * 0.6, y + s * 0.5, stroke('#FF5A5F', s * 0.6));
  c.drawLine(x - s * 0.7, y - s * 0.85, x - s * 0.7, y - s * 0.7, stroke('#FFFFFF', s * 0.5));
  c.drawLine(x + s * 0.7, y - s * 0.85, x + s * 0.7, y - s * 0.7, stroke('#FFFFFF', s * 0.5));
}
function shieldArt(c: SkCanvas, x: number, y: number, s: number) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(x - s * 0.8, y - s * 0.7);
  pb.lineTo(x, y - s);
  pb.lineTo(x + s * 0.8, y - s * 0.7);
  pb.lineTo(x + s * 0.65, y + s * 0.4);
  pb.lineTo(x, y + s);
  pb.lineTo(x - s * 0.65, y + s * 0.4);
  pb.close();
  c.drawPath(pb.build(), fill('#4FC3FF'));
  c.drawLine(x, y - s * 0.6, x, y + s * 0.5, stroke('#FFFFFF', s * 0.2));
  c.drawLine(x - s * 0.4, y - s * 0.15, x + s * 0.4, y - s * 0.15, stroke('#FFFFFF', s * 0.2));
}
function wingsArt(c: SkCanvas, x: number, y: number, s: number, flap: number) {
  for (const d of [-1, 1])
    for (let q = 0; q < 3; q++) {
      const a = -0.75 + q * 0.42 + flap;
      c.drawLine(x + d * s * 0.15, y, x + d * s * (1.25 - q * 0.2) * Math.cos(a), y + s * (1.25 - q * 0.2) * Math.sin(a), stroke(q === 1 ? '#DDF3FF' : '#FFFFFF', s * 0.32));
    }
}

function gate(c: SkCanvas, z: number, pal: Pal) {
  const s = streetAt(z);
  box(c, s, z, z + 1, -3.7, -2.9, 0, 5.2, '#E0A92E');
  box(c, s, z, z + 1, 2.9, 3.7, 0, 5.2, '#E0A92E');
  // light pours out of the open gate
  panel(c, s, z + 0.6, -2.9, 2.9, 0, 4.4, '#FFF6C8', 0.35 + 0.1 * Math.sin(clock * 4));
  box(c, s, z - 0.1, z + 1.1, -4, 4, 4.4, 5.6, '#FFCF4A');
  for (let q = -2; q <= 2; q++) panel(c, s, z - 0.12, q * 1.3 - 0.3, q * 1.3 + 0.3, 4.7, 5.3, q % 2 ? pal.glow : '#FFFFFF');
}
function flag(c: SkCanvas, z: number) {
  const s = streetAt(z);
  poly(c, s, [z, -3, 0.02, z + 0.5, -3, 0.02, z + 0.5, 3, 0.02, z, 3, 0.02], '#FFE45C', 0.8);
  box(c, s, z, z + 0.15, 3.3, 3.45, 0, 3.4, '#FFFFFF');
  poly(c, s, [z, 3.3, 3.4, z, 1.9 + 0.1 * Math.sin(clock * 6), 3, z, 3.3, 2.5], '#FF5A5F');
}
function bit(c: SkCanvas, b: Bit) {
  const s = spot(b.z, b.x, b.y);
  if (s) c.drawCircle(s.x, s.y, b.r * s.k * (1 - (b.t / b.life) * 0.5), fill(b.color, 0.85 * (1 - b.t / b.life)));
}

/** The stone giant runs ahead of the hero, facing them, and throws boulders. Four looks, one after another. */
function giant(c: SkCanvas, r: Run, pal: Pal) {
  const kind = Math.floor(r.lv.n / 10) % 4;
  const z = r.z + 26 + r.orbs * 0.4;
  const s = spot(z, Math.sin(clock * 0.9) * 1.1, 0);
  if (!s) return;
  const k = s.k * 1.15, step = Math.sin(clock * 8);
  const y = s.y - Math.abs(step) * 0.25 * k;
  const x = s.x + bossHit * Math.sin(clock * 60) * 0.25 * k;
  const body = bossHit > 0 ? '#FFFFFF' : ['#8C8F98', '#C4703A', '#5F9ED0', '#7C5AB8'][kind];
  const dark = bossHit > 0 ? '#E0F6FF' : mix(body, '#000000', 0.35);
  const eye = ['#5CF2D0', '#FFE45C', '#FFFFFF', '#FF5AD8'][kind];
  c.drawOval(rect(s.x - 2.4 * k, s.y - 0.4 * k, 4.8 * k, 0.8 * k), fill('#000000', 0.3));
  c.drawRRect(rrect(x - 1.5 * k, y - (1.7 + step * 0.3) * k, 1.1 * k, 1.7 * k, 0.3 * k), fill(dark));
  c.drawRRect(rrect(x + 0.4 * k, y - (1.7 - step * 0.3) * k, 1.1 * k, 1.7 * k, 0.3 * k), fill(dark));
  // arms: one is raised, ready to throw
  c.drawLine(x - 1.9 * k, y - 4 * k, x - 3 * k, y - (4.6 + 1.6 * Math.max(0, Math.sin(clock * 3))) * k, stroke(dark, 0.95 * k));
  c.drawLine(x + 1.9 * k, y - 4 * k, x + 3 * k, y - (2.6 + 1.2 * Math.max(0, -Math.sin(clock * 3))) * k, stroke(dark, 0.95 * k));
  c.drawRRect(rrect(x - 2.1 * k, y - 4.7 * k, 4.2 * k, 3.4 * k, 0.8 * k), fill(body));
  // the glowing core: every orb cracks it further
  const hurtBy = r.lv.orbs ? r.orbs / r.lv.orbs : 0;
  c.drawCircle(x, y - 3 * k, 0.75 * k, fill(eye, 0.4 + 0.3 * Math.sin(clock * 6)));
  c.drawCircle(x, y - 3 * k, 0.45 * k, fill('#FFFFFF', 0.9 - hurtBy * 0.6));
  for (let q = 0; q < Math.ceil(hurtBy * 5); q++) {
    const a = q * 1.26 + 0.4;
    c.drawLine(x + Math.cos(a) * 0.7 * k, y - 3 * k + Math.sin(a) * 0.7 * k, x + Math.cos(a + 0.2) * 1.6 * k, y - 3 * k + Math.sin(a + 0.2) * 1.5 * k, stroke('#1A1A22', 0.13 * k));
  }
  c.drawRRect(rrect(x - 1.25 * k, y - 6.6 * k, 2.5 * k, 2.1 * k, 0.6 * k), fill(mix(body, '#FFFFFF', 0.12)));
  if (kind === 1) for (const d of [-1, 1]) tri(c, x + d * 0.6 * k, y - 6.4 * k, x + d * 1.25 * k, y - 6.2 * k, x + d * 1.7 * k, y - 7.9 * k, '#F6E3B0');
  else if (kind === 2) for (let q = -2; q <= 2; q++) tri(c, x + (q * 0.5 - 0.25) * k, y - 6.5 * k, x + (q * 0.5 + 0.25) * k, y - 6.5 * k, x + q * 0.55 * k, y - (7.6 + (q ? 0 : 0.5)) * k, '#E6FAFF');
  else if (kind === 3) c.drawRRect(rrect(x - 1.5 * k, y - 7 * k, 3 * k, 0.6 * k, 0.2 * k), fill('#FFCF4A'));
  else for (const d of [-1, 1]) c.drawCircle(x + d * 0.8 * k, y - 6.6 * k, 0.55 * k, fill('#4F9A4E'));
  c.drawRRect(rrect(x - 0.95 * k, y - 5.9 * k, 0.65 * k, 0.4 * k, 0.12 * k), fill('#15151C'));
  c.drawRRect(rrect(x + 0.3 * k, y - 5.9 * k, 0.65 * k, 0.4 * k, 0.12 * k), fill('#15151C'));
  c.drawCircle(x - 0.62 * k, y - 5.7 * k, 0.16 * k, fill(eye));
  c.drawCircle(x + 0.62 * k, y - 5.7 * k, 0.16 * k, fill(eye));
  c.drawRRect(rrect(x - 0.6 * k, y - 5.1 * k, 1.2 * k, (0.15 + 0.2 * Math.max(0, step)) * k, 0.1 * k), fill('#15151C'));
}

/** The beast behind the hero: only its horns show at first; after a stumble it looms over the bottom of the screen. */
function beast(c: SkCanvas, r: Run, v: View3) {
  const near = r.near / BEAST_T;
  const u = Math.min(v.w, v.h) * 0.0026 * 100;
  const up = near > 0 ? 0.55 + 0.45 * ease(Math.min(1, near * 3)) : 0.5;
  const x = v.w / 2 + Math.sin(clock * 3) * u * 0.18 + r.x * u * 0.15;
  const y = v.h + u * 1.25 - up * u * 1.55 + Math.abs(Math.sin(clock * 9)) * u * 0.06;
  const a = near > 0 ? 0.93 : 0.8;
  for (const d of [-1, 1]) {
    tri(c, x + d * u * 0.5, y - u * 0.55, x + d * u * 0.95, y - u * 0.3, x + d * u * 1.15, y - u * 1.15, '#E9D9B0', a);
    // claws reach in from the sides
    if (near > 0) for (let q = 0; q < 3; q++) tri(c, x + d * u * (1.5 + q * 0.22), v.h, x + d * u * (1.68 + q * 0.22), v.h, x + d * u * (1.45 + q * 0.2), v.h - u * (0.5 + 0.15 * Math.sin(clock * 10 + q)) * near, '#E9D9B0', a);
  }
  c.drawOval(rect(x - u, y - u * 0.75, u * 2, u * 2), fill('#241C2E', a));
  for (let q = -3; q <= 3; q++) tri(c, x + (q * 0.26 - 0.16) * u, y - u * 0.6 + Math.abs(q) * u * 0.07, x + (q * 0.26 + 0.16) * u, y - u * 0.6 + Math.abs(q) * u * 0.07, x + q * 0.3 * u, y - u * 0.98 + Math.abs(q) * u * 0.1, '#33283F', a);
  for (const d of [-1, 1]) {
    c.drawOval(rect(x + d * u * 0.42 - u * 0.2, y - u * 0.32, u * 0.4, u * 0.26), fill('#FF4A2A', a));
    c.drawOval(rect(x + d * u * 0.42 - u * 0.05, y - u * 0.31, u * 0.1, u * 0.24), fill('#1A0A08', a));
  }
}

/** The hero from behind. */
function heroArt(c: SkCanvas, r: Run, at: { X: number; Y: number }, lk: Look) {
  const X = at.X - cam.X, Y = at.Y - cam.Y;
  const d = Math.max(NEAR, X * cam.fx + Y * cam.fy);
  const k = cam.f / d;
  const sx = cam.cx + (X * cam.fy - Y * cam.fx) * k;
  const ground = cam.hor + cam.up * k;
  const H = HEROES[lk.hero] ?? HEROES[0];
  const skin = SKINS[lk.skin] ?? SKINS[1];
  const y = ground - r.y * k;
  if (r.respawn <= 0 && r.y > -0.2) {
    const a = 0.35 - Math.min(0.2, r.y * 0.06);
    c.drawOval(rect(sx - 0.45 * k, ground - 0.1 * k, 0.9 * k, 0.24 * k), fill('#000000', a));
  }
  if (r.invuln > 0 && Math.floor(clock * 14) % 2 === 0 && !r.over && r.hits + (r.shield ? 1 : 0) > 0) return; // blinks while safe
  const lean = Math.max(-1, Math.min(1, (r.lane * LW - r.x) / LW));
  const ph = r.z * 1.9;
  const slide = r.slideT > 0 && !r.air;
  c.save();
  c.translate(sx, y);
  c.rotate(r.over ? Math.min(80, r.endT * 260) : lean * 16, 0, 0);
  const s = k;
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, color: string) => c.drawLine(x0 * s, -y0 * s, x1 * s, -y1 * s, stroke(color, w * s));
  const dark = mix(H.pants, '#000000', 0.25);
  let hip = 0.82, chest = 1.32, head = 1.62;
  if (slide) {
    // sliding: low, legs stretched ahead
    line(-0.14, 0.2, -0.3, 0.42, 0.17, dark);
    line(0.14, 0.2, 0.3, 0.38, 0.17, H.pants);
    c.drawCircle(-0.32 * s, -0.46 * s, 0.1 * s, fill(H.shoes));
    c.drawCircle(0.32 * s, -0.42 * s, 0.1 * s, fill(H.shoes));
    hip = 0.18;
    chest = 0.42;
    head = 0.7;
    line(-0.24, 0.45, -0.5, 0.12, 0.13, skin);
    line(0.24, 0.45, 0.5, 0.12, 0.13, skin);
  } else if (r.air) {
    const t = r.fly > 0 ? 0.12 : 0.3;
    line(-0.13, hip, -0.2, hip - t, 0.18, dark);
    line(-0.2, hip - t, -0.16, hip - t - 0.22, 0.16, dark);
    line(0.13, hip, 0.22, hip - 0.38, 0.18, H.pants);
    line(0.22, hip - 0.38, 0.16, hip - 0.66, 0.16, H.pants);
    c.drawCircle(-0.16 * s, -(hip - t - 0.28) * s, 0.11 * s, fill(H.shoes));
    c.drawCircle(0.16 * s, -(hip - 0.72) * s, 0.11 * s, fill(H.shoes));
    line(-0.26, chest, -0.5, chest + 0.28, 0.13, H.shirt);
    line(0.26, chest, 0.5, chest + 0.28, 0.13, H.shirt);
    c.drawCircle(-0.52 * s, -(chest + 0.34) * s, 0.08 * s, fill(skin));
    c.drawCircle(0.52 * s, -(chest + 0.34) * s, 0.08 * s, fill(skin));
  } else {
    for (const d2 of [-1, 1]) {
      // each foot: up behind, then forward and down
      const p = Math.sin(ph + (d2 > 0 ? 0 : Math.PI));
      const lift = Math.max(0, p) * 0.42;
      line(d2 * 0.13, hip, d2 * 0.17, hip * 0.52 + lift * 0.35, 0.18, d2 < 0 ? dark : H.pants);
      line(d2 * 0.17, hip * 0.52 + lift * 0.35, d2 * 0.14, 0.12 + lift, 0.15, d2 < 0 ? dark : H.pants);
      c.drawRRect(rrect((d2 * 0.14 - 0.1) * s, -(0.17 + lift) * s, 0.2 * s, (0.16 + lift * 0.3) * s, 0.07 * s), fill(H.shoes));
      const q = Math.sin(ph + (d2 > 0 ? Math.PI : 0));
      line(d2 * 0.27, chest, d2 * 0.42, chest - 0.26, 0.13, H.shirt);
      line(d2 * 0.42, chest - 0.26, d2 * (0.34 + 0.06 * q), chest - 0.2 + 0.26 * q, 0.11, skin);
    }
    const bob = Math.abs(Math.cos(ph)) * 0.05;
    hip += bob;
    chest += bob;
    head += bob;
  }
  if (r.fly > 0) wingsArt(c, 0, -chest * s, 0.85 * s, Math.sin(clock * 11) * 0.35);
  // body and backpack
  const top = chest + 0.13;
  c.drawRRect(rrect(-0.27 * s, -top * s, 0.54 * s, (top - hip + 0.08) * s, 0.13 * s), fill(H.shirt));
  c.drawRRect(rrect(-0.26 * s, -(hip + 0.06) * s, 0.52 * s, 0.12 * s, 0.05 * s), fill(H.trim));
  if (!slide) {
    c.drawRRect(rrect(-0.2 * s, -(top - 0.04) * s, 0.4 * s, 0.42 * s, 0.1 * s), fill(H.pack));
    c.drawRRect(rrect(-0.14 * s, -(top - 0.22) * s, 0.28 * s, 0.18 * s, 0.05 * s), fill(mix(H.pack, '#FFFFFF', 0.22)));
  }
  headArt(c, 0, -head * s, 0.21 * s, H, skin, ph);
  c.restore();
  // what the hero carries right now
  const mid = y - (slide ? 0.45 : 0.95) * k;
  if (r.shield) {
    c.drawCircle(sx, mid, 1.05 * k, fill('#4FC3FF', 0.16));
    c.drawCircle(sx, mid, 1.05 * k, stroke('#9BE4FF', 0.06 * k, 0.6 + 0.3 * Math.sin(clock * 5)));
  }
  if (r.magnet > 0) for (let q = 0; q < 3; q++) {
    const t = (clock * 1.4 + q / 3) % 1;
    c.drawCircle(sx, mid, (1.8 - 1.5 * t) * k, stroke('#FF8A8F', 0.05 * k, t * 0.6 * Math.min(1, r.magnet)));
  }
}
function headArt(c: SkCanvas, x: number, y: number, R: number, H: (typeof HEROES)[number], skin: string, ph: number) {
  c.drawRect(rect(x - R * 0.35, y + R * 0.7, R * 0.7, R * 0.6), fill(skin));
  c.drawCircle(x - R * 0.98, y + R * 0.1, R * 0.22, fill(skin));
  c.drawCircle(x + R * 0.98, y + R * 0.1, R * 0.22, fill(skin));
  c.drawCircle(x, y, R, fill(H.hair));
  const k = H.hat;
  if (k === 'band') {
    c.drawRRect(rrect(x - R, y - R * 0.25, R * 2, R * 0.42, R * 0.15), fill(H.hatColor));
    c.drawLine(x + R * 0.2, y, x + R * (0.9 + 0.3 * Math.sin(ph)), y + R * 1.1, stroke(H.hatColor, R * 0.25));
    c.drawLine(x + R * 0.1, y, x + R * (0.3 + 0.3 * Math.sin(ph + 1)), y + R * 1.3, stroke(H.hatColor, R * 0.22));
  } else if (k === 'explorer') {
    c.drawOval(rect(x - R * 1.7, y - R * 0.55, R * 3.4, R * 0.9), fill(H.hatColor));
    c.drawRRect(rrect(x - R * 0.95, y - R * 1.35, R * 1.9, R * 1.2, R * 0.5), fill(mix(H.hatColor, '#FFFFFF', 0.12)));
    c.drawRect(rect(x - R * 0.95, y - R * 0.5, R * 1.9, R * 0.25), fill('#4A2C17'));
  } else if (k === 'cap') {
    c.drawRRect(rrect(x - R * 1.02, y - R * 1.1, R * 2.04, R * 1.2, R * 0.7), fill(H.hatColor));
    c.drawCircle(x, y - R * 1.08, R * 0.16, fill(H.trim));
  } else if (k === 'hood') {
    c.drawCircle(x, y - R * 0.05, R * 1.22, fill(H.hatColor));
    tri(c, x - R * 0.7, y - R * 0.9, x + R * 0.7, y - R * 0.9, x + R * 0.2 * Math.sin(ph), y - R * 1.9, H.hatColor);
  } else if (k === 'bun') {
    c.drawCircle(x, y - R * 1.15, R * 0.5, fill(H.hair));
    c.drawRRect(rrect(x - R * 0.55, y - R * 0.98, R * 1.1, R * 0.3, R * 0.1), fill(H.hatColor));
  } else if (k === 'goggles') {
    c.drawRRect(rrect(x - R * 1.05, y - R * 1.05, R * 2.1, R * 1.35, R * 0.8), fill(H.hatColor));
    c.drawRect(rect(x - R * 1.05, y - R * 0.35, R * 2.1, R * 0.22), fill('#E9C25C'));
  } else if (k === 'horns') {
    c.drawRRect(rrect(x - R * 1.05, y - R * 1.15, R * 2.1, R * 1.25, R * 0.8), fill(H.hatColor));
    for (const d of [-1, 1]) tri(c, x + d * R * 0.8, y - R * 0.6, x + d * R * 0.95, y - R * 0.1, x + d * R * 1.75, y - R * 1.3, '#F6EBD0');
  } else if (k === 'mask') {
    for (let q = -2; q <= 2; q++) tri(c, x + (q * 0.4 - 0.25) * R, y - R * 0.6, x + (q * 0.4 + 0.25) * R, y - R * 0.6, x + q * 0.6 * R, y - (1.9 - Math.abs(q) * 0.25) * R, q % 2 ? '#FFD23F' : H.hatColor);
    c.drawRRect(rrect(x - R, y - R * 0.3, R * 2, R * 0.3, R * 0.1), fill('#FFD23F'));
  } else if (k === 'crown') {
    c.drawRect(rect(x - R * 0.95, y - R * 1.1, R * 1.9, R * 0.5), fill(H.hatColor));
    for (let q = -1; q <= 1; q++) tri(c, x + (q * 0.63 - 0.32) * R, y - R * 1.05, x + (q * 0.63 + 0.32) * R, y - R * 1.05, x + q * 0.63 * R, y - R * 1.8, H.hatColor);
    c.drawCircle(x, y - R * 0.85, R * 0.16, fill('#E5383B'));
  } else {
    c.drawRRect(rrect(x - R * 1.02, y - R * 0.95, R * 2.04, R * 1.9, R * 0.45), fill(H.hatColor));
    c.drawLine(x, y - R * 0.9, x, y - R * 1.6, stroke('#5E6E82', R * 0.16));
    c.drawCircle(x, y - R * 1.7, R * 0.26, fill(Math.sin(clock * 8) > 0 ? '#FF4FA3' : '#FFD0E6'));
  }
}
