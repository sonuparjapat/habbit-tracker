/**
 * Alibi: who took the treasure, where were they, and what did they carry?
 *
 * A case has n suspects (3 to 5). Each was in a different room and carried a different item, and one of them
 * is the thief. The player reads true statements (clues) and fills in a logic grid.
 *
 * Every case is built so that it can be solved by LOGIC ALONE, never by guessing: `solve` below reasons
 * the way a person does (one room per person, crossing facts between the grids, "either/or" statements, what we
 * know about the thief), and a case is only kept when that reasoning fills in the whole grid. If logic fills
 * every cell, there is exactly one answer. The tests also check that with a brute-force search.
 */
import { FIRST, SETTINGS, SUSPECT_COLORS, titleFor, TITLES, type Setting, type Thing } from './data.ts';

export const CASES = 600;
export const PER_PAGE = 20; // cases per chapter page; each page happens at one place

// ---------- random numbers that can be repeated ----------
export function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rng = () => number;
const shuffle = <T>(list: T[], rnd: Rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export function dailySeed(dateKey: string) {
  let h = 2166136261;
  for (const ch of dateKey) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// ---------- clues ----------
/** s = suspect, r = room, t = item (all 0..n-1). yes = the statement is positive. */
export type Clue =
  | { k: 'sr'; s: number; r: number; yes: boolean } // Ava was (not) in the Kitchen
  | { k: 'st'; s: number; t: number; yes: boolean } // Ava had (didn't have) the camera
  | { k: 'rt'; r: number; t: number; yes: boolean } // the camera was (not) in the Kitchen
  | { k: 'sr2'; s: number; a: number; b: number } // Ava was in the Kitchen or the Lobby
  | { k: 'st2'; s: number; a: number; b: number } // Ava had the camera or the key
  | { k: 'cr'; r: number; yes: boolean } // the thief was (not) in the Kitchen
  | { k: 'ct'; t: number; yes: boolean } // the thief carried (didn't carry) the camera
  | { k: 'cs'; s: number }; // Ava is not the thief

export type Mode = 'easy' | 'medium' | 'hard';

/**
 * Case twists. liar / liar2: one or two statements come from a witness who ALWAYS lies (the shown sentence is false,
 * its opposite is the real clue). clock: a countdown. dark: only one clue can be read at a time. oneshot: one wrong
 * accusation loses the case. nohelp: no automatic crosses. crowd: an extra suspect early. boss: every 10th case.
 */
export type Twist = 'liar' | 'liar2' | 'clock' | 'dark' | 'oneshot' | 'nohelp' | 'crowd' | 'boss';

const EARLY: Record<number, Twist[]> = {
  3: ['liar'],
  4: ['clock'],
  5: ['dark'],
  6: ['oneshot'],
  7: ['crowd'],
  8: ['liar', 'clock'],
  9: ['nohelp'],
  11: ['dark', 'liar'],
  12: ['oneshot', 'clock'],
  13: ['liar2'],
  14: ['crowd', 'dark'],
  15: ['liar'],
  16: ['nohelp', 'oneshot'],
  17: ['liar2', 'clock'],
  18: ['crowd', 'oneshot'],
  19: ['dark', 'liar2'],
};
export const isBoss = (num: number) => num > 0 && num % 10 === 0;
const mixOf = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 4096;
const LATER: Twist[][] = [['liar'], ['clock'], ['dark'], ['oneshot'], ['nohelp'], ['liar2'], ['liar', 'clock'], ['dark', 'oneshot']];
/** The twists of case `num` (none on cases 1-2, something new on 3-19, a boss every 10th, a mix later). */
export function twistsOf(num: number): Twist[] {
  if (num <= 2) return [];
  if (isBoss(num)) return num === 10 ? ['boss', 'liar', 'clock'] : ['boss', num % 20 === 0 ? 'liar2' : 'liar', 'clock', ...(num >= 40 ? (['dark'] as Twist[]) : [])];
  if (EARLY[num]) return EARLY[num];
  const m = mixOf(num);
  if (num % 5 === 0) return ['liar']; // Hard cases: a liar on top
  return m % 4 === 0 && num > 60 ? [...LATER[m % LATER.length], ...LATER[(m >> 3) % 5]] : LATER[m % LATER.length];
}

/** A small picture for each twist (case list badges and the twist strip). */
export const TWIST_ICON: Record<Twist, string> = { liar: '🤥', liar2: '🤥', clock: '⏳', dark: '🌑', oneshot: '🎯', nohelp: '✍️', crowd: '👥', boss: '👑' };
/** The first case where a twist shows up (its "new!" card is shown there). */
export function firstCaseWith(t: Twist): number {
  for (let i = 1; i <= 600; i++) if (twistsOf(i).includes(t)) return i;
  return 0;
}

/** The people who always lie (one per case at most). */
const LIARS = ['Polly the parrot', 'the gossip next door', 'the shifty porter', 'the sleepy night guard', 'the rival detective', 'the fortune teller'];
export type Suspect = { name: string; color: string; initial: string };
export type Case = {
  id: string; // "12" or "daily-2026-12-19"
  number: number; // case number (0 for the daily case)
  n: number;
  mode: Mode;
  setting: Setting;
  suspects: Suspect[];
  rooms: Thing[];
  items: Thing[];
  treasure: string;
  clues: Clue[];
  texts: string[]; // the clues in words
  room: number[]; // the answer: room of each suspect
  item: number[]; // item of each suspect
  thief: number;
  tw: Twist[];
  /** Indexes of the clues shown as the liar's (false) statements. */
  lies: number[];
  liar: string;
  /** Seconds on the case clock (0 = no clock). */
  limit: number;
};

/** The opposite of a yes/no statement (what the liar says instead of the truth). */
const flip = (cl: Clue): Clue | null => (cl.k === 'sr' || cl.k === 'st' || cl.k === 'rt' || cl.k === 'cr' || cl.k === 'ct' ? { ...cl, yes: !cl.yes } : null);

// ---------- the grid and the reasoning ----------
/** 0 = unknown, 1 = yes, -1 = no. sr[s*n+r], st[s*n+t], rt[r*n+t], c[s] (is s the thief?). */
export type Grid = { n: number; sr: Int8Array; st: Int8Array; rt: Int8Array; c: Int8Array };
export type GridKey = 'sr' | 'st' | 'rt' | 'c';
export type Why = { kind: 'clue'; i: number } | { kind: 'one' } | { kind: 'link' } | { kind: 'thief' };
export type Step = { g: GridKey; a: number; b: number; v: 1 | -1; why: Why };

export const emptyGrid = (n: number): Grid => ({ n, sr: new Int8Array(n * n), st: new Int8Array(n * n), rt: new Int8Array(n * n), c: new Int8Array(n) });

export class Contradiction extends Error {}

/**
 * Reason from the clues like a person would, recording every step and why it follows.
 * Simple rules run first (what a clue says directly), then "only one per row", then combining grids.
 * Stops when nothing more can be worked out.
 */
export function solve(n: number, clues: Clue[]): { grid: Grid; steps: Step[]; depth: number } {
  const G = emptyGrid(n);
  const steps: Step[] = [];
  const set = (g: GridKey, a: number, b: number, v: 1 | -1, why: Why) => {
    const arr = G[g];
    const i = g === 'c' ? a : a * n + b;
    if (arr[i] === v) return false;
    if (arr[i] === -v) throw new Contradiction(`${g} ${a} ${b}`);
    arr[i] = v;
    steps.push({ g, a, b, v, why });
    return true;
  };
  const get = (g: Exclude<GridKey, 'c'>, a: number, b: number) => G[g][a * n + b];

  // what each clue says, directly or with the thief
  const clueRules = () => {
    let moved = false;
    clues.forEach((cl, i) => {
      const why: Why = { kind: 'clue', i };
      switch (cl.k) {
        case 'sr':
          moved = set('sr', cl.s, cl.r, cl.yes ? 1 : -1, why) || moved;
          break;
        case 'st':
          moved = set('st', cl.s, cl.t, cl.yes ? 1 : -1, why) || moved;
          break;
        case 'rt':
          moved = set('rt', cl.r, cl.t, cl.yes ? 1 : -1, why) || moved;
          break;
        case 'sr2':
        case 'st2': {
          const g = cl.k === 'sr2' ? 'sr' : 'st';
          for (let x = 0; x < n; x++) if (x !== cl.a && x !== cl.b) moved = set(g, cl.s, x, -1, why) || moved;
          if (get(g, cl.s, cl.a) === -1) moved = set(g, cl.s, cl.b, 1, why) || moved;
          if (get(g, cl.s, cl.b) === -1) moved = set(g, cl.s, cl.a, 1, why) || moved;
          break;
        }
        case 'cs':
          moved = set('c', cl.s, 0, -1, why) || moved;
          break;
        case 'cr':
        case 'ct': {
          const g = cl.k === 'cr' ? 'sr' : 'st';
          const x = cl.k === 'cr' ? cl.r : cl.t;
          for (let s = 0; s < n; s++) {
            const cell = get(g, s, x);
            const th = G.c[s];
            if (cl.yes) {
              // the thief is exactly the person in that room (or with that item)
              if (cell === 1) moved = set('c', s, 0, 1, why) || moved;
              if (cell === -1) moved = set('c', s, 0, -1, why) || moved;
              if (th === 1) moved = set(g, s, x, 1, why) || moved;
              if (th === -1) moved = set(g, s, x, -1, why) || moved;
            } else {
              if (cell === 1) moved = set('c', s, 0, -1, why) || moved;
              if (th === 1) moved = set(g, s, x, -1, why) || moved;
            }
          }
          break;
        }
      }
    });
    return moved;
  };

  // one per row and column (and exactly one thief)
  const oneRules = () => {
    let moved = false;
    const why: Why = { kind: 'one' };
    for (const g of ['sr', 'st', 'rt'] as const) {
      for (let a = 0; a < n; a++) {
        for (const byRow of [true, false]) {
          let yes = -1;
          let unknown = -1;
          let unknowns = 0;
          for (let b = 0; b < n; b++) {
            const v = byRow ? get(g, a, b) : get(g, b, a);
            if (v === 1) yes = b;
            else if (v === 0) {
              unknown = b;
              unknowns++;
            }
          }
          if (yes >= 0) {
            for (let b = 0; b < n; b++) if (b !== yes) moved = (byRow ? set(g, a, b, -1, why) : set(g, b, a, -1, why)) || moved;
          } else if (unknowns === 1) moved = (byRow ? set(g, a, unknown, 1, why) : set(g, unknown, a, 1, why)) || moved;
          else if (unknowns === 0) throw new Contradiction('empty line');
        }
      }
    }
    // the thief
    const thiefWhy: Why = { kind: 'thief' };
    const yes = [...G.c].indexOf(1);
    if (yes >= 0) for (let s = 0; s < n; s++) if (s !== yes) moved = set('c', s, 0, -1, thiefWhy) || moved;
    const unknown = [...G.c].map((v, s) => (v === 0 ? s : -1)).filter((s) => s >= 0);
    if (yes < 0 && unknown.length === 1) moved = set('c', unknown[0], 0, 1, thiefWhy) || moved;
    return moved;
  };

  // combining grids: if Ava was in the Kitchen, then whatever we know about the Kitchen's item is true of Ava's item
  const linkRules = () => {
    let moved = false;
    const why: Why = { kind: 'link' };
    for (let s = 0; s < n; s++)
      for (let r = 0; r < n; r++)
        for (let t = 0; t < n; t++) {
          const sr = get('sr', s, r);
          const st = get('st', s, t);
          const rt = get('rt', r, t);
          if (sr === 1) {
            if (rt !== 0) moved = set('st', s, t, rt as 1 | -1, why) || moved;
            if (st !== 0) moved = set('rt', r, t, st as 1 | -1, why) || moved;
          }
          if (st === 1) {
            if (rt !== 0) moved = set('sr', s, r, rt as 1 | -1, why) || moved;
            if (sr !== 0) moved = set('rt', r, t, sr as 1 | -1, why) || moved;
          }
          if (rt === 1) {
            if (st !== 0) moved = set('sr', s, r, st as 1 | -1, why) || moved;
            if (sr !== 0) moved = set('st', s, t, sr as 1 | -1, why) || moved;
          }
        }
    return moved;
  };

  // the easiest rule that still makes progress goes first, so the steps read in a natural order
  // depth = how many times we had to combine grids before the clues gave more: a measure of how hard the case is
  let depth = 0;
  for (let guard = 0; guard < 500; guard++) {
    if (clueRules()) continue;
    if (oneRules()) continue;
    if (linkRules()) {
      depth++;
      continue;
    }
    break;
  }
  return { grid: G, steps, depth };
}

export const isSolved = (g: Grid) => [g.sr, g.st, g.rt, g.c].every((a) => a.every((v) => v !== 0));

// ---------- building a case ----------
/** How hard case number `num` is: more suspects and fewer direct statements as you go. */
export function shapeOf(num: number): { n: number; mode: Mode } {
  const hard = num % 5 === 0; // every fifth case is a Hard case
  if (num <= 8) return { n: 3, mode: 'easy' };
  if (num <= 25) return { n: 3, mode: hard ? 'hard' : 'medium' };
  if (num <= 80) return { n: 4, mode: hard ? 'hard' : num <= 45 ? 'easy' : 'medium' };
  if (num <= 200) return hard ? { n: 5, mode: 'medium' } : { n: 4, mode: num <= 140 ? 'medium' : 'hard' };
  if (num <= 400) return { n: 5, mode: hard ? 'hard' : 'medium' };
  return { n: 5, mode: 'hard' };
}
export const settingOf = (num: number) => SETTINGS[Math.floor((Math.max(1, num) - 1) / PER_PAGE) % SETTINGS.length];

/** Every true statement we could make about this answer. */
function allTrue(n: number, room: number[], item: number[], thief: number): Clue[] {
  const out: Clue[] = [];
  const itemIn = (r: number) => item[room.indexOf(r)];
  for (let s = 0; s < n; s++)
    for (let x = 0; x < n; x++) {
      out.push({ k: 'sr', s, r: x, yes: room[s] === x });
      out.push({ k: 'st', s, t: x, yes: item[s] === x });
      out.push({ k: 'rt', r: s, t: x, yes: itemIn(s) === x });
      if (x !== room[s]) out.push({ k: 'sr2', s, a: Math.min(room[s], x), b: Math.max(room[s], x) });
      if (x !== item[s]) out.push({ k: 'st2', s, a: Math.min(item[s], x), b: Math.max(item[s], x) });
    }
  for (let x = 0; x < n; x++) {
    out.push({ k: 'cr', r: x, yes: room[thief] === x });
    out.push({ k: 'ct', t: x, yes: item[thief] === x });
    if (x !== thief) out.push({ k: 'cs', s: x });
  }
  return out;
}

/** How likely each kind of statement is to be picked, by difficulty. Hard cases lean on "not", "either/or" and the thief. */
function weight(c: Clue, mode: Mode) {
  const W: Record<Mode, Record<string, number>> = {
    easy: { yes: 5, no: 2, or: 2, rt: 1, thief: 2, alibi: 1 },
    medium: { yes: 1.6, no: 3, or: 3, rt: 2, thief: 2, alibi: 1.5 },
    hard: { yes: 0.35, no: 3, or: 3.5, rt: 3, thief: 1.5, alibi: 1.2 },
  };
  const w = W[mode];
  switch (c.k) {
    case 'sr':
    case 'st':
      return c.yes ? w.yes : w.no;
    case 'rt':
      return (c.yes ? 0.6 : 1) * w.rt;
    case 'sr2':
    case 'st2':
      return w.or / 3; // there are many of these, so each one is a little less likely
    case 'cr':
    case 'ct':
      return (c.yes ? 0.5 : 1) * w.thief;
    case 'cs':
      return w.alibi;
  }
}

/** Direct "yes" statements allowed at most (so hard cases can't just be read off). */
const MAX_YES: Record<Mode, number> = { easy: 99, medium: 3, hard: 1 };

function build(n: number, mode: Mode, rnd: Rng) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const room = shuffle([...Array(n).keys()], rnd);
    const item = shuffle([...Array(n).keys()], rnd);
    const thief = Math.floor(rnd() * n);
    // pick statements in a weighted random order
    const pool = allTrue(n, room, item, thief)
      .map((c) => ({ c, key: Math.pow(rnd(), 1 / weight(c, mode)) }))
      .sort((x, y) => y.key - x.key)
      .map((x) => x.c);
    const chosen: Clue[] = [];
    let yes = 0;
    for (const c of pool) {
      const direct = (c.k === 'sr' || c.k === 'st') && c.yes;
      if (direct && yes >= MAX_YES[mode]) continue;
      const before = solve(n, chosen);
      if (isSolved(before.grid)) break;
      const after = solve(n, [...chosen, c]);
      // only keep statements that teach something new
      if (after.steps.length === before.steps.length) continue;
      chosen.push(c);
      if (direct) yes++;
      if (isSolved(after.grid)) break;
    }
    if (!isSolved(solve(n, chosen).grid)) continue;
    // remove statements that aren't needed (try in random order), so every clue matters
    let clues = chosen;
    for (const c of shuffle(chosen, rnd)) {
      const without = clues.filter((x) => x !== c);
      if (isSolved(solve(n, without).grid)) clues = without;
    }
    // the thief must be worked out, never told directly: keep at least one statement about the thief
    if (!clues.some((c) => c.k === 'cr' || c.k === 'ct' || c.k === 'cs')) continue;
    // easy cases stay short enough to read; hard cases must need some real combining
    const { depth } = solve(n, clues);
    if (mode === 'hard' && depth < (n >= 4 ? 2 : 1)) continue;
    if (mode === 'medium' && n >= 4 && depth < 1) continue;
    if (mode === 'easy' && clues.length > n * 3) continue;
    return { clues: shuffle(clues, rnd), room, item, thief };
  }
  throw new Error('could not build a case');
}

function cast(n: number, rnd: Rng): Suspect[] {
  const names = shuffle(FIRST, rnd);
  const titles = shuffle(TITLES, rnd);
  const out: Suspect[] = [];
  const initials = new Set<string>();
  for (const name of names) {
    if (out.length >= n) break;
    if (initials.has(name[0])) continue; // different first letters, so the grid labels never clash
    initials.add(name[0]);
    out.push({ name: `${titleFor(titles[out.length], name)} ${name}`, initial: name[0], color: SUSPECT_COLORS[out.length] });
  }
  return out;
}

function makeCase(id: string, num: number, seed: number, n: number, mode: Mode, setting: Setting, tw: Twist[] = []): Case {
  const rnd = makeRng(seed);
  const rooms = shuffle(setting.rooms, rnd).slice(0, n);
  const items = shuffle(setting.items, rnd).slice(0, n);
  const suspects = cast(n, rnd);
  const treasure = setting.treasures[Math.floor(rnd() * setting.treasures.length)];
  const b = build(n, mode, rnd);
  const c: Case = { id, number: num, n, mode, setting, suspects, rooms, items, treasure, clues: b.clues, texts: [], room: b.room, item: b.item, thief: b.thief, tw, lies: [], liar: '', limit: 0 };
  c.texts = c.clues.map((cl, i) => clueText(c, cl, i));
  // the liar: one or two yes/no clues are shown as their (false) opposite, said by someone who always lies
  const lieCount = tw.includes('liar2') ? 2 : tw.includes('liar') ? 1 : 0;
  if (lieCount) {
    c.liar = LIARS[Math.floor(rnd() * LIARS.length)];
    const can = shuffle(c.clues.flatMap((cl, i) => (flip(cl) ? [i] : [])), rnd);
    c.lies = can.slice(0, lieCount).sort((x, y) => x - y);
    for (const i of c.lies) c.texts[i] = `🤥 ${c.liar[0].toUpperCase()}${c.liar.slice(1)}: “${clueText(c, flip(c.clues[i])!, i)}”`;
    if (!c.lies.length) c.tw = tw.filter((x) => x !== 'liar' && x !== 'liar2');
  }
  // a fair clock: about 20 s per clue and 20 s per suspect, plus a minute to read (rounded up to 15 s)
  if (tw.includes('clock')) c.limit = Math.ceil((60 + c.clues.length * 20 + n * 20) / 15) * 15;
  return c;
}

const cache = new Map<string, Case>();
/** Forget built cases (tests use this to check a case is rebuilt the same). */
export const clearCache = () => cache.clear();
/** Case number 1..600 (always the same case for the same number). */
export function caseFor(num: number): Case {
  const id = String(num);
  let c = cache.get(id);
  if (!c) {
    const shape = shapeOf(num);
    const tw = twistsOf(num);
    // a crowd adds a fourth suspect early; a boss case has one more suspect than usual, and is hard
    const n = tw.includes('boss') ? Math.min(5, shape.n + 1) : tw.includes('crowd') ? Math.max(4, shape.n) : shape.n;
    const mode: Mode = !tw.includes('boss') ? shape.mode : n > shape.n && n >= 5 ? 'medium' : 'hard';
    c = makeCase(id, num, 0x9e3779b1 ^ (num * 2654435761), n, mode, settingOf(num), tw);
    if (cache.size > 40) cache.clear();
    cache.set(id, c);
  }
  return c;
}
/** Today's case: the same for everyone, 4 suspects, medium (5 and hard on Sundays). */
export function dailyCase(dateKey: string, weekday: number): Case {
  const id = `daily-${dateKey}`;
  let c = cache.get(id);
  if (!c) {
    const seed = dailySeed(dateKey);
    const setting = SETTINGS[seed % SETTINGS.length];
    c = weekday === 0 ? makeCase(id, 0, seed, 5, 'hard', setting) : makeCase(id, 0, seed, 4, 'medium', setting);
    cache.set(id, c);
  }
  return c;
}

// ---------- words ----------
const pickOf = <T>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length];

/** One clue in plain words. `i` varies the wording, so a case doesn't repeat the same sentence shape. */
export function clueText(c: Case, cl: Clue, i: number): string {
  const t = clueWords(c, cl, i);
  return t[0].toUpperCase() + t.slice(1);
}
function clueWords(c: Case, cl: Clue, i: number): string {
  const S = (s: number) => c.suspects[s].name;
  const R = (r: number) => `the ${c.rooms[r].name}`;
  const inR = (r: number) => `${c.rooms[r].on ? 'on' : 'in'} the ${c.rooms[r].name}`;
  const T = (t: number) => `the ${c.items[t].name}`;
  const w = pickOf(c.setting.witness, i);
  switch (cl.k) {
    case 'sr':
      return cl.yes
        ? pickOf([`${w} saw ${S(cl.s)} ${inR(cl.r)}.`, `${S(cl.s)} spent the evening ${inR(cl.r)}.`, `${S(cl.s)}'s footprints lead to ${R(cl.r)}.`], i)
        : pickOf([`${S(cl.s)} was never ${inR(cl.r)}.`, `${S(cl.s)} says: “I didn't go near ${R(cl.r)}.”`, `${w} is sure ${S(cl.s)} wasn't ${inR(cl.r)}.`], i);
    case 'st':
      return cl.yes
        ? pickOf([`${S(cl.s)} was carrying ${T(cl.t)}.`, `${w} saw ${S(cl.s)} with ${T(cl.t)}.`, `${T(cl.t)} belongs to ${S(cl.s)}.`], i)
        : pickOf([`${S(cl.s)} didn't have ${T(cl.t)}.`, `${S(cl.s)} has never touched ${T(cl.t)}.`, `${T(cl.t)} isn't ${S(cl.s)}'s.`], i);
    case 'rt':
      return cl.yes
        ? pickOf([`${T(cl.t)} was seen ${inR(cl.r)}.`, `Whoever was ${inR(cl.r)} had ${T(cl.t)}.`], i)
        : pickOf([`Nobody brought ${T(cl.t)} to ${R(cl.r)}.`, `The person ${inR(cl.r)} didn't have ${T(cl.t)}.`, `${T(cl.t)} never went near ${R(cl.r)}.`], i);
    case 'sr2':
      return pickOf([`${S(cl.s)} was either ${inR(cl.a)} or ${inR(cl.b)}.`, `${w} saw ${S(cl.s)} ${inR(cl.a)} or ${inR(cl.b)}, but can't remember which.`], i);
    case 'st2':
      return pickOf([`${S(cl.s)} had either ${T(cl.a)} or ${T(cl.b)}.`, `${S(cl.s)} was holding ${T(cl.a)} or ${T(cl.b)}.`], i);
    case 'cr':
      return cl.yes ? pickOf([`The thief was ${inR(cl.r)}.`, `${c.treasure} was taken from ${R(cl.r)}.`], i) : pickOf([`The thief was never ${inR(cl.r)}.`, `The thief kept away from ${R(cl.r)}.`], i);
    case 'ct':
      return cl.yes ? pickOf([`The thief carried ${T(cl.t)}.`, `${T(cl.t)} was used to take ${c.treasure}.`], i) : pickOf([`The thief didn't have ${T(cl.t)}.`, `${T(cl.t)} had nothing to do with the theft.`], i);
    case 'cs':
      return pickOf([`${S(cl.s)} has an alibi: ${w.toLowerCase()} was with them all evening.`, `${S(cl.s)} is not the thief.`, `The cameras clear ${S(cl.s)}.`], i);
  }
}

/** Why a step follows, in words (for hints). */
export function whyText(c: Case, step: Step): string {
  switch (step.why.kind) {
    case 'clue':
      // a lie: say what is really true
      if (c.lies.includes(step.why.i)) return `Clue ${step.why.i + 1}: ${c.liar} always lies, so the opposite is true: ${clueText(c, c.clues[step.why.i], step.why.i)}`;
      return `Clue ${step.why.i + 1}: ${c.texts[step.why.i]}`;
    case 'one':
      return 'Each person was in exactly one room with exactly one item, and each room and item belongs to one person.';
    case 'link':
      return 'Combine what you know: if a person was in a room, whatever is true of that room’s item is true of theirs.';
    case 'thief':
      return 'There is exactly one thief.';
  }
}

/** The story at the start, and the reveal at the end. */
export const intro = (c: Case) =>
  `${c.treasure[0].toUpperCase()}${c.treasure.slice(1)} has vanished from ${c.setting.name}! ${c.n} people were there, each in a different room and each carrying something different. Who took it, where were they, and what did they carry?`;
export const reveal = (c: Case) => `${c.suspects[c.thief].name} took ${c.treasure} while ${c.rooms[c.room[c.thief]].on ? 'on' : 'in'} the ${c.rooms[c.room[c.thief]].name}, carrying the ${c.items[c.item[c.thief]].name}!`;
/** "in the Kitchen" or "on the Rooftop" */
export const inRoom = (t: Thing) => `${t.on ? 'on' : 'in'} the ${t.name}`;

/** Check an accusation. Returns how many of the three parts are right. */
export function accuse(c: Case, who: number, where: number, what: number) {
  const right = (who === c.thief ? 1 : 0) + (where === c.room[c.thief] ? 1 : 0) + (what === c.item[c.thief] ? 1 : 0);
  return { solved: right === 3, right };
}

/** Stars: 3 with no wrong accusation and no hint; each one costs a star (never below 1). */
export const starsFor = (mistakes: number, hints: number) => Math.max(1, 3 - mistakes - hints);

/** The value a solved cell should have (for checking the player's marks). */
export function truth(c: Case, g: GridKey, a: number, b: number): 1 | -1 {
  if (g === 'sr') return c.room[a] === b ? 1 : -1;
  if (g === 'st') return c.item[a] === b ? 1 : -1;
  if (g === 'rt') return c.item[c.room.indexOf(a)] === b ? 1 : -1;
  return a === c.thief ? 1 : -1;
}

/** Player marks: the same shape as the grid (1 = ✓, -1 = ✗, 0 = empty). */
export type Marks = { sr: number[]; st: number[]; rt: number[] };
export const emptyMarks = (n: number): Marks => ({ sr: Array(n * n).fill(0), st: Array(n * n).fill(0), rt: Array(n * n).fill(0) });

/**
 * The next hint: first any wrong mark, otherwise the next step of the reasoning that isn't marked yet,
 * with the reason. Thief steps are skipped (the thief is not on the grid; the accusation covers it).
 */
export function nextHint(c: Case, marks: Marks): { g: Exclude<GridKey, 'c'>; a: number; b: number; v: 1 | -1; text: string; wrong: boolean } | null {
  const n = c.n;
  for (const g of ['sr', 'st', 'rt'] as const)
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        const m = marks[g][a * n + b];
        if (m !== 0 && m !== truth(c, g, a, b)) return { g, a, b, v: truth(c, g, a, b), wrong: true, text: 'This mark is wrong. Look at it again.' };
      }
  const { steps } = solve(n, c.clues);
  for (const st of steps) {
    if (st.g === 'c') continue;
    if (marks[st.g][st.a * n + st.b] === st.v) continue;
    return { g: st.g, a: st.a, b: st.b, v: st.v, wrong: false, text: whyText(c, st) };
  }
  return null;
}

/**
 * Mark one square: `next` is the new value. With auto-cross on, a ✓ also crosses out the empty squares
 * in its row and column of that block (one person per room, one room per person, and so on).
 * Returns new marks; the old ones are not changed.
 */
export function applyMark(marks: Marks, n: number, g: Exclude<GridKey, 'c'>, a: number, b: number, next: number, autoCross: boolean): Marks {
  const out: Marks = { sr: marks.sr.slice(), st: marks.st.slice(), rt: marks.rt.slice() };
  const m = out[g];
  m[a * n + b] = next;
  if (next === 1 && autoCross) {
    for (let x = 0; x < n; x++) {
      if (x !== b && m[a * n + x] === 0) m[a * n + x] = -1;
      if (x !== a && m[x * n + b] === 0) m[x * n + b] = -1;
    }
  }
  return out;
}

/** The tap cycle: empty → ✕ → ✓ → empty. */
export const nextMark = (v: number) => (v === 0 ? -1 : v === -1 ? 1 : 0);

// ---------- the training case ----------
/**
 * A small fixed case that a coach walks through step by step, so new players learn by doing:
 * every mark is made by the player on a glowing square, with the reason shown.
 */
export function trainingCase(): Case {
  const hotel = SETTINGS[0];
  const room = (name: string) => hotel.rooms.find((r) => r.name === name) as Thing;
  const item = (name: string) => hotel.items.find((t) => t.name === name) as Thing;
  const c: Case = {
    id: 'training',
    number: 0,
    n: 3,
    mode: 'easy',
    setting: hotel,
    suspects: ['Ava', 'Ben', 'Cora'].map((name, i) => ({ name, initial: name[0], color: SUSPECT_COLORS[i] })),
    rooms: [room('Kitchen'), room('Library'), room('Ballroom')],
    items: [item('umbrella'), item('camera'), item('flashlight')],
    treasure: 'the Golden Pen',
    clues: [
      { k: 'sr', s: 1, r: 0, yes: true },
      { k: 'sr', s: 0, r: 2, yes: false },
      { k: 'rt', r: 2, t: 0, yes: true },
      { k: 'st', s: 0, t: 1, yes: true },
      { k: 'cr', r: 2, yes: true },
    ],
    texts: ['Ben was in the Kitchen.', 'Ava was never in the Ballroom.', 'The umbrella was seen in the Ballroom.', 'Ava was carrying the camera.', 'The thief was in the Ballroom.'],
    room: [1, 0, 2],
    item: [1, 2, 0],
    thief: 2,
    tw: [],
    lies: [],
    liar: '',
    limit: 0,
  };
  return c;
}

export type CoachStep = {
  text: string;
  /** The square the player must mark (it glows), and the mark it needs. */
  cell?: { g: Exclude<GridKey, 'c'>; a: number; b: number };
  want?: 1 | -1;
  /** The clue this step uses (it lights up). */
  clue?: number;
  /** The last step: make the accusation. */
  accuse?: boolean;
};

export const TRAINING: CoachStep[] = [
  { text: 'Welcome, detective! The Golden Pen was stolen at the Grand Hotel. Ava, Ben and Cora were there. Each was in a different room and carried a different thing. One of them is the thief. Let’s find out who, where and with what.' },
  { text: 'The grid is your notebook. Each row is a person. The columns are the rooms and the things they carried. The lower part matches rooms with things. Tap a square once for ✕ (no), twice for ✓ (yes).' },
  { clue: 0, cell: { g: 'sr', a: 1, b: 0 }, want: 1, text: 'Clue 1 says Ben was in the Kitchen. The glowing square is where Ben’s row meets the Kitchen 🍳 column. Tap it twice to put a ✓.' },
  { text: 'Well done! The rest of Ben’s row and the Kitchen column got ✕ by themselves: each person was in one room, and each room had one person.' },
  { clue: 1, cell: { g: 'sr', a: 0, b: 2 }, want: -1, text: 'Clue 2: Ava was never in the Ballroom 💃. Tap Ava’s Ballroom square once for ✕.' },
  { cell: { g: 'sr', a: 0, b: 1 }, want: 1, text: 'Look at Ava’s row: the Kitchen and the Ballroom are crossed out. Only the Library 📚 is left, so Ava was in the Library. Put a ✓ there.' },
  { cell: { g: 'sr', a: 2, b: 2 }, want: 1, text: 'Now Cora: the Kitchen and the Library are taken, so Cora was in the Ballroom. Put a ✓.' },
  { clue: 3, cell: { g: 'st', a: 0, b: 1 }, want: 1, text: 'Clue 4: Ava was carrying the camera 📷. Put a ✓ where Ava’s row meets the camera column.' },
  { clue: 2, cell: { g: 'rt', a: 2, b: 0 }, want: 1, text: 'Clue 3: the umbrella ☂️ was seen in the Ballroom. The lower part of the grid matches rooms with things. Put a ✓ where the Ballroom column meets the umbrella row.' },
  { cell: { g: 'st', a: 2, b: 0 }, want: 1, text: 'Now combine two facts: Cora was in the Ballroom, and the umbrella was in the Ballroom. So Cora had the umbrella! Put a ✓.' },
  { cell: { g: 'st', a: 1, b: 2 }, want: 1, text: 'Ben is the only one without a thing, and only the flashlight 🔦 is left. Put a ✓.' },
  { cell: { g: 'rt', a: 1, b: 1 }, want: 1, text: 'Ava was in the Library with the camera, so the camera was in the Library. Put a ✓.' },
  { cell: { g: 'rt', a: 0, b: 2 }, want: 1, text: 'Last square: Ben was in the Kitchen with the flashlight. Put a ✓.' },
  { clue: 4, accuse: true, text: 'Clue 5: the thief was in the Ballroom. Who was in the Ballroom? Cora! Press Accuse and pick Cora, the Ballroom and the umbrella.' },
];
