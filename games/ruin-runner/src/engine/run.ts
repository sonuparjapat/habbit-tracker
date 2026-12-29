/**
 * Ruin Runner's engine: the hero, the three lanes, everything on the path, and the level builder.
 * Plain TypeScript (no React, no drawing), so a test robot can run every level.
 *
 * Units are metres and seconds. `z` is how far along the path something is, `x` is sideways
 * (lane -1, 0, 1 times LW) and `y` is up. The hero runs forward on their own; the player swipes
 * left/right (change lane, or turn at a corner), up (jump) and down (slide, or dive in the air).
 *
 * How we know a level can be finished: the builder first decides a safe way through (which lane,
 * and jump/slide/run at each row), then puts obstacles around it. The planned moves are kept as
 * `script`, and a level is only used if a robot making those moves arrives without one hit.
 */

export const DT = 1 / 60;
export const LEVELS = 600;
export const PER_WORLD = 10; // every world is a new place and ends with a giant
export const LW = 2; // lane width
const G = 30;
const JUMP_V = 9.6; // up 1.5 m, 0.64 s in the air
const PAD_V = 17; // spring pad: up 4.8 m, 1.13 s
const LANE_T = 0.16; // seconds to change one lane
const SLIDE_T = 0.62;
const BUFFER = 0.16; // a jump pressed just before landing still counts
const INVULN = 1.2;
export const FLY_T = 4.2;
export const BEAST_T = 5; // how long the beast stays close after a stumble
const FLY_Y = 4.6;
export const MAGNET_T = 9;
const TRIG = 34; // moving things start moving when the hero is this close
export const ROOF = 1.9; // height of a wagon
export const RAMP = 3; // length of the ramp in front of a wagon
export const AIR = (2 * JUMP_V) / G;
const PAD_AIR = (2 * PAD_V) / G;

export type Move = 'L' | 'R' | 'U' | 'D';
export type Kind = 'low' | 'beam' | 'wall' | 'wagon' | 'roller' | 'slider' | 'drop' | 'gap' | 'pad' | 'turn';
export type Ob = {
  k: Kind;
  lane: number;
  z: number; // front edge
  len: number;
  u?: number; // roller: speed towards the hero
  from?: number; // slider: the lane it starts in (it ends in `lane`)
  ramp?: boolean;
  mask?: number; // gap: which lanes are missing (1 = left, 2 = middle, 4 = right)
  crumble?: boolean; // gap: the floor falls away as you come near
  dir?: 'L' | 'R'; // turn
};
export type Power = 'magnet' | 'shield' | 'wings' | 'heart' | 'orb';
export type Pick = { x: number; y: number; z: number; p?: Power };
export type Step = { z: number; m: Move };
export type Zone = { k: 'dark' | 'cursed'; z0: number; z1: number };
export type Twist = 'gaps' | 'turns' | 'wagons' | 'magnet' | 'rollers' | 'shield' | 'beast' | 'sliders' | 'wings' | 'dark' | 'cursed' | 'hops' | 'pads' | 'crumble' | 'rush';
export type Level = {
  id: string;
  n: number; // level number (0 = daily, -1 = endless)
  v: number;
  obs: Ob[];
  picks: Pick[];
  zones: Zone[];
  finish: number;
  script: Step[];
  world: number;
  boss: boolean;
  beast: boolean;
  coins: number;
  coinPar: number;
  orbs: number;
  news: Twist | 'boss' | null;
  tw: Twist[];
  // endless only
  speeds?: { z: number; v: number }[];
  b?: Builder;
};

/** Repeatable random numbers from a seed (the same level is always the same path). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = () => number;

/* ====================================================================================== */
/*                                         the run                                        */
/* ====================================================================================== */
export type Ev =
  | { type: 'jump' | 'slide' | 'lane' | 'land' | 'coin' | 'pad' | 'fall' | 'over' | 'finish' | 'magnet' | 'shield' | 'wings' | 'heart' | 'orb' | 'block' | 'bump' | 'roof' | 'drop' | 'bite' }
  | { type: 'turn'; dir: 'L' | 'R' }
  | { type: 'hit'; k: Kind }
  | { type: 'near' }
  | { type: 'clear'; streak: number };

export type Run = {
  lv: Level;
  t: number;
  z: number;
  v: number;
  vBase: number;
  lane: number; // where the hero is going
  fromLane: number; // where they came from (for a side bump)
  x: number; // where they are
  y: number;
  vy: number;
  air: boolean;
  slideT: number;
  dive: boolean;
  buffer: number;
  invuln: number;
  stumble: number;
  respawn: number;
  shield: boolean;
  magnet: number;
  fly: number;
  hearts: number;
  hits: number;
  coins: number;
  orbs: number;
  streak: number;
  bestStreak: number;
  landT: number;
  near: number; // seconds the beast stays right behind the hero after a stumble
  turnT: number; // seconds since the last corner (for the camera)
  turnDir: 'L' | 'R';
  cz: number[]; // where moving things are now
  cx: number[]; // their lane now (may be between two lanes)
  on: number[]; // seconds since they started moving (-1 = not yet)
  done: boolean[]; // hit or passed
  got: boolean[];
  firstOb: number;
  firstPick: number;
  speedAt: number;
  q: Move[];
  events: Ev[];
  over: boolean;
  won: boolean;
  endT: number;
};

export function newRun(lv: Level, hearts = 3): Run {
  return {
    lv, t: 0, z: 0, v: lv.v, vBase: lv.v, lane: 0, fromLane: 0, x: 0, y: 0, vy: 0, air: false, slideT: 0, dive: false, buffer: 0, invuln: 0, stumble: 0, respawn: 0,
    shield: false, magnet: 0, fly: 0, hearts, hits: 0, coins: 0, orbs: 0, streak: 0, bestStreak: 0, landT: 1, near: 0, turnT: 9, turnDir: 'L',
    cz: lv.obs.map((o) => o.z), cx: lv.obs.map((o) => o.from ?? o.lane), on: lv.obs.map(() => -1), done: lv.obs.map(() => false), got: lv.picks.map(() => false),
    firstOb: 0, firstPick: 0, speedAt: 0, q: [], events: [], over: false, won: false, endT: 0,
  };
}

export const zoneAt = (r: Run, k: Zone['k']) => r.lv.zones.some((q) => q.k === k && r.z >= q.z0 && r.z <= q.z1);
/** The corner the hero can turn at right now, or -1. */
export function cornerAhead(r: Run) {
  for (let i = r.firstOb; i < r.lv.obs.length; i++) {
    const o = r.lv.obs[i];
    if (o.z > r.z + r.v * 0.75) break;
    if (o.k === 'turn' && !r.done[i]) return i;
  }
  return -1;
}

function gapUnder(r: Run) {
  const obs = r.lv.obs;
  const lane = Math.max(-1, Math.min(1, Math.round(r.x / LW)));
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (o.z > r.z + 1) break;
    if (o.k === 'gap' && r.z > o.z + 0.15 && r.z < o.z + o.len - 0.15 && (o.mask! >> (lane + 1)) & 1) return i;
  }
  return -1;
}
/** Height of the floor under the hero: 0, on a ramp, on a wagon's roof, or -Infinity over a gap. */
export function floorY(r: Run) {
  let h = gapUnder(r) >= 0 ? -Infinity : 0;
  const obs = r.lv.obs;
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (o.z > r.z + 4) break;
    if (o.k !== 'wagon' || Math.abs(r.x - o.lane * LW) > 1.15) continue;
    if (r.z >= o.z && r.z <= o.z + o.len) {
      if (r.y > ROOF - 0.7) h = ROOF;
    } else if (o.ramp && r.z >= o.z - RAMP && r.z < o.z) h = Math.max(h, (ROOF * (r.z - o.z + RAMP)) / RAMP);
  }
  return h;
}

function hurt(r: Run, k: Kind) {
  r.streak = 0;
  if (r.shield) {
    r.shield = false;
    r.invuln = INVULN;
    r.events.push({ type: 'block' });
    return;
  }
  // stumbling again while the beast is right behind: it gets a bite too
  const bite = r.lv.beast && r.near > 0;
  r.hearts -= bite ? 2 : 1;
  if (bite) r.events.push({ type: 'bite' });
  if (r.lv.beast) r.near = BEAST_T;
  r.hits++;
  r.invuln = INVULN;
  r.stumble = 0.7;
  r.events.push({ type: 'hit', k });
  if (r.hearts <= 0) {
    r.over = true;
    r.events.push({ type: 'over' });
  }
}

function jump(r: Run) {
  r.vy = JUMP_V;
  r.air = true;
  r.slideT = 0;
  r.dive = false;
  r.buffer = 0;
  r.events.push({ type: 'jump' });
}

function input(r: Run, raw: Move) {
  let m = raw;
  if ((m === 'L' || m === 'R') && zoneAt(r, 'cursed')) m = m === 'L' ? 'R' : 'L';
  if (m === 'L' || m === 'R') {
    const c = cornerAhead(r);
    if (c >= 0 && r.lv.obs[c].dir === m) {
      r.done[c] = true;
      r.turnDir = m;
      r.turnT = -Math.max(0, (r.lv.obs[c].z - r.z) / r.v); // the camera swings when the corner is reached
      r.events.push({ type: 'turn', dir: m });
      r.streak++;
      return;
    }
    const to = r.lane + (m === 'L' ? -1 : 1);
    if (to < -1 || to > 1) return;
    r.fromLane = r.lane;
    r.lane = to;
    r.events.push({ type: 'lane' });
  } else if (r.fly > 0) return;
  else if (m === 'U') {
    if (r.air) r.buffer = BUFFER;
    else jump(r);
  } else if (r.air) {
    r.vy = -16;
    r.dive = true;
  } else {
    r.slideT = SLIDE_T;
    r.events.push({ type: 'slide' });
  }
}

/** One step of the game (1/60 s). */
export function step(r: Run) {
  r.events.length = 0;
  r.t += DT;
  if (r.over || r.won) {
    r.endT += DT;
    r.turnT += DT;
    if (r.won) {
      r.v = Math.max(r.vBase * 0.25, r.v - r.vBase * 0.8 * DT);
      r.z += r.v * DT;
    }
    r.y = Math.max(0, r.y - 5 * DT);
    return;
  }
  if (r.respawn > 0) {
    r.respawn -= DT;
    r.q.length = 0;
    return;
  }
  for (const m of r.q) input(r, m);
  r.q.length = 0;

  const sp = r.lv.speeds;
  if (sp) while (r.speedAt < sp.length && r.z >= sp[r.speedAt].z) r.vBase = sp[r.speedAt++].v;
  r.stumble = Math.max(0, r.stumble - DT);
  r.v = r.vBase * (r.stumble > 0 ? 1 - 0.4 * (r.stumble / 0.7) : 1);
  r.z += r.v * DT;
  r.invuln = Math.max(0, r.invuln - DT);
  r.magnet = Math.max(0, r.magnet - DT);
  r.landT += DT;
  r.near = Math.max(0, r.near - DT);
  r.turnT += DT;
  const tx = r.lane * LW;
  const dx = (LW / LANE_T) * DT;
  r.x = Math.abs(tx - r.x) <= dx ? tx : r.x + Math.sign(tx - r.x) * dx;

  const obs = r.lv.obs;
  while (r.firstOb < obs.length && r.cz[r.firstOb] + obs[r.firstOb].len < r.z - 8 && obs[r.firstOb].z + obs[r.firstOb].len < r.z - 8) r.firstOb++;
  const picks = r.lv.picks;
  while (r.firstPick < picks.length && picks[r.firstPick].z < r.z - 4) r.firstPick++;

  // ---- things that move ----
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (o.z > r.z + TRIG + 1) break;
    if (o.k !== 'roller' && o.k !== 'slider' && o.k !== 'drop') continue;
    if (r.on[i] < 0) {
      if (o.k === 'drop') r.events.push({ type: 'drop' });
      r.on[i] = 0;
    }
    r.on[i] += DT;
    if (o.k === 'roller') r.cz[i] -= o.u! * DT;
    if (o.k === 'slider') {
      // it glides across while the hero is between 26 and 13 metres away, so there is time to react
      const k = Math.max(0, Math.min(1, (26 - (o.z - r.z)) / 13));
      r.cx[i] = o.from! + (o.lane - o.from!) * k * k * (3 - 2 * k);
    }
  }

  // ---- up and down ----
  if (r.fly > 0) {
    r.fly = Math.max(0, r.fly - DT);
    r.y += (FLY_Y - r.y) * Math.min(1, DT * 6);
    r.air = true;
    r.vy = 0;
    if (r.fly === 0) r.invuln = Math.max(r.invuln, 0.9);
  } else {
    const floor = floorY(r);
    if (r.air) {
      r.vy -= G * DT;
      r.y += r.vy * DT;
      r.buffer = Math.max(0, r.buffer - DT);
      if (r.vy <= 0 && r.y <= floor && r.y > floor - 0.8) {
        r.events.push({ type: floor === ROOF ? 'roof' : 'land' });
        r.y = floor;
        r.vy = 0;
        r.air = false;
        r.landT = 0;
        if (r.dive) {
          r.dive = false;
          r.slideT = SLIDE_T;
          r.events.push({ type: 'slide' });
        }
        if (r.buffer > 0) jump(r);
      }
    } else if (floor < r.y - 0.25) {
      r.air = true; // ran off a roof, or over a gap
      r.vy = 0;
    } else r.y = Math.max(floor, 0);
    r.slideT = Math.max(0, r.slideT - DT);
  }

  // ---- fell into a gap ----
  if (r.y < -2) {
    r.events.push({ type: 'fall' });
    hurt(r, 'gap');
    if (r.over) return;
    for (let i = r.firstOb; i < obs.length; i++) {
      const o = obs[i];
      if (o.z > r.z + 2) break;
      if (o.k === 'gap' && r.z > o.z - 1 && r.z < o.z + o.len + 3) r.z = Math.max(r.z, o.z + o.len + 0.8);
    }
    r.y = 0;
    r.vy = 0;
    r.air = false;
    r.dive = false;
    r.respawn = 0.4;
    r.invuln = 1.5;
    return;
  }

  // ---- bumping into things ----
  const h = r.slideT > 0 ? 0.8 : 1.7;
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (o.z > r.z + TRIG + 1) break;
    if (r.done[i]) continue;
    const z = r.cz[i];
    if (o.k === 'turn') {
      if (r.z >= o.z) {
        // missed the corner: a bump into the wall, and the hero turns anyway
        r.done[i] = true;
        r.turnDir = o.dir!;
        r.turnT = 0;
        if (r.fly <= 0 && r.invuln <= 0) hurt(r, 'turn');
        else r.events.push({ type: 'turn', dir: o.dir! });
        if (r.over) return;
      }
      continue;
    }
    if (o.k === 'gap') {
      if (r.z > o.z + o.len) pass(r, i);
      continue;
    }
    const side = Math.abs(r.x - r.cx[i] * LW);
    if (r.z > z + o.len + 0.3) {
      pass(r, i, side < 2.1 && side > 1.05 && o.k !== 'pad');
      continue;
    }
    if (r.z < z - 0.3 || side > 1.05 || r.fly > 0) continue;
    if (o.k === 'pad') {
      if (!r.air || r.y < 0.4) {
        r.done[i] = true;
        r.vy = PAD_V;
        r.air = true;
        r.slideT = 0;
        r.y = Math.max(0.02, r.y);
        r.events.push({ type: 'pad' });
      }
      continue;
    }
    const clear =
      o.k === 'low' ? r.y > 0.75
      : o.k === 'beam' ? r.y + h < 1.05
      : o.k === 'wagon' ? r.y > ROOF - 0.75 || (o.ramp && r.z < z + 0.3 && r.y > ROOF - 1.1)
      : o.k === 'roller' ? r.y > 1.5
      : false;
    if (clear || r.invuln > 0) continue;
    // running into the side of a wagon pushes the hero back to the lane they came from
    if (o.k === 'wagon' && r.z > z + 0.8 && r.lane !== r.fromLane) {
      r.lane = r.fromLane;
      r.streak = 0;
      r.stumble = 0.35;
      r.invuln = 0.3;
      r.events.push({ type: 'bump' });
      continue;
    }
    r.done[i] = o.k !== 'wagon';
    hurt(r, o.k);
    if (o.k === 'wagon' && !r.over) {
      // straight into a wagon: up on its roof, so one mistake costs one heart
      r.y = ROOF;
      r.vy = 0;
      r.air = false;
    }
    if (r.over) return;
  }

  // ---- coins and powers ----
  for (let i = r.firstPick; i < picks.length; i++) {
    const p = picks[i];
    if (p.z > r.z + 1) break;
    if (r.got[i] || r.z - p.z > 1) continue;
    const pulled = r.magnet > 0 && !p.p;
    if (!pulled && (Math.abs(p.x - r.x) > 1 || p.y < r.y - 0.6 || p.y > r.y + h + 0.7)) continue;
    r.got[i] = true;
    if (!p.p) {
      r.coins++;
      r.events.push({ type: 'coin' });
    } else {
      if (p.p === 'magnet') r.magnet = MAGNET_T;
      else if (p.p === 'shield') r.shield = true;
      else if (p.p === 'wings') {
        r.fly = FLY_T;
        r.slideT = 0;
      } else if (p.p === 'heart') r.hearts = Math.min(5, r.hearts + 1);
      else r.orbs++;
      r.events.push({ type: p.p });
    }
  }

  if (r.z >= r.lv.finish) {
    r.won = true;
    r.events.push({ type: 'finish' });
  }
}

function pass(r: Run, i: number, close = false) {
  r.done[i] = true;
  if (r.invuln > 0) return;
  r.streak++;
  r.bestStreak = Math.max(r.bestStreak, r.streak);
  r.events.push({ type: 'clear', streak: r.streak });
  // slipped past at the last moment: still between two lanes
  if (close && Math.abs(r.x - r.lane * LW) > 0.05) r.events.push({ type: 'near' });
}

/** Stars: 3 = no hits and enough coins (and, against the giant, every orb), 2 = at most one hit, 1 = finished. */
export function starsFor(r: Run) {
  if (!r.won) return 0;
  if (r.hits === 0 && r.coins >= r.lv.coinPar && r.orbs >= r.lv.orbs) return 3;
  return r.hits <= 1 ? 2 : 1;
}

/** Plays a script: makes each planned move when the hero reaches its place. */
export function feed(r: Run, at: { i: number }, late = 0) {
  const s = r.lv.script;
  while (at.i < s.length && r.z >= s[at.i].z + late * r.v) r.q.push(s[at.i++].m);
}
export function robot(lv: Level, late = 0, hearts = 1) {
  const r = newRun(lv, hearts);
  const at = { i: 0 };
  while (!r.over && !r.won && r.t < 400) {
    feed(r, at, late);
    step(r);
  }
  return r;
}

/* ====================================================================================== */
/*                                     the level builder                                  */
/* ====================================================================================== */

/** Running speed: 9.5 m/s at the start, a little faster every level, about 16 at the end. */
export const speedFor = (n: number) => Math.round((9.5 + 6.5 * (1 - Math.exp(-n / 170))) * 100) / 100;
/** Seconds between one row and the next: over a second at first, closer every level. */
export const reactionFor = (n: number, hard: boolean) => (0.64 + 0.56 * Math.exp(-n / 38)) * (hard ? 0.95 : 1);
export const isBoss = (n: number) => n >= 10 && n % 10 === 0;
/** Grows with how hard a level is. Tests check it always rises. */
export const difficulty = (n: number) => speedFor(n) / reactionFor(n, isBoss(n));

/** When each new idea first appears: one on every level from 2 to 9, then 11 to 17. */
export const TWISTS: { n: number; t: Twist }[] = [
  { n: 2, t: 'gaps' }, { n: 3, t: 'turns' }, { n: 4, t: 'wagons' }, { n: 5, t: 'magnet' }, { n: 6, t: 'rollers' }, { n: 7, t: 'beast' }, { n: 8, t: 'wings' }, { n: 9, t: 'dark' },
  { n: 11, t: 'sliders' }, { n: 12, t: 'pads' }, { n: 13, t: 'cursed' }, { n: 14, t: 'hops' }, { n: 15, t: 'shield' }, { n: 16, t: 'crumble' }, { n: 17, t: 'rush' },
];
const opens = (n: number, t: Twist) => n >= TWISTS.find((x) => x.t === t)!.n;
/** Twists that change a whole level (at most one of these at a time). */
const MOODS: Twist[] = ['beast', 'dark', 'cursed', 'rush'];

/** Which twists a level uses. Early levels: the new one (plus old obstacles). Later: a mood and two features. */
export function twistsFor(n: number): Twist[] {
  if (n <= 1) return [];
  const own = TWISTS.find((x) => x.n === n);
  if (own) return [own.t];
  const rnd = rng(n * 4241 + 17);
  const out: Twist[] = [];
  if (!isBoss(n) && rnd() < 0.55) out.push(MOODS[Math.floor(rnd() * MOODS.length)]);
  const rest = TWISTS.filter((x) => !MOODS.includes(x.t) && x.n <= n).map((x) => x.t);
  while (out.length < (isBoss(n) ? 1 : 3) && rest.length) out.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
  return out;
}

/** The builder's state: it walks along the path, adding one row after another. */
type Builder = { heading: number; n: number; v: number; T: number; z: number; lane: number; rnd: Rand; obs: Ob[]; picks: Pick[]; script: Step[]; tw: Twist[]; rows: number; boss: boolean; tight: number };

const at = (b: Builder, sec: number) => b.z + sec * b.v;
const add = (b: Builder, o: Partial<Ob> & { k: Kind; z: number }) => b.obs.push({ lane: 0, len: 0.6, ...o });
const coinRow = (b: Builder, z0: number, z1: number, lane: number, y = 0.8, gap = 1.7) => {
  for (let z = z0; z <= z1; z += gap) b.picks.push({ x: lane * LW, y, z });
};
/** Coins along a jump that takes off at z0. */
const coinArc = (b: Builder, z0: number, lane: number, v0 = JUMP_V, count = 5) => {
  const T = (2 * v0) / G;
  for (let i = 1; i <= count; i++) {
    const t = (T * i) / (count + 1);
    b.picks.push({ x: lane * LW, y: 0.8 + v0 * t - (G / 2) * t * t, z: z0 + t * b.v });
  }
};
/** Plans the lane changes that bring the robot to `to`, starting a moment after the last row. */
function steer(b: Builder, to: number) {
  let z = at(b, 0.1);
  while (b.lane !== to) {
    const m: Move = to < b.lane ? 'L' : 'R';
    b.script.push({ z, m });
    b.lane += m === 'L' ? -1 : 1;
    z += b.v * LANE_T;
  }
}
/** Room before the next row: the reaction time, plus time for each lane changed. */
const room = (b: Builder, to: number, extra = 0) => b.v * (b.T * b.tight + 0.12 * Math.abs(to - b.lane) + extra);

const LANES = [-1, 0, 1];
const pickOf = <X,>(b: Builder, list: X[]): X => list[Math.floor(b.rnd() * list.length)];
/** The lane the safe way goes to next: usually a different one, so standing still is never the answer. */
function nextLane(b: Builder) {
  const near = LANES.filter((l) => l !== b.lane && Math.abs(l - b.lane) <= 1);
  const far = LANES.filter((l) => l !== b.lane);
  const p = b.rnd();
  return p < 0.22 ? b.lane : p < 0.85 ? pickOf(b, near) : pickOf(b, far);
}

/** Blocks for the lanes that are not the safe one. Harder levels fill more of them. */
function others(b: Builder, z: number, safe: number) {
  const full = 0.55 + 0.4 * Math.min(1, b.n / 60);
  for (const l of LANES) {
    if (l === safe || b.rnd() > full) continue;
    const p = b.rnd();
    // early on the other lanes may also be jumped or slid; later they are mostly walls
    const k: Kind = b.boss && p < 0.6 ? 'drop' : p < 0.45 + Math.min(0.35, b.n / 200) ? 'wall' : p < 0.85 ? 'low' : 'beam';
    add(b, { k, lane: l, z, len: k === 'wall' || k === 'drop' ? 1 : 0.6 });
  }
}

/** An ordinary row: go to a lane, then run, jump or slide. */
function rowBasic(b: Builder, act = pickOf(b, ['run', 'jump', 'slide'] as const)) {
  let to = nextLane(b);
  if (b.n <= 2 && Math.abs(to - b.lane) > 1) to = 0;
  if (act === 'run' && to === b.lane) to = b.lane === 0 ? (b.rnd() < 0.5 ? -1 : 1) : 0;
  const from = b.lane;
  const z = b.z + room(b, to);
  // coins mark the good way
  if (b.rnd() < 0.75) coinRow(b, at(b, 0.32 + LANE_T * Math.abs(to - from)), z - b.v * 0.36, to);
  steer(b, to);
  others(b, z, to);
  if (act === 'run') {
    // the lane the hero comes from is always closed: a change of lane must be needed
    if (!b.obs.some((o) => o.z === z && o.lane === from)) add(b, { k: b.boss ? 'drop' : 'wall', lane: from, z, len: 1 });
  } else if (act === 'jump') {
    add(b, { k: 'low', lane: to, z });
    b.script.push({ z: z + 0.3 - (b.v * AIR) / 2, m: 'U' });
    coinArc(b, z + 0.3 - (b.v * AIR) / 2, to);
  } else {
    add(b, { k: 'beam', lane: to, z });
    b.script.push({ z: z + 0.3 - (b.v * SLIDE_T) / 2, m: 'D' });
    b.picks.push({ x: to * LW, y: 0.4, z: z - 0.8 }, { x: to * LW, y: 0.4, z: z + 1.2 });
  }
  b.z = z + 1;
}

function rowGap(b: Builder, crumble = false) {
  if (crumble) {
    // two lanes fall away for a while: only one is left to run on
    const to = nextLane(b);
    const z = b.z + room(b, to, 0.1);
    const len = b.v * (0.9 + b.rnd() * 0.5);
    steer(b, to);
    add(b, { k: 'gap', z, len, mask: 7 & ~(1 << (to + 1)), crumble: true });
    coinRow(b, z + 1, z + len - 1, to);
    b.z = z + len;
    return;
  }
  const to = nextLane(b);
  const z = b.z + room(b, to);
  const len = b.v * (0.24 + 0.1 * b.rnd());
  const j = z + len / 2 - (b.v * AIR) / 2;
  coinRow(b, at(b, 0.4 + LANE_T), j - 1, to);
  steer(b, to);
  add(b, { k: 'gap', z, len, mask: 7 });
  b.script.push({ z: j, m: 'U' });
  coinArc(b, j, to);
  b.z = z + len;
}

function rowTurn(b: Builder) {
  // the street bends one way and later back again, so two streets never cross
  const left = b.heading === 0 ? b.rnd() < 0.5 : b.heading > 0;
  const dir = left ? 'L' : 'R';
  b.heading += left ? -1 : 1;
  const z = b.z + room(b, b.lane, 0.45);
  coinRow(b, at(b, 0.3), z - b.v * 0.5, b.lane);
  add(b, { k: 'turn', z, len: 0, dir });
  b.script.push({ z: z - b.v * 0.36, m: dir });
  b.z = z + b.v * 0.75; // time to look at the new street
}

function rowWagons(b: Builder, hops: boolean) {
  const to = nextLane(b);
  const climb = hops || b.rnd() < 0.6;
  const z = b.z + room(b, to, climb ? 0.2 : 0) + (climb ? RAMP : 0);
  const len = b.v * (0.9 + b.rnd() * 0.5);
  steer(b, to);
  const gap = b.v * 0.3;
  const parts = hops ? 2 + Math.floor(b.rnd() * 2) : 1;
  const total = parts * len + (parts - 1) * gap;
  for (const l of LANES) {
    if (l === to) {
      if (!climb) continue;
      for (let p = 0; p < parts; p++) {
        const z0 = z + p * (len + gap);
        add(b, { k: 'wagon', lane: l, z: z0, len, ramp: p === 0 });
        if (p > 0) {
          const j = z0 - gap / 2 - (b.v * AIR) / 2;
          b.script.push({ z: j, m: 'U' });
          coinRow(b, z0 + b.v * 0.35, z0 + len - 1, l, ROOF + 0.8);
        } else coinRow(b, z0 + 0.5, z0 + len - b.v * 0.2, l, ROOF + 0.8);
      }
    } else if (climb || b.rnd() < 0.8) add(b, { k: 'wagon', lane: l, z: z + (climb ? 0 : b.rnd() * 2), len: total });
  }
  if (!climb) coinRow(b, z, z + len, to);
  b.z = z + total + (climb ? b.v * 0.36 : 1.5);
}

function rowRollers(b: Builder) {
  const to = nextLane(b) === b.lane ? (b.lane === 0 ? 1 : 0) : nextLane(b);
  const z = b.z + room(b, to, 0.15);
  const u = 3.5 + b.rnd() * (1.5 + Math.min(2.5, b.n / 80));
  const from = b.lane;
  steer(b, to);
  // it starts far away and meets the hero right at this row
  for (const l of LANES) {
    if (l === to) continue;
    if (l !== from && b.rnd() < 0.35) continue;
    add(b, { k: 'roller', lane: l, z: z + (TRIG * u) / (b.v + u), len: 1.6, u });
  }
  coinRow(b, z - b.v * 0.3, z + 3, to);
  b.z = z + (TRIG * u) / (b.v + u) * 0.35 + 2;
}

function rowSlider(b: Builder) {
  const to = nextLane(b);
  const z = b.z + room(b, to, 0.25);
  const end = pickOf(b, LANES.filter((l) => l !== to));
  steer(b, to);
  add(b, { k: 'slider', lane: end, from: to === end ? 0 : to, z, len: 1 }); // it starts on the safe lane and slides away from it
  const third = LANES.find((l) => l !== to && l !== end)!;
  add(b, { k: 'wall', lane: third, z, len: 1 });
  coinRow(b, z - b.v * 0.25, z + 3, to);
  b.z = z + 1;
}

function rowPad(b: Builder) {
  const to = nextLane(b);
  const z = b.z + room(b, to, 0.1);
  steer(b, to);
  add(b, { k: 'pad', lane: to, z, len: 1.2 });
  const len = b.v * 0.86;
  add(b, { k: 'gap', z: z + 1.8, len, mask: 7 });
  coinArc(b, z, to, PAD_V, 7);
  b.z = z + b.v * PAD_AIR + 0.6;
}

function rowWings(b: Builder) {
  const z = b.z + room(b, b.lane, 0.1);
  b.picks.push({ x: b.lane * LW, y: 0.9, z, p: 'wings' });
  const end = z + b.v * FLY_T;
  // a ribbon of coins in the sky, swinging from lane to lane
  let lane = b.lane;
  let q = z + b.v * 0.6;
  while (q < end - b.v * 0.3) {
    const stretch = b.v * 0.62;
    coinRow(b, q, q + stretch * 0.62, lane, FLY_Y + 0.8, 1.5);
    const to = lane === 0 ? (b.rnd() < 0.5 ? -1 : 1) : 0;
    b.script.push({ z: q + stretch * 0.66, m: to < lane ? 'L' : 'R' });
    lane = to;
    q += stretch;
  }
  // plenty of trouble far below, just to look at
  for (let d = z + b.v; d < end - b.v * 0.8; d += b.v * 0.7) for (const l of LANES) if (b.rnd() < 0.6) add(b, { k: b.rnd() < 0.6 ? 'wall' : 'low', lane: l, z: d, len: 1 });
  b.lane = lane;
  b.z = end + b.v * 0.75;
}

function rowPower(b: Builder, p: Power) {
  const z = at(b, 0.3);
  b.picks.push({ x: b.lane * LW, y: 0.9, z, p });
  if (p === 'magnet') {
    // coins on all three lanes: that is what a magnet is for
    for (const l of LANES) coinRow(b, z + b.v * 0.35, z + b.v * 0.9, l);
    b.z = z + b.v * 0.6;
  } else b.z = z + 0.5;
}

/** Adds the next row, chosen from everything this level knows. */
function addRow(b: Builder) {
  const { n, rnd } = b;
  const own = (t: Twist) => b.tw.includes(t);
  const w: [number, () => void][] = [[3.2, () => rowBasic(b)]];
  const opt = (t: Twist, weight: number, f: () => void) => {
    if (own(t)) w.push([weight * 2.6, f]);
    else if (n > 17 && opens(n, t) && !MOODS.includes(t)) w.push([weight * 0.35, f]);
    else if (n <= 17 && n > 0 && opens(n, t) && !MOODS.includes(t)) w.push([weight * 0.45, f]);
  };
  const cursed = own('cursed');
  opt('gaps', 1, () => rowGap(b));
  if (!cursed) opt('turns', 1, () => rowTurn(b));
  opt('wagons', 1, () => rowWagons(b, false));
  opt('hops', 0.8, () => rowWagons(b, true));
  opt('rollers', 1, () => rowRollers(b));
  opt('sliders', 1, () => rowSlider(b));
  opt('pads', 0.8, () => rowPad(b));
  opt('crumble', 0.8, () => rowGap(b, true));
  if (b.rows % 7 === 3) opt('wings', 0.9, () => rowWings(b));
  if (b.rows % 6 === 2) {
    opt('magnet', 1.2, () => rowPower(b, 'magnet'));
    opt('shield', 1, () => rowPower(b, 'shield'));
  }
  b.rows++;
  // a level's own idea always shows up early and often
  const first = b.tw.find((t) => !MOODS.includes(t));
  if (n > 1 && n <= 17 && first && (b.rows === 3 || b.rows === 7 || b.rows === 11)) return ROW[first]!(b);
  let k = rnd() * w.reduce((s, x) => s + x[0], 0);
  for (const [weight, f] of w) if ((k -= weight) <= 0) return f();
  rowBasic(b);
}
const ROW: Partial<Record<Twist, (b: Builder) => void>> = {
  gaps: (b) => rowGap(b), turns: rowTurn, wagons: (b) => rowWagons(b, false), hops: (b) => rowWagons(b, true), rollers: rowRollers, sliders: rowSlider, pads: rowPad,
  crumble: (b) => rowGap(b, true), wings: rowWings, magnet: (b) => rowPower(b, 'magnet'), shield: (b) => rowPower(b, 'shield'),
};

const sortLevel = (b: Builder) => {
  b.obs.sort((p, q) => p.z - q.z);
  b.picks.sort((p, q) => p.z - q.z);
  b.script.sort((p, q) => p.z - q.z);
};
const newBuilder = (n: number, seed: number, tw: Twist[], v: number, T: number): Builder => ({ heading: 0, n, v, T, z: v * 1.6, lane: 0, rnd: rng(seed), obs: [], picks: [], script: [], tw, rows: 0, boss: isBoss(n), tight: 1 });

function build(n: number, seed: number, id: string, tw: Twist[], rowsWanted: number, world: number): Level {
  const boss = isBoss(n);
  const v = Math.round(speedFor(Math.max(1, n)) * (tw.includes('rush') ? 1.18 : 1) * 100) / 100;
  const b = newBuilder(n, seed, tw, v, reactionFor(Math.max(1, n), boss));
  let orbs = 0;
  for (let i = 0; i < rowsWanted; i++) {
    if (n === 1 || n === 2) b.tight = i < 3 ? 1.25 : 1; // a gentle start
    addRow(b);
    // orbs to throw back at the giant: on the safe way, so skill gets every one of them
    if (boss && i % 5 === 4) {
      b.picks.push({ x: b.lane * LW, y: 0.9, z: at(b, 0.3), p: 'orb' });
      b.z += b.v * 0.3;
      orbs++;
    }
  }
  if (n >= 20 && n % 7 === 0) b.picks.push({ x: b.lane * LW, y: 0.9, z: at(b, 0.3), p: 'heart' });
  const finish = b.z + v * 1.3;
  coinRow(b, at(b, 0.45), finish - 3, b.lane);
  sortLevel(b);
  const zones: Zone[] = [];
  if (tw.includes('dark')) zones.push({ k: 'dark', z0: v * 2, z1: finish - v });
  // a curse never starts or ends close to a change of lane, so it cannot flip a move halfway
  const calm = (z: number) => {
    const clash = (q: number) => b.script.some((s) => (s.m === 'L' || s.m === 'R') && s.z > q - v * 0.35 && s.z < q + v * 0.25);
    for (let d = 0; d < v * 6; d += 1) if (!clash(z + d)) return z + d;
    return z;
  };
  if (tw.includes('cursed')) zones.push({ k: 'cursed', z0: calm(finish * 0.3), z1: calm(finish * 0.6) }, { k: 'cursed', z0: calm(finish * 0.74), z1: finish - v * 0.8 });
  // the robot thinks in directions, so its presses are swapped where the curse swaps them
  if (zones.some((q) => q.k === 'cursed')) for (const s of b.script) if ((s.m === 'L' || s.m === 'R') && zones.some((q) => q.k === 'cursed' && s.z >= q.z0 && s.z <= q.z1)) s.m = s.m === 'L' ? 'R' : 'L';
  const coins = b.picks.filter((p) => !p.p).length;
  return { id, n, v, obs: b.obs, picks: b.picks, zones, finish, script: b.script, world, boss, beast: tw.includes('beast'), coins, coinPar: Math.floor(coins * (tw.includes('wings') ? 0.5 : 0.6)), orbs, news: null, tw };
}

export const rowsFor = (n: number) => Math.min(27, 13 + Math.floor(n / 12)) + (isBoss(n) ? 5 : 0);
/**
 * Levels whose first layout has a flaw use another one (scripts/check-levels.mjs finds them).
 * Nothing is simulated on the phone, so a level opens at once; the tests run all of them.
 */
const SALTS: Record<number, number> = {};
const cache = new Map<string, Level>();
function made(n: number, seed: number, id: string, tw: Twist[], rows: number, world: number): Level {
  let lv = cache.get(id);
  if (!lv) {
    lv = build(n, seed + (SALTS[n] ?? 0) * 7907, id, tw, rows, world);
    if (cache.size > 6) cache.clear();
    cache.set(id, lv);
  }
  return lv;
}

export const WORLDS = Array.from({ length: LEVELS / PER_WORLD }, (_, i) => ['Jungle Ruins', 'Rail Yard', 'Sand Tombs', 'Frost Palace', 'Lava Forge', 'Sky Bridges', 'Sunken Halls', 'Neon City'][i % 8]);
export const placeOf = (w: number) => w % 8;
export const timeOf = (w: number) => Math.floor(w / 8) % 3; // day, dusk, night

/** Level 1 is hand-made: one of each move, for the coached first run. */
export function trainingLevel(): Level {
  const v = 9;
  const b: Builder = { ...newBuilder(1, 5, [], v, 1.6), z: 14 };
  const wallsBut = (z: number, safe: number) => LANES.forEach((l) => l !== safe && add(b, { k: 'wall', lane: l, z, len: 1 }));
  const marks: [number, Move][] = [];
  const row = (z: number, m: Move, make: () => void) => {
    marks.push([z, m]);
    make();
  };
  row(24, 'L', () => { wallsBut(24, -1); b.script.push({ z: 17, m: 'L' }); coinRow(b, 20, 28, -1); });
  row(44, 'R', () => { wallsBut(44, 0); b.script.push({ z: 37, m: 'R' }); coinRow(b, 40, 48, 0); });
  row(64, 'U', () => { LANES.forEach((l) => add(b, { k: 'low', lane: l, z: 64 })); const j = 64.3 - (v * AIR) / 2; b.script.push({ z: j, m: 'U' }); coinArc(b, j, 0); });
  row(84, 'D', () => { LANES.forEach((l) => add(b, { k: 'beam', lane: l, z: 84 })); b.script.push({ z: 84.3 - (v * SLIDE_T) / 2, m: 'D' }); coinRow(b, 88, 94, 0); });
  row(106, 'R', () => { wallsBut(106, 1); b.script.push({ z: 99, m: 'R' }); coinRow(b, 102, 110, 1); });
  row(126, 'U', () => { LANES.forEach((l) => add(b, { k: 'low', lane: l, z: 126 })); const j = 126.3 - (v * AIR) / 2; b.script.push({ z: j, m: 'U' }); coinArc(b, j, 1); });
  coinRow(b, 134, 144, 1);
  sortLevel(b);
  const coins = b.picks.length;
  return { id: 'L1', n: 1, v, obs: b.obs, picks: b.picks, zones: [], finish: 150, script: b.script, world: 0, boss: false, beast: false, coins, coinPar: Math.floor(coins * 0.6), orbs: 0, news: null, tw: [] };
}

export function levelFor(n: number): Level {
  if (n <= 1) return trainingLevel();
  const tw = twistsFor(n);
  const lv = made(n, n * 1013 + 7, `L${n}`, tw, rowsFor(n), Math.floor((n - 1) / PER_WORLD));
  lv.news = n === 10 ? 'boss' : (TWISTS.find((x) => x.n === n)?.t ?? null);
  return lv;
}

const hashKey = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Today's path: the same for everyone, about as hard as level 40, with three surprises. */
export function dailyLevel(key: string): Level {
  const h = hashKey(key);
  const rnd = rng(h);
  const feats = TWISTS.map((x) => x.t).filter((t) => !MOODS.includes(t));
  const tw: Twist[] = rnd() < 0.6 ? [MOODS[Math.floor(rnd() * MOODS.length)]] : [];
  while (tw.length < 3) tw.push(...feats.splice(Math.floor(rnd() * feats.length), 1));
  const lv = made(41, h % 1e6, `D${key}`, tw, 24, h % 24);
  return { ...lv, n: 0 };
}

/* ---------- endless ---------- */
/** An endless path is built ahead of the hero, each stretch a little harder than the last. */
export function endlessLevel(seed: number): Level {
  const v = 10;
  const b = newBuilder(6, seed + 11, ['gaps', 'turns', 'wagons'], v, reactionFor(6, false));
  const lv: Level = { id: `E${seed}`, n: -1, v, obs: b.obs, picks: b.picks, zones: [], finish: Infinity, script: b.script, world: seed % 8, boss: false, beast: true, coins: 0, coinPar: 0, orbs: 0, news: null, tw: b.tw, speeds: [{ z: 0, v }], b };
  while (b.z < 260) grow(lv);
  sortLevel(b);
  return lv;
}
function grow(lv: Level) {
  const b = lv.b!;
  if (b.rows % 8 === 0 && b.rows > 0) {
    // a new stretch: faster, closer rows, and three features chosen again
    b.n = Math.min(500, b.n + 14 + Math.floor(b.n / 6));
    b.z += b.v * 0.4;
    b.v = speedFor(b.n);
    b.T = reactionFor(b.n, false);
    b.z += b.v * 0.4;
    lv.speeds!.push({ z: b.z - b.v * 0.4, v: b.v });
    const feats = TWISTS.map((x) => x.t).filter((t) => !MOODS.includes(t));
    b.tw = [];
    while (b.tw.length < 3) b.tw.push(...feats.splice(Math.floor(b.rnd() * feats.length), 1));
  }
  addRow(b);
}
/** Call every step in endless: builds more path when the hero comes near the end of it. */
export function extendEndless(r: Run) {
  const b = r.lv.b;
  if (!b || b.z > r.z + 200) return;
  const fromOb = r.lv.obs.length, fromPick = r.lv.picks.length, fromStep = r.lv.script.length;
  while (b.z < r.z + 320) grow(r.lv);
  // only the new part is sorted (everything the hero has met keeps its place)
  const tail = <X extends { z: number }>(list: X[], from: number) => list.push(...list.splice(from).sort((p, q) => p.z - q.z));
  tail(r.lv.obs, fromOb);
  tail(r.lv.picks, fromPick);
  tail(r.lv.script, fromStep);
  for (let i = r.cz.length; i < r.lv.obs.length; i++) {
    const o = r.lv.obs[i];
    r.cz.push(o.z);
    r.cx.push(o.from ?? o.lane);
    r.on.push(-1);
    r.done.push(false);
  }
  while (r.got.length < r.lv.picks.length) r.got.push(false);
}
