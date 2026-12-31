/**
 * Life Lab's levels. A level is made from one number (its seed). The maker tries EVERY way to use the
 * seeds, so it knows exactly how many answers a dish has and that fewer seeds are never enough.
 */
import { EMPTY, firstDay, GREEN, grow, ICE, nextDay, PLAIN, RED, ROCK, SUGAR, type Cell, type Dish, type Tile } from './life.ts';

import { SEEDS } from './seeds.ts';

export const LEVELS = 600;
export const PER_WORLD = 10;
export const worldOf = (n: number) => Math.floor((Math.max(1, n) - 1) / PER_WORLD);
export const isBoss = (n: number) => n >= 10 && n % 10 === 0;

export type Twist = 'two' | 'rock' | 'days' | 'acid' | 'scalpel' | 'gem' | 'sugar' | 'three' | 'ice' | 'wrap' | 'virus' | 'picture' | 'blitz' | 'big' | 'blind';
/** One new idea on every level from 2 to 17 (level 10 is the first boss). */
export const TWISTS: { n: number; t: Twist }[] = [
  { n: 2, t: 'two' }, { n: 3, t: 'days' }, { n: 4, t: 'rock' }, { n: 5, t: 'acid' }, { n: 6, t: 'scalpel' }, { n: 7, t: 'gem' }, { n: 8, t: 'sugar' }, { n: 9, t: 'three' },
  { n: 11, t: 'ice' }, { n: 12, t: 'wrap' }, { n: 13, t: 'virus' }, { n: 14, t: 'picture' }, { n: 15, t: 'blitz' }, { n: 16, t: 'big' }, { n: 17, t: 'blind' },
];

export type Level = {
  n: number;
  boss: boolean;
  tw: Twist[];
  dish: Dish;
  start: Cell[];
  spots: number[]; // squares the player may change: plant a seed, or cut a cell that is already there
  seeds: number; // how many changes the player has; fewer are never enough
  days: number;
  targets: number[]; // must hold one of our cells on the last day
  acid: number[]; // must be empty on the last day
  gems: number[]; // one of our cells must be here on any day
  exact: boolean; // the last day must be exactly the targets and nothing else
  answer: number[];
  answers: number; // how many different answers exist
  ways: number; // how many ways there are to use the seeds
};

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
function shuffle<X>(rnd: Rand, list: X[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** The special ideas of a level: its own new one, or later a mix of two or three. */
export function twistsFor(n: number): Twist[] {
  if (n <= 1 || isBoss(n)) return [];
  const own = TWISTS.find((x) => x.n === n)?.t;
  if (own) return [own];
  const pool: Twist[] = ['rock', 'acid', 'scalpel', 'gem', 'sugar', 'ice', 'wrap', 'virus', 'picture', 'blitz', 'blind'];
  const out = shuffle(rng(n * 7919 + 5), pool).slice(0, n < 60 ? 2 : 3);
  const drop = (t: Twist) => out.includes(t) && out.splice(out.indexOf(t), 1);
  // an exact picture already says which squares stay empty, and thinking blind is not also a race
  if (out.includes('picture')) { drop('acid'); drop('gem'); drop('virus'); }
  if (out.includes('blind')) drop('blitz');
  return out;
}

export type Spec = { w: number; h: number; days: number; seeds: number; spots: number; given: number; most: number };
/** How big, how long and how tight a dish is. It only ever grows. */
export function specFor(n: number, tw: Twist[]): Spec {
  if (n === 1) return { w: 5, h: 5, days: 1, seeds: 1, spots: 3, given: 2, most: 1 };
  if (n === 2) return { w: 5, h: 5, days: 1, seeds: 2, spots: 5, given: 2, most: 2 };
  const boss = isBoss(n);
  const size = n < 10 ? 6 : n < 40 ? 7 : n < 200 ? 8 : 9;
  const w = Math.min(9, size + (tw.includes('big') ? 1 : 0));
  const days = (n < 9 ? 2 : n < 40 ? 3 : n < 160 ? 4 : n < 380 ? 5 : 6) + (boss && n > 10 ? 1 : 0);
  const seeds = tw.includes('three') || n >= 25 ? (n < 260 ? 3 : 4) : 2;
  const spots = n < 10 ? 7 : n < 40 ? 9 : n < 130 ? 11 : n < 260 ? 13 : n < 450 ? 12 : 13;
  return { w, h: w, days, seeds, spots, given: n < 10 ? 4 : n < 100 ? 6 : 8, most: n < 6 ? 3 : n < 40 ? 2 : 1 };
}

/** Did this growth reach the goal of the level? */
export function reached(lv: Pick<Level, 'boss' | 'targets' | 'acid' | 'gems' | 'exact' | 'tw'>, days: { cells: Cell[] }[]) {
  const last = days[days.length - 1].cells;
  const alive = lv.targets.filter((i) => last[i] === GREEN).length;
  const dirty = lv.acid.filter((i) => last[i] !== EMPTY).length;
  const found = lv.gems.filter((i) => days.some((d) => d.cells[i] === GREEN)).length;
  const red = lv.boss || lv.tw.includes('virus') ? last.filter((c) => c === RED).length : 0;
  const extra = lv.exact ? last.filter((c, i) => c && !lv.targets.includes(i)).length : 0;
  // against the virus at least one of our own cells must be left standing
  const standing = !lv.boss || last.includes(GREEN);
  const win = alive === lv.targets.length && !dirty && found === lv.gems.length && !red && !extra && standing;
  return { win, alive, dirty, found, red, extra, standing };
}

/** The same question with a plain yes or no, leaving at the first thing that is wrong (the maker asks it a lot). */
export function wins(lv: Pick<Level, 'boss' | 'targets' | 'acid' | 'gems' | 'exact' | 'tw'>, days: { cells: Cell[] }[]) {
  const last = days[days.length - 1].cells;
  for (const i of lv.targets) if (last[i] !== GREEN) return false;
  for (const i of lv.acid) if (last[i]) return false;
  for (const i of lv.gems) if (!days.some((d) => d.cells[i] === GREEN)) return false;
  if (lv.boss && !last.includes(GREEN)) return false;
  if ((lv.boss || lv.tw.includes('virus')) && last.includes(RED)) return false;
  return !lv.exact || last.filter(Boolean).length === lv.targets.length;
}

/** The start with the chosen squares changed: empty becomes our cell, a cell becomes empty. */
export function plant(start: Cell[], chosen: number[]): Cell[] {
  const cells = [...start];
  for (const i of chosen) cells[i] = cells[i] ? EMPTY : GREEN;
  return cells;
}

/** Every way to choose `k` things out of a list. */
export function choices(list: number[], k: number): number[][] {
  const out: number[][] = [];
  const pick: number[] = [];
  const go = (from: number) => {
    if (pick.length === k) return void out.push([...pick]);
    for (let i = from; i <= list.length - (k - pick.length); i++) {
      pick.push(list[i]);
      go(i + 1);
      pick.pop();
    }
  };
  go(0);
  return out;
}

/** Virus colonies that live for ever when nobody disturbs them. A boss is built from one, two or three of these. */
export const COLONIES: [number, number][][] = [
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[1, 0], [0, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [0, 1], [2, 1], [1, 2]],
  [[1, 0], [2, 0], [0, 1], [3, 1], [1, 2], [2, 2]],
  [[1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1]],
  [[1, 0], [2, 0], [0, 1], [3, 1], [1, 2], [3, 2], [2, 3]],
];

/** A boss dish: living virus colonies with a gap between them, a few cells of ours, and spots around the virus. */
function makeBoss(n: number, seed: number): Level | null {
  const rnd = rng(seed);
  const { w, h, days, spots: many } = specFor(n, []);
  const size = w * h;
  const start = new Array<Cell>(size).fill(EMPTY);
  const count = n < 60 ? 1 : n < 300 ? 2 : 3;
  const gap = (i: number, list: number[]) => Math.min(99, ...list.map((j) => Math.max(Math.abs((i % w) - (j % w)), Math.abs(Math.floor(i / w) - Math.floor(j / w)))));
  const red: number[] = [];
  for (let c = 0, tries = 0; c < count && tries < 60; tries++) {
    const shape = COLONIES[Math.floor(rnd() * Math.min(COLONIES.length, 2 + Math.floor(n / 20)))];
    const turned = rnd() < 0.5 ? shape : shape.map(([x, y]): [number, number] => [y, x]);
    const x0 = Math.floor(rnd() * (w - 2));
    const y0 = Math.floor(rnd() * (h - 2));
    const at = turned.map(([x, y]) => [x + x0, y + y0]);
    if (at.some(([x, y]) => x >= w || y >= h)) continue;
    const cells = at.map(([x, y]) => y * w + x);
    if (cells.some((i) => gap(i, red) < 3)) continue;
    red.push(...cells);
    c++;
  }
  if (!red.length) return null;
  red.forEach((i) => (start[i] = RED));
  const free = shuffle(rnd, [...Array(size).keys()].filter((i) => !start[i]));
  free.filter((i) => gap(i, red) === 2).slice(0, 2 + count).forEach((i) => (start[i] = GREEN));
  const spots = free.filter((i) => !start[i] && gap(i, red) <= 2).slice(0, many).sort((a, b) => a - b);
  const dish: Dish = { w, h, tiles: new Array<Tile>(size).fill(PLAIN), wrap: false };
  const lv: Level = { n, boss: true, tw: [], dish, start, spots, seeds: 0, days, targets: [], acid: [], gems: [], exact: false, answer: [], answers: 0, ways: 0 };
  // the fewest seeds that win are the seeds the player gets
  for (let k = 0; k <= 4; k++) {
    const all = choices(spots, k);
    const good = all.filter((c) => wins(lv, grow(dish, plant(start, c), days)));
    if (!good.length) continue;
    if (k < (n < 40 ? 2 : n < 200 ? 2 : 3) || good.length > 6) return null;
    return { ...lv, seeds: k, answer: good[0], answers: good.length, ways: all.length };
  }
  return null;
}

/** Makes a dish from a seed. Null when this seed gives nothing good. */
export function make(n: number, seed: number, tw = twistsFor(n)): Level | null {
  const boss = isBoss(n);
  if (boss) return makeBoss(n, seed);
  const rnd = rng(seed);
  const spec = specFor(n, tw);
  const { w, h, days, seeds } = spec;
  const size = w * h;
  const has = (t: Twist) => tw.includes(t);
  const tiles = new Array<Tile>(size).fill(PLAIN);
  const start = new Array<Cell>(size).fill(EMPTY);

  // the cells already in the dish lie close together, so that they matter to each other
  const cx = 1 + Math.floor(rnd() * (w - 2));
  const cy = 1 + Math.floor(rnd() * (h - 2));
  const reach = n < 3 ? 1 : 2;
  const close = shuffle(rnd, [...Array(size).keys()].filter((i) => Math.abs((i % w) - cx) <= reach && Math.abs(Math.floor(i / w) - cy) <= reach));
  const given = close.slice(0, spec.given);
  const reds = has('virus') ? 3 : 0;
  given.forEach((i, k) => (start[i] = k < reds ? RED : GREEN));

  const near = close.filter((i) => !start[i]);
  const wide = shuffle(rnd, [...Array(size).keys()].filter((i) => !start[i] && !near.includes(i) && Math.abs((i % w) - cx) <= reach + 1 && Math.abs(Math.floor(i / w) - cy) <= reach + 1));
  const free = [...near, ...wide];
  const special = (tile: Tile, count: number) => free.splice(0, count).forEach((i) => (tiles[i] = tile));
  if (has('rock')) special(ROCK, 3);
  if (has('sugar')) special(SUGAR, 3);
  if (has('ice')) special(ICE, 4);

  const cuts = has('scalpel') ? given.slice(-3) : [];
  const spots = [...cuts, ...free.slice(0, spec.spots - cuts.length)].sort((a, b) => a - b);
  if (spots.length < seeds + 1) return null;
  const dish: Dish = { w, h, tiles, wrap: has('wrap') };

  // what happens for every way of using the seeds, and for every way of using fewer
  const run = (chosen: number[]) => ({ chosen, days: grow(dish, plant(start, chosen), days) });
  const full = choices(spots, seeds).map(run);
  // a virus that nobody can clean away: this seed is no use
  if (has('virus') && !full.some((f) => !f.days[days].cells.includes(RED) && f.days[days].cells.includes(GREEN))) return null;
  const fewer = [...Array(seeds).keys()].flatMap((k) => choices(spots, k)).map(run);

  let best: Level | null = null;
  for (const one of shuffle(rnd, [...full]).slice(0, 40)) {
    if (has('scalpel') && !one.chosen.some((i) => start[i])) continue;
    const last = one.days[days].cells;
    const greens = shuffle(rnd, last.flatMap((c, i) => (c === GREEN ? [i] : [])));
    if (greens.length < 3) continue;
    // a dish that stopped moving a day early is not worth the wait
    if (days > 1 && one.days[days].cells.every((c, i) => c === one.days[days - 1].cells[i])) continue;
    const lv: Level = { n, boss, tw, dish, start, spots, seeds, days, targets: [], acid: [], gems: [], exact: has('picture'), answer: one.chosen, answers: 0, ways: full.length };
    if (has('picture')) lv.targets = greens;
    else lv.targets = greens.slice(0, n < 4 ? 1 : Math.min(greens.length, 3 + Math.floor(n / 150)));
    if (has('acid')) lv.acid = shuffle(rnd, full.flatMap((f) => f.days[days].cells.flatMap((c, i) => (c && !last[i] ? [i] : [])))).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
    if (has('acid') && !lv.acid.length) continue;
    if (has('gem')) {
      const passed = [...Array(size).keys()].filter((i) => !last[i] && !one.days[0].cells[i] && one.days.some((d) => d.cells[i] === GREEN));
      lv.gems = shuffle(rnd, passed).slice(0, 2);
      if (!lv.gems.length) continue;
    }
    if (!wins(lv, one.days) || fewer.some((f) => wins(lv, f.days))) continue;
    lv.answers = full.filter((f) => wins(lv, f.days)).length;
    if (lv.answers <= spec.most && (!best || lv.answers < best.answers)) best = lv;
    if (best?.answers === 1) break;
  }
  return best;
}

/** Bigger means harder: how rare an answer is, and how many days must be thought ahead. */
export const hardness = (lv: Level) => Math.log2(lv.ways / lv.answers) + lv.days * 1.5;

/** Seconds on the clock for blitz levels, for an ordinary player. */
export const clockFor = (lv: Level) => Math.ceil((25 + lv.seeds * 8 + lv.days * 7) / 5) * 5;
export { firstDay, nextDay };

/** The levels the player sees. The seeds were found beforehand, so a level opens at once. */
const made = new Map<number, Level>();
export function levelFor(n: number): Level {
  const at = Math.min(LEVELS, Math.max(1, n));
  let lv = made.get(at);
  if (!lv) {
    lv = make(at, at * 1000 + SEEDS[at - 1])!;
    made.set(at, lv);
  }
  return lv;
}

/** The dish of the day: the same for everybody, made from the date ("2026-12-31"). */
export function dailyFor(day: string): Level {
  const number = Number(day.replaceAll('-', ''));
  const like = 101 + (number % 89); // as hard as a level between 101 and 189
  const n = isBoss(like) ? like + 1 : like;
  for (let s = 0; s < 500; s++) {
    const lv = make(n, number * 7 + s);
    if (lv) return lv;
  }
  return levelFor(n);
}

/** Three stars up to par, two up to double par, then one. A hint counts as two tries. */
export function starsFor(lv: Level, tries: number) {
  const par = starsFor.par(lv);
  return tries <= par ? 3 : tries <= par * 2 ? 2 : 1;
}
/** Easy dishes give two tries for three stars; long and tight ones give up to five. */
starsFor.par = (lv: Level) => (lv.days <= 2 ? 2 : lv.days <= 3 ? 3 : lv.days <= 5 ? 4 : 5);
