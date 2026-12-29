/**
 * Snip's puzzles: which ideas each level uses, and a generator that is exact, so every puzzle has
 * one right answer and every wrong option is really wrong. Plain TypeScript.
 */
import { build, foldCells, foldsOf, isDiagonal, onCrease, POINTING, sheet, sign, SYMMETRIC, turnCells, under, type Built, type Fold, type Hole, type Op, type Shape } from './paper.ts';

export const LEVELS = 600;
export const PER_WORLD = 10;
export const WORLDS = ['Wooden Desk', 'Picnic Table', 'Night Studio', 'Cherry Garden', 'Snow Cabin', 'Beach House', 'Candy Shop', 'Space Station'];
export const worldOf = (n: number) => Math.floor((Math.max(1, n) - 1) / PER_WORLD);

/** Three kinds of question, all about the same folded paper. */
export type Ask =
  | 'tap' // tap where the holes will be
  | 'pick' // pick the right opened sheet out of four
  | 'place' // you hold the punch: make this pattern
  | 'detective'; // which folding made this pattern?
export type Twist = 'pick' | 'double' | 'many' | 'place' | 'strip' | 'shapes' | 'corner' | 'turn' | 'arrow' | 'memory' | 'between' | 'detective' | 'blitz' | 'big' | 'triple';
export type Round = { ask: Ask; paper: Built; options: Built[]; right: number; memory: boolean; punches: number; shape: Shape; time: number };
export type Level = { id: string; n: number; world: number; boss: boolean; rounds: Round[]; tw: Twist[]; news: Twist | 'boss' | null; fuse: boolean };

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
const pickOf = <X,>(rnd: Rand, list: X[]): X => list[Math.floor(rnd() * list.length)];
function shuffle<X>(rnd: Rand, list: X[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** One new idea on every level from 2 to 17 (level 10 is the first boss). */
export const TWISTS: { n: number; t: Twist }[] = [
  { n: 2, t: 'pick' }, { n: 3, t: 'double' }, { n: 4, t: 'many' }, { n: 5, t: 'place' }, { n: 6, t: 'strip' }, { n: 7, t: 'shapes' }, { n: 8, t: 'corner' }, { n: 9, t: 'turn' },
  { n: 11, t: 'arrow' }, { n: 12, t: 'memory' }, { n: 13, t: 'between' }, { n: 14, t: 'detective' }, { n: 15, t: 'blitz' }, { n: 16, t: 'big' }, { n: 17, t: 'triple' },
];
export const isBoss = (n: number) => n >= 10 && n % 10 === 0;
const own = (n: number) => TWISTS.find((x) => x.n === n)?.t;
const opens = (n: number, t: Twist) => n >= TWISTS.find((x) => x.t === t)!.n;

/** The special ideas of a level: its own new one, or later a mix of two or three. */
export function twistsFor(n: number): Twist[] {
  if (n <= 1) return [];
  const o = own(n);
  if (o) return [o];
  const rnd = rng(n * 3571 + 9);
  const list: Twist[] = ['strip', 'shapes', 'corner', 'turn', 'arrow', 'memory', 'between', 'detective', 'blitz', 'place'];
  const open = shuffle(rnd, list.filter((t) => opens(n, t)));
  const out = open.slice(0, n < 60 ? 2 : 3);
  // shapes that flip replace shapes that don't, and a hidden folding is not also a race
  if (out.includes('arrow') && out.includes('shapes')) out.splice(out.indexOf('shapes'), 1);
  if (out.includes('memory') && out.includes('blitz')) out.splice(out.indexOf('blitz'), 1);
  return out;
}

export type Spec = { n: number; folds: number; punches: number; diagonal: boolean; strip: boolean; turns: number; between: boolean; pointing: boolean; mixed: boolean };
/** How big and how folded the paper is at a level. Grows all the way. */
export function specFor(n: number, tw: Twist[], i = 0, rounds = 3): Spec {
  const late = i >= rounds - 1 ? 1 : 0; // the last round of a level is the hardest
  const has = (t: Twist) => tw.includes(t);
  let folds = n < 3 ? 1 : n < 17 ? 2 : n < 45 ? 2 + late : n < 150 ? 3 : n < 380 ? 3 + late : 4;
  if (n >= 3 && n < 10 && i === 0) folds = 1;
  if (has('triple')) folds = 3;
  if (n === 10) folds = 1 + (i > 1 ? 1 : 0);
  let size = n < 16 ? 4 : n < 90 ? (n % 3 === 1 || has('big') ? 6 : 4) : n < 300 ? 6 : i % 2 ? 8 : 6;
  if (folds >= 4 && size === 4) size = 6;
  const punches = n < 4 ? 1 : n < 30 ? 1 + (i > 0 ? 1 : 0) : n < 220 ? 2 : 2 + late;
  return { n: size, folds, punches, diagonal: opens(n, 'corner') && (has('corner') || n > 30), strip: opens(n, 'strip') && (has('strip') || n > 24), turns: has('turn') ? 1 : 0, between: has('between'), pointing: has('arrow'), mixed: has('shapes') };
}
/** Bigger numbers mean harder. The tests check that it grows from stage to stage. */
export const difficulty = (n: number) => {
  const tw = twistsFor(n);
  const all = [0, 1, 2].map((i) => specFor(n, tw, i));
  return all.reduce((s, q) => s + q.folds * 2 + q.punches + q.n / 4 + (q.diagonal ? 1 : 0), 0) + tw.length;
};

/** Folds a sheet and punches it as the spec asks. Returns null when the dice give nothing good. */
function make(spec: Spec, rnd: Rand): Built | null {
  const { n } = spec;
  let st = { cells: sheet(n).cells }; // only the squares are followed here; the pieces to draw are made at the end
  const ops: Op[] = [];
  const taken: string[] = [];
  const shapes = shuffle(rnd, [...SYMMETRIC]);
  const point = pickOf(rnd, POINTING);
  let punched = 0;
  const punch = (least: number) => {
    const spots: [number, number, number][] = [];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const cells = under(st, x, y);
        if (cells.length >= least && !onCrease(st, x, y) && !cells.some((c) => taken.includes(String(c)))) spots.push([x, y, cells.length]);
      }
    if (!spots.length) return false;
    const [x, y] = pickOf(rnd, spots);
    under(st, x, y).forEach((c) => taken.push(String(c)));
    ops.push({ k: 'punch', x, y, shape: spec.pointing ? point : spec.mixed ? shapes[punched % shapes.length] : 'circle' });
    punched++;
    return true;
  };
  let hadDiagonal = false;
  for (let i = 0; i < spec.folds; i++) {
    let list = foldsOf(st.cells, n, spec.diagonal);
    if (spec.diagonal && !hadDiagonal && i === spec.folds - 1 && list.some(isDiagonal)) list = list.filter(isDiagonal);
    // without strips every fold is exactly in half; with strips any straight fold will do
    if (!spec.strip || rnd() < 0.4) {
      const halves = list.filter((f) => !isDiagonal(f) && f.half);
      const diag = list.filter(isDiagonal);
      const some = [...halves, ...(rnd() < 0.5 || (spec.diagonal && !hadDiagonal) ? diag : [])];
      if (some.length) list = some;
      else if (!spec.strip) return null;
    }
    if (!list.length) return null;
    const { nx, ny, c, s } = pickOf(rnd, list);
    const f: Fold = { nx, ny, c, s };
    if (isDiagonal(f)) hadDiagonal = true;
    ops.push({ k: 'fold', f });
    st = { cells: foldCells(st.cells, f) };
    if (spec.turns && i === 0) {
      const cw = rnd() < 0.5;
      ops.push({ k: 'turn', cw });
      st = { cells: turnCells(st.cells, n, cw) };
    }
    if (spec.between && i < spec.folds - 1 && punched === 0) if (!punch(1)) return null;
  }
  while (punched < Math.max(spec.punches, spec.between ? 2 : 1)) if (!punch(punched === 0 || spec.between ? 2 : 1)) return null;
  if (spec.diagonal && !spec.strip && !hadDiagonal) return null;
  return build(n, ops);
}

/** Wrong answers a real person might give: a fold forgotten, a fold to the wrong side, a hole one square off, a shape not flipped. */
function wrongs(b: Built, rnd: Rand): Built[] {
  const seen = new Set([sign(b.holes)]);
  const out: Built[] = [];
  const add = (holes: Hole[]) => {
    const key = sign(holes);
    if (!holes.length || seen.has(key) || holes.some((h) => h.x < 0 || h.y < 0 || h.x >= b.n || h.y >= b.n)) return;
    seen.add(key);
    out.push({ ...b, holes });
  };
  const n1 = b.n - 1;
  const flips = shuffle(rnd, [
    (h: Hole): Hole => ({ ...h, x: n1 - h.x, up: [-h.up[0], h.up[1]] }),
    (h: Hole): Hole => ({ ...h, y: n1 - h.y, up: POINTING.includes(h.shape) ? [h.up[0], -h.up[1]] : h.up }),
    (h: Hole): Hole => ({ ...h, x: h.y, y: h.x, up: POINTING.includes(h.shape) ? [h.up[1], h.up[0]] : h.up }),
  ]);
  const near: Hole[][] = [];
  // shapes pointing the wrong way are the best trap when shapes point somewhere
  if (b.holes.some((h) => POINTING.includes(h.shape))) {
    near.push(b.holes.map((h) => ({ ...h, up: [0, -1] })));
    near.push(b.holes.map((h, i) => (i % 2 ? { ...h, up: [-h.up[0], -h.up[1]] } : h)));
  }
  // one hole (and its mirror partner) a square off
  for (let k = 0; k < 8; k++) {
    const i = Math.floor(rnd() * b.holes.length), d = pickOf(rnd, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const moved = b.holes.map((h, j) => (j === i ? { ...h, x: h.x + d[0], y: h.y + d[1] } : h));
    if (new Set(moved.map((h) => `${h.x},${h.y}`)).size === moved.length) near.push(moved);
  }
  for (const f of flips) near.push(b.holes.map(f));
  // two shapes swapped
  const kinds = [...new Set(b.holes.map((h) => h.shape))];
  if (kinds.length > 1) near.unshift(b.holes.map((h) => ({ ...h, shape: h.shape === kinds[0] ? kinds[1] : h.shape === kinds[1] ? kinds[0] : h.shape })));
  shuffle(rnd, near).forEach(add);
  // a layer forgotten
  if (b.holes.length > 1) {
    const i = Math.floor(rnd() * b.holes.length);
    const forgot = out.length;
    add(b.holes.filter((_, j) => j !== i));
    if (out.length > forgot && rnd() < 0.5) out.unshift(out.pop()!);
  }
  return out.slice(0, 3);
}
/** Other foldings with the same punches that give another pattern. */
function otherFoldings(b: Built, spec: Spec, rnd: Rand): Built[] {
  const seen = new Set([sign(b.holes)]);
  const looks = new Set([JSON.stringify(b.ops)]);
  const out: Built[] = [];
  for (let k = 0; k < 60 && out.length < 2; k++) {
    const o = make(spec, rnd);
    if (!o) continue;
    const s = sign(o.holes), l = JSON.stringify(o.ops);
    // about as many holes, so counting alone does not give it away (dropped if none turn up)
    if (seen.has(s) || looks.has(l) || (k < 30 && Math.abs(o.holes.length - b.holes.length) > 1)) continue;
    seen.add(s);
    looks.add(l);
    out.push(o);
  }
  return out;
}

/** Fair time for a race: looking at each fold and punch, then answering. */
export const timeFor = (b: Built, ask: Ask) => Math.round(8 + 5 * b.ops.length + (ask === 'tap' ? 1.2 * b.holes.length : ask === 'place' ? 7 : ask === 'detective' ? 8 : 3));

export function makeRound(spec: Spec, ask: Ask, memory: boolean, rnd: Rand): Round {
  for (let k = 0; ; k++) {
    // if the dice keep failing, ask for something simpler rather than looping for ever
    // (three folds and two punches make too many holes to tap, so first try a single punch)
    const sp = k < 14 ? spec : k < 45 ? { ...spec, punches: 1 } : { ...spec, strip: true, between: false, turns: 0, folds: Math.min(spec.folds, 2) };
    const b = make(sp, rnd);
    if (!b || b.holes.length > (ask === 'tap' ? 12 : 18)) continue;
    let options: Built[] = [];
    if (ask === 'pick') options = wrongs(b, rnd);
    if (ask === 'detective') options = otherFoldings(b, sp, rnd);
    if ((ask === 'pick' && options.length < 3) || (ask === 'detective' && options.length < 2)) continue;
    const right = Math.floor(rnd() * (options.length + 1));
    options.splice(right, 0, b);
    const cuts = b.ops.filter((o) => o.k === 'punch');
    return { ask, paper: b, options: ask === 'tap' || ask === 'place' ? [] : options, right, memory, punches: cuts.length, shape: cuts[0].k === 'punch' ? cuts[0].shape : 'circle', time: timeFor(b, ask) };
  }
}
/** Tapping and punching use one plain shape and one moment of punching; the other ideas are picked from pictures. */
function askFor(n: number, tw: Twist[], i: number, rnd: Rand): Ask {
  const pictures = tw.includes('arrow') || tw.includes('shapes');
  if (n === 1) return 'tap';
  if (n === 2) return 'pick';
  if (tw.includes('detective') && (n === 14 || i % 2 === 1)) return 'detective';
  if (tw.includes('place') && !tw.includes('between') && !pictures && (n === 5 || i % 2 === 0)) return 'place';
  if (pictures) return 'pick';
  const list: Ask[] = ['tap', 'pick'];
  if (n > 5 && !tw.includes('between')) list.push('place');
  return n < 5 ? list[i % 2] : pickOf(rnd, list);
}

const cache = new Map<string, Level>();
function make2(id: string, n: number, seed: number, tw: Twist[], count: number, world: number): Level {
  const hit = cache.get(id);
  if (hit) return hit;
  const rnd = rng(seed);
  const rounds: Round[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < count; i++) {
    const ask = askFor(n, tw, i, rnd);
    let r = makeRound(specFor(n, tw, i, count), ask, tw.includes('memory') && ask !== 'detective', rnd);
    for (let k = 0; k < 20 && seen.has(sign(r.paper.holes)); k++) r = makeRound(specFor(n, tw, i, count), ask, r.memory, rnd);
    seen.add(sign(r.paper.holes));
    rounds.push(r);
  }
  const lv: Level = { id, n, world, boss: isBoss(n), rounds, tw, news: null, fuse: isBoss(n) || tw.includes('blitz') };
  if (cache.size > 8) cache.clear();
  cache.set(id, lv);
  return lv;
}
export function levelFor(n: number): Level {
  const tw = twistsFor(n);
  const lv = make2(`L${n}`, n, n * 7927 + 31, tw, isBoss(n) ? 5 : tw.includes('blitz') ? 5 : n < 30 ? 3 : 4, worldOf(n));
  lv.news = n === 10 ? 'boss' : (own(n) ?? null);
  return lv;
}
const hashKey = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Today's five papers, the same for everyone: easy first, hard last. */
export function dailyLevel(key: string): Level {
  const h = hashKey(key);
  const hit = cache.get(`D${key}`);
  if (hit) return hit;
  const rnd = rng(h);
  const from = [9, 22, 48, 90, 160];
  const rounds = from.map((n) => {
    const tw = twistsFor(n + Math.floor(rnd() * 9) * 1 + 1);
    const ask = askFor(n, tw, Math.floor(rnd() * 2), rnd);
    return makeRound(specFor(n, tw), ask, false, rnd);
  });
  const lv: Level = { id: `D${key}`, n: 0, world: h % 8, boss: false, rounds, tw: [], news: null, fuse: false };
  cache.set(lv.id, lv);
  return lv;
}
/** The rush: one paper after another, harder with every right answer. */
export function rushRound(score: number, seed: number): Round {
  const rnd = rng(seed * 131 + score * 7919);
  const n = 2 + score * 5;
  const m = isBoss(n) ? n + 1 : n;
  const tw = n < 18 ? twistsFor(m).filter((t) => t !== 'memory' && t !== 'detective') : [pickOf(rnd, ['strip', 'corner', 'turn', 'arrow', 'shapes', 'between', 'place'] as Twist[])];
  return makeRound(specFor(m, tw), askFor(m, tw, score % 2, rnd), false, rnd);
}
/** 3 stars = no mistake and no peek, 2 = one, 1 = finished. */
export const starsFor = (slips: number) => (slips === 0 ? 3 : slips === 1 ? 2 : 1);
/** Is this set of punches (on the folded paper) right? Any punches that open into the target count. */
export function placeRight(r: Round, spots: { x: number; y: number }[]) {
  const ops: Op[] = [...r.paper.ops.filter((o) => o.k !== 'punch'), ...spots.map((s) => ({ k: 'punch' as const, ...s, shape: r.shape }))];
  return sign(build(r.paper.n, ops).holes) === sign(r.paper.holes);
}
export const tapRight = (r: Round, spots: { x: number; y: number }[]) => spots.map((s) => `${s.x},${s.y}`).sort().join(' ') === r.paper.holes.map((h) => `${h.x},${h.y}`).sort().join(' ');
