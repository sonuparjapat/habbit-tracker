/**
 * Leapline's run engine: the runner, the obstacles, the coins, and the track builder.
 * Plain TypeScript (no React, no drawing), so the tests can play every track with a robot.
 *
 * Units are metres and seconds. The runner moves right on his own at the track's speed;
 * the player only decides when to jump (tap, hold for higher, tap again in the air for a
 * double jump) and when to slide (or dive down out of the air).
 *
 * How we know every track can be finished: the builder places each obstacle by actually
 * running the runner over it with the real physics, at many press times, and keeps only
 * obstacles that leave a fair window of good press times. The coins are put exactly on the
 * path of the middle of that window. A test then replays the whole track with those presses.
 */

export const DT = 1 / 60;
export const LEVELS = 600;
export const PER_WORLD = 25;

// ---------- physics ----------
const G = 32; // gravity (m/s²): snappy, arcade-style jumps
const JUMP_V = 8.6; // a tap: about 1.15 m high
const DOUBLE_V = 7.8; // the second jump in the air
const HOLD_T = 0.24; // holding the jump this long (while rising) makes it higher
const HOLD_G = 0.42; // gravity is weaker while the jump is held
const SLIDE_T = 0.62;
const DIVE_V = -15; // slide while in the air: dive straight down
const SPRING_V = 14.5;
const BUFFER = 0.12; // a jump pressed just before landing still counts
const COYOTE = 0.09; // a jump pressed just after running off an edge still counts
const STUMBLE_T = 0.8;
const INVULN = 1.0;
const TRIG = 22; // moving obstacles start moving when the runner is this close
export const H_STAND = 1.8;
export const H_AIR = 1.5;
export const H_SLIDE = 0.72;
const HALF_W = 0.2;

// input codes (also used in scripts and logs)
export const PRESS = 1;
export const RELEASE = 2;
export const SLIDE = 3;

// ---------- the track ----------
export type Kind = 'hurdle' | 'tall' | 'wall' | 'bar' | 'gap' | 'barrel' | 'bird' | 'high' | 'spring' | 'swing' | 'cart';
export type Ob = { k: Kind; x: number; w: number; u: number };
export type Pick = { x: number; y: number; heart?: boolean };
export type Act = 'tap' | 'hold' | 'slide' | 'double' | 'dhold' | 'tapdive' | 'tap2' | 'tap3' | 'tapslide' | 'slidetap' | 'none';
/** Where a press is planned (for the coach and the robot): x of the press, the action, the obstacle kind. */
export type Mark = { x: number; act: Act; k: Kind };
export type Twist = 'gaps' | 'bars' | 'tall' | 'hop2' | 'barrels' | 'birds' | 'combo' | 'wide' | 'swing' | 'springs' | 'cart' | 'high' | 'walls' | 'dive' | 'flock' | 'triple';
export type Level = {
  id: string;
  n: number; // level number (0 = daily, -1 = endless)
  v: number; // running speed (m/s)
  obs: Ob[];
  picks: Pick[];
  finish: number; // x of the finish line (Infinity for endless)
  script: number[]; // the robot's presses: [tick, code, tick, code, ...]
  marks: Mark[];
  world: number; // 0..23: which place and time of day
  hard: boolean;
  coins: number;
  coinPar: number; // coins needed (with no hits) for three stars
  news: Twist | null; // the new idea this level brings, shown once
  // endless only: where the speed changes, and how far the track is built
  speeds?: { x: number; v: number }[];
  built?: number;
  chunk?: number;
  seed?: number;
};

/** Size of an obstacle's hit box at its current x (cx). */
export function obBox(k: Kind, cx: number, w: number): [number, number, number, number] {
  switch (k) {
    case 'hurdle':
      return [cx, cx + 0.16, 0, 0.82];
    case 'tall':
      return [cx, cx + 0.5, 0, 1.5];
    case 'wall':
      return [cx, cx + 0.7, 0, 2.15];
    case 'bar':
      return [cx, cx + w, 1.0, 6];
    case 'barrel':
      return [cx - 0.3, cx + 0.3, 0, 0.62];
    case 'bird':
      return [cx - 0.32, cx + 0.32, 1.05, 1.45];
    case 'high':
      return [cx - 0.32, cx + 0.32, 2.15, 2.55];
    case 'spring':
      return [cx, cx + 0.9, 0, 0.18];
    case 'swing':
      return [cx - 0.3, cx + 0.3, 0, 0.7]; // its height changes as it swings: see swingY
    case 'cart':
      return [cx - 0.8, cx + 0.8, 0, 0.72];
    case 'gap':
      return [cx, cx + w, -9, 0];
  }
}
const moving = (k: Kind) => k === 'barrel' || k === 'bird' || k === 'high' || k === 'cart';

/**
 * A swinging sandbag hangs from a beam. Its bottom goes from 0.1 m (jump over it) up to 1.9 m
 * (run under it), starting to swing when the runner is TRIG metres away. `u` is how fast it swings, `w` where it starts.
 */
export const SWING_LOW = 0.1;
export const SWING_HIGH = 1.9;
export const swingY = (o: Ob, tOn: number) => (SWING_LOW + SWING_HIGH) / 2 - ((SWING_HIGH - SWING_LOW) / 2) * Math.cos(o.u * tOn + o.w);

// ---------- the runner ----------
export type Mode = 'run' | 'air' | 'slide';
export type Ev =
  | { type: 'jump' | 'double' | 'slide' | 'dive' | 'spring' | 'coin' | 'heart' | 'finish' | 'fall' | 'over' }
  | { type: 'land'; v: number }
  | { type: 'hit'; k: Kind }
  | { type: 'clear'; close: boolean; streak: number };

export type Run = {
  lv: Level;
  tick: number;
  t: number;
  x: number;
  y: number;
  vy: number;
  v: number; // speed right now
  vBase: number; // the track's speed
  mode: Mode;
  held: boolean;
  holdT: number;
  jumps: number; // air jumps used (0 or 1)
  jumped: boolean; // in the air because of a jump (not from running off an edge)
  slideT: number;
  dive: boolean;
  buffer: number;
  coyote: number;
  stumble: number;
  invuln: number;
  respawn: number;
  hearts: number;
  hits: number;
  falls: number;
  coins: number;
  streak: number;
  bestStreak: number;
  landT: number; // time since the last landing (for the squash)
  flipT: number; // double-jump spin
  // per obstacle
  cx: number[];
  on: boolean[];
  hit: boolean[];
  passed: boolean[];
  gapMin: number[];
  tOn: number[]; // how long each swinging sandbag has been swinging
  got: boolean[]; // per pick
  firstOb: number;
  firstPick: number;
  speedAt: number;
  q: number[];
  log: number[];
  events: Ev[];
  over: 'hearts' | null;
  done: boolean;
  endT: number;
};

export function newRun(lv: Level, hearts = 3): Run {
  return {
    lv,
    tick: 0,
    t: 0,
    x: 0,
    y: 0,
    vy: 0,
    v: lv.v,
    vBase: lv.v,
    mode: 'run',
    held: false,
    holdT: HOLD_T,
    jumps: 0,
    jumped: false,
    slideT: 0,
    dive: false,
    buffer: 0,
    coyote: 0,
    stumble: 0,
    invuln: 0,
    respawn: 0,
    hearts,
    hits: 0,
    falls: 0,
    coins: 0,
    streak: 0,
    bestStreak: 0,
    landT: 1,
    flipT: 0,
    cx: lv.obs.map((o) => o.x),
    on: lv.obs.map(() => false),
    hit: lv.obs.map(() => false),
    passed: lv.obs.map(() => false),
    gapMin: lv.obs.map(() => 9),
    tOn: lv.obs.map(() => 0),
    got: lv.picks.map(() => false),
    firstOb: 0,
    firstPick: 0,
    speedAt: 0,
    q: [],
    log: [],
    events: [],
    over: null,
    done: false,
    endT: 0,
  };
}

/** Player input. It is used on the next step. */
export const press = (r: Run) => r.q.push(PRESS);
export const release = (r: Run) => r.q.push(RELEASE);
export const slide = (r: Run) => r.q.push(SLIDE);

const height = (r: Run) => (r.mode === 'slide' ? H_SLIDE : r.mode === 'air' ? H_AIR : H_STAND);

function groundAt(r: Run, x: number) {
  const obs = r.lv.obs;
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (o.x > x + 1) break;
    if (o.k === 'gap' && x - 0.15 > o.x && x + 0.15 < o.x + o.w) return false;
  }
  return true;
}

function jump(r: Run) {
  const onGround = r.mode !== 'air' || (r.coyote > 0 && !r.jumped);
  if (onGround) {
    r.vy = JUMP_V;
    r.mode = 'air';
    r.jumped = true;
    r.jumps = 0;
    r.holdT = 0;
    r.slideT = 0;
    r.dive = false;
    r.coyote = 0;
    r.events.push({ type: 'jump' });
  } else if (r.jumps === 0) {
    r.vy = DOUBLE_V;
    r.jumps = 1;
    r.jumped = true;
    r.holdT = 0;
    r.dive = false;
    r.flipT = 0.42;
    r.events.push({ type: 'double' });
  } else r.buffer = BUFFER;
}

function doSlide(r: Run) {
  if (r.mode === 'run') {
    r.mode = 'slide';
    r.slideT = SLIDE_T;
    r.events.push({ type: 'slide' });
  } else if (r.mode === 'slide') r.slideT = SLIDE_T;
  else {
    r.vy = Math.min(r.vy, DIVE_V);
    r.dive = true;
    r.holdT = HOLD_T;
    r.buffer = 0;
    r.events.push({ type: 'dive' });
  }
}

/** Would the runner bump into something if he stood up now? (Then a slide goes on a little longer.) */
function blockedStanding(r: Run) {
  const obs = r.lv.obs;
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (o.x > r.x + 3) break;
    if (o.k !== 'bar' && o.k !== 'bird') continue;
    const [x0, x1, y0] = obBox(o.k, r.cx[i], o.w);
    if (r.x + HALF_W > x0 && r.x - HALF_W < x1 && y0 < H_STAND && !r.hit[i]) return true;
  }
  return false;
}

function hurt(r: Run) {
  r.hearts--;
  r.hits++;
  r.streak = 0;
  if (r.hearts <= 0) {
    r.over = 'hearts';
    r.events.push({ type: 'over' });
  }
}

/** One step of the game (1/60 s). */
export function step(r: Run) {
  r.events.length = 0;
  r.tick++;
  r.t += DT;
  if (r.over) {
    r.endT += DT;
    return;
  }
  if (r.done) {
    // after the finish line the runner jogs on and slows down
    r.endT += DT;
    r.v = Math.max(r.vBase * 0.35, r.v - r.vBase * DT);
    r.x += r.v * DT;
    if (r.mode === 'air') {
      r.vy -= G * DT;
      r.y = Math.max(0, r.y + r.vy * DT);
      if (r.y === 0) r.mode = 'run';
    } else r.mode = 'run';
    r.landT += DT;
    return;
  }
  if (r.respawn > 0) {
    r.respawn -= DT;
    r.q.length = 0;
    return;
  }

  // ---- inputs ----
  for (const c of r.q) {
    r.log.push(r.tick, c);
    if (c === PRESS) {
      r.held = true;
      jump(r);
    } else if (c === RELEASE) r.held = false;
    else if (c === SLIDE) doSlide(r);
  }
  r.q.length = 0;

  // ---- speed (endless runs speed up chunk by chunk) ----
  const sp = r.lv.speeds;
  if (sp) while (r.speedAt < sp.length && r.x >= sp[r.speedAt].x) r.vBase = sp[r.speedAt++].v;
  r.stumble = Math.max(0, r.stumble - DT);
  r.v = r.vBase * (r.stumble > 0 ? 1 - 0.55 * (r.stumble / STUMBLE_T) : 1);
  r.x += r.v * DT;
  r.invuln = Math.max(0, r.invuln - DT);
  r.landT += DT;
  r.flipT = Math.max(0, r.flipT - DT);

  // ---- forget obstacles and coins left far behind ----
  const obs = r.lv.obs;
  while (r.firstOb < obs.length && r.cx[r.firstOb] + (obs[r.firstOb].k === 'gap' || obs[r.firstOb].k === 'bar' ? Math.max(obs[r.firstOb].w, 1) : 1) < r.x - 6) r.firstOb++;
  const picks = r.lv.picks;
  while (r.firstPick < picks.length && picks[r.firstPick].x < r.x - 3) r.firstPick++;

  // ---- moving obstacles ----
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (o.x > r.x + TRIG + 1) break;
    if (o.k === 'swing') {
      if (!r.on[i] && o.x - r.x <= TRIG) r.on[i] = true;
      if (r.on[i]) r.tOn[i] += DT;
      continue;
    }
    if (!moving(o.k)) continue;
    if (!r.on[i] && o.x - r.x <= TRIG) r.on[i] = true;
    if (r.on[i]) r.cx[i] -= o.u * DT;
  }

  // ---- up and down ----
  const ground = groundAt(r, r.x);
  if (r.mode === 'air') {
    const holding = r.held && r.holdT < HOLD_T && r.vy > 0 && !r.dive;
    r.vy -= (holding ? G * HOLD_G : G) * DT;
    r.holdT += DT;
    r.y += r.vy * DT;
    r.coyote = Math.max(0, r.coyote - DT);
    r.buffer = Math.max(0, r.buffer - DT);
    if (r.y <= 0 && r.vy <= 0 && ground && r.y > -0.3) {
      r.events.push({ type: 'land', v: -r.vy });
      r.y = 0;
      r.vy = 0;
      r.jumps = 0;
      r.jumped = false;
      r.landT = 0;
      r.flipT = 0;
      if (r.dive) {
        r.dive = false;
        r.mode = 'slide';
        r.slideT = SLIDE_T;
        r.events.push({ type: 'slide' });
      } else r.mode = 'run';
      if (r.buffer > 0) {
        r.buffer = 0;
        jump(r);
      }
    }
  } else {
    if (!ground) {
      r.mode = 'air';
      r.jumped = false;
      r.coyote = COYOTE;
      r.vy = 0;
      r.holdT = HOLD_T;
    } else if (r.mode === 'slide') {
      r.slideT -= DT;
      if (r.slideT <= 0) {
        if (blockedStanding(r)) r.slideT = DT;
        else r.mode = 'run';
      }
    }
  }

  // ---- fell into a gap ----
  if (r.y < -2.4) {
    r.falls++;
    r.events.push({ type: 'fall' });
    hurt(r);
    if (r.over) return;
    // back on the far side of the gap, after a short pause
    let land = r.x + 1;
    for (let i = r.firstOb; i < obs.length; i++) {
      const o = obs[i];
      if (o.k === 'gap' && r.x > o.x - 1 && r.x < o.x + o.w + 2) {
        land = o.x + o.w + 0.6;
        r.passed[i] = true;
      }
      if (o.x > r.x + 3) break;
    }
    r.x = land;
    r.y = 0;
    r.vy = 0;
    r.mode = 'run';
    r.jumps = 0;
    r.jumped = false;
    r.dive = false;
    r.invuln = 1.2;
    r.respawn = 0.45;
    return;
  }

  // ---- obstacles ----
  const h = height(r);
  const rx0 = r.x - HALF_W, rx1 = r.x + HALF_W, ry0 = r.y, ry1 = r.y + h;
  for (let i = r.firstOb; i < obs.length; i++) {
    const o = obs[i];
    if (r.cx[i] > r.x + 3) {
      if (!moving(o.k) || o.x > r.x + TRIG + 1) break;
      continue;
    }
    if (o.k === 'gap') {
      if (!r.passed[i] && r.x - 0.2 > o.x + o.w) {
        r.passed[i] = true;
        r.streak++;
        r.bestStreak = Math.max(r.bestStreak, r.streak);
        r.events.push({ type: 'clear', close: false, streak: r.streak });
      }
      continue;
    }
    let [x0, x1, y0, y1] = obBox(o.k, r.cx[i], o.w);
    if (o.k === 'swing') {
      y0 = swingY(o, r.tOn[i]);
      y1 = y0 + 0.7;
    }
    if (o.k === 'spring') {
      if (!r.hit[i] && rx1 > x0 + 0.2 && rx0 < x1 - 0.1 && r.y <= 0.2 && r.vy <= 0.01) {
        r.hit[i] = true;
        r.vy = SPRING_V;
        r.mode = 'air';
        r.jumped = true;
        r.jumps = 0;
        r.holdT = HOLD_T;
        r.dive = false;
        r.y = Math.max(r.y, 0.01);
        r.events.push({ type: 'spring' });
      }
      continue;
    }
    if (r.hit[i]) continue;
    if (rx1 > x0 && rx0 < x1) {
      if (ry1 > y0 && ry0 < y1) {
        if (r.invuln <= 0) {
          r.hit[i] = true;
          r.stumble = STUMBLE_T;
          r.invuln = INVULN;
          if (r.mode === 'air' && r.vy > 0) r.vy = 0;
          r.events.push({ type: 'hit', k: o.k });
          hurt(r);
          if (r.over) return;
        }
      } else r.gapMin[i] = Math.min(r.gapMin[i], y0 <= 0.01 ? ry0 - y1 : y0 - ry1);
    }
    if (!r.passed[i] && rx0 > x1) {
      r.passed[i] = true;
      if (!r.hit[i] && r.invuln <= 0) {
        r.streak++;
        r.bestStreak = Math.max(r.bestStreak, r.streak);
        r.events.push({ type: 'clear', close: r.gapMin[i] < 0.18, streak: r.streak });
      }
    }
  }

  // ---- coins and hearts ----
  for (let i = r.firstPick; i < picks.length; i++) {
    const p = picks[i];
    if (p.x > r.x + 0.6) break;
    if (r.got[i]) continue;
    if (Math.abs(p.x - r.x) < 0.5 && p.y > ry0 - 0.3 && p.y < ry1 + 0.3) {
      r.got[i] = true;
      if (p.heart) {
        r.hearts = Math.min(5, r.hearts + 1);
        r.events.push({ type: 'heart' });
      } else {
        r.coins++;
        r.events.push({ type: 'coin' });
      }
    }
  }

  // ---- finish line ----
  if (r.x >= r.lv.finish) {
    r.done = true;
    r.events.push({ type: 'finish' });
  }
}

/** Stars for a finished track: 3 = no hits and enough coins, 2 = at most one hit, 1 = finished. */
export function starsFor(r: Run) {
  if (!r.done) return 0;
  if (r.hits === 0 && r.coins >= r.lv.coinPar) return 3;
  return r.hits <= 1 ? 2 : 1;
}

/* ====================================================================================== */
/*                                     the track builder                                  */
/* ====================================================================================== */

/** Repeatable random numbers from a seed (the same level is always the same track). */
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

/** Each action as presses relative to its first tick. */
export const ACTS: Record<Act, number[]> = {
  tap: [0, PRESS, 3, RELEASE],
  hold: [0, PRESS, 16, RELEASE],
  slide: [0, SLIDE],
  double: [0, PRESS, 3, RELEASE, 15, PRESS, 30, RELEASE],
  dhold: [0, PRESS, 16, RELEASE, 22, PRESS, 38, RELEASE],
  tapdive: [0, PRESS, 3, RELEASE, 17, SLIDE],
  // two or three moves one after the other
  tap2: [0, PRESS, 3, RELEASE, 38, PRESS, 41, RELEASE],
  tap3: [0, PRESS, 3, RELEASE, 38, PRESS, 41, RELEASE, 76, PRESS, 79, RELEASE],
  tapslide: [0, PRESS, 3, RELEASE, 44, SLIDE],
  slidetap: [0, SLIDE, 44, PRESS, 47, RELEASE],
  none: [],
};

/** A pattern: obstacles relative to x = 0, the planned action, and how long it is. */
type Pattern = { obs: Ob[]; act: Act; len: number; sig: string };
const P = (sig: string, act: Act, len: number, ...obs: [Kind, number, number?, number?][]): Pattern => ({ sig: sig + act, act, len, obs: obs.map(([k, x, w = 0, u = 0]) => ({ k, x, w, u })) });

type Window = { ok: boolean; off: number; ticks: number; endRel: number; path: { x: number; y: number }[] };
const winCache = new Map<string, Window>();
const ISO = 30; // where the pattern sits in a trial run

/** Run the runner over one pattern alone, pressing at tick `k`. Returns whether it went cleanly, and the path. */
function trial(p: Pattern, v: number, k: number, keepPath: boolean) {
  const lv: Level = { id: 'trial', n: 1, v, obs: p.obs.map((o) => ({ ...o, x: o.x + ISO })), picks: [], finish: 1e9, script: [], marks: [], world: 0, hard: false, coins: 0, coinPar: 0, news: null };
  const r = newRun(lv, 1);
  const s = ACTS[p.act];
  const path: { x: number; y: number }[] = [];
  let si = 0;
  let started = p.act === 'none';
  const end = ISO + p.len + 0.8;
  for (let n = 1; n < 2400; n++) {
    while (si < s.length && k + s[si] === n) {
      r.q.push(s[si + 1]);
      si += 2;
      started = true;
    }
    step(r);
    if (r.over || r.hits > 0) return { ok: false, endX: r.x, path };
    if (keepPath && started && (r.mode !== 'run' || si < s.length)) path.push({ x: r.x, y: r.y + (r.mode === 'slide' ? 0.36 : 0.75) });
    if (r.x > end && si >= s.length && r.mode === 'run' && r.y === 0) return { ok: true, endX: r.x, path };
    // pressed too early: the runner is back on his feet with the obstacle still ahead
    if (r.x > end + 12) return { ok: false, endX: r.x, path };
  }
  return { ok: false, endX: r.x, path };
}

/** The window of good press times for a pattern at a speed, and the path from its middle. */
function windowFor(p: Pattern, v: number): Window {
  const key = p.sig + '@' + v;
  const hit = winCache.get(key);
  if (hit) return hit;
  let res: Window;
  if (p.act === 'none') {
    const t = trial(p, v, -99, true);
    res = { ok: t.ok, off: 2, ticks: 99, endRel: t.endX - ISO, path: t.path.map((q) => ({ x: q.x - ISO, y: q.y })) };
  } else if (trial(p, v, -99, false).ok) {
    // it can be passed without pressing anything: no challenge, so it is not used
    res = { ok: false, off: 0, ticks: 0, endRel: 0, path: [] };
  } else {
    const dx = v * DT;
    const back = p.obs.some((o) => moving(o.k)) ? 27 : 13;
    const from = Math.max(1, Math.floor((ISO - back) / dx)), to = Math.ceil((ISO + 1) / dx);
    // a coarse sweep, then the edges of the longest good run are refined tick by tick
    const good: number[] = [];
    for (let k = from; k <= to; k += 2) if (trial(p, v, k, false).ok) good.push(k);
    let best: [number, number] | null = null;
    for (let i = 0; i < good.length; ) {
      let j = i;
      while (j + 1 < good.length && good[j + 1] === good[j] + 2) j++;
      if (!best || good[j] - good[i] > best[1] - best[0]) best = [good[i], good[j]];
      i = j + 1;
    }
    if (!best) res = { ok: false, off: 0, ticks: 0, endRel: 0, path: [] };
    else {
      let [a, b] = best;
      if (trial(p, v, a - 1, false).ok) a--;
      if (trial(p, v, b + 1, false).ok) b++;
      const mid = Math.round((a + b) / 2);
      const t = trial(p, v, mid, true);
      // the press happens at the start of tick `mid`, when the runner is at (mid - 1) steps
      const pressX = (mid - 1) * dx;
      res = { ok: t.ok, off: pressX - ISO, ticks: b - a + 1, endRel: t.endX - ISO, path: t.path.map((q) => ({ x: q.x - ISO, y: q.y })) };
    }
  }
  winCache.set(key, res);
  return res;
}

// ---------- difficulty ----------
/** Running speed for a level: 7.2 m/s at the start, a little faster every level, about 10.8 at the end. */
export const speedFor = (n: number) => Math.round((7.2 + 3.6 * (1 - Math.exp(-n / 170))) * 100) / 100;
/** Seconds between one obstacle and the next: about 0.95 s on level 2, closer every level, half a second late on. */
export const reactionFor = (n: number, hard: boolean) => (0.48 + 0.5 * Math.exp(-n / 30)) * (hard ? 0.82 : 1);
export const isHard = (n: number) => n > 5 && n % 10 === 0;
/** A number that grows with how hard a level is (speed over reaction time). Tests check it always rises. */
export const difficulty = (n: number) => speedFor(n) / reactionFor(n, isHard(n));
/** The narrowest press window allowed (ticks of 1/60 s): about 0.22 s at first, 0.1 s late on. */
const minTicks = (n: number, hard: boolean) => Math.max(6, Math.round(12 - n / 35)) - (hard ? 1 : 0);

/** When each new idea first appears. */
export const TWISTS: { n: number; t: Twist }[] = [
  { n: 2, t: 'gaps' },
  { n: 3, t: 'bars' },
  { n: 4, t: 'tall' },
  { n: 5, t: 'hop2' },
  { n: 6, t: 'barrels' },
  { n: 7, t: 'birds' },
  { n: 8, t: 'combo' },
  { n: 9, t: 'wide' },
  { n: 11, t: 'swing' },
  { n: 12, t: 'springs' },
  { n: 13, t: 'cart' },
  { n: 14, t: 'high' },
  { n: 15, t: 'walls' },
  { n: 16, t: 'dive' },
  { n: 21, t: 'flock' },
  { n: 24, t: 'triple' },
  // (a new obstacle never arrives on a Hard level: those are every tenth)
];
const opens = (n: number, t: Twist) => n >= TWISTS.find((x) => x.t === t)!.n;

type Rand = () => number;
const q2 = (x: number) => Math.round(x * 5) / 5; // to 0.2 m, so patterns repeat and the window cache works

/** Pick the next pattern for a level, with harder sizes later on. The list goes from hardest to safest. */
function choose(n: number, rnd: Rand, featured: Twist | null, only: Twist | null = null): Pattern[] {
  const f = Math.min(1, n / 400);
  const pool: [number, () => Pattern[]][] = [];
  const add = (t: Twist | null, w: number, make: () => Pattern[]) => {
    if (t && !opens(n, t)) return;
    if (only && t !== only) return;
    pool.push([t && t === featured ? w * 3 : w, make]);
  };
  const hurdle = P('h', 'tap', 0.16, ['hurdle', 0]);
  add(null, 3, () => [hurdle]);
  const gMin = q2(1.4 + (speedFor(n) - 7) * 0.3); // faster runners need wider gaps to feel them
  add('gaps', 2, () => {
    const w = q2(gMin + rnd() * (0.6 + 0.8 * f));
    return [P('g' + w, 'tap', w, ['gap', 0, w]), P('g' + gMin, 'tap', gMin, ['gap', 0, gMin]), hurdle];
  });
  add('bars', 2.5, () => {
    const w = [0.4, 0.8, 1.2][Math.floor(rnd() * 3)];
    return [P('b' + w, 'slide', w, ['bar', 0, w]), P('b0.4', 'slide', 0.4, ['bar', 0, 0.4])];
  });
  add('tall', 1.5, () => [P('t', 'hold', 0.5, ['tall', 0]), P('t', 'dhold', 0.5, ['tall', 0]), hurdle]);
  add('barrels', 1.5, () => {
    const u = q2(2 + rnd() * (0.6 + 1.0 * f));
    return [P('r' + u, 'tap', 0.3, ['barrel', 0, 0, u]), P('r2', 'tap', 0.3, ['barrel', 0, 0, 2]), hurdle];
  });
  add('birds', 1.5, () => {
    const u = q2(2.6 + rnd() * (0.6 + 1.0 * f));
    return [P('d' + u, 'slide', 0.3, ['bird', 0, 0, u]), P('d2.6', 'slide', 0.3, ['bird', 0, 0, 2.6])];
  });
  add('wide', 1, () => {
    const w = q2(3 + rnd() * (0.8 + 1.0 * f));
    return [P('w' + w, 'hold', w, ['gap', 0, w]), P('w' + w, 'dhold', w, ['gap', 0, w]), P('w3', 'hold', 3, ['gap', 0, 3]), hurdle];
  });
  add('wide', 1, () => {
    const s = q2(1.0 + rnd() * 0.8);
    return [P('p' + s, 'hold', s + 0.16, ['hurdle', 0], ['hurdle', s]), P('p1', 'hold', 1.16, ['hurdle', 0], ['hurdle', 1]), hurdle];
  });
  // ---- moves one after the other (combos) ----
  // Each part is placed where its own press would be, `d` steps after the press before it.
  const v = speedFor(n);
  const chain = (act: Act, d: number[], parts: Pattern[]) => {
    const offA = windowFor(parts[0], v).off;
    const obs: [Kind, number, number, number][] = [];
    let len = 0;
    parts.forEach((pt, j) => {
      const at = j === 0 ? 0 : q2(d[j - 1] * v * DT + offA - windowFor(pt, v).off);
      for (const o of pt.obs) obs.push([o.k, o.x + at, o.w, o.u]);
      len = Math.max(len, at + pt.len);
    });
    return P('c' + obs.map((o) => o.join(':')).join('|'), act, len, ...obs);
  };
  const small = P('g' + gMin, 'tap', gMin, ['gap', 0, gMin]);
  const bar = P('b0.8', 'slide', 0.8, ['bar', 0, 0.8]);
  const pickOne = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  add('hop2', 1.6, () => {
    const parts = opens(n, 'gaps') ? pickOne([[hurdle, hurdle], [hurdle, small], [small, hurdle], [small, small]]) : [hurdle, hurdle];
    return [chain('tap2', [38], parts), chain('tap2', [38], [hurdle, hurdle]), hurdle];
  });
  add('triple', 1, () => {
    const a = pickOne([hurdle, small]), b = pickOne([hurdle, small]);
    return [chain('tap3', [38, 76], [hurdle, a, b]), chain('tap3', [38, 76], [hurdle, hurdle, hurdle]), chain('tap2', [38], [hurdle, hurdle]), hurdle];
  });
  add('combo', 1.6, () => {
    const bird = P('d2.6', 'slide', 0.3, ['bird', 0, 0, 2.6]);
    const barrel = P('r2', 'tap', 0.3, ['barrel', 0, 0, 2]);
    const options: [Act, Pattern[]][] = [
      ['tapslide', [hurdle, bar]],
      ['tapslide', [small, bar]],
      ['slidetap', [bar, hurdle]],
      ['slidetap', [bar, small]],
    ];
    if (opens(n, 'birds')) options.push(['tapslide', [hurdle, bird]], ['slidetap', [bird, hurdle]]);
    if (opens(n, 'barrels')) options.push(['tapslide', [barrel, bar]], ['slidetap', [bar, barrel]]);
    const [act, parts] = pickOne(options);
    return [chain(act, [44], parts), chain('tapslide', [44], [hurdle, bar]), hurdle];
  });
  add('flock', 1, () => {
    const u = q2(2.6 + rnd() * (0.4 + 0.8 * f));
    const gapB = q2(1.2 + rnd() * 1.4);
    return [P('k' + u + '/' + gapB, 'slide', gapB + 0.3, ['bird', 0, 0, u], ['bird', gapB, 0, u]), P('d' + u, 'slide', 0.3, ['bird', 0, 0, u])];
  });
  add('swing', 1.3, () => {
    // where the sandbag is in its swing when it starts, and how fast it swings
    const ph = q2(rnd() * 6.2), u = q2(3.2 + rnd() * (0.6 + 1.2 * f));
    const other = q2((ph + 3.1) % 6.2);
    return [P('s' + ph + '/' + u, 'slide', 0.3, ['swing', 0, ph, u]), P('s' + ph + '/' + u, 'tap', 0.3, ['swing', 0, ph, u]), P('s' + other + '/' + u, 'slide', 0.3, ['swing', 0, other, u]), P('s' + other + '/' + u, 'tap', 0.3, ['swing', 0, other, u]), hurdle];
  });
  add('cart', 1.2, () => {
    const u = q2(1.4 + rnd() * (0.6 + 1.2 * f));
    return [P('a' + u, 'hold', 0.8, ['cart', 0, 0, u]), P('a' + u, 'tap', 0.8, ['cart', 0, 0, u]), P('a1.4', 'hold', 0.8, ['cart', 0, 0, 1.4]), hurdle];
  });
  add('springs', 0.6, () => {
    // a spring throws the runner for about 0.9 s: the hurdles go under the middle of the flight
    const fly = speedFor(n) * 0.9;
    const a = q2(fly * 0.38), b = q2(fly * 0.7);
    return [P('s' + a + '/' + b, 'none', b + 0.2, ['spring', 0], ['hurdle', a], ['hurdle', b]), hurdle];
  });
  add('high', 0.8, () => {
    const u = q2(2.4 + rnd() * 1.2);
    return [P('i' + u, 'none', 0.3, ['high', 0, 0, u]), hurdle];
  });
  add('walls', 0.8, () => [P('x', 'double', 0.7, ['wall', 0]), P('x', 'dhold', 0.7, ['wall', 0]), P('t', 'hold', 0.5, ['tall', 0]), hurdle]);
  add('dive', 0.8, () => {
    const d = q2(2.6 + rnd() * 0.8);
    return [P('v' + d, 'tapdive', d + 0.8, ['hurdle', 0], ['bar', d, 0.8]), P('v3', 'tapdive', 3.8, ['hurdle', 0], ['bar', 3, 0.8]), hurdle];
  });
  let sum = 0;
  for (const [w] of pool) sum += w;
  let pick = rnd() * sum;
  for (const [w, make] of pool) {
    pick -= w;
    if (pick <= 0) return make();
  }
  return [hurdle];
}

/** Lay patterns along a track from `from` to `to`. `align` keeps every press on the 1/60 s grid, so a replay is exact. */
function lay(lv: Level, from: number, to: number, n: number, rnd: Rand, opts: { align: boolean; featured: Twist | null; seq?: Pattern[]; react?: number; minW?: number }) {
  const v = lv.v;
  const dx = v * DT;
  const r = opts.react ?? reactionFor(n, lv.hard);
  const minW = opts.minW ?? minTicks(n, lv.hard);
  let cursor = from;
  let i = 0;
  let last = '';
  while (cursor < to) {
    // on the level that brings something new, the 1st and 4th obstacles are always the new one
    const intro = opts.featured && lv.news === opts.featured && (i === 0 || i === 3) ? opts.featured : null;
    const options = opts.seq ? [opts.seq[i]] : choose(n, rnd, opts.featured, intro);
    if (opts.seq && i >= opts.seq.length) break;
    i++;
    let p: Pattern | null = null;
    let w: Window | null = null;
    for (const cand of options) {
      // the same tricky pattern twice in a row is boring: fall back to the next option
      if (!opts.seq && cand.sig === last && options.length > 1 && cand !== options[options.length - 1]) continue;
      const cw = windowFor(cand, v);
      if (cw.ok && cw.ticks >= minW) {
        p = cand;
        w = cw;
        break;
      }
    }
    if (!p || !w) continue;
    last = p.sig;
    // Where the press goes, and so where the pattern starts.
    // A pattern with no press (springs, high birds) is placed so the runner meets it just after the cursor;
    // a flying bird meets the runner before its starting x, because it flies towards him.
    const meet = Math.min(...p.obs.map((o) => (moving(o.k) ? o.x - (TRIG * o.u) / (v + o.u) : o.x)));
    let pressX = cursor;
    let x0 = p.act === 'none' ? cursor - meet + 0.5 : pressX - w.off;
    // moving and swinging things start when the runner is TRIG metres away, as in the trial run,
    // so they must not sit closer than that to the start line
    if (p.obs.some((o) => moving(o.k) || o.k === 'swing')) {
      const shift = TRIG + 1.5 - (x0 + Math.min(...p.obs.map((o) => o.x)));
      if (shift > 0) {
        x0 += shift;
        pressX += shift;
      }
    }
    if (p.act !== 'none') {
      if (opts.align) {
        const k = Math.round(pressX / dx) + 1;
        x0 += (k - 1) * dx - pressX;
        pressX = (k - 1) * dx;
        const s = ACTS[p.act];
        for (let j = 0; j < s.length; j += 2) lv.script.push(k + s[j], s[j + 1]);
      }
    } else pressX = x0 + meet;
    for (const o of p.obs) lv.obs.push({ ...o, x: o.x + x0 });
    lv.marks.push({ x: pressX, act: p.act, k: p.obs[0].k });
    // coins on the planned path, about one per metre
    let lastC = -9;
    for (const q of w.path) {
      if (q.x + x0 - lastC < 1.1) continue;
      lastC = q.x + x0;
      lv.picks.push({ x: q.x + x0, y: q.y });
    }
    const end = Math.max(w.endRel + x0, x0 + p.len + 1);
    cursor = end + v * r * (0.8 + 0.5 * rnd());
    // sometimes a row of easy coins on the ground in the free space
    if (cursor - end > 6 && rnd() < 0.55) {
      const c = Math.min(5, Math.floor((cursor - end - 3) / 1.1));
      for (let j = 0; j < c; j++) lv.picks.push({ x: end + 1.5 + j * 1.1, y: 0.75 });
    }
  }
  return cursor;
}

function finishLevel(lv: Level) {
  lv.obs.sort((a, b) => a.x - b.x);
  lv.picks.sort((a, b) => a.x - b.x);
  // keep the script in time order (patterns never overlap, but be safe)
  const pairs: [number, number][] = [];
  for (let i = 0; i < lv.script.length; i += 2) pairs.push([lv.script[i], lv.script[i + 1]]);
  pairs.sort((a, b) => a[0] - b[0]);
  lv.script = pairs.flat();
  lv.coins = lv.picks.filter((p) => !p.heart).length;
  lv.coinPar = Math.ceil(lv.coins * 0.85);
}

const levelCache = new Map<number, Level>();

/** The track for level n (1..600). Level 1 is the coached training track. */
export function levelFor(n: number): Level {
  const hit = levelCache.get(n);
  if (hit) return hit;
  const hard = isHard(n);
  const v = n === 1 ? 6.8 : speedFor(n);
  const lv: Level = { id: 'L' + n, n, v, obs: [], picks: [], finish: 0, script: [], marks: [], world: Math.floor((n - 1) / PER_WORLD), hard, coins: 0, coinPar: 0, news: TWISTS.find((t) => t.n === n)?.t ?? null };
  const rnd = rng(n * 7919 + 13);
  let end: number;
  if (n === 1) {
    end = lay(lv, 16, 1e9, 1, rnd, { align: true, featured: null, seq: TRAINING, react: 1.7, minW: 6 });
  } else {
    const len = (150 + Math.min(330, n * 0.9)) * (hard ? 1.1 : 1);
    const featured = TWISTS.filter((t) => n >= t.n && n < t.n + 5).pop()?.t ?? null;
    end = lay(lv, 14, len, n, rnd, { align: true, featured });
  }
  lv.finish = end + 4;
  finishLevel(lv);
  if (levelCache.size > 40) levelCache.clear();
  levelCache.set(n, lv);
  return lv;
}

/** The training track: hurdle, hurdle, low bar, tall crates, a gap, and a wide gap for the double jump. */
const TRAINING: Pattern[] = [
  P('h', 'tap', 0.16, ['hurdle', 0]),
  P('h', 'tap', 0.16, ['hurdle', 0]),
  P('b0.8', 'slide', 0.8, ['bar', 0, 0.8]),
  P('t', 'hold', 0.5, ['tall', 0]),
  P('g1.8', 'tap', 1.8, ['gap', 0, 1.8]),
  P('w4.2', 'double', 4.2, ['gap', 0, 4.2]),
];

/** A whole number from a date key, so everyone gets the same daily track. */
function hashKey(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Today's track: the same for everyone, about as hard as levels 60–180, in a place chosen by the date. */
export function dailyLevel(key: string): Level {
  const h = hashKey('leap' + key);
  const n = 60 + (h % 121);
  const lv: Level = { id: 'D' + key, n: 0, v: speedFor(n), obs: [], picks: [], finish: 0, script: [], marks: [], world: h % 24, hard: false, coins: 0, coinPar: 0, news: null };
  const end = lay(lv, 14, 380, n, rng(h), { align: true, featured: null });
  lv.finish = end + 4;
  finishLevel(lv);
  return lv;
}

/* ---------- endless ---------- */
const CHUNK = 220;
/** An endless run: built a chunk at a time, faster and busier with every chunk. */
export function endlessLevel(seed: number): Level {
  const lv: Level = { id: 'E' + seed, n: -1, v: speedFor(20), obs: [], picks: [], finish: Infinity, script: [], marks: [], world: seed % 24, hard: false, coins: 0, coinPar: 0, news: null, speeds: [], built: 14, chunk: 0, seed };
  growEndless(lv);
  growEndless(lv);
  return lv;
}
const endlessN = (chunk: number) => Math.min(600, 20 + chunk * 22);
function growEndless(lv: Level) {
  const c = lv.chunk!;
  const n = endlessN(c);
  const v = speedFor(n);
  lv.v = v;
  lv.speeds!.push({ x: lv.built!, v });
  const rnd = rng((lv.seed! * 31 + c * 977) >>> 0);
  const from = lv.built! + 6;
  const end = lay(lv, from, from + CHUNK, n, rnd, { align: false, featured: null });
  // a heart to catch every second chunk
  if (c % 2 === 1) lv.picks.push({ x: end - 2, y: 1.2, heart: true });
  lv.built = end;
  lv.chunk = c + 1;
  lv.obs.sort((a, b) => a.x - b.x);
  lv.picks.sort((a, b) => a.x - b.x);
  lv.v = lv.speeds![0].v;
}

/** Build more endless track when the runner gets near the end of what is built. Keeps the run's lists in step. */
export function extendEndless(r: Run) {
  const lv = r.lv;
  if (lv.finish !== Infinity || r.x < lv.built! - 160) return;
  const nObs = lv.obs.length, nPicks = lv.picks.length;
  growEndless(lv);
  // new things are all ahead of the runner, so sorting only moved the new items among themselves
  for (let i = nObs; i < lv.obs.length; i++) {
    r.cx.push(lv.obs[i].x);
    r.on.push(false);
    r.hit.push(false);
    r.passed.push(false);
    r.gapMin.push(9);
    r.tOn.push(0);
  }
  for (let i = nPicks; i < lv.picks.length; i++) r.got.push(false);
}

/** Feed a script into a run (the robot, and the self-playing demo on the menu). Call before each step. */
export function feed(r: Run, script: number[], at: { i: number }) {
  while (at.i < script.length && script[at.i] <= r.tick + 1) {
    if (script[at.i] === r.tick + 1) r.q.push(script[at.i + 1]);
    at.i += 2;
  }
}

/** Places: 8 settings, each in three times of day, make the 24 worlds of 25 levels. */
export const WORLDS = [
  'Sunrise Rooftops', 'Green Park', 'Stadium Track', 'Forest Trail', 'Canyon Run', 'Snowy Hills', 'Beach Boardwalk', 'Neon City',
  'Golden Rooftops', 'Lantern Park', 'Evening Stadium', 'Autumn Forest', 'Red Canyon', 'Alpine Dusk', 'Sunset Pier', 'Electric Avenue',
  'Midnight Rooftops', 'Firefly Park', 'Floodlit Stadium', 'Moonlit Forest', 'Desert Stars', 'Aurora Peaks', 'Night Beach', 'Neon Rush',
];
export const placeOf = (world: number) => world % 8;
export const timeOf = (world: number) => Math.floor(world / 8) % 3; // 0 day, 1 dusk, 2 night
