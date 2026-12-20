/**
 * Glow Survivors: the whole game, with no graphics and no phone APIs, so it can be tested in plain Node.
 *
 * You steer a glowing hero through endless night. Weapons fire by themselves; XP gems level you up and
 * every level you pick 1 of 3 upgrades. Each "Night" ends with a boss.
 *
 * Everything is deterministic: the same seed + the same inputs always give the same run.
 * Units: world units (the screen shows about 380 units across), seconds.
 */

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
export type EnemyKind = 'drifter' | 'dasher' | 'tank' | 'splitter' | 'mini' | 'shooter' | 'boss';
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
};
export type Shot = { x: number; y: number; vx: number; vy: number; life: number; dmg: number; pierce: number; hit: number[] };
export type EShot = { x: number; y: number; vx: number; vy: number; life: number; dmg: number };
export type Gem = { x: number; y: number; v: number };
export type Fx = { x: number; y: number; r: number; t: number; max: number; kind: 'ring' | 'pop' | 'bolt'; x2?: number; y2?: number };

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
  const maxHp = 100 + 12 * cfg.meta.health;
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
    events: [],
  };
  w.player.need = xpNeed(w.player.level);
  // free upgrades to pick right away: the Head start levels, plus a few on later nights (you arrive with a build)
  w.pending = cfg.meta.head + (cfg.mode === 'night' ? Math.min(4, Math.floor(toughness(cfg.night) / 3)) : 0);
  if (w.pending > 0) openLevelUp(w);
  return w;
}

// ---------- small helpers ----------
const dmgMul = (w: World) => (1 + 0.15 * w.passives.might) * (1 + 0.05 * w.cfg.meta.damage);
const cdMul = (w: World) => Math.pow(0.92, w.passives.haste);
const speedMul = (w: World) => (1 + 0.08 * w.passives.swift) * (1 + 0.03 * w.cfg.meta.speed);
const magnetRange = (w: World) => 64 * (1 + 0.25 * w.passives.magnet) * (1 + 0.12 * w.cfg.meta.magnet);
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
  const e: Enemy = { id: w.nextId++, kind, x, y, vx: 0, vy: 0, hp, maxHp: hp, r: b.r, speed: b.speed, dmg: b.dmg, hurt: 0, timer: 1 + w.rng() * 2, state: 0, orbHit: 0 };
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
    w.bossDead = true;
    for (let i = 0; i < 8; i++) addGem(w, e.x + Math.cos(i) * 30, e.y + Math.sin(i) * 30, 10);
  }
}

// ---------- player damage ----------
function hurtPlayer(w: World, dmg: number) {
  const p = w.player;
  if (p.iframes > 0 || w.state !== 'play') return;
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
  const sp = 170 * speedMul(w);
  p.x += mx * sp * dt;
  p.y += my * sp * dt;
  if (len > 0.05) p.face = Math.atan2(my, mx);
  p.iframes = Math.max(0, p.iframes - dt);

  // --- spawning ---
  const nightNo = endless ? 1 + Math.floor(w.t / 120) : night; // endless gets harder every two minutes
  const length = nightLength(night);
  const spawning = endless || !w.bossSpawned;
  if (spawning) {
    w.budget += spawnRate(nightNo, w.t % (endless ? 120 : 9999)) * dt * (endless ? 1 + w.t / 240 : 1);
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
    const pos = spawnPosition(w);
    spawnEnemy(w, 'boss', pos.x, pos.y, 1);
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
    } else if (e.kind === 'boss') {
      e.timer -= dt;
      const enraged = e.hp < e.maxHp * 0.5;
      if (e.timer <= 0) {
        e.timer = enraged ? 2.2 : 3.4;
        const n = enraged ? 16 : 12;
        const off = w.rng() * 6;
        for (let k = 0; k < n; k++) {
          const a = off + (k * Math.PI * 2) / n;
          w.eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, life: 5, dmg: 10 });
        }
        w.events.push('bossring');
        if (enraged && w.rng() < 0.5) for (let k = 0; k < 4; k++) spawnEnemy(w, 'drifter', e.x + (k - 2) * 20, e.y + 40, hpMul(night));
      }
    }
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
    if (dx * dx + dy * dy < (e.r + PLAYER_R) ** 2) hurtPlayer(w, e.dmg);
  }

  // --- enemy shots ---
  for (let i = w.eshots.length - 1; i >= 0; i--) {
    const s = w.eshots[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    let dead = s.life <= 0;
    if (!dead && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (PLAYER_R + 4) ** 2) {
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
    if (e.hp <= 0) {
      killEnemy(w, e);
      w.enemies[i] = w.enemies[w.enemies.length - 1];
      w.enemies.pop();
    }
  }
  // enemies that fell far behind are put back near the hero, so nobody is lost off-screen
  for (const e of w.enemies) {
    const far = Math.max(w.view.hx, w.view.hy) * 2.4;
    if (e.kind !== 'boss' && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > far * far) {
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
      const pull = 260 * dt;
      g.x += (dx / (d || 1)) * pull;
      g.y += (dy / (d || 1)) * pull;
    }
    if (d < PLAYER_R + 6) {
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
export type Result = { won: boolean; time: number; kills: number; level: number; hpLeft: number; stars: number; coins: number };

/** Night stars: 1 = cleared, 2 = cleared with at least 40% health, 3 = at least 75% health. */
export function starsFor(won: boolean, hpFrac: number) {
  if (!won) return 0;
  return hpFrac >= 0.75 ? 3 : hpFrac >= 0.4 ? 2 : 1;
}

export function resultOf(w: World): Result {
  const won = w.state === 'won';
  const hpFrac = w.player.hp / w.player.maxHp;
  const stars = w.cfg.mode === 'night' ? starsFor(won, hpFrac) : 0;
  const coins = Math.round(w.kills * 0.25 + w.t * 0.35 + (won ? Math.round(25 + 6 * toughness(w.cfg.night)) : 0));
  return { won, time: w.t, kills: w.kills, level: w.player.level, hpLeft: Math.round(w.player.hp), stars, coins };
}

/** Today's key, e.g. "2026-12-19": the daily run uses it as the seed so everyone gets the same night. */
export function dailySeed(dateKey: string): number {
  let h = 2166136261;
  for (const ch of dateKey) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
