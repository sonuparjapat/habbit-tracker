/**
 * Glow Survivors: the whole game, with no graphics and no phone APIs, so it can be tested in plain Node.
 *
 * You steer a glowing hero through endless night. Weapons fire by themselves; XP gems level you up and
 * every level you pick 1 of 3 upgrades. Each "Night" ends with a boss, and has its own twist (twists.ts).
 *
 * Everything is deterministic: the same seed + the same inputs always give the same run.
 * Units: world units (the screen shows about 380 units across), seconds.
 */

import { bossOf, dailyTwists, endlessTwists, twistsOf, type Twist } from './twists.ts';

// ---------- random numbers (seeded, so runs and tests are repeatable) ----------
export function makeRng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- types ----------
export type EnemyKind = 'drifter' | 'dasher' | 'tank' | 'splitter' | 'mini' | 'shooter' | 'imp' | 'runner' | 'boss';
export type WeaponId = 'spark' | 'orbit' | 'pulse' | 'chain';
export type PassiveId = 'might' | 'haste' | 'swift' | 'vitality' | 'magnet';
export type UpgradeId = WeaponId | PassiveId | 'heal';

export type Enemy = {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number; // knockback / dash velocity
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  dmg: number;
  hurt: number; // seconds of white flash left
  timer: number; // kind-specific clock (dash windup, shoot reload)
  state: number; // 0 walk, 1 windup, 2 dash
  orbHit: number; // seconds until an orbit can hit it again
  boss: number; // which boss it is (index into BOSSES), 0 for the others
};
export type PowerKind = 'star' | 'freeze' | 'nova' | 'magnet' | 'heart';
export type Drop = { x: number; y: number; kind: PowerKind; life: number };
export type Meteor = { x: number; y: number; t: number }; // t: seconds until it lands
export type Shot = { x: number; y: number; vx: number; vy: number; life: number; dmg: number; pierce: number; hit: number[] };
export type EShot = { x: number; y: number; vx: number; vy: number; life: number; dmg: number };
export type Gem = { x: number; y: number; v: number };
export type Fx = { x: number; y: number; r: number; t: number; max: number; kind: 'ring' | 'pop' | 'bolt' | 'boom'; x2?: number; y2?: number };

export type Meta = { health: number; damage: number; speed: number; magnet: number; head: number }; // permanent upgrade levels 0..5 (head 0..3)
export type RunMode = 'night' | 'endless' | 'daily';
export type RunConfig = { mode: RunMode; night: number; seed: number; meta: Meta };

export type Player = {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  iframes: number;
  face: number; // last move angle, for drawing
  xp: number;
  level: number;
  need: number;
};

export type World = {
  cfg: RunConfig;
  rng: () => number;
  t: number; // seconds survived
  player: Player;
  enemies: Enemy[];
  shots: Shot[];
  eshots: EShot[];
  gems: Gem[];
  fx: Fx[];
  weapons: Record<WeaponId, number>; // level 0 = not owned
  passives: Record<PassiveId, number>;
  cd: Record<WeaponId, number>; // weapon cooldown clocks
  orbit: number; // orbit angle
  nextId: number;
  budget: number; // spawn budget
  kills: number;
  hits: number; // times the hero was hit
  bossSpawned: boolean;
  bossDead: boolean;
  pending: number; // level-ups waiting to be picked
  options: UpgradeId[]; // the 3 current choices (when pending > 0)
  view: { hx: number; hy: number }; // half the visible area in world units; enemies appear just outside it
  state: 'play' | 'levelup' | 'won' | 'lost';
  // ----- night twists -----
  tw: Twist[];
  drops: Drop[]; // power orbs lying on the ground
  dropIn: number; // seconds until the next one
  star: number; // seconds of being unstoppable left
  freeze: number; // seconds the enemies stay frozen
  pull: number; // seconds every gem flies to the hero
  meteors: Meteor[];
  meteorIn: number;
  impIn: number;
  herd: { in: number; side: 1 | -1; warn: number }; // the stampede: seconds to the next one, its side, seconds of warning left
  ring: { x: number; y: number; r: number };
  burnt: number; // clock for the burn sound outside the ring
  flipped: boolean; // the mirror spell is on right now
  slideX: number; // the hero's speed on ice
  slideY: number;
  combo: number; // quick kills in a row
  comboT: number;
  bestCombo: number;
  bonus: number; // extra coins found in the run
  events: string[]; // 'hit' 'kill' 'gem' 'levelup' 'boss' 'win' 'lose' 'pulse' 'shoot': read and cleared by the screen
};

// ---------- tuning tables ----------
export const WEAPON_MAX = 6;
export const PASSIVE_MAX = 5;
export const WEAPONS: Record<WeaponId, { name: string; blurb: string; icon: string }> = {
  spark: { name: 'Spark', blurb: 'Fires bolts at the nearest enemy', icon: '✦' },
  orbit: { name: 'Orbit', blurb: 'Glowing orbs circle you', icon: '◎' },
  pulse: { name: 'Pulse', blurb: 'A shockwave that pushes enemies back', icon: '◌' },
  chain: { name: 'Chain', blurb: 'Lightning jumps from enemy to enemy', icon: '⚡' },
};
export const PASSIVES: Record<PassiveId, { name: string; blurb: string; icon: string }> = {
  might: { name: 'Might', blurb: '+15% damage', icon: '✊' },
  haste: { name: 'Haste', blurb: 'Weapons fire 8% faster', icon: '»' },
  swift: { name: 'Swift', blurb: '+8% move speed', icon: '➤' },
  vitality: { name: 'Vitality', blurb: '+20 max health and heal 20', icon: '♥' },
  magnet: { name: 'Magnet', blurb: 'Pull in gems from farther away', icon: '⊙' },
};
export const SPARK = { cd: [0.9, 0.8, 0.7, 0.6, 0.5, 0.42], count: [1, 1, 2, 2, 3, 3], dmg: [9, 11, 12, 14, 16, 19], pierce: [0, 0, 1, 1, 2, 3], speed: 380 };
export const ORBIT = { count: [1, 2, 2, 3, 3, 4], dmg: [7, 8, 10, 11, 13, 15], radius: 62, spin: 2.6 };
export const PULSE = { cd: [4.2, 3.8, 3.4, 3.0, 2.6, 2.2], radius: [80, 92, 104, 116, 130, 148], dmg: [14, 17, 21, 25, 30, 38], push: 70 };
export const CHAIN = { cd: [2.4, 2.1, 1.9, 1.7, 1.5, 1.3], hops: [2, 3, 4, 5, 6, 8], dmg: [12, 14, 16, 18, 21, 25], reach: 120 };

export const ENEMY_BASE: Record<EnemyKind, { hp: number; speed: number; r: number; dmg: number; xp: number }> = {
  drifter: { hp: 10, speed: 52, r: 9, dmg: 8, xp: 1 },
  dasher: { hp: 14, speed: 38, r: 9, dmg: 12, xp: 2 },
  tank: { hp: 70, speed: 30, r: 15, dmg: 14, xp: 5 },
  splitter: { hp: 26, speed: 48, r: 12, dmg: 9, xp: 3 },
  mini: { hp: 6, speed: 85, r: 6, dmg: 5, xp: 1 },
  shooter: { hp: 18, speed: 34, r: 9, dmg: 8, xp: 3 },
  imp: { hp: 16, speed: 112, r: 10, dmg: 0, xp: 5 },
  runner: { hp: 9, speed: 0, r: 10, dmg: 10, xp: 1 },
  boss: { hp: 520, speed: 26, r: 34, dmg: 20, xp: 60 },
};

export const MAX_ENEMIES = 160; // keeps old phones smooth
export const MAX_GEMS = 120;
export const NIGHTS = 600;
/** Nights come in worlds of 12; each world has its own colours, and its last night is a Hard boss night. */
export const WORLD_SIZE = 12;
export const worldOf = (n: number) => Math.floor((n - 1) / WORLD_SIZE); // 0 = the first world
export const isHard = (n: number) => n > WORLD_SIZE && n % WORLD_SIZE === 0;
/**
 * How tough night n is. The first 12 nights are 1..12. After that each world climbs from easy-ish to hard,
 * every new world starts a little tougher than the one before, and it levels off so a strong hero can always win.
 */
export function toughness(n: number) {
  if (n <= WORLD_SIZE) return n;
  const w = worldOf(n);
  const pos = (n - 1) % WORLD_SIZE; // 0..11 inside the world
  const base = 5 + 3.6 * (1 - Math.exp(-w / 12));
  return base + pos * 0.5 + (isHard(n) ? 1 : 0);
}
export const PLAYER_R = 8;

/** Night n lasts this long before its boss shows up. */
export const nightLength = (n: number) => Math.min(200, Math.round(100 + 8 * n));
/** The same, with the night's twists counted in (a rush night is about half as long, a mirror night a bit shorter). */
export const lengthWith = (n: number, tw: Twist[]) => Math.round(nightLength(n) * (tw.includes('rush') ? 0.55 : tw.includes('flip') ? 0.75 : 1));
/** The twists of a run. Endless changes them as time goes by. */
export const runTwists = (cfg: { mode: RunMode; night: number; seed: number }, t = 0): Twist[] =>
  cfg.mode === 'night' ? twistsOf(cfg.night) : cfg.mode === 'daily' ? dailyTwists(cfg.seed) : endlessTwists(cfg.seed, t);
export const has = (w: World, t: Twist) => w.tw.includes(t);
/** Enemy health multiplier for a night (and for the minutes of endless play). */
export const hpMul = (n: number) => 1 + 0.045 * Math.pow(n - 1, 1.5);
/** Enemies per second, early and late in the night. */
export const spawnRate = (n: number, t: number) => (1.0 + 0.14 * (n - 1)) * (1 + t / 90);

export const META_MAX = { health: 5, damage: 5, speed: 5, magnet: 5, head: 3 };
export const META_NAMES: Record<keyof Meta, { name: string; blurb: string }> = {
  health: { name: 'Tough hero', blurb: '+12 starting health per level' },
  damage: { name: 'Strong sparks', blurb: '+5% damage per level' },
  speed: { name: 'Quick feet', blurb: '+3% speed per level' },
  magnet: { name: 'Wide magnet', blurb: '+12% pickup range per level' },
  head: { name: 'Head start', blurb: 'Start each run 1 level higher' },
};
export const metaCost = (key: keyof Meta, level: number) => Math.round((key === 'head' ? 120 : 40) * (level + 1) * (1 + level * 0.35));
export const noMeta = (): Meta => ({ health: 0, damage: 0, speed: 0, magnet: 0, head: 0 });

export const xpNeed = (level: number) => Math.round(4 + 2.6 * Math.pow(level - 1, 1.2));

// ---------- creating a run ----------
export function createRun(cfg: RunConfig): World {
  const rng = makeRng(cfg.seed);
  const tw = runTwists(cfg);
  const maxHp = Math.round((100 + 12 * cfg.meta.health) * (tw.includes('tiny') ? 0.75 : 1));
  const w: World = {
    cfg,
    rng,
    t: 0,
    player: { x: 0, y: 0, hp: maxHp, maxHp, iframes: 0, face: 0, xp: 0, level: 1 + cfg.meta.head, need: 0 },
    enemies: [],
    shots: [],
    eshots: [],
    gems: [],
    fx: [],
    weapons: { spark: 1, orbit: 0, pulse: 0, chain: 0 },
    passives: { might: 0, haste: 0, swift: 0, vitality: 0, magnet: 0 },
    cd: { spark: 0.3, orbit: 0, pulse: 2, chain: 1 },
    orbit: 0,
    nextId: 1,
    budget: 0,
    kills: 0,
    hits: 0,
    bossSpawned: false,
    bossDead: false,
    pending: 0,
    options: [],
    view: { hx: 135, hy: 280 },
    state: 'play',
    tw,
    drops: [],
    dropIn: tw.includes('power') ? 5 : 14,
    star: 0,
    freeze: 0,
    pull: 0,
    meteors: [],
    meteorIn: 4,
    impIn: 7,
    herd: { in: 9, side: 1, warn: 0 },
    ring: { x: 0, y: 0, r: 300 },
    burnt: 0,
    flipped: false,
    slideX: 0,
    slideY: 0,
    combo: 0,
    comboT: 0,
    bestCombo: 0,
    bonus: 0,
    events: [],
  };
  w.player.need = xpNeed(w.player.level);
  // free upgrades to pick right away: the Head start levels, plus a few on later nights (you arrive with a build)
  w.pending = cfg.meta.head + (cfg.mode === 'night' ? Math.min(4, Math.floor(toughness(cfg.night) / 3)) : 0);
  if (w.pending > 0) openLevelUp(w);
  return w;
}

// ---------- small helpers ----------
/** The hero's size: giant and tiny nights change it. */
export const heroR = (w: World) => PLAYER_R * (has(w, 'giant') ? 2.1 : has(w, 'tiny') ? 0.65 : 1);
const dmgMul = (w: World) => (has(w, 'giant') ? 1.6 : has(w, 'ring') ? 1.3 : 1) * (1 + 0.15 * w.passives.might) * (1 + 0.05 * w.cfg.meta.damage);
const cdMul = (w: World) => Math.pow(0.92, w.passives.haste);
const speedMul = (w: World) => (w.star > 0 ? 1.3 : 1) * (has(w, 'tiny') ? 1.22 : has(w, 'giant') ? 0.94 : 1) * (1 + 0.08 * w.passives.swift) * (1 + 0.03 * w.cfg.meta.speed);
const magnetRange = (w: World) => (w.pull > 0 ? 9999 : has(w, 'giant') ? 90 : 64) * (1 + 0.25 * w.passives.magnet) * (1 + 0.12 * w.cfg.meta.magnet);
export const lvlOf = (w: World, id: WeaponId) => Math.max(0, w.weapons[id] - 1);
const lvl = (w: World, id: WeaponId) => Math.max(0, w.weapons[id] - 1);

function nearest(w: World, x: number, y: number, maxD = Infinity, skip?: number[]) {
  let best: Enemy | null = null;
  let bd = maxD * maxD;
  for (const e of w.enemies) {
    if (skip && skip.includes(e.id)) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

export function spawnEnemy(w: World, kind: EnemyKind, x: number, y: number, mul: number): Enemy | null {
  if (w.enemies.length >= MAX_ENEMIES && kind !== 'boss' && kind !== 'mini') return null;
  const b = ENEMY_BASE[kind];
  const hp = Math.round(b.hp * (kind === 'boss' ? 1 + 0.55 * (toughness(w.cfg.night) - 1) : mul));
  const e: Enemy = { id: w.nextId++, kind, x, y, vx: 0, vy: 0, hp, maxHp: hp, r: b.r, speed: b.speed, dmg: b.dmg, hurt: 0, timer: 1 + w.rng() * 2, state: 0, orbHit: 0, boss: 0 };
  w.enemies.push(e);
  return e;
}

/** Which enemy kinds may appear at this moment, with weights. Later nights and later minutes unlock more. */
export function kindWeights(night: number, t: number): [EnemyKind, number][] {
  const out: [EnemyKind, number][] = [['drifter', 10]];
  const k = 0.7 * night + t / 60; // "how far along" the whole game is
  if (k >= 1.4) out.push(['dasher', 3 + k]);
  if (k >= 2.5) out.push(['splitter', 2 + k * 0.6]);
  if (k >= 3.6) out.push(['shooter', 1.5 + k * 0.5]);
  if (k >= 4.6) out.push(['tank', 1 + k * 0.5]);
  return out;
}

/** A random spot just outside the screen, all the way round (the long sides get more, as they are longer). */
function spawnPosition(w: World) {
  const hx = w.view.hx + 50;
  const hy = w.view.hy + 50;
  let r = w.rng() * (hx + hy);
  let x: number;
  let y: number;
  if (r < hx) {
    x = (w.rng() * 2 - 1) * hx;
    y = w.rng() < 0.5 ? -hy : hy;
  } else {
    r = w.rng();
    y = (w.rng() * 2 - 1) * hy;
    x = r < 0.5 ? -hx : hx;
  }
  return { x: w.player.x + x, y: w.player.y + y };
}

/** Tell the engine how big the visible area is (call once when the screen size is known). */
export function setView(w: World, hx: number, hy: number) {
  w.view = { hx, hy };
}

function addGem(w: World, x: number, y: number, v: number) {
  if (w.gems.length >= MAX_GEMS) {
    // too many on the ground: top up the nearest one instead of adding another
    let g = w.gems[0];
    for (const o of w.gems) if ((o.x - x) ** 2 + (o.y - y) ** 2 < (g.x - x) ** 2 + (g.y - y) ** 2) g = o;
    g.v += v;
    return;
  }
  w.gems.push({ x, y, v });
}

function killEnemy(w: World, e: Enemy) {
  w.kills++;
  // quick kills in a row make a combo; every 25 pays a little
  w.combo++;
  w.comboT = 1.6;
  w.bestCombo = Math.max(w.bestCombo, w.combo);
  if (w.combo % 25 === 0) {
    w.bonus += 2;
    w.events.push('combo');
  }
  if (e.kind === 'imp') {
    w.bonus += 10;
    w.events.push('gold');
  }
  w.events.push(e.kind === 'boss' ? 'boss-dead' : 'kill');
  w.fx.push({ x: e.x, y: e.y, r: e.r * 1.8, t: 0, max: 0.3, kind: 'pop' });
  const xp = ENEMY_BASE[e.kind].xp;
  addGem(w, e.x, e.y, xp);
  if (e.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const m = spawnEnemy(w, 'mini', e.x + (i ? 8 : -8), e.y, hpMul(toughness(w.cfg.night)));
      if (m) m.vx = (i ? 1 : -1) * 90;
    }
  }
  if (e.kind === 'boss') {
    w.bossDead = !w.enemies.some((o) => o.kind === 'boss' && o !== e && o.hp > 0); // twins: both have to fall
    for (let i = 0; i < 8; i++) addGem(w, e.x + Math.cos(i) * 30, e.y + Math.sin(i) * 30, 10);
  }
}

// ---------- player damage ----------
function hurtPlayer(w: World, dmg: number) {
  const p = w.player;
  if (p.iframes > 0 || w.star > 0 || w.state !== 'play') return;
  p.hp -= dmg;
  p.iframes = 0.7;
  w.hits++;
  w.events.push('hit');
  w.fx.push({ x: p.x, y: p.y, r: 36, t: 0, max: 0.35, kind: 'ring' });
  if (p.hp <= 0) {
    p.hp = 0;
    w.state = 'lost';
    w.events.push('lose');
  }
}

// ---------- level-up choices ----------
function available(w: World): UpgradeId[] {
  const out: UpgradeId[] = [];
  (Object.keys(w.weapons) as WeaponId[]).forEach((id) => {
    if (w.weapons[id] < WEAPON_MAX) out.push(id);
  });
  (Object.keys(w.passives) as PassiveId[]).forEach((id) => {
    if (w.passives[id] < PASSIVE_MAX) out.push(id);
  });
  return out;
}

function openLevelUp(w: World) {
  const pool = available(w);
  // owned weapons are a little more likely, so builds form; new weapons still show up early
  const bag: UpgradeId[] = [];
  for (const id of pool) {
    const owned = id in w.weapons ? w.weapons[id as WeaponId] > 0 : false;
    const copies = owned ? 3 : id in w.weapons && w.player.level < 6 ? 3 : 2;
    for (let i = 0; i < copies; i++) bag.push(id);
  }
  const pick: UpgradeId[] = [];
  while (pick.length < 3 && bag.length) {
    const i = Math.floor(w.rng() * bag.length);
    const id = bag[i];
    pick.push(id);
    for (let j = bag.length - 1; j >= 0; j--) if (bag[j] === id) bag.splice(j, 1);
  }
  while (pick.length < 3) pick.push('heal'); // everything is maxed: heal instead
  w.options = pick;
  w.state = 'levelup';
  w.events.push('levelup');
}

/** The player chose option `index` (0-2). */
export function chooseUpgrade(w: World, index: number) {
  if (w.state !== 'levelup') return;
  const id = w.options[index];
  if (id === undefined) return;
  if (id === 'heal') w.player.hp = Math.min(w.player.maxHp, w.player.hp + 40);
  else if (id in w.weapons) {
    const wid = id as WeaponId;
    w.weapons[wid] = Math.min(WEAPON_MAX, w.weapons[wid] + 1);
    if (w.weapons[wid] === 1) w.cd[wid] = 0.4;
  } else {
    const pid = id as PassiveId;
    w.passives[pid] = Math.min(PASSIVE_MAX, w.passives[pid] + 1);
    if (pid === 'vitality') {
      w.player.maxHp += 20;
      w.player.hp = Math.min(w.player.maxHp, w.player.hp + 20);
    }
  }
  w.pending = Math.max(0, w.pending - 1);
  w.options = [];
  if (w.pending > 0) openLevelUp(w);
  else w.state = 'play';
}

function gainXp(w: World, v: number) {
  const p = w.player;
  p.xp += v;
  while (p.xp >= p.need) {
    p.xp -= p.need;
    p.level++;
    p.need = xpNeed(p.level);
    w.pending++;
  }
  if (w.pending > 0 && w.state === 'play') openLevelUp(w);
}

// ---------- weapons ----------
function fireSpark(w: World) {
  const L = lvl(w, 'spark');
  const target = nearest(w, w.player.x, w.player.y, 300);
  if (!target) return false;
  const n = SPARK.count[L];
  const base = Math.atan2(target.y - w.player.y, target.x - w.player.x);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.16;
    w.shots.push({ x: w.player.x, y: w.player.y, vx: Math.cos(a) * SPARK.speed, vy: Math.sin(a) * SPARK.speed, life: 1.1, dmg: SPARK.dmg[L] * dmgMul(w), pierce: SPARK.pierce[L], hit: [] });
  }
  w.events.push('shoot');
  return true;
}

function firePulse(w: World) {
  const L = lvl(w, 'pulse');
  const R = PULSE.radius[L];
  for (const e of w.enemies) {
    const dx = e.x - w.player.x;
    const dy = e.y - w.player.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < R + e.r) {
      e.hp -= PULSE.dmg[L] * dmgMul(w);
      e.hurt = 0.12;
      if (e.kind !== 'boss') {
        e.vx += (dx / d) * PULSE.push * 4;
        e.vy += (dy / d) * PULSE.push * 4;
      }
    }
  }
  w.fx.push({ x: w.player.x, y: w.player.y, r: R, t: 0, max: 0.4, kind: 'ring' });
  w.events.push('pulse');
  return true;
}

function fireChain(w: World) {
  const L = lvl(w, 'chain');
  let cur = nearest(w, w.player.x, w.player.y, CHAIN.reach * 1.6);
  if (!cur) return false;
  const hit: number[] = [];
  let fx = w.player.x;
  let fy = w.player.y;
  for (let hop = 0; hop < CHAIN.hops[L] && cur; hop++) {
    cur.hp -= CHAIN.dmg[L] * dmgMul(w);
    cur.hurt = 0.1;
    hit.push(cur.id);
    w.fx.push({ x: fx, y: fy, x2: cur.x, y2: cur.y, r: 0, t: 0, max: 0.18, kind: 'bolt' });
    fx = cur.x;
    fy = cur.y;
    cur = nearest(w, fx, fy, CHAIN.reach, hit);
  }
  w.events.push('zap');
  return true;
}

// ---------- night twists ----------
export const METEOR = { warn: 1.15, r: 44, dmg: 13 };
const DROP_KINDS: PowerKind[] = ['star', 'nova', 'freeze', 'magnet', 'heart'];

function takePower(w: World, kind: PowerKind) {
  const p = w.player;
  if (kind === 'star') w.star = 6;
  else if (kind === 'freeze') w.freeze = 4;
  else if (kind === 'magnet') w.pull = 1.6;
  else if (kind === 'heart') p.hp = Math.min(p.maxHp, p.hp + 25);
  else {
    const dmg = 60 * hpMul(toughness(w.cfg.night));
    for (const e of w.enemies) {
      e.hp -= e.kind === 'boss' ? Math.min(dmg, e.maxHp * 0.08) : dmg;
      e.hurt = 0.15;
    }
    w.fx.push({ x: p.x, y: p.y, r: 330, t: 0, max: 0.6, kind: 'ring' });
  }
  w.events.push(`power-${kind}`);
}

/** Everything the night's twists do in one step. */
function twistStep(w: World, dt: number, night: number) {
  const p = w.player;
  w.star = Math.max(0, w.star - dt);
  w.freeze = Math.max(0, w.freeze - dt);
  w.pull = Math.max(0, w.pull - dt);
  if ((w.comboT -= dt) <= 0) w.combo = 0;

  // endless: a new event every 45 seconds
  if (w.cfg.mode === 'endless') {
    const next = runTwists(w.cfg, w.t);
    if (next.join() !== w.tw.join()) {
      w.tw = next;
      if (next.length) w.events.push('twist');
    }
  }

  // power orbs: often on the power night, now and then on every later night
  const powers = w.cfg.mode !== 'night' || w.cfg.night >= 2;
  if (powers && (w.dropIn -= dt) <= 0) {
    w.dropIn = has(w, 'power') ? 12 : 28;
    const a = w.rng() * Math.PI * 2;
    const d = 80 + w.rng() * 40;
    w.drops.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, kind: DROP_KINDS[Math.floor(w.rng() * DROP_KINDS.length)], life: 11 });
    w.events.push('drop');
  }
  for (let i = w.drops.length - 1; i >= 0; i--) {
    const o = w.drops[i];
    o.life -= dt;
    const got = Math.hypot(o.x - p.x, o.y - p.y) < heroR(w) + 14;
    if (got) takePower(w, o.kind);
    if (got || o.life <= 0) w.drops.splice(i, 1);
  }
  // unstoppable: whatever you touch is destroyed
  if (w.star > 0) {
    for (const e of w.enemies) {
      if (e.orbHit > 0 || Math.hypot(e.x - p.x, e.y - p.y) > e.r + heroR(w) + 6) continue;
      e.hp -= e.kind === 'boss' ? 25 * dmgMul(w) : 9999;
      e.hurt = 0.1;
      e.orbHit = 0.3;
    }
  }

  // the gold imp shows up on screen, runs, and is gone after 9 seconds
  if (has(w, 'gold') && (w.impIn -= dt) <= 0) {
    w.impIn = 19;
    const a = w.rng() * Math.PI * 2;
    const e = spawnEnemy(w, 'imp', p.x + Math.cos(a) * 115, p.y + Math.sin(a) * 115, hpMul(night));
    if (e) {
      e.timer = 9;
      w.events.push('imp');
    }
  }

  // the stampede: a warning, then a wall of runners with one gap
  if (has(w, 'stampede') && !w.bossSpawned) {
    if (w.herd.warn > 0) {
      w.herd.warn -= dt;
      if (w.herd.warn <= 0) {
        const { hy, hx } = w.view;
        const gap = (w.rng() * 1.1 - 0.55) * hy; // the hole is never at the very edge
        for (let y = -hy; y <= hy; y += 27) {
          if (Math.abs(y - gap) < 62) continue;
          const e = spawnEnemy(w, 'runner', p.x + w.herd.side * (hx + 40), p.y + y, hpMul(night));
          if (e) {
            e.state = -w.herd.side; // the way it runs
            e.timer = (hx * 2 + 120) / 165; // long enough to cross the screen
          }
        }
        w.events.push('charge');
      }
    } else if ((w.herd.in -= dt) <= 0) {
      w.herd = { in: 19, side: w.rng() < 0.5 ? 1 : -1, warn: 1.8 };
      w.events.push('stampede');
    }
  }

  // meteors: red circles near the hero, then fire (it burns enemies much more than you)
  if (has(w, 'meteor') && (w.meteorIn -= dt) <= 0) {
    w.meteorIn = 1.5;
    const a = w.rng() * Math.PI * 2;
    const d = w.rng() < 0.4 ? 0 : 40 + w.rng() * 110;
    w.meteors.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, t: METEOR.warn });
  }
  for (let i = w.meteors.length - 1; i >= 0; i--) {
    const m = w.meteors[i];
    if ((m.t -= dt) > 0) continue;
    w.meteors.splice(i, 1);
    w.fx.push({ x: m.x, y: m.y, r: METEOR.r, t: 0, max: 0.4, kind: 'boom' });
    w.events.push('boom');
    for (const e of w.enemies) {
      if (e.kind !== 'boss' && Math.hypot(e.x - m.x, e.y - m.y) < METEOR.r + e.r) {
        e.hp -= 45 * hpMul(night);
        e.hurt = 0.1;
      }
    }
    if (Math.hypot(p.x - m.x, p.y - m.y) < METEOR.r + heroR(w) * 0.5) hurtPlayer(w, METEOR.dmg);
  }

  // the ring of light wanders and shrinks; outside it the hero burns
  if (has(w, 'ring')) {
    const g = w.ring;
    g.x = Math.sin(w.t * 0.08) * 220;
    g.y = Math.sin(w.t * 0.12) * 170;
    g.r = Math.max(200, 320 - w.t) + Math.sin(w.t * 0.8) * 12;
    if (Math.hypot(p.x - g.x, p.y - g.y) > g.r && w.star <= 0) {
      p.hp -= 6 * dt;
      if ((w.burnt -= dt) <= 0) {
        w.burnt = 0.8;
        w.events.push('burn');
      }
      if (p.hp <= 0 && w.state === 'play') {
        p.hp = 0;
        w.state = 'lost';
        w.events.push('lose');
      }
    }
  }

  // the mirror spell: 9 seconds normal, 7 seconds mirrored
  if (has(w, 'flip')) {
    const on = w.t % 16 >= 9;
    if (on !== w.flipped) {
      w.flipped = on;
      w.events.push(on ? 'flip-on' : 'flip-off');
    }
  }
}

/** One boss attack. Every boss has its own; all of them get angrier below half health. */
function bossAct(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number, night: number): number {
  const angry = e.hp < e.maxHp * 0.5;
  const shoot = (a: number, v = 95, life = 5) => w.eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, dmg: 10 });
  const aim = Math.atan2(dy, dx);
  e.timer -= dt;
  if (e.boss === 1) {
    // the Charger: stops and flashes, then charges
    if (e.state === 1) {
      if (e.timer <= 0) {
        e.state = 0;
        e.timer = angry ? 1.7 : 2.7;
        e.vx += (dx / d) * 620;
        e.vy += (dy / d) * 620;
        for (let k = 0; k < (angry ? 10 : 6); k++) shoot((k * Math.PI * 2) / (angry ? 10 : 6), 80, 3);
        w.events.push('bossring');
      }
      return 0; // stands still while it winds up
    }
    if (e.timer <= 0) {
      e.state = 1;
      e.timer = 0.8;
    }
    return e.speed * 1.2;
  }
  if (e.timer > 0) return e.speed;
  if (e.boss === 2) {
    // the Hive Queen: calls minis and spits three shots
    e.timer = angry ? 2.8 : 3.8;
    const n = angry ? 5 : 3;
    for (let k = 0; k < n; k++) spawnEnemy(w, 'mini', e.x + Math.cos(k * 2) * 40, e.y + Math.sin(k * 2) * 40, hpMul(night));
    for (let k = -1; k <= 1; k++) shoot(aim + k * 0.28, 110);
    w.events.push('bossring');
  } else if (e.boss === 3) {
    // the Spinner: a spiral that never stops
    e.timer = angry ? 0.3 : 0.42;
    e.state += 0.42;
    shoot(e.state, 90, 4);
    shoot(e.state + Math.PI, 90, 4);
  } else {
    // the Ringer: a full ring of shots
    e.timer = angry ? 2.2 : 3.4;
    const n = angry ? 16 : 12;
    const off = w.rng() * 6;
    for (let k = 0; k < n; k++) shoot(off + (k * Math.PI * 2) / n);
    w.events.push('bossring');
    if (angry && w.rng() < 0.5) for (let k = 0; k < 4; k++) spawnEnemy(w, 'drifter', e.x + (k - 2) * 20, e.y + 40, hpMul(night));
  }
  return e.speed;
}

// ---------- the main step ----------
export type Input = { mx: number; my: number }; // movement, each -1..1 (length is capped at 1)

/** Advance the run by `dt` seconds (call with a fixed step, e.g. 1/60). */
export function step(w: World, input: Input, dt: number) {
  if (w.state !== 'play') return;
  const p = w.player;
  const night = toughness(w.cfg.night);
  const endless = w.cfg.mode === 'endless';
  w.t += dt;

  // --- hero movement ---
  let mx = input.mx;
  let my = input.my;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  if (w.flipped) {
    mx = -mx;
    my = -my;
  }
  const sp = 170 * speedMul(w);
  // on ice the speed changes slowly, so the hero slides; everywhere else it follows the thumb at once
  const grip = has(w, 'ice') ? 1 - Math.exp(-2.6 * dt) : 1;
  w.slideX += (mx * sp - w.slideX) * grip;
  w.slideY += (my * sp - w.slideY) * grip;
  p.x += w.slideX * dt;
  p.y += w.slideY * dt;
  if (len > 0.05) p.face = Math.atan2(my, mx);
  p.iframes = Math.max(0, p.iframes - dt);
  twistStep(w, dt, night);
  if (w.state !== 'play') return;

  // --- spawning ---
  const nightNo = endless ? 1 + Math.floor(w.t / 120) : night; // endless gets harder every two minutes
  const length = lengthWith(night, w.tw);
  const spawning = endless || !w.bossSpawned;
  if (spawning) {
    w.budget += spawnRate(nightNo, w.t % (endless ? 120 : 9999)) * dt * (endless ? 1 + w.t / 240 : 1) * (has(w, 'rush') ? 1.7 : has(w, 'ring') ? 0.7 : 1);
    const kinds = kindWeights(nightNo, w.t);
    const total = kinds.reduce((s, k) => s + k[1], 0);
    let guard = 6; // never spawn a huge crowd in one frame
    while (w.budget >= 1 && guard-- > 0) {
      w.budget -= 1;
      let r = w.rng() * total;
      let kind: EnemyKind = 'drifter';
      for (const [k, wt] of kinds) {
        r -= wt;
        if (r <= 0) {
          kind = k;
          break;
        }
      }
      const pos = spawnPosition(w);
      spawnEnemy(w, kind, pos.x, pos.y, hpMul(nightNo));
    }
  }
  if (!endless && !w.bossSpawned && w.t >= length) {
    w.bossSpawned = true;
    const twins = has(w, 'twins');
    for (let k = 0; k < (twins ? 2 : 1); k++) {
      const pos = spawnPosition(w);
      const b = spawnEnemy(w, 'boss', pos.x, pos.y, 1);
      if (!b) continue;
      b.boss = (bossOf(w.cfg.night) + k) % 4;
      if (twins) b.hp = b.maxHp = Math.round(b.maxHp * 0.6);
    }
    w.events.push('boss');
  }

  // --- weapons ---
  const cm = cdMul(w);
  if (w.weapons.spark > 0 && (w.cd.spark -= dt) <= 0) w.cd.spark = fireSpark(w) ? SPARK.cd[lvl(w, 'spark')] * cm : 0.15;
  if (w.weapons.pulse > 0 && (w.cd.pulse -= dt) <= 0) w.cd.pulse = firePulse(w) ? PULSE.cd[lvl(w, 'pulse')] * cm : 0.3;
  if (w.weapons.chain > 0 && (w.cd.chain -= dt) <= 0) w.cd.chain = fireChain(w) ? CHAIN.cd[lvl(w, 'chain')] * cm : 0.2;
  w.orbit += ORBIT.spin * dt;

  // --- shots ---
  for (let i = w.shots.length - 1; i >= 0; i--) {
    const s = w.shots[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    let dead = s.life <= 0;
    if (!dead) {
      for (const e of w.enemies) {
        if (e.hp <= 0 || s.hit.includes(e.id)) continue;
        if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + 4) ** 2) {
          e.hp -= s.dmg;
          e.hurt = 0.1;
          s.hit.push(e.id);
          if (s.pierce-- <= 0) {
            dead = true;
            break;
          }
        }
      }
    }
    if (dead) {
      w.shots[i] = w.shots[w.shots.length - 1];
      w.shots.pop();
    }
  }

  // --- orbit orbs ---
  if (w.weapons.orbit > 0) {
    const L = lvl(w, 'orbit');
    const n = ORBIT.count[L];
    for (let k = 0; k < n; k++) {
      const a = w.orbit + (k * Math.PI * 2) / n;
      const ox = p.x + Math.cos(a) * ORBIT.radius;
      const oy = p.y + Math.sin(a) * ORBIT.radius;
      for (const e of w.enemies) {
        if (e.orbHit > 0) continue;
        if ((e.x - ox) ** 2 + (e.y - oy) ** 2 < (e.r + 7) ** 2) {
          e.hp -= ORBIT.dmg[L] * dmgMul(w);
          e.hurt = 0.1;
          e.orbHit = 0.35;
          if (e.kind !== 'boss') {
            e.vx += Math.cos(a) * 120;
            e.vy += Math.sin(a) * 120;
          }
        }
      }
    }
  }

  // --- enemies ---
  const grid = new Map<number, Enemy[]>();
  const cell = 28;
  for (const e of w.enemies) {
    const key = Math.floor(e.x / cell) * 100003 + Math.floor(e.y / cell);
    const list = grid.get(key);
    if (list) list.push(e);
    else grid.set(key, [e]);
  }
  for (const e of w.enemies) {
    e.hurt = Math.max(0, e.hurt - dt);
    e.orbHit = Math.max(0, e.orbHit - dt);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (w.freeze > 0) continue; // frozen solid: no moving, shooting or biting
    let sp2 = e.speed;
    let tx = dx / d;
    let ty = dy / d;
    if (e.kind === 'dasher') {
      e.timer -= dt;
      if (e.state === 0 && e.timer <= 0 && d < 190) {
        e.state = 1; // wind up: stop and glow
        e.timer = 0.7;
      } else if (e.state === 1) {
        sp2 = 0;
        if (e.timer <= 0) {
          e.state = 2;
          e.timer = 0.45;
          e.vx += tx * 300;
          e.vy += ty * 300;
        }
      } else if (e.state === 2 && e.timer <= 0) {
        e.state = 0;
        e.timer = 2.2 + w.rng() * 1.5;
      }
    } else if (e.kind === 'shooter') {
      // keep about 150 away, and shoot slow orbs
      if (d < 140) {
        tx = -tx;
        ty = -ty;
      } else if (d < 170) sp2 = 0;
      e.timer -= dt;
      if (e.timer <= 0 && d < 260) {
        e.timer = 2.6;
        w.eshots.push({ x: e.x, y: e.y, vx: (dx / d) * 90, vy: (dy / d) * 90, life: 4, dmg: e.dmg });
      }
    } else if (e.kind === 'imp') {
      // runs away, and is gone when its time is up
      e.timer -= dt;
      tx = -tx + Math.cos(e.timer * 3) * 0.6;
      ty = -ty + Math.sin(e.timer * 3) * 0.6;
      if (d > 150) sp2 *= 0.45; // waits a little, so it can be caught
    } else if (e.kind === 'runner') {
      e.timer -= dt;
      tx = e.state;
      ty = 0;
      sp2 = 165;
    } else if (e.kind === 'boss') sp2 = bossAct(w, e, dx, dy, d, dt, night);
    // soft push away from neighbours so a crowd spreads out instead of stacking
    let sx = 0;
    let sy = 0;
    const cx = Math.floor(e.x / cell);
    const cy = Math.floor(e.y / cell);
    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = -1; gy <= 1; gy++) {
        const list = grid.get((cx + gx) * 100003 + (cy + gy));
        if (!list) continue;
        for (const o of list) {
          if (o === e) continue;
          const ox = e.x - o.x;
          const oy = e.y - o.y;
          const dd = ox * ox + oy * oy;
          const min = e.r + o.r;
          if (dd > 0 && dd < min * min) {
            const dist = Math.sqrt(dd);
            sx += (ox / dist) * (min - dist);
            sy += (oy / dist) * (min - dist);
          }
        }
      }
    }
    e.x += (tx * sp2 + e.vx + sx * 6) * dt;
    e.y += (ty * sp2 + e.vy + sy * 6) * dt;
    const drag = Math.pow(0.02, dt); // knockback fades quickly
    e.vx *= drag;
    e.vy *= drag;
    // touching the hero
    if (e.dmg > 0 && dx * dx + dy * dy < (e.r + heroR(w)) ** 2) hurtPlayer(w, e.dmg);
  }

  // --- enemy shots ---
  for (let i = w.eshots.length - 1; i >= 0; i--) {
    const s = w.eshots[i];
    if (w.freeze > 0) break; // frozen in the air
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    let dead = s.life <= 0;
    if (!dead && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (heroR(w) + 4) ** 2) {
      hurtPlayer(w, s.dmg);
      dead = true;
    }
    if (dead) {
      w.eshots[i] = w.eshots[w.eshots.length - 1];
      w.eshots.pop();
    }
  }

  // --- remove dead enemies (after all damage this frame) ---
  for (let i = w.enemies.length - 1; i >= 0; i--) {
    const e = w.enemies[i];
    const left = (e.kind === 'imp' || e.kind === 'runner') && e.timer <= 0; // ran off the screen
    if (e.hp <= 0 || left) {
      if (e.hp <= 0) killEnemy(w, e);
      w.enemies[i] = w.enemies[w.enemies.length - 1];
      w.enemies.pop();
    }
  }
  // enemies that fell far behind are put back near the hero, so nobody is lost off-screen
  for (const e of w.enemies) {
    const far = Math.max(w.view.hx, w.view.hy) * 2.4;
    if (e.kind !== 'boss' && e.kind !== 'runner' && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > far * far) {
      const pos = spawnPosition(w);
      e.x = pos.x;
      e.y = pos.y;
    }
  }

  // --- gems ---
  const mr = magnetRange(w);
  for (let i = w.gems.length - 1; i >= 0; i--) {
    const g = w.gems[i];
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d < mr) {
      const pull = (w.pull > 0 ? 900 : 260) * dt;
      g.x += (dx / (d || 1)) * pull;
      g.y += (dy / (d || 1)) * pull;
    }
    if (d < Math.max(heroR(w) + 6, w.pull > 0 ? 18 : 0)) {
      w.gems[i] = w.gems[w.gems.length - 1];
      w.gems.pop();
      w.events.push('gem');
      gainXp(w, g.v);
    }
  }

  // --- effects ---
  for (let i = w.fx.length - 1; i >= 0; i--) {
    w.fx[i].t += dt;
    if (w.fx[i].t >= w.fx[i].max) {
      w.fx[i] = w.fx[w.fx.length - 1];
      w.fx.pop();
    }
  }

  // --- winning ---
  if (!endless && w.bossDead && w.state === 'play') {
    w.state = 'won';
    w.events.push('win');
  }
}

// ---------- results, stars and coins ----------
export type Result = { won: boolean; time: number; kills: number; level: number; hpLeft: number; stars: number; coins: number; bonus: number; combo: number };

/** Night stars: 1 = cleared, 2 = cleared with at least 40% health, 3 = at least 75% health. */
export function starsFor(won: boolean, hpFrac: number) {
  if (!won) return 0;
  return hpFrac >= 0.75 ? 3 : hpFrac >= 0.4 ? 2 : 1;
}

export function resultOf(w: World): Result {
  const won = w.state === 'won';
  const hpFrac = w.player.hp / w.player.maxHp;
  const stars = w.cfg.mode === 'night' ? starsFor(won, hpFrac) : 0;
  const coins = Math.round(w.kills * 0.25 + w.t * 0.35 + (won ? Math.round(25 + 6 * toughness(w.cfg.night)) : 0)) + w.bonus;
  return { won, time: w.t, kills: w.kills, level: w.player.level, hpLeft: Math.round(w.player.hp), stars, coins, bonus: w.bonus, combo: w.bestCombo };
}

/** Today's key, e.g. "2026-12-19": the daily run uses it as the seed so everyone gets the same night. */
export function dailySeed(dateKey: string): number {
  let h = 2166136261;
  for (const ch of dateKey) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
