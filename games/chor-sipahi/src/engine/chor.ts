/**
 * Chor Sipahi engine: pure TypeScript, no React. Tested with `node --test`.
 *
 * The classic family game: four players draw secret chits.
 *   Raja 1000 points · Mantri 800 · Sipahi 500 · Chor 0.
 * The Raja announces himself and orders: "Mantri, find the Chor!". The Mantri must pick the Chor out of the two
 * remaining players. Right: Mantri keeps 800. Wrong: Mantri gets 0 and the Chor steals the 800.
 *
 * Against the computer the Chor and the Sipahi each show a FACE (😐 😅 😏 😇) and the Mantri reads them.
 * Every bot has its own "tell": a face it shows more often when it is bluffing. You learn the tells over the rounds,
 * and the bots learn YOUR habits too, so you must stay unpredictable. Everything is seeded, so a table can be replayed.
 */

import { bossOf, CLUE as CLUE_TWISTS, HEAD_START, placeTwists, tableTwists, type Boss, type Twist } from './twists.ts';

export type Role = 0 | 1 | 2 | 3; // Raja, Mantri, Sipahi, Chor
export const RAJA = 0;
export const MANTRI = 1;
export const SIPAHI = 2;
export const CHOR = 3;
export const ROLE_NAMES = ['Raja', 'Mantri', 'Sipahi', 'Chor'] as const;
export const POINTS = [1000, 800, 500, 0] as const;
export const ROUND_TOTAL = 2300;

/** The four faces: calm, sweaty (nervous), smug, innocent. */
export const FACES = ['😐', '😅', '😏', '😇'] as const;
export const FACE_NAMES = ['calm', 'nervous', 'smug', 'innocent'] as const;
/** How an honest Sipahi usually looks. */
const HONEST = [0.7, 0.1, 0.1, 0.1];
/** A reader's first hunch about a bluffer: nervous and smug faces look suspicious, an innocent face does not. */
const HUNCH = [0.45, 0.25, 0.25, 0.05];

export function randomFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (probs: number[], r: number) => {
  let acc = 0;
  for (let i = 0; i < probs.length; i++) {
    acc += probs[i];
    if (r < acc) return i;
  }
  return probs.length - 1;
};

/** Shuffle the four chits for one round: roles[seat]. Used by the table and by the family (real-life) mode. */
export function dealRoles(seed: number): Role[] {
  const rnd = randomFrom(seed);
  const roles: Role[] = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  return roles;
}

export const seatOf = (roles: Role[], role: Role) => roles.indexOf(role);

/** Points for one round. `guess` is the seat the Mantri accused; a special round changes the prizes. */
export function scoreRound(roles: Role[], guess: number, twist: Twist | null = null): { points: number[]; correct: boolean } {
  const chor = seatOf(roles, CHOR);
  const correct = guess === chor;
  const points = roles.map((r) => POINTS[r]);
  if (!correct) {
    points[seatOf(roles, MANTRI)] = 0;
    points[chor] = 800;
  }
  if (twist === 'upside') {
    points[seatOf(roles, RAJA)] = 500;
    points[seatOf(roles, SIPAHI)] = 1000;
  }
  if (twist === 'heist' && !correct) {
    points[seatOf(roles, RAJA)] -= 300;
    points[chor] += 300;
  }
  if (twist === 'double') return { points: points.map((p) => p * 2), correct };
  return { points, correct };
}

/* ------------------------------------------------------------------ tables (the levels) */

export type Spec = {
  level: number;
  rounds: number;
  skill: number; // 0..1: how well bots read faces and use what they learned
  leak: number; // 0..1: how often a bluffing bot shows its tell
  hard: boolean;
  timed: boolean;
  target: number; // score needed for three stars
  seed: number;
  twists: Twist[]; // the kinds of special rounds at this table
  boss: Boss | null; // sits in seat 2 with a head start
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function levelSpec(level: number): Spec {
  const hard = level >= 10 && level % 5 === 0;
  const timed = !hard && level >= 6 && level % 3 === 0;
  const tutorial = level <= 2;
  const rounds = tutorial ? 4 : Math.min(10, 5 + Math.floor(level / 40)) + (hard ? 2 : 0);
  const skill = tutorial ? 0.1 : clamp(0.2 + level * 0.0025, 0.2, 0.9) + (hard ? 0.1 : 0);
  const leak = tutorial ? 0.9 : clamp(0.8 - level * 0.0035, 0.15, 0.8) - (hard ? 0.08 : 0);
  const seed = level * 7919 + 13;
  const twists = tableTwists(level, seed);
  const worth = rounds + (twists.includes('double') ? 0.8 : 0); // a double round brings more points, so the three-star score rises too
  const target = Math.round((worth * (tutorial ? 560 : 620 + Math.min(120, level * 0.4))) / 100) * 100;
  return { level, rounds, skill: Math.min(skill, 0.95), leak, hard, timed, target, seed, twists, boss: bossOf(level) };
}

export type Table = { spec: Spec; roles: Role[][]; tells: number[]; names: string[]; avatars: string[]; rounds: (Twist | null)[] };

const NAMES = ['Bholu', 'Chintu', 'Pinky', 'Guddu', 'Munni', 'Raju', 'Gopi', 'Titli', 'Babloo', 'Sonu', 'Kallu', 'Rani'];
const AVATARS = ['🐻', '🐯', '🦊', '🐼', '🐵', '🦁', '🐸', '🐰', '🦉', '🐧'];

/**
 * Fair deals: in every block of four rounds YOU get each role exactly once (in a seeded random order), so luck of the
 * draw cannot decide a table. The first two tables are a fixed lesson: Mantri, Raja, Mantri, Sipahi.
 */
function balancedDeals(spec: Spec): Role[][] {
  const rnd = randomFrom(spec.seed * 31 + 7);
  const out: Role[][] = [];
  let mine: Role[] = [];
  for (let r = 0; r < spec.rounds; r++) {
    if (spec.level >= 1 && spec.level <= 2) mine = [MANTRI, RAJA, MANTRI, SIPAHI];
    else if (r % 4 === 0) mine = dealRoles(Math.floor(rnd() * 1e9)).slice() as Role[];
    const my = mine[r % 4];
    const others = ([0, 1, 2, 3] as Role[]).filter((x) => x !== my);
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    out.push([my, ...others]);
  }
  return out;
}

export const BOSS_SEAT = 2;
/** Scores before the first round: a boss begins ahead. */
export const startTotals = (spec: Spec) => [0, 0, spec.boss ? HEAD_START : 0, 0];

/** The bots, their tells and every round's deal are fixed by the seed. Seat 0 is you. */
export function buildTable(spec: Spec): Table {
  const rnd = randomFrom(spec.seed);
  const roles = balancedDeals(spec);
  // each bot has its own tell face: usually nervous or smug, sometimes the suspiciously innocent one
  const tellPool = [0, 1, 2].map(() => pick([0.45, 0.45, 0.1], rnd()) + 1);
  const names = ['You'];
  const avatars = ['🙂'];
  const nameBag = [...NAMES];
  const avBag = [...AVATARS];
  for (let s = 1; s < 4; s++) {
    names.push(nameBag.splice(Math.floor(rnd() * nameBag.length), 1)[0]);
    avatars.push(avBag.splice(Math.floor(rnd() * avBag.length), 1)[0]);
  }
  if (spec.boss) {
    names[BOSS_SEAT] = spec.boss.name;
    avatars[BOSS_SEAT] = spec.boss.avatar;
  }
  const mantri = roles.map((r, i) => (r[0] === MANTRI ? i : -1)).filter((i) => i >= 0);
  const rounds = placeTwists(spec.level, spec.rounds, spec.twists, mantri, randomFrom(spec.seed * 17 + 3));
  return { spec, roles, tells: [-1, ...tellPool], names, avatars, rounds };
}

/** The face a bot shows this round (Sipahi: honest; Chor: bluffs, but its tell leaks now and then). */
export function botFace(table: Table, round: number, seat: number, role: Role): number {
  const rnd = randomFrom(table.spec.seed * 977 + round * 131 + seat * 17);
  const tell = table.tells[seat];
  if (role === CHOR) {
    const blank = table.spec.boss?.blank && seat === BOSS_SEAT; // a boss without any tell
    if (rnd() < table.spec.leak && !blank) return tell;
    return pick(HONEST, rnd());
  }
  // an honest player shows the tell face only by accident
  if (rnd() < 0.08) return tell;
  return pick(HONEST, rnd());
}

/** The second face in a "two faces" round. */
export const botFace2 = (table: Table, round: number, seat: number, role: Role) => botFace(table, round + 500, seat, role);

/** "Masked guest": the suspect behind the mask. */
export function maskedSeat(table: Table, round: number, suspects: number[]): number {
  return suspects[randomFrom(table.spec.seed * 41 + round * 7)() < 0.5 ? 0 : 1];
}
/** "Tattletale parrot": the suspect it names. Right 3 times out of 4. */
export function parrotSays(table: Table, round: number, roles: Role[]): number {
  return seatOf(roles, randomFrom(table.spec.seed * 53 + round * 11)() < 0.75 ? CHOR : SIPAHI);
}
/** "Naughty wind": the role you see first, before the chits are mixed (never your real one). */
export function roleBeforeWind(table: Table, round: number): Role {
  const real = table.roles[round][0];
  return ((real + 1 + Math.floor(randomFrom(table.spec.seed * 67 + round)() * 3)) % 4) as Role;
}

/** Everything the Mantri can use this round, turned into "how much more suspicious is a than b" (0 = no idea). */
export function lean(table: Table, round: number, memory: Memory, roles: Role[], a: number, b: number, faces: (number | null)[], faces2: (number | null)[]): number {
  const twist = table.rounds[round];
  const masked = twist === 'mask' ? maskedSeat(table, round, [a, b]) : -1;
  const look = (s: number) => {
    if (s === masked) return 0;
    const f2 = faces2[s];
    return suspicion(memory, s, faces[s] ?? 0) + (twist === 'twoface' && f2 !== null && f2 !== undefined ? suspicion(memory, s, f2) : 0);
  };
  const parrot = twist === 'parrot' ? (parrotSays(table, round, roles) === a ? 1.1 : -1.1) : 0; // log(0.75 / 0.25)
  return look(a) - look(b) + parrot;
}

/* ------------------------------------------------------------------ learning from what was revealed */

/** counts[seat][0 = was Sipahi, 1 = was Chor][face] */
export type Memory = number[][][];
export const newMemory = (): Memory => Array.from({ length: 4 }, () => [Array(4).fill(0), Array(4).fill(0)]);

export function learn(memory: Memory, roles: Role[], faces: (number | null)[]) {
  roles.forEach((role, seat) => {
    const f = faces[seat];
    if (f === null || f === undefined) return;
    if (role === SIPAHI) memory[seat][0][f]++;
    else if (role === CHOR) memory[seat][1][f]++;
  });
}

/** log( P(face | this seat is the Chor) / P(face | this seat is the Sipahi) ) from what has been seen so far. */
export function suspicion(memory: Memory, seat: number, face: number): number {
  const sip = memory[seat][0];
  const chor = memory[seat][1];
  const sTot = sip.reduce((a, b) => a + b, 0);
  const cTot = chor.reduce((a, b) => a + b, 0);
  const pS = (sip[face] + 2 * HONEST[face]) / (sTot + 2);
  const pC = (chor[face] + 2 * HUNCH[face]) / (cTot + 2);
  return Math.log(pC / pS);
}

/** Which of the two suspects looks like the Chor? Returns the seat (random when it cannot tell). */
export function readSuspects(a: number, b: number, leaning: number, rnd: () => number): number {
  if (Math.abs(leaning) < 1e-9) return rnd() < 0.5 ? a : b;
  return leaning > 0 ? a : b;
}

/** A bot Mantri's accusation. Better bots use what they learned more often. */
export function botGuess(table: Table, round: number, a: number, b: number, leaning: number): number {
  const rnd = randomFrom(table.spec.seed * 613 + round * 59 + 5);
  const useReading = rnd() < 0.3 + 0.7 * table.spec.skill;
  if (!useReading) return rnd() < 0.5 ? a : b;
  return readSuspects(a, b, leaning, rnd);
}

/* ------------------------------------------------------------------ simulation (tests, and a "what would a good player get" check) */

export type Policy = {
  /** the face you show when you are the Sipahi or the Chor */
  face: (role: Role, rnd: () => number) => number;
  /** your accusation when you are the Mantri */
  guess: (a: number, b: number, leaning: number, rnd: () => number) => number;
};

/** A careful player: reads faces using everything learned, and shows faces like an honest Sipahi in BOTH roles. */
export const goodPlayer: Policy = {
  face: (_r, rnd) => pick(HONEST, rnd()),
  guess: readSuspects,
};
/** A predictable player: always nervous when bluffing, always calm when honest. The bots learn this. */
export const predictablePlayer: Policy = {
  face: (r) => (r === CHOR ? 1 : 0),
  guess: goodPlayer.guess,
};

export function playTable(spec: Spec, policy: Policy, simSeed = 1, table = buildTable(spec)): { totals: number[]; rank: number; guessesRight: number; guesses: number; cleared: boolean } {
  const memory = newMemory();
  const rnd = randomFrom(simSeed * 104729 + spec.level);
  const totals = startTotals(spec);
  let guessesRight = 0;
  let guesses = 0;
  for (let r = 0; r < spec.rounds; r++) {
    const roles = table.roles[r];
    const twist = table.rounds[r];
    const faces: (number | null)[] = [null, null, null, null];
    const faces2: (number | null)[] = [null, null, null, null];
    for (let s = 0; s < 4; s++) {
      if (roles[s] !== SIPAHI && roles[s] !== CHOR) continue;
      faces[s] = s === 0 ? policy.face(roles[s], rnd) : botFace(table, r, s, roles[s]);
      if (twist === 'twoface') faces2[s] = s === 0 ? policy.face(roles[s], rnd) : botFace2(table, r, s, roles[s]);
    }
    const mantri = seatOf(roles, MANTRI);
    const [a, b] = [seatOf(roles, SIPAHI), seatOf(roles, CHOR)].sort((x, y) => x - y);
    const leaning = lean(table, r, memory, roles, a, b, faces, faces2);
    const guess = mantri === 0 ? policy.guess(a, b, leaning, rnd) : botGuess(table, r, a, b, leaning);
    const { points, correct } = scoreRound(roles, guess, twist);
    if (mantri === 0) {
      guesses++;
      if (correct) guessesRight++;
    }
    points.forEach((p, s) => (totals[s] += p));
    learn(memory, roles, faces);
    if (twist === 'twoface') learn(memory, roles, faces2);
  }
  return { totals, rank: rankOf(totals, 0), guessesRight, guesses, cleared: starsFor(rankOf(totals, 0), totals[0], spec.target, beatBoss(spec, totals)) > 0 };
}

/** 1 = best. Ties share the better place. */
export const rankOf = (totals: number[], seat: number) => 1 + totals.filter((t) => t > totals[seat]).length;

/* ------------------------------------------------------------------ stars, time, daily */

/** On a boss table you must finish above the boss. */
export const beatBoss = (spec: Spec, totals: number[]) => !spec.boss || totals[0] > totals[BOSS_SEAT];

/** 3 stars: first with the target score · 2 stars: first · 1 star: top two · 0: not cleared (or a boss finished above you). */
export function starsFor(rank: number, total: number, target: number, bossBeaten = true) {
  if (!bossBeaten) return 0;
  if (rank === 1) return total >= target ? 3 : 2;
  return rank === 2 ? 1 : 0;
}

/** Seconds the Mantri gets to accuse on a timed table (fair: never below 9 s; +25% on each retry, up to double). */
export const timeLimit = (level: number) => Math.round(clamp(15 - level * 0.012, 9, 15));
export const extendedLimit = (limit: number, timesUp: number) => Math.round(limit * Math.min(2, 1 + 0.25 * timesUp));

/** How often a careful player should clear this table: kind at first, a real fight later, harder on Hard and boss tables. */
export function wantedRate(spec: Spec) {
  if (spec.level <= 9) return 0.95 - spec.level * 0.02;
  return clamp(0.74 - spec.level * 0.0006, 0.44, 0.74) - (spec.boss ? 0.14 : spec.hard ? 0.08 : 0);
}
/**
 * The deals are fixed, so an unlucky one could make a table impossible (or a gift) however well you play.
 * This tries a few deals with a careful pretend player and keeps the one closest to the wanted difficulty.
 */
const fairCache = new Map<number, Spec>();
export function fairSpec(level: number): Spec {
  const base = levelSpec(level);
  if (level <= 1) return base;
  let best = fairCache.get(level);
  if (best) return best;
  const want = wantedRate(base);
  let bestGap = Infinity;
  for (let salt = 0; salt < 40; salt++) {
    const spec = { ...base, seed: base.seed + salt * 100003 };
    // a clue twist is best met as the Mantri, so an early table needs such a round
    const t = buildTable(spec);
    if (level < 10 && !t.rounds.some((x, r) => x !== null && t.roles[r][0] === MANTRI) && CLUE_TWISTS.includes(spec.twists[0])) continue;
    let won = 0;
    for (let s = 1; s <= 30; s++) if (playTable(spec, goodPlayer, s, t).cleared) won++;
    const gap = Math.abs(won / 30 - want);
    if (gap < bestGap) {
      bestGap = gap;
      best = spec;
    }
    if (gap <= 0.1) break;
  }
  fairCache.set(level, best!);
  return best!;
}

export type LevelInfo = { spec: Spec; table: Table; limit: number | null };
export function levelInfo(level: number): LevelInfo {
  const spec = fairSpec(level);
  return { spec, table: buildTable(spec), limit: spec.timed ? timeLimit(level) : null };
}

/** Daily table: seed from the date, medium-hard, never timed. */
export function dailyInfo(dateKey: string): LevelInfo {
  let h = 0;
  for (const ch of dateKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const base = levelSpec(40);
  const seed = (h % 900000) + 1000;
  const twists = tableTwists(0, seed);
  const spec: Spec = { ...base, level: 0, rounds: 8, timed: false, hard: false, seed, twists, boss: null, target: twists.includes('double') ? 5700 : 5200 };
  return { spec, table: buildTable(spec), limit: null };
}
