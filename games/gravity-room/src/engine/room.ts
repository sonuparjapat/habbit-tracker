/**
 * Gravity Room — the rules, with no screens involved.
 *
 * A square room seen from the side. The player turns the whole room a quarter turn (clockwise or anticlockwise);
 * gravity always pulls towards the screen's bottom, so after each turn the marble (and any crates) fall
 * "down" until something stops them. Roll the marble into the hole to win. Spikes break the marble.
 *
 * Extra tiles on later levels:
 * - GEM: the marble must roll over every gem before the hole opens (until then it rolls straight over the hole)
 * - PORTAL: two portals; the marble rolls in one and out of the other, still rolling the same way (crates stop at portals)
 * - CRUMBLE: a crumbling tile; once the marble has rolled off it, it turns to stone (a wall)
 *
 * Positions are cell numbers: y * size + x, in the room's own coordinates (the room's cells never move,
 * only the direction of gravity inside the room changes).
 */

export const EMPTY = 0;
export const WALL = 1;
export const SPIKE = 2;
export const GOAL = 3;
export const GEM = 4;
export const PORTAL = 5;
export const CRUMBLE = 6;

/** Gravity inside the room for each rotation (0–3 quarter turns clockwise): down, right, up, left. */
export const GRAVITY: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export type Room = { size: number; cells: number[] };
export type State = { rot: number; ball: number; crates: number[]; gems: number[]; crumbled: number[] }; // gems: still to collect · crumbled: tiles turned to stone
export type Turn = 1 | -1; // 1 = clockwise, -1 = anticlockwise
export type StepResult = {
  state: State;
  outcome: 'ok' | 'win' | 'dead';
  ballPath: number[]; // every cell the marble rolled through (for the animation)
  crateMoves: [from: number, to: number][];
  warp: [into: number, outOf: number] | null; // the marble went through the portals (for the animation)
};

const rotAfter = (rot: number, turn: Turn) => (rot + turn + 4) % 4;

/** Let gravity act: every loose thing falls until it is stopped. Nearest-to-the-floor things settle first. */
export function settle(room: Room, rot: number, ball: number, crates: number[], gems: number[] = [], crumbled: number[] = []): Omit<StepResult, 'state'> & { ball: number; crates: number[]; gems: number[]; crumbled: number[] } {
  const { size, cells } = room;
  const [dx, dy] = GRAVITY[rot];
  type Mover = { kind: 'ball' | 'crate'; pos: number; index: number };
  const movers: Mover[] = [{ kind: 'ball', pos: ball, index: -1 }, ...crates.map((pos, index) => ({ kind: 'crate' as const, pos, index }))];
  const depth = (p: number) => (p % size) * dx + Math.floor(p / size) * dy;
  movers.sort((a, b) => depth(b.pos) - depth(a.pos));
  const occupied = new Set(movers.map((m) => m.pos));
  const stone = new Set(crumbled);
  const left = gems.slice();
  const portals = cells.map((c, i) => (c === PORTAL ? i : -1)).filter((i) => i >= 0);
  let outcome: StepResult['outcome'] = 'ok';
  const ballPath: number[] = [ball];
  const newCrates = crates.slice();
  const crateMoves: [number, number][] = [];
  let warp: StepResult['warp'] = null;
  let newBall = ball;

  for (const m of movers) {
    occupied.delete(m.pos);
    let pos = m.pos;
    for (let guard = 0; guard < size * size * 2; guard++) {
      const x = (pos % size) + dx;
      const y = Math.floor(pos / size) + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) break;
      const next = y * size + x;
      const cell = cells[next];
      if (cell === WALL || stone.has(next) || occupied.has(next)) break;
      if (m.kind === 'crate') {
        if (cell === SPIKE || cell === GOAL || cell === PORTAL) break; // crates rest on spikes, over the hole edge and at portals
        pos = next;
        continue;
      }
      if (cell === PORTAL) {
        // out of the other portal, still rolling the same way (portals are never in the same row or column, so it can't loop)
        const other = portals.find((p) => p !== next);
        if (other === undefined || occupied.has(other)) break;
        ballPath.push(next, other);
        warp = [next, other];
        pos = other;
        continue;
      }
      pos = next;
      ballPath.push(pos);
      if (cell === SPIKE) {
        outcome = 'dead';
        break;
      }
      if (cell === GEM && left.includes(next)) left.splice(left.indexOf(next), 1);
      if (cell === GOAL && left.length === 0) {
        outcome = 'win';
        break;
      }
    }
    occupied.add(pos);
    if (m.kind === 'ball') newBall = pos;
    else {
      if (pos !== m.pos) crateMoves.push([m.pos, pos]);
      newCrates[m.index] = pos;
    }
  }
  // crumbling tiles the marble rolled off turn to stone
  const nowStone = crumbled.slice();
  for (const c of ballPath) if (cells[c] === CRUMBLE && c !== newBall && !nowStone.includes(c)) nowStone.push(c);
  return { ball: newBall, crates: newCrates, gems: left, crumbled: nowStone, outcome, ballPath, crateMoves, warp };
}

/** Turn the room a quarter turn and let everything fall. */
export function turnRoom(room: Room, state: State, turn: Turn): StepResult {
  const rot = rotAfter(state.rot, turn);
  const r = settle(room, rot, state.ball, state.crates, state.gems, state.crumbled);
  return { state: { rot, ball: r.ball, crates: r.crates, gems: r.gems, crumbled: r.crumbled }, outcome: r.outcome, ballPath: r.ballPath, crateMoves: r.crateMoves, warp: r.warp };
}

const keyOf = (s: State) => `${s.rot}|${s.ball}|${s.crates.slice().sort((a, b) => a - b).join(',')}|${s.gems.slice().sort((a, b) => a - b).join(',')}|${s.crumbled.slice().sort((a, b) => a - b).join(',')}`;

/**
 * Perfect solver: tries every position (breadth-first), so the answer is the fewest turns possible.
 * Returns the list of turns, or null if the marble can never reach the hole.
 */
export function solve(room: Room, start: State, maxStates = 60000): Turn[] | null {
  const seen = new Map<string, { prev: string | null; turn: Turn | null }>();
  const startKey = keyOf(start);
  seen.set(startKey, { prev: null, turn: null });
  let frontier: { key: string; state: State }[] = [{ key: startKey, state: start }];
  while (frontier.length && seen.size < maxStates) {
    const next: typeof frontier = [];
    for (const { key, state } of frontier) {
      for (const turn of [1, -1] as Turn[]) {
        const step = turnRoom(room, state, turn);
        if (step.outcome === 'dead') continue;
        const k = keyOf(step.state);
        if (step.outcome === 'win') {
          const path: Turn[] = [turn];
          let at: string | null = key;
          while (at) {
            const node: { prev: string | null; turn: Turn | null } = seen.get(at)!;
            if (node.turn) path.unshift(node.turn);
            at = node.prev;
          }
          return path;
        }
        if (seen.has(k)) continue;
        seen.set(k, { prev: key, turn });
        next.push({ key: k, state: step.state });
      }
    }
    frontier = next;
  }
  return null;
}

/**
 * For a room without a hole: the fewest turns needed for the marble to first roll over each cell.
 * The generator puts the hole on the cell that takes longest to reach, so every level is as hard as its room allows.
 */
export function reachDepths(room: Room, start: State, maxDepth = 40, maxStates = 60000): Map<number, number> {
  const first = new Map<number, number>([[start.ball, 0]]);
  const seen = new Set([keyOf(start)]);
  let frontier = [start];
  for (let depth = 1; depth <= maxDepth && frontier.length && seen.size < maxStates; depth++) {
    const next: State[] = [];
    for (const s of frontier) {
      for (const turn of [1, -1] as Turn[]) {
        const step = turnRoom(room, s, turn);
        if (step.outcome === 'dead') continue;
        for (const c of step.ballPath) if (!first.has(c)) first.set(c, depth);
        const k = keyOf(step.state);
        if (!seen.has(k)) {
          seen.add(k);
          next.push(step.state);
        }
      }
    }
    frontier = next;
  }
  return first;
}

/* ------------------------------ Generator ------------------------------- */

/** Small, fast, repeatable random numbers from a seed (same seed → same numbers on every phone). */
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

export type Level = { room: Room; start: State; par: number };
export type GenOptions = { size: number; walls: number; spikes: number; crates: number; candidates: number; gems?: number; portals?: boolean; crumbles?: number };

/** Build a room from a seed; the hardest of `candidates` solvable rooms wins. Same seed → same room. */
export function generate(seed: number, o: GenOptions): Level {
  const rand = randomFrom(seed);
  const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  let best: Level | null = null;
  let found = 0;

  for (let attempt = 0; attempt < 400 && found < o.candidates; attempt++) {
    const { size } = o;
    const cells: number[] = [];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
        cells.push(border || rand() < o.walls ? WALL : EMPTY);
      }
    const room: Room = { size, cells };
    const free = () => cells.map((c, i) => (c === EMPTY ? i : -1)).filter((i) => i >= 0);
    if (free().length < size) continue; // too cramped to be interesting
    if (o.portals) {
      // two portals, never in the same row or column
      const a = pick(free());
      const b = free().filter((i) => i % size !== a % size && Math.floor(i / size) !== Math.floor(a / size));
      if (!b.length) continue;
      cells[a] = PORTAL;
      cells[pick(b)] = PORTAL;
    }

    // Marble and crates, then let them settle (the level starts at rest)
    const ballStart = pick(free());
    const crateStarts: number[] = [];
    for (let k = 0; k < o.crates; k++) {
      const spots = free().filter((i) => i !== ballStart && !crateStarts.includes(i));
      if (spots.length) crateStarts.push(pick(spots));
    }
    const rest = settle(room, 0, ballStart, crateStarts);
    const start: State = { rot: 0, ball: rest.ball, crates: rest.crates, gems: [], crumbled: [] };

    // Hole on the hardest-to-reach cell
    const depths = reachDepths(room, start);
    let far = 0;
    for (const [cell, d] of depths) if (cell !== start.ball && !start.crates.includes(cell) && d > far) far = d;
    if (far < 1) continue;
    const goals = [...depths].filter(([cell, d]) => d === far && cell !== start.ball && !start.crates.includes(cell)).map(([cell]) => cell);
    const goal = pick(goals);
    cells[goal] = GOAL;

    let solution = solve(room, start);
    if (!solution) {
      cells[goal] = EMPTY;
      continue;
    }
    const routeOf = (path: Turn[]) => {
      const on = new Set<number>([start.ball]);
      let s = start;
      for (const t of path) {
        const step = turnRoom(room, s, t);
        step.ballPath.forEach((c) => on.add(c));
        s = step.state;
      }
      return on;
    };
    // Gems on cells the marble can reach but the plain route misses: the player has to plan a detour
    if (o.gems) {
      const route = routeOf(solution);
      const spots = [...depths.keys()].filter((c) => cells[c] === EMPTY && !route.has(c) && !start.crates.includes(c));
      if (spots.length < o.gems) continue;
      const placed: number[] = [];
      for (let k = 0; k < o.gems; k++) {
        const i = Math.floor(rand() * spots.length);
        placed.push(spots[i]);
        spots.splice(i, 1);
      }
      placed.forEach((c) => (cells[c] = GEM));
      start.gems = placed;
      solution = solve(room, start);
      if (!solution) continue;
    }
    // Crumbling tiles on the route itself: each can be crossed only once, so the order of turns matters
    if (o.crumbles) {
      const route = [...routeOf(solution)].filter((c) => cells[c] === EMPTY && c !== start.ball);
      let ok = false;
      for (let t = 0; t < 6 && !ok; t++) {
        const chosen: number[] = [];
        const pool = route.slice();
        for (let k = 0; k < o.crumbles && pool.length; k++) chosen.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
        chosen.forEach((c) => (cells[c] = CRUMBLE));
        const s2 = solve(room, start);
        if (s2) {
          solution = s2;
          ok = true;
        } else chosen.forEach((c) => (cells[c] = EMPTY));
      }
      if (!ok) continue;
    }
    // Spikes on cells the marble can pass but the best route avoids: they punish careless turns
    if (o.spikes > 0) {
      const onRoute = routeOf(solution);
      const spots = [...depths.keys()].filter((c) => cells[c] === EMPTY && !onRoute.has(c) && !start.crates.includes(c));
      for (let k = 0; k < o.spikes && spots.length; k++) {
        const i = Math.floor(rand() * spots.length);
        cells[spots[i]] = SPIKE;
        spots.splice(i, 1);
      }
      if (!cells.includes(SPIKE)) continue; // a spike level must have spikes
      solution = solve(room, start);
      if (!solution) continue; // spikes made it impossible: try another room
    }
    // A portal level must actually use the portals
    if (o.portals) {
      let s = start;
      let used = false;
      for (const t of solution) {
        const step = turnRoom(room, s, t);
        if (step.warp) used = true;
        s = step.state;
      }
      if (!used) continue;
    }
    found++;
    const level = { room, start, par: solution.length };
    if (!best || level.par > best.par) best = level;
  }
  if (!best) throw new Error(`Could not generate a room (seed ${seed})`);
  return best;
}

/* ---------------------------- Difficulty curve --------------------------- */

/** A new idea a level brings: shown once on a card before the level starts. */
export type News = 'gems' | 'spikes' | 'portals' | 'timed' | 'crumble' | 'crates' | 'limit' | 'boss' | 'mirror' | 'dark';

export type LevelSpec = GenOptions & {
  hard: boolean;
  timed: boolean;
  target: number;
  boss: boolean; // a BIG ROOM: every 10th level, bigger, with gems, portals and spikes
  mirror: boolean; // the turn buttons are swapped
  dark: boolean; // lights out: only the cells near the marble can be seen
  limit: boolean; // a turn limit
  news: News | null;
};

// Room size, walls, spikes and crates by level: [fromLevel, size, walls, spikes, crates]
const RAMP: [number, number, number, number, number][] = [
  [1, 5, 0.1, 0, 0],
  [2, 6, 0.15, 0, 0],
  [6, 7, 0.18, 1, 0],
  [10, 8, 0.2, 2, 0],
  [16, 8, 0.2, 2, 1],
  [25, 9, 0.22, 3, 1],
  [40, 10, 0.22, 4, 2],
];

// The first levels each bring something new (levels 1–2 teach the game)
const EARLY: Record<number, Partial<LevelSpec>> = {
  3: { gems: 1, news: 'gems' },
  4: { spikes: 1, news: 'spikes' },
  5: { portals: true, news: 'portals' },
  6: { news: 'timed' },
  7: { crumbles: 2, news: 'crumble' },
  8: { crates: 1, news: 'crates' },
  9: { timed: false, limit: true, news: 'limit' },
  10: { news: 'boss' },
  11: { mirror: true, news: 'mirror' },
  12: { gems: 2 },
  13: { dark: true, news: 'dark' },
  14: { portals: true, crates: 1 },
  15: { crumbles: 2 },
  16: { crumbles: 2, gems: 1 },
  17: { dark: true, mirror: true },
  18: { portals: true, gems: 1 },
  19: { limit: true, crumbles: 2 },
};

/** A whole number from a level number, to mix the twists of later levels. */
const mixOf = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 4096;

/**
 * How a level is built.
 * - Levels 1–2 are the tutorial (small and gentle).
 * - Every level aims at a target number of turns that rises with the level, picking the hardest of several rooms
 *   that doesn't overshoot it (so difficulty climbs steadily instead of jumping).
 * - Every 5th level from 10 is HARD: two more spikes, one more crate, a higher target.
 * - Every 10th level from 10 is a BIG ROOM (boss): one size bigger, with gems, portals and crumbling tiles.
 * - Every 3rd level from 6 (that isn't hard) is TIMED.
 * - Levels 3–19 each bring something new; after that every level mixes 1–3 twists, more as you go.
 */
export function levelSpec(level: number): LevelSpec {
  let row = RAMP[0];
  for (const r of RAMP) if (level >= r[0]) row = r;
  const [, size, walls, spikes, crates] = row;
  const hard = level >= 10 && level % 5 === 0;
  const boss = level >= 10 && level % 10 === 0;
  const timed = !hard && level >= 6 && level % 3 === 0;
  const target = level <= 2 ? level + 1 : Math.min(22, Math.round(5 + level * 0.3)) + (hard ? 3 : 0);
  const spec: LevelSpec = {
    size,
    walls,
    spikes: spikes + (hard ? 2 : 0),
    crates: Math.min(2, crates + (hard ? 1 : 0)),
    candidates: level <= 2 ? 3 : Math.min(14, (hard ? 10 : 6) + Math.floor(level / 10)),
    hard,
    timed,
    target,
    boss,
    mirror: false,
    dark: false,
    limit: false,
    news: null,
    gems: 0,
    portals: false,
    crumbles: 0,
  };
  const early = EARLY[level];
  if (early) Object.assign(spec, early);
  else if (level > 19) {
    // later levels: a growing mix of twists, picked from the level number (the same on every phone)
    const m = mixOf(level);
    const count = level < 50 ? 1 + (m % 2) : 1 + (m % 3);
    const menu = ['gems', 'portals', 'crumbles', 'mirror', 'dark', 'limit', 'gems', 'portals'] as const;
    for (let k = 0; k < count; k++) {
      const r = menu[(m >> (k * 3 + 1)) % menu.length];
      if (r === 'gems') spec.gems = Math.min(level >= 60 ? 3 : 2, (spec.gems ?? 0) + 1);
      else if (r === 'portals') spec.portals = true;
      else if (r === 'crumbles') spec.crumbles = level >= 60 ? 3 : 2;
      else if (r === 'mirror') spec.mirror = true;
      else if (r === 'dark') spec.dark = true;
      else if (!timed) spec.limit = true;
    }
    if (!(spec.gems || spec.portals || spec.crumbles || spec.mirror || spec.dark || spec.limit)) spec.gems = 1;
  }
  if (boss) {
    // bigger, but kept to a size a phone builds in about a second
    spec.size = Math.min(10, spec.size + 1);
    spec.candidates = Math.min(spec.candidates, 6);
    spec.crates = Math.min(spec.crates, 1);
    spec.gems = Math.max(spec.gems ?? 0, level >= 60 ? 3 : 2);
    spec.portals = true;
    spec.crumbles = Math.max(spec.crumbles ?? 0, 2);
  }
  if (spec.timed) spec.limit = false; // one pressure at a time: a clock or a turn limit
  // many twists stacked: fewer candidate rooms, so a phone still builds the level in about a second
  if ((spec.gems ?? 0) + (spec.portals ? 1 : 0) + (spec.crumbles ? 1 : 0) >= 3) spec.candidates = Math.min(spec.candidates, 7);
  return spec;
}

/** Like generate(), but chooses the room whose par is closest to the target without going far over it. */
function generateForTarget(seed: number, spec: LevelSpec): Level {
  const options: Level[] = [];
  for (let k = 0; k < spec.candidates; k++) {
    try {
      options.push(generate(seed * 31 + k, { ...spec, candidates: 1 }));
    } catch {
      // a seed that never produced a room: skip it
    }
  }
  if (!options.length) return generate(seed, { ...spec, candidates: 1 });
  const within = options.filter((l) => l.par <= spec.target + 2);
  if (within.length) return within.reduce((a, b) => (b.par > a.par ? b : a));
  return options.reduce((a, b) => (b.par < a.par ? b : a));
}

/**
 * Seconds allowed on a timed level, sized for an ordinary player:
 * 1.4 × par turns, 5 s per turn early on easing to 4 s (each turn needs a moment to picture where things will fall,
 * plus ~1 s of animation), plus 20 s to study the room first. Rounded up.
 */
export function timeLimit(par: number, level: number) {
  const perTurn = Math.min(5, Math.max(4, 5 - level * 0.01));
  return Math.ceil(par * 1.4 * perTurn + 20);
}

/** After each "time's up" on the same level, the next try gets +25% time (up to double), so nobody gets stuck. */
export const extendedLimit = (limit: number, timesUp: number) => Math.round(limit * Math.min(2, 1 + 0.25 * timesUp));

export type LevelInfo = Level & { limit: number | null; hard: boolean; timed: boolean; turnLimit: number | null; spec: LevelSpec | null };

/** Turns allowed on a turn-limit level: par plus a third (at least 2 spare), so a careful player can make it. */
export const turnLimitFor = (par: number) => par + Math.max(2, Math.ceil(par * 0.34));
const built = new Map<number, LevelInfo>();
const copy = (l: LevelInfo): LevelInfo => ({ ...l, room: { size: l.room.size, cells: l.room.cells.slice() }, start: { ...l.start, crates: l.start.crates.slice(), gems: l.start.gems.slice(), crumbled: l.start.crumbled.slice() } });

/** Everything about a numbered level (cached, and always handed out as a fresh copy). */
export function levelInfo(level: number): LevelInfo {
  let info = built.get(level);
  if (!info) {
    const spec = levelSpec(level);
    const l = generateForTarget(level * 7919 + 17, spec);
    info = { ...l, limit: spec.timed ? timeLimit(l.par, level) : null, hard: spec.hard, timed: spec.timed, turnLimit: spec.limit ? turnLimitFor(l.par) : null, spec };
    built.set(level, info);
  }
  return copy(info);
}

export function prepareLevel(level: number) {
  if (!built.has(level)) levelInfo(level);
}

/** Today's room: the same for everyone on the same date, no server needed. A tough 9×9 room. */
export function dailyInfo(dateKey: string): LevelInfo {
  const seed = Number(dateKey.replace(/-/g, ''));
  // the daily always has a twist: gems to collect and a pair of portals
  const l = generateForTarget(seed, { ...levelSpec(30), size: 9, walls: 0.22, spikes: 3, crates: 1, candidates: 6, hard: false, timed: false, target: 14, gems: 1, portals: true, crumbles: 0, boss: false, mirror: false, dark: false, limit: false, news: null });
  return { ...l, limit: null, hard: false, timed: false, turnLimit: null, spec: null };
}

/** ★★★ within par (no hint) · ★★ within par + half (or used a hint) · ★ solved. Undo counts as a turn. */
export function starsFor({ moves, par, usedHint }: { moves: number; par: number; usedHint: boolean }) {
  if (moves <= par && !usedHint) return 3;
  if (moves <= par + Math.max(2, Math.ceil(par * 0.5))) return 2;
  return 1;
}
