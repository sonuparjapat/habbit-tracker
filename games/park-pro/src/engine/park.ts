/**
 * Park Pro engine: parking lots, the car's physics, a route planner and a robot driver.
 * Pure TypeScript with no React, so the tests (and the level builder script) can run it in Node.
 *
 * Units are metres and seconds. The lot is a portrait rectangle; x grows to the right, y grows DOWN
 * the screen. A heading of 0 points up the screen and grows clockwise (π/2 = right).
 */

// ---------- shapes ----------
export type Rect = { x: number; y: number; w: number; h: number }; // axis-aligned, x/y = top-left corner
export type ObKind = 'wall' | 'car' | 'cone' | 'pillar' | 'planter' | 'kerb';
/** Something you must not hit. Parked cars also store which way they face (0 up, 1 right, 2 down, 3 left) and a paint colour. */
export type Obstacle = Rect & { kind: ObKind; face?: number; paint?: number };
/** Where the car must stop. face = which way the car must point (quarter turns, 0 = up). */
export type Bay = Rect & { face: number };
export type Pose = { x: number; y: number; h: number }; // centre of the car + heading

export type Vehicle = 'hatch' | 'sedan' | 'van' | 'truck';
export const VEHICLES: Record<Vehicle, { len: number; wid: number; name: string; acc: number; top: number }> = {
  hatch: { len: 3.9, wid: 1.75, name: 'Hatchback', acc: 3.6, top: 7 },
  sedan: { len: 4.5, wid: 1.85, name: 'Saloon', acc: 3.4, top: 7 },
  van: { len: 5.3, wid: 2.0, name: 'Van', acc: 3.0, top: 6.5 },
  truck: { len: 7.0, wid: 2.3, name: 'Lorry', acc: 2.5, top: 6 },
};

/** New ideas, each explained by a card the first time it appears. */
export type Twist = 'rows' | 'reverse' | 'timed' | 'side' | 'parallel' | 'van' | 'lanes' | 'truck' | 'pillars' | 'coins' | 'night' | 'mirror' | 'careful' | 'boss';

export type Lot = {
  id: string;
  num: number; // level number (0 for the daily lot)
  w: number;
  h: number;
  vehicle: Vehicle;
  start: Pose;
  bay: Bay;
  spots: Rect[]; // painted bays, for the look
  obstacles: Obstacle[];
  tol: number; // how straight the car must be in the bay (radians either way)
  hard: boolean;
  timed: boolean;
  maxScratches: number; // 0 = no limit
  news: Twist | null;
  par: number; // seconds for three stars (filled in from the level table)
  limit: number; // seconds allowed on timed levels (0 = no clock)
  boss: boolean; // a Rush Hour: every 10th level
  night: boolean; // night parking: only the headlights and the bay lights show (screen-only)
  mirror: boolean; // mirror steering: the wheel turns the other way (screen-only)
  /** Bonus coins on the robot's route (filled in from the level table). */
  coins: { x: number; y: number }[];
};

// ---------- small helpers ----------
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** The difference between two angles, from -π to π. */
export const angleDiff = (a: number, b: number) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const dirX = (h: number) => Math.sin(h);
const dirY = (h: number) => -Math.cos(h);

/** The four corners of a car standing at pose p. */
export function corners(p: Pose, len: number, wid: number) {
  const fx = dirX(p.h) * (len / 2), fy = dirY(p.h) * (len / 2); // to the front
  const sx = -dirY(p.h) * (wid / 2), sy = dirX(p.h) * (wid / 2); // to the right side
  return [
    { x: p.x + fx + sx, y: p.y + fy + sy },
    { x: p.x + fx - sx, y: p.y + fy - sy },
    { x: p.x - fx - sx, y: p.y - fy - sy },
    { x: p.x - fx + sx, y: p.y - fy + sy },
  ];
}

/** Does a car at pose p overlap rectangle r? (Separating-axis test: a rotated box against a straight one.) */
export function carHitsRect(p: Pose, len: number, wid: number, r: Rect) {
  const cs = corners(p, len, wid);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const c of cs) {
    minX = Math.min(minX, c.x);
    maxX = Math.max(maxX, c.x);
    minY = Math.min(minY, c.y);
    maxY = Math.max(maxY, c.y);
  }
  if (maxX <= r.x || minX >= r.x + r.w || maxY <= r.y || minY >= r.y + r.h) return false;
  // the car's own two axes
  const rc = [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
  const axes = [
    { x: dirX(p.h), y: dirY(p.h), half: len / 2 },
    { x: -dirY(p.h), y: dirX(p.h), half: wid / 2 },
  ];
  for (const a of axes) {
    const c0 = p.x * a.x + p.y * a.y;
    let lo = Infinity, hi = -Infinity;
    for (const q of rc) {
      const d = q.x * a.x + q.y * a.y - c0;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    if (hi <= -a.half || lo >= a.half) return false;
  }
  return true;
}

/** Does the car at pose p hit anything, or leave the lot? */
export function collides(lot: Lot, p: Pose) {
  const v = VEHICLES[lot.vehicle];
  for (const c of corners(p, v.len, v.wid)) if (c.x < 0 || c.y < 0 || c.x > lot.w || c.y > lot.h) return true;
  for (const o of lot.obstacles) if (carHitsRect(p, v.len, v.wid, o)) return true;
  return false;
}

/** Is the car fully inside the bay and pointing the right way? */
export function inBay(lot: Lot, p: Pose, shrink = 0) {
  const v = VEHICLES[lot.vehicle];
  const b = lot.bay;
  if (Math.abs(angleDiff(p.h, (b.face * Math.PI) / 2)) > lot.tol) return false;
  for (const c of corners(p, v.len, v.wid))
    if (c.x < b.x + shrink || c.x > b.x + b.w - shrink || c.y < b.y + shrink || c.y > b.y + b.h - shrink) return false;
  return true;
}

export const bayPose = (b: Bay): Pose => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, h: (b.face * Math.PI) / 2 });

// ---------- physics ----------
export const STEP = 1 / 60;
export const MAX_ANGLE = 0.6; // full lock of the front wheels, radians (about 34°)
const STEER_RATE = 3.5; // how fast the wheel turns, full-lock fractions per second
const REVERSE_TOP = 3.2;
const BRAKE = 9;
const COAST = 1.4;
export const HOLD = 0.8; // seconds to stay still in the bay to finish
/** The car turns around its rear axle: these say where that is. */
const wheelbase = (len: number) => len * 0.62;
const rearOffset = (len: number) => len * 0.31;

export type Drive = {
  pose: Pose;
  v: number; // speed along the heading (negative = reversing)
  steer: number; // where the front wheels point now, -1..1
  time: number;
  scratches: number;
  touching: boolean; // still pressed against what it hit (so one knock counts as one scratch)
  hitAt: Pose; // where the last knock happened
  hitDir: number; // which way the car was rolling when it knocked (1 forwards, -1 backwards)
  still: number; // seconds standing inside the bay
  state: 'driving' | 'parked' | 'wrecked';
  hit: number; // impact speed this step (for the sound); the game clears it
};

export const newDrive = (lot: Lot): Drive => ({ pose: { ...lot.start }, v: 0, steer: 0, time: 0, scratches: 0, touching: false, hitAt: { ...lot.start }, hitDir: 0, still: 0, state: 'driving', hit: 0 });

/** Moves the car one step. steerIn: -1 (left) .. 1 (right). throttle: 1 forward .. -1 back (brakes first if rolling forward). */
export function step(lot: Lot, d: Drive, steerIn: number, throttle: number): Drive {
  if (d.state !== 'driving') return d;
  const V = VEHICLES[lot.vehicle];
  const s = d.steer + clamp(clamp(steerIn, -1, 1) - d.steer, -STEER_RATE * STEP, STEER_RATE * STEP);
  let v = d.v;
  if (throttle > 0.02) {
    v = v < -0.05 ? Math.min(0, v + BRAKE * throttle * STEP) : v + V.acc * throttle * STEP;
  } else if (throttle < -0.02) {
    v = v > 0.05 ? Math.max(0, v + BRAKE * throttle * STEP) : v + V.acc * 0.8 * throttle * STEP;
  } else {
    v = v > 0 ? Math.max(0, v - COAST * STEP) : Math.min(0, v + COAST * STEP);
  }
  v = clamp(v, -REVERSE_TOP, V.top);
  const next = move(d.pose, v * STEP, s, V.len);
  let out: Drive = { ...d, steer: s, v, time: d.time + STEP, hit: 0 };
  if (collides(lot, next)) {
    // a new knock counts as a scratch; a hard knock bounces back a little, a gentle push just stops
    if (!d.touching && Math.abs(v) > 0.05) out = { ...out, scratches: d.scratches + 1, hit: Math.abs(v), hitAt: d.pose, hitDir: Math.sign(v) };
    out = { ...out, v: Math.abs(v) > 1 ? -v * 0.25 : 0, touching: true };
    if (lot.maxScratches && out.scratches >= lot.maxScratches) out.state = 'wrecked';
  } else {
    // the knock is over once the driver backs away from it, or the car has moved clear
    const away = throttle * out.hitDir < -0.02 || Math.hypot(next.x - out.hitAt.x, next.y - out.hitAt.y) > 0.5;
    out = { ...out, pose: next, touching: d.touching && !away };
  }
  // parked: inside the bay, straight, and stopped for a moment
  if (inBay(lot, out.pose) && Math.abs(out.v) < 0.3) {
    out.still = d.still + STEP;
    if (out.still >= HOLD && out.state === 'driving') out.state = 'parked';
  } else out.still = 0;
  return out;
}

/** Drives a car a distance ds (negative = backwards) with the wheel at steer, turning around the rear axle. */
export function move(p: Pose, ds: number, steer: number, len: number): Pose {
  const off = rearOffset(len);
  const rx = p.x - dirX(p.h) * off, ry = p.y - dirY(p.h) * off;
  const dh = (ds / wheelbase(len)) * Math.tan(steer * MAX_ANGLE);
  const mid = p.h + dh / 2;
  const nx = rx + dirX(mid) * ds, ny = ry + dirY(mid) * ds;
  const h = p.h + dh;
  return { x: nx + dirX(h) * off, y: ny + dirY(h) * off, h };
}

/** Joystick to wheel and pedals: the car heads where the stick points; pull the stick behind the car to reverse. */
export function stickToDrive(p: Pose, sx: number, sy: number, v: number): { steer: number; throttle: number } {
  const mag = Math.min(1, Math.hypot(sx, sy));
  if (mag < 0.12) return { steer: 0, throttle: 0 };
  const want = Math.atan2(sx, -sy); // heading the stick points to
  const diff = angleDiff(want, p.h);
  // keep going the way we already roll unless the stick clearly says otherwise
  const backwards = Math.abs(diff) > (v < -0.2 ? 1.2 : 1.95);
  if (!backwards) return { steer: clamp(diff / 0.5, -1, 1), throttle: mag };
  const rearDiff = angleDiff(want, p.h + Math.PI);
  return { steer: clamp(-rearDiff / 0.5, -1, 1), throttle: -mag };
}

// ---------- stars ----------
export const starsFor = (lot: Lot, time: number, scratches: number) => (scratches === 0 && time <= lot.par ? 3 : scratches <= 2 ? 2 : 1);
/** Timed levels: the first try gets `limit`, every retry 25% more of it. */
export const timeFor = (lot: Lot, tries: number) => Math.round(lot.limit * (1 + 0.25 * Math.max(0, tries)));

// ---------- level recipe ----------
export const LEVELS = 600;
export const PER_PAGE = 20; // levels per chapter in the level list
export const isHard = (num: number) => num > 5 && num % 5 === 0;
export const isBoss = (num: number) => num >= 10 && num % 10 === 0;
/** Timed: level 6 brings the clock, then every 7th level, and every Rush Hour. */
export const isTimed = (num: number) => num === 6 || (num >= 21 && num % 7 === 1 && !isHard(num)) || isBoss(num);

/** A whole number from a level number, to mix the extra rules of later levels (the same on every phone). */
const mixOf = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 4096;
/** The screen-only rules of a level: bonus coins, night, mirror steering, "not a scratch". */
export function extrasOf(num: number): { coins: boolean; night: boolean; mirror: boolean; careful: boolean } {
  const early: Record<number, Partial<ReturnType<typeof extrasOf>>> = {
    4: { coins: true },
    8: { night: true },
    12: { mirror: true },
    17: { careful: true },
    18: { coins: true },
    19: { mirror: true },
  };
  const out = { coins: false, night: false, mirror: false, careful: false };
  if (num <= 20) return { ...out, ...early[num] };
  if (isHard(num)) return { ...out, coins: true }; // Hard levels are hard enough: just the coins
  const m = mixOf(num);
  const menu = ['coins', 'night', 'mirror', 'careful', 'coins'] as const;
  const count = num < 60 ? 1 : 1 + (m % 2);
  for (let k = 0; k < count; k++) out[menu[(m >> (k * 3 + 1)) % menu.length]] = true;
  return out;
}

type Kind = 'open' | 'row' | 'side' | 'parallel';
export type Spec = {
  kind: Kind;
  vehicle: Vehicle;
  reverse: boolean;
  lanes: boolean;
  pillars: boolean;
  spareW: number; // room either side of the car in the bay, in total
  spareL: number; // room in front and behind
  aisle: number; // free width in front of the bays
  cones: number;
  fill: number; // how many other bays already have a car (0..1)
  tol: number;
};

/** daily: the daily lots keep the gentler Hard style they were built with. */
export function specOf(num: number, relax = 0, daily = false): Spec {
  const t = Math.min(1, (num - 1) / 450); // 0 at level 1, 1 from level ~450
  const hard = isHard(num);
  const r10 = num % 10;
  let vehicle: Vehicle = num <= 30 ? 'hatch' : 'sedan';
  if (num >= 21 && (r10 === 1 || r10 === 5 || r10 === 9)) vehicle = 'van';
  if (num >= 41 && (r10 === 3 || r10 === 7)) vehicle = 'truck';
  let kind: Kind = num <= 2 ? 'open' : 'row';
  if (num >= 21 && num % 4 === 2 && !(hard && !daily)) kind = 'side'; // Hard levels are full rows, never a short side bay
  if (num >= 21 && num % 5 === 3) kind = 'parallel';
  let reverse = kind !== 'parallel' && kind !== 'open' && num >= 21 && (num % 3 === 0 || (num >= 200 && num % 2 === 0) || (hard && num >= 25));
  let lanes = kind !== 'parallel' && num >= 25 && (num % 4 === 1 || (hard && !daily && num >= 100)); // Hard levels take the long way round
  let pillars = num >= 30 && num % 6 === 4;
  // the first levels each bring something new (levels 1–2 teach the game)
  const early: Record<number, { kind?: Kind; reverse?: boolean; lanes?: boolean; pillars?: boolean; vehicle?: Vehicle }> = {
    5: { reverse: true },
    7: { kind: 'side' },
    9: { kind: 'parallel' },
    10: { reverse: true },
    11: { vehicle: 'van' },
    13: { lanes: true },
    14: { pillars: true },
    16: { vehicle: 'truck' },
    17: { kind: 'parallel' },
    18: { lanes: true },
    19: { kind: 'side' },
    20: { reverse: true, lanes: true },
  };
  const e = num <= 20 && !daily ? early[num] : undefined;
  if (e) {
    kind = e.kind ?? kind;
    vehicle = e.vehicle ?? vehicle;
    reverse = e.reverse ?? (kind !== 'parallel' && kind !== 'open' ? false : false);
    lanes = e.lanes ?? false;
    pillars = e.pillars ?? false;
  } else if (num <= 20 && !daily) {
    reverse = false;
    lanes = false;
    pillars = false;
  }
  const k = hard ? (daily ? 0.85 : 0.72) : 1; // Hard bays are much tighter
  const loose = 1 + relax * 0.15;
  const V = VEHICLES[vehicle];
  return {
    kind,
    vehicle,
    reverse,
    lanes,
    pillars,
    spareW: (1.4 - 0.7 * t) * k * loose,
    spareL: (kind === 'parallel' ? 2.8 - 1.2 * t : 1.8 - 0.8 * t) * k * loose,
    aisle: Math.max(V.len * 1.15 + 1.2, (9.5 - 3 * t) * (V.len / 4.5)) * (hard ? 0.95 : 1) * loose,
    cones: daily ? Math.min(8, Math.floor(num / 40) + (hard ? 2 : 0)) : hard ? Math.min(10, Math.floor(num / 40) + 3) : Math.min(8, Math.floor(num / 40)),
    fill: Math.min(1, 0.45 + t * 0.9 + (hard ? 0.2 : 0)),
    tol: ((12 - 4 * t) * Math.PI) / 180,
  };
}

/** The first level each idea appears on, so its card shows there. */
const FIRST: [Twist, (n: number) => boolean][] = [
  ['boss', isBoss],
  ['rows', (n) => specOf(n).kind === 'row'],
  ['coins', (n) => extrasOf(n).coins],
  ['night', (n) => extrasOf(n).night],
  ['mirror', (n) => extrasOf(n).mirror],
  ['careful', (n) => extrasOf(n).careful],
  ['reverse', (n) => specOf(n).reverse],
  ['timed', isTimed],
  ['side', (n) => specOf(n).kind === 'side'],
  ['parallel', (n) => specOf(n).kind === 'parallel'],
  ['van', (n) => specOf(n).vehicle === 'van'],
  ['lanes', (n) => specOf(n).lanes],
  ['truck', (n) => specOf(n).vehicle === 'truck'],
  ['pillars', (n) => specOf(n).pillars],
];
const firstOf = new Map<Twist, number>();
for (const [tw, test] of FIRST) {
  for (let n = 1; n <= LEVELS; n++)
    if (test(n)) {
      firstOf.set(tw, n);
      break;
    }
}
export const newsFor = (num: number): Twist | null => {
  for (const [tw, n] of firstOf) if (n === num) return tw;
  return null;
};
export const twistLevel = (tw: Twist) => firstOf.get(tw) ?? 0;

/** Builds the lot for a level from its recipe and a seed. Same inputs, same lot, on every phone. */
export function buildLot(num: number, seed: number, relax = 0, idPrefix = 'L'): Lot {
  const sp = specOf(Math.max(1, num), relax, idPrefix === 'D');
  const r = rng(num * 7919 + seed * 104729 + relax * 31 + 17);
  const V = VEHICLES[sp.vehicle];
  const big = sp.vehicle === 'truck' ? 1.3 : sp.vehicle === 'van' ? 1.1 : 1;
  const w = Math.round(16 * big * 10) / 10;
  const h = Math.round((26 * big + (sp.lanes ? 8 : 0)) * 10) / 10;
  const obstacles: Obstacle[] = [];
  const spots: Rect[] = [];
  const paint = () => Math.floor(r() * 6);
  const bw = V.wid + sp.spareW; // bay width
  const bd = V.len + sp.spareL; // bay depth
  let bay: Bay;
  const startX = () => clamp(w / 2 + (r() - 0.5) * (w - V.wid - 3), V.wid / 2 + 1, w - V.wid / 2 - 1);
  let start: Pose = { x: startX(), y: h - V.len / 2 - 1.2, h: 0 };

  if (sp.kind === 'open') {
    // a painted bay out in the open, a few cones around
    const face = num <= 2 ? 0 : num <= 6 ? (r() < 0.5 ? 1 : 3) : Math.floor(r() * 4);
    const vert = face % 2 === 0;
    const bwid = vert ? bw : bd, bhei = vert ? bd : bw;
    const bx = num === 1 ? w / 2 - bwid / 2 : 1 + r() * (w - 2 - bwid);
    const by = 1.5 + r() * (h * 0.4 - bhei);
    bay = { x: bx, y: by, w: bwid, h: bhei, face };
    if (num === 1) start = { x: w / 2, y: h - V.len / 2 - 1.2, h: 0 };
    // cones mark the bay's corners from level 4
    if (num >= 4) {
      for (const [cx, cy] of [
        [bx - 0.7, by - 0.7],
        [bx + bwid + 0.2, by - 0.7],
      ])
        obstacles.push({ kind: 'cone', x: cx, y: cy, w: 0.5, h: 0.5 });
    }
  } else if (sp.kind === 'parallel') {
    // a kerb on the left, a line of parked cars along it with one gap
    const kerb = 0.6;
    obstacles.push({ kind: 'kerb', x: 0, y: 0, w: kerb, h });
    const gap = V.len + sp.spareL;
    const laneX = kerb + 0.15;
    const gapY = 2 + r() * (h * 0.45 - gap);
    bay = { x: laneX, y: gapY, w: V.wid + Math.min(0.6, sp.spareW), h: gap, face: 0 };
    // cars in front of and behind the gap
    const pl = 4.4, pw = 1.85;
    let y = gapY - 0.25 - pl;
    while (y > -pl + 1) {
      obstacles.push({ kind: 'car', x: laneX + 0.05, y, w: pw, h: pl, face: 0, paint: paint() });
      y -= pl + 0.6 + r() * 0.8;
    }
    y = gapY + gap + 0.25;
    while (y < h - 9) {
      obstacles.push({ kind: 'car', x: laneX + 0.05, y, w: pw, h: pl, face: 0, paint: paint() });
      y += pl + 0.6 + r() * 0.8;
    }
    // the far side of the road: more parked cars at higher levels squeeze the lane
    const lane = Math.max(V.wid * 2 + 2.2, 8.5 - 3 * Math.min(1, num / 400));
    const far = laneX + V.wid + 0.4 + lane;
    if (far + 2 < w) obstacles.push({ kind: 'kerb', x: far, y: 0, w: w - far, h: h * 0.62 });
    start = { x: clamp(laneX + V.wid + lane / 2, V.wid, w - V.wid), y: h - V.len / 2 - 1.2, h: 0 };
  } else {
    // a row of bays: across the top ('row') or down the left side ('side')
    const side = sp.kind === 'side';
    const across = side ? h * 0.62 : w - 0.2; // room for bays along the row
    const n = Math.max(2, Math.floor(across / bw));
    const target = Math.floor(r() * n);
    const face = side ? (sp.reverse ? 1 : 3) : sp.reverse ? 2 : 0;
    const off = side ? 1 : (w - n * bw) / 2;
    for (let i = 0; i < n; i++) {
      const rect: Rect = side ? { x: 0.3, y: off + i * bw, w: bd, h: bw } : { x: off + i * bw, y: 0.3, w: bw, h: bd };
      spots.push(rect);
      if (i === target) {
        bay = { ...rect, face };
        continue;
      }
      // next to the target bay there is always a car from level 16; elsewhere by chance
      const near = Math.abs(i - target) === 1;
      if ((near && num >= 16) || r() < sp.fill) {
        const pl = Math.min(V.len, 4.6) * (0.92 + r() * 0.08), pw = 1.8;
        const pf = r() < 0.5 ? face : (face + 2) % 4;
        obstacles.push(
          side
            ? { kind: 'car', x: rect.x + (bd - pl) / 2, y: rect.y + (bw - pw) / 2, w: pl, h: pw, face: pf, paint: paint() }
            : { kind: 'car', x: rect.x + (bw - pw) / 2, y: rect.y + (bd - pl) / 2, w: pw, h: pl, face: pf, paint: paint() },
        );
      }
    }
    bay = bay!;
    // a wall behind the row
    if (!side) obstacles.push({ kind: 'wall', x: 0, y: 0, w, h: 0.3 });
    else obstacles.push({ kind: 'wall', x: 0, y: 0, w: 0.3, h: across + 2 });
    // the aisle: a planter strip or a row of parked cars on the far side squeezes it
    if (!side) {
      const farY = 0.3 + bd + sp.aisle;
      if (farY + 2.2 < h - V.len - 3) {
        const gapAt = r() < 0.5 ? 'left' : 'right';
        const gapW = V.wid + 3.4;
        const x0 = gapAt === 'left' ? gapW : 0;
        const x1 = gapAt === 'left' ? w : w - gapW;
        obstacles.push({ kind: 'planter', x: x0, y: farY, w: x1 - x0, h: 1.6 });
        if (gapAt === 'left') start.x = clamp(start.x, V.wid / 2 + 0.8, w * 0.5);
        else start.x = clamp(start.x, w * 0.5, w - V.wid / 2 - 0.8);
        if (sp.lanes) {
          // a second divider lower down, open at the other side: drive a zig-zag
          const y2 = farY + 1.6 + Math.max(V.len * 1.2, 5.2);
          if (y2 + 1.4 < h - V.len - 2.5) {
            const ax0 = gapAt === 'left' ? 0 : gapW, ax1 = gapAt === 'left' ? w - gapW : w;
            obstacles.push({ kind: 'planter', x: ax0, y: y2, w: ax1 - ax0, h: 1.4 });
            start.x = gapAt === 'left' ? clamp(w - gapW / 2, w * 0.5, w - V.wid / 2 - 0.8) : clamp(gapW / 2, V.wid / 2 + 0.8, w * 0.5);
          }
        }
      }
    } else {
      const farX = 0.3 + bd + sp.aisle;
      if (farX + 1.6 < w) obstacles.push({ kind: 'planter', x: farX, y: 0, w: w - farX, h: across * 0.8 });
      start.x = clamp(start.x, 0.3 + bd * 0.5, Math.min(w - V.wid / 2 - 0.8, farX - V.wid / 2 - 0.6));
    }
    if (sp.pillars) {
      // concrete pillars between some bays (a garage)
      for (let i = 1; i < n; i++) {
        if (i % 2 === 1) continue;
        const px = side ? 0.3 + bd - 0.55 : off + i * bw - 0.25;
        const py = side ? off + i * bw - 0.25 : 0.3 + bd - 0.55;
        const pr: Obstacle = { kind: 'pillar', x: px, y: py, w: 0.5, h: 0.5 };
        if (!overlapsRect(pr, bay, 0.05)) obstacles.push(pr);
      }
    }
  }

  // cones dotted about the open space, never on the bay, the start or each other
  const free = (o: Rect) => !overlapsRect(o, bay!, 0.6) && !overlapsRect(o, { x: start.x - V.wid, y: start.y - V.len / 2 - 2, w: V.wid * 2, h: V.len + 4 }, 0) && !obstacles.some((q) => overlapsRect(o, q, 0.4));
  let tries = 0;
  for (let i = 0; i < sp.cones && tries < 200; tries++) {
    const c: Obstacle = { kind: 'cone', x: 0.6 + r() * (w - 1.7), y: h * 0.25 + r() * (h * 0.6), w: 0.5, h: 0.5 };
    if (free(c)) {
      obstacles.push(c);
      i++;
    }
  }
  const lot: Lot = {
    id: `${idPrefix}${num}`,
    num,
    w,
    h,
    vehicle: sp.vehicle,
    start,
    bay: bay!,
    spots,
    obstacles,
    tol: sp.tol,
    hard: isHard(num) && idPrefix === 'L',
    timed: isTimed(num) && idPrefix === 'L',
    maxScratches: idPrefix !== 'L' ? 0 : extrasOf(num).careful ? 1 : isHard(num) ? 3 : 0,
    news: idPrefix === 'L' ? newsFor(num) : null,
    par: 60,
    limit: 0,
    boss: isBoss(num) && idPrefix === 'L',
    night: extrasOf(num).night && idPrefix === 'L',
    mirror: extrasOf(num).mirror && idPrefix === 'L',
    coins: [],
  };
  return lot;
}

function overlapsRect(a: Rect, b: Rect, pad: number) {
  return a.x < b.x + b.w + pad && a.x + a.w > b.x - pad && a.y < b.y + b.h + pad && a.y + a.h > b.y - pad;
}

// ---------- the planner: is there a way in? ----------
/** A grid of blocked 10 cm squares, grown by `margin` so the planned route keeps a little clearance. */
function blockedGrid(lot: Lot, margin: number) {
  const R = 0.1;
  const gw = Math.ceil(lot.w / R), gh = Math.ceil(lot.h / R);
  const g = new Uint8Array(gw * gh);
  const mark = (x0: number, y0: number, x1: number, y1: number) => {
    const i0 = Math.max(0, Math.floor(x0 / R)), i1 = Math.min(gw - 1, Math.floor(x1 / R));
    const j0 = Math.max(0, Math.floor(y0 / R)), j1 = Math.min(gh - 1, Math.floor(y1 / R));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * gw + i] = 1;
  };
  for (const o of lot.obstacles) mark(o.x - margin, o.y - margin, o.x + o.w + margin, o.y + o.h + margin);
  // the edge of the lot
  mark(0, 0, lot.w, margin);
  mark(0, lot.h - margin, lot.w, lot.h);
  mark(0, 0, margin, lot.h);
  mark(lot.w - margin, 0, lot.w, lot.h);
  return { g, gw, gh, R };
}

/** Points around the edge of the car (every ~25 cm) plus its middle line. */
function outline(len: number, wid: number) {
  const pts: [number, number][] = [];
  const nl = Math.ceil(len / 0.25), nw = Math.ceil(wid / 0.25);
  for (let i = 0; i <= nl; i++) {
    const a = -len / 2 + (len * i) / nl;
    pts.push([a, -wid / 2], [a, wid / 2], [a, 0]);
  }
  for (let i = 1; i < nw; i++) {
    const b = -wid / 2 + (wid * i) / nw;
    pts.push([len / 2, b], [-len / 2, b]);
  }
  return pts;
}

/** One planned move: drive `ds` metres (negative = backwards) with the wheel held at `steer`. */
export type Prim = { ds: number; steer: number };
export type RoutePoint = Pose & { dir: 1 | -1 };
export type Plan = { prims: Prim[]; route: RoutePoint[] };

const DS = 0.6; // length of one planned move
const SUB = 4; // collision checks along each move
const STEERS = [-1, -0.5, 0, 0.5, 1];

/** Distance (metres) from every 30 cm square to the bay, going round obstacles: guides the search. */
function distanceMap(lot: Lot, R: number, blocked: (x: number, y: number) => boolean) {
  const gw = Math.ceil(lot.w / R), gh = Math.ceil(lot.h / R);
  const dist = new Float32Array(gw * gh).fill(Infinity);
  const b = bayPose(lot.bay);
  const si = Math.min(gw - 1, Math.floor(b.x / R)), sj = Math.min(gh - 1, Math.floor(b.y / R));
  dist[sj * gw + si] = 0;
  // Dijkstra with 8 neighbours on a small grid: a simple bucketed queue is plenty
  const queue: number[] = [sj * gw + si];
  const D = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ];
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi];
    const ci = c % gw, cj = (c - ci) / gw;
    for (const [dx, dy, k] of D) {
      const ni = ci + dx, nj = cj + dy;
      if (ni < 0 || nj < 0 || ni >= gw || nj >= gh) continue;
      const nd = dist[c] + k * R;
      const n = nj * gw + ni;
      if (nd >= dist[n] - 1e-9) continue;
      if (blocked((ni + 0.5) * R, (nj + 0.5) * R)) continue;
      dist[n] = nd;
      queue.push(n); // a node may be pushed more than once; later pops just improve it again (fine for small grids)
    }
  }
  return (x: number, y: number) => {
    const i = Math.floor(x / R), j = Math.floor(y / R);
    if (i < 0 || j < 0 || i >= gw || j >= gh) return Infinity;
    return dist[j * gw + i];
  };
}

/**
 * Hybrid A*: searches from the start for a way into the bay, driving forwards and backwards with the
 * real turning circle. While rolling the wheel may only move half a turn per move (so a real car can follow);
 * when changing direction the car stops and may turn the wheel anywhere. Returns the moves, or null.
 */
export function planRoute(lot: Lot, opts: { margin?: number; maxNodes?: number } = {}): Plan | null {
  const margin = opts.margin ?? 0.15;
  const maxNodes = opts.maxNodes ?? 150000;
  const V = VEHICLES[lot.vehicle];
  const { g, gw, gh, R } = blockedGrid(lot, margin);
  const fine = (x: number, y: number) => {
    const i = Math.floor(x / R), j = Math.floor(y / R);
    return i < 0 || j < 0 || i >= gw || j >= gh || g[j * gw + i] === 1;
  };
  const pts = outline(V.len, V.wid);
  const free = (p: Pose) => {
    const fx = dirX(p.h), fy = dirY(p.h), sx = -fy, sy = fx;
    for (const [a, b] of pts) if (fine(p.x + fx * a + sx * b, p.y + fy * a + sy * b)) return false;
    return true;
  };
  // the guide map: a square is open if a circle a bit smaller than the car's half-width fits there
  const rad = Math.max(0.2, V.wid / 2 - 0.35);
  const guide = distanceMap(lot, 0.3, (x, y) => fine(x, y) || fine(x - rad, y) || fine(x + rad, y) || fine(x, y - rad) || fine(x, y + rad));
  const goal = bayPose(lot.bay);
  if (!free(lot.start) || !free(goal)) return null;
  const tol = lot.tol * 0.75;
  const hfun = (p: Pose) => {
    const gd = guide(p.x, p.y);
    const e = Math.hypot(p.x - goal.x, p.y - goal.y);
    // facing the wrong way near the bay costs a manoeuvre; far away it hardly matters
    const turn = Math.abs(angleDiff(p.h, goal.h)) * (e < 6 ? 1.6 : 0.6);
    return (Number.isFinite(gd) ? Math.max(gd, e) : e + 30) * 1.5 + turn;
  };
  // the shortcut: lined up with the bay? then just roll straight in (forwards or backwards)
  const spareSide = (Math.min(lot.bay.w, lot.bay.h) - V.wid) / 2;
  const straightIn = (n: { p: Pose; dir: number; steer: number }, first: boolean): Prim | null => {
    if (Math.abs(angleDiff(n.p.h, goal.h)) > tol * 0.6) return null;
    const fx = dirX(n.p.h), fy = dirY(n.p.h);
    const vx = goal.x - n.p.x, vy = goal.y - n.p.y;
    const along = vx * fx + vy * fy;
    const side = Math.abs(vx * -fy + vy * fx);
    if (side > spareSide - 0.12 || Math.abs(along) < 0.05) return null;
    const dir = along > 0 ? 1 : -1;
    if (!first && dir === n.dir && Math.abs(n.steer) > 0.51) return null;
    const steps = Math.ceil(Math.abs(along) / 0.15);
    let p = n.p;
    for (let i = 0; i < steps; i++) {
      p = move(p, along / steps, 0, V.len);
      if (!free(p)) return null;
    }
    return inBay(lot, p, 0.1) ? { ds: along, steer: 0 } : null;
  };
  const XY = 0.35, HB = 48;
  const keyOf = (p: Pose, dir: number) => {
    const hb = ((Math.round(p.h / ((Math.PI * 2) / HB)) % HB) + HB) % HB;
    return ((Math.floor(p.x / XY) * 1000 + Math.floor(p.y / XY)) * 100 + hb) * 2 + (dir > 0 ? 1 : 0);
  };
  type Node = { p: Pose; g: number; f: number; parent: number; dir: 1 | -1; steer: number; ds?: number };
  const nodes: Node[] = [];
  const heap: number[] = [];
  const less = (a: number, b: number) => nodes[a].f < nodes[b].f;
  const push = (i: number) => {
    heap.push(i);
    let c = heap.length - 1;
    while (c > 0) {
      const pa = (c - 1) >> 1;
      if (!less(heap[c], heap[pa])) break;
      [heap[pa], heap[c]] = [heap[c], heap[pa]];
      c = pa;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1, rr = l + 1;
        let m = c;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (rr < heap.length && less(heap[rr], heap[m])) m = rr;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  const best = new Map<number, number>();
  nodes.push({ p: lot.start, g: 0, f: hfun(lot.start), parent: -1, dir: 1, steer: 0 });
  push(0);
  let found = -1;
  while (heap.length && nodes.length < maxNodes) {
    const ni = pop();
    const n = nodes[ni];
    if ((best.get(keyOf(n.p, n.dir)) ?? Infinity) < n.g - 1e-9) continue;
    if (ni > 0 && Math.abs(angleDiff(n.p.h, goal.h)) <= tol && inBay(lot, n.p, 0.1)) {
      found = ni;
      break;
    }
    const shot = straightIn(n, ni === 0);
    if (shot) {
      nodes.push({ p: move(n.p, shot.ds, 0, V.len), g: n.g + Math.abs(shot.ds), f: 0, parent: ni, dir: shot.ds > 0 ? 1 : -1, steer: 0, ds: shot.ds });
      found = nodes.length - 1;
      break;
    }
    for (const dir of [1, -1] as const) {
      const flip = ni > 0 && dir !== n.dir;
      for (const s of STEERS) {
        if (ni > 0 && !flip && Math.abs(s - n.steer) > 0.51) continue;
        let p = n.p;
        let ok = true;
        for (let i = 0; i < SUB; i++) {
          p = move(p, (dir * DS) / SUB, s, V.len);
          if (!free(p)) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        const cost = DS * (dir < 0 ? 1.3 : 1) + (flip ? 3 : 0) + Math.abs(s) * 0.05;
        const g2 = n.g + cost;
        const k2 = keyOf(p, dir);
        if ((best.get(k2) ?? Infinity) <= g2) continue;
        best.set(k2, g2);
        nodes.push({ p, g: g2, f: g2 + hfun(p), parent: ni, dir, steer: s });
        push(nodes.length - 1);
      }
    }
  }
  if (found < 0) return null;
  const chain: Node[] = [];
  for (let i = found; i > 0; i = nodes[i].parent) chain.push(nodes[i]);
  chain.reverse();
  const prims = chain.map((n) => ({ ds: n.ds ?? n.dir * DS, steer: n.steer }));
  const route: RoutePoint[] = [{ ...lot.start, dir: chain[0]?.dir ?? 1 }];
  for (const n of chain) route.push({ ...n.p, dir: n.dir });
  return { prims, route };
}

// ---------- the robot driver ----------
/**
 * The robot drives the planned moves with the real physics: it measures how far it has rolled, turns the
 * wheel a touch early (the wheel takes time to turn), and stops to change direction. Used by the tests to
 * prove each lot can be parked without a scratch, and to set the par time.
 */
export function robotDrive(lot: Lot, plan: Plan, maxTime = 180): { d: Drive; ok: boolean } {
  let d = newDrive(lot);
  // group the moves into runs driven the same way
  const runs: Prim[][] = [];
  for (const p of plan.prims) {
    const last = runs[runs.length - 1];
    if (last && Math.sign(last[0].ds) === Math.sign(p.ds)) last.push(p);
    else runs.push([p]);
  }
  for (const run of runs) {
    const dir = Math.sign(run[0].ds);
    const ends: number[] = [];
    let total = 0;
    for (const p of run) ends.push((total += Math.abs(p.ds)));
    // standing still: turn the wheel to the first move's angle
    // (only while still driving: once parked or wrecked the clock stops, and this loop would never end)
    while (Math.abs(d.steer - run[0].steer) > 0.005 && d.time < maxTime && d.state === 'driving') d = step(lot, d, run[0].steer, 0);
    let rolled = 0;
    while (d.time < maxTime && d.state === 'driving') {
      const left = total - rolled;
      if (left <= 0.004 && Math.abs(d.v) < 0.02) break;
      const speed = Math.abs(d.v);
      const lead = speed * (0.5 / 3.5) * 0.5; // half the time a half-turn of the wheel takes
      let k = 0;
      while (k < run.length - 1 && rolled + lead >= ends[k]) k++;
      const want = left <= 0.004 ? 0 : Math.min(1.4, Math.sqrt(2 * 1.5 * left) + 0.04);
      const throttle = clamp((want - speed) * 4, -1, 1) * dir;
      d = step(lot, d, run[k].steer, throttle);
      if (d.touching) return { d, ok: false };
      rolled += Math.abs(d.v) * STEP; // distance the rear axle rolled (the planner measures moves the same way)
    }
  }
  for (let i = 0; i < 90 && d.state === 'driving'; i++) d = step(lot, d, d.steer, 0);
  return { d, ok: d.state === 'parked' && d.scratches === 0 };
}

/**
 * The same robot, one physics step at a time: give it the car before each step and it answers with
 * the wheel and pedals. Only used by the dev-build play-test, to drive the real game screen.
 */
export function robotPilot(prims: Prim[]) {
  const runs: Prim[][] = [];
  for (const p of prims) {
    const last = runs[runs.length - 1];
    if (last && Math.sign(last[0].ds) === Math.sign(p.ds)) last.push(p);
    else runs.push([p]);
  }
  let ri = 0, rolled = 0, rolling = false;
  return (d: Drive): { steer: number; throttle: number } => {
    for (;;) {
      if (ri >= runs.length) return { steer: d.steer, throttle: 0 };
      const run = runs[ri];
      const dir = Math.sign(run[0].ds);
      if (!rolling) {
        if (Math.abs(d.steer - run[0].steer) > 0.005) return { steer: run[0].steer, throttle: 0 };
        rolling = true;
        rolled = 0;
      } else rolled += Math.abs(d.v) * STEP;
      let total = 0;
      const ends = run.map((p) => (total += Math.abs(p.ds)));
      const left = total - rolled;
      if (left <= 0.004 && Math.abs(d.v) < 0.02) {
        ri++;
        rolling = false;
        continue;
      }
      const speed = Math.abs(d.v);
      const lead = speed * (0.5 / 3.5) * 0.5;
      let k = 0;
      while (k < run.length - 1 && rolled + lead >= ends[k]) k++;
      const want = left <= 0.004 ? 0 : Math.min(1.4, Math.sqrt(2 * 1.5 * left) + 0.04);
      return { steer: run[k].steer, throttle: clamp((want - speed) * 4, -1, 1) * dir };
    }
  };
}

/** Par for three stars, from the robot's time: room for human reactions, but no dawdling. */
export const parFrom = (robotTime: number) => Math.ceil((robotTime * 1.25 + 4) / 5) * 5;
export const limitFrom = (par: number) => Math.ceil((par * 1.6) / 5) * 5;

// ---------- storing plans ----------
/** Moves are stored as letters: a–e forwards with the wheel at -1, -0.5, 0, 0.5, 1; A–E the same backwards; (n) = straight n cm. */
export function packPrims(prims: Prim[]) {
  return prims
    .map((p) => {
      if (Math.abs(Math.abs(p.ds) - DS) > 1e-6) return `(${Math.round(p.ds * 100)})`;
      const c = 'abcde'[STEERS.indexOf(p.steer)];
      return p.ds > 0 ? c : c.toUpperCase();
    })
    .join('');
}
export function unpackPrims(code: string): Prim[] {
  const out: Prim[] = [];
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '(') {
      const j = code.indexOf(')', i);
      out.push({ ds: Number(code.slice(i + 1, j)) / 100, steer: 0 });
      i = j;
    } else {
      const k = 'abcde'.indexOf(c.toLowerCase());
      out.push({ ds: c === c.toLowerCase() ? DS : -DS, steer: STEERS[k] });
    }
  }
  return out;
}
/** The car's path for a list of moves: a pose about every 40 cm (for the glowing trail of the coached level). */
export function tracePlan(lot: Lot, prims: Prim[]): RoutePoint[] {
  const V = VEHICLES[lot.vehicle];
  let p: Pose = lot.start;
  const out: RoutePoint[] = [{ ...p, dir: prims[0] && prims[0].ds < 0 ? -1 : 1 }];
  for (const m of prims) {
    const n = Math.max(1, Math.round(Math.abs(m.ds) / 0.4));
    for (let i = 0; i < n; i++) {
      p = move(p, m.ds / n, m.steer, V.len);
      out.push({ ...p, dir: m.ds < 0 ? -1 : 1 });
    }
  }
  return out;
}

/** Finds a lot the robot can park without a scratch: tries seeds, and loosens the recipe a little if needed. */
export function findLevel(num: number, daily = false) {
  const recipe = daily ? DAILY_RECIPE(num) : num;
  for (let relax = 0; relax <= 4; relax++) {
    for (let k = 0; k < 10; k++) {
      const seed = (daily ? 1000 + num * 37 : 0) + k + relax * 10;
      const lot = buildLot(recipe, seed, relax, daily ? 'D' : 'L');
      const plan = planRoute(lot, { maxNodes: relax >= 3 ? 250000 : 150000 });
      if (!plan) continue;
      const { d, ok } = robotDrive(lot, plan);
      if (ok) return { seed, relax, par: parFrom(d.time), prims: packPrims(plan.prims), robot: d.time };
    }
  }
  throw new Error(`no parkable lot for ${daily ? 'daily' : 'level'} ${num}`);
}

// ---------- the level table ----------
/** For each level: the seed and loosening that gave a lot the robot parked, its par, and the robot's moves. */
type Entry = { seed: number; relax: number; par: number; prims: string; idx: number };
let TABLE: Entry[] = [];
let DAILY: Entry[] = [];
const parse = (list: readonly string[]) =>
  list.map((e) => {
    const [seed, relax, par, prims, idx] = e.split(',');
    return { seed: Number(seed), relax: Number(relax), par: Number(par), prims, idx: Number(idx ?? 0) };
  });
export function setLevelTable(levels: readonly string[], daily: readonly string[]) {
  TABLE = parse(levels);
  DAILY = parse(daily);
  cache.clear();
}
const cache = new Map<string, Lot>();
export function levelFor(num: number): Lot {
  const key = `L${num}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const e = TABLE[num - 1] ?? { seed: 0, relax: 0, par: 60, prims: '', idx: 0 };
  const lot = buildLot(num, e.seed, e.relax);
  lot.par = e.par;
  lot.limit = lot.timed ? limitFrom(e.par) : 0;
  if (extrasOf(num).coins && e.prims) {
    // three bonus coins along the robot's own route, so a clean drive picks them up
    const path = tracePlan(lot, unpackPrims(e.prims));
    lot.coins = [0.3, 0.55, 0.8].map((f) => path[Math.min(path.length - 1, Math.floor(path.length * f))]).map((p) => ({ x: p.x, y: p.y }));
  }
  cache.set(key, lot);
  return lot;
}
/** The robot's stored moves for a level (for the tests and the coached trail). */
export const planFor = (num: number): Prim[] => unpackPrims(TABLE[num - 1]?.prims ?? '');
/** Which level recipe the daily lot number i borrows (a mid-game one). */
export const DAILY_RECIPE = (i: number) => 60 + ((i * 7) % 240);
export const dailyCount = () => DAILY.length;
export const dailyIndex = (dateKey: string) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const day = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return DAILY.length ? day % DAILY.length : 0;
};
export function dailyLotAt(i: number): Lot {
  const e = DAILY[i] ?? { seed: 0, relax: 0, par: 60, prims: '', idx: 0 };
  // each stored daily lot remembers the daily number it was built for (its recipe)
  const lot = buildLot(DAILY_RECIPE(e.idx), e.seed, e.relax, 'D');
  lot.num = 0;
  lot.par = e.par;
  return lot;
}
export const dailyPlan = (i: number): Prim[] => unpackPrims(DAILY[i]?.prims ?? '');
export function dailyLot(dateKey: string): Lot {
  const lot = dailyLotAt(dailyIndex(dateKey));
  lot.id = `D${dateKey}`;
  return lot;
}

/** How far along the route the car is (0..1), for the coached first level. */
export function routeProgress(route: Pose[], p: Pose) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = Math.hypot(route[i].x - p.x, route[i].y - p.y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return bd < 2.5 ? best / Math.max(1, route.length - 1) : 0;
}
