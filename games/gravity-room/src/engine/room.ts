/**
 * Gravity Room — the rules, with no screens involved.
 *
 * A square room seen from the side. The player turns the whole room a quarter turn (clockwise or anticlockwise);
 * gravity always pulls towards the screen's bottom, so after each turn the marble (and any crates) fall
 * "down" until something stops them. Roll the marble into the hole to win. Spikes break the marble.
 *
 * Positions are cell numbers: y * size + x, in the room's own coordinates (the room's cells never move,
 * only the direction of gravity inside the room changes).
 */

export const EMPTY = 0;
export const WALL = 1;
export const SPIKE = 2;
export const GOAL = 3;

/** Gravity inside the room for each rotation (0–3 quarter turns clockwise): down, right, up, left. */
export const GRAVITY: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export type Room = { size: number; cells: number[] };
export type State = { rot: number; ball: number; crates: number[] };
export type Turn = 1 | -1; // 1 = clockwise, -1 = anticlockwise
export type StepResult = {
  state: State;
  outcome: 'ok' | 'win' | 'dead';
  ballPath: number[]; // every cell the marble rolled through (for the animation)
  crateMoves: [from: number, to: number][];
};

const rotAfter = (rot: number, turn: Turn) => (rot + turn + 4) % 4;

/** Let gravity act: every loose thing falls until it is stopped. Nearest-to-the-floor things settle first. */
export function settle(room: Room, rot: number, ball: number, crates: number[]): Omit<StepResult, 'state'> & { ball: number; crates: number[] } {
  const { size, cells } = room;
  const [dx, dy] = GRAVITY[rot];
  type Mover = { kind: 'ball' | 'crate'; pos: number; index: number };
  const movers: Mover[] = [{ kind: 'ball', pos: ball, index: -1 }, ...crates.map((pos, index) => ({ kind: 'crate' as const, pos, index }))];
  const depth = (p: number) => (p % size) * dx + Math.floor(p / size) * dy;
  movers.sort((a, b) => depth(b.pos) - depth(a.pos));
  const occupied = new Set(movers.map((m) => m.pos));
  let outcome: StepResult['outcome'] = 'ok';
  const ballPath: number[] = [ball];
  const newCrates = crates.slice();
  const crateMoves: [number, number][] = [];
  let newBall = ball;

  for (const m of movers) {
    occupied.delete(m.pos);
    let pos = m.pos;
    for (;;) {
      const x = (pos % size) + dx;
      const y = Math.floor(pos / size) + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) break;
      const next = y * size + x;
      const cell = cells[next];
      if (cell === WALL || occupied.has(next)) break;
      if (m.kind === 'crate') {
        if (cell === SPIKE || cell === GOAL) break; // crates rest on spikes and over the hole edge
        pos = next;
        continue;
      }
      pos = next;
      ballPath.push(pos);
      if (cell === SPIKE) {
        outcome = 'dead';
        break;
      }
      if (cell === GOAL) {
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
  return { ball: newBall, crates: newCrates, outcome, ballPath, crateMoves };
}

/** Turn the room a quarter turn and let everything fall. */
export function turnRoom(room: Room, state: State, turn: Turn): StepResult {
  const rot = rotAfter(state.rot, turn);
  const r = settle(room, rot, state.ball, state.crates);
  return { state: { rot, ball: r.ball, crates: r.crates }, outcome: r.outcome, ballPath: r.ballPath, crateMoves: r.crateMoves };
}

const keyOf = (s: State) => `${s.rot}|${s.ball}|${s.crates.slice().sort((a, b) => a - b).join(',')}`;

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
export type GenOptions = { size: number; walls: number; spikes: number; crates: number; candidates: number };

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

    // Marble and crates, then let them settle (the level starts at rest)
    const ballStart = pick(free());
    const crateStarts: number[] = [];
    for (let k = 0; k < o.crates; k++) {
      const spots = free().filter((i) => i !== ballStart && !crateStarts.includes(i));
      if (spots.length) crateStarts.push(pick(spots));
    }
    const rest = settle(room, 0, ballStart, crateStarts);
    const start: State = { rot: 0, ball: rest.ball, crates: rest.crates };

    // Hole on the hardest-to-reach cell
    const depths = reachDepths(room, start);
    let far = 0;
    for (const [cell, d] of depths) if (cell !== start.ball && !start.crates.includes(cell) && d > far) far = d;
    if (far < 1) continue;
    const goals = [...depths].filter(([cell, d]) => d === far && cell !== start.ball && !start.crates.includes(cell)).map(([cell]) => cell);
    const goal = pick(goals);
    cells[goal] = GOAL;

    // Spikes on cells the marble can pass but the best route avoids: they punish careless turns
    let solution = solve(room, start);
    if (!solution) {
      cells[goal] = EMPTY;
      continue;
    }
    if (o.spikes > 0) {
      const onRoute = new Set<number>([start.ball]);
      let s = start;
      for (const t of solution) {
        const step = turnRoom(room, s, t);
        step.ballPath.forEach((c) => onRoute.add(c));
        s = step.state;
      }
      const spots = [...depths.keys()].filter((c) => cells[c] === EMPTY && !onRoute.has(c) && !start.crates.includes(c));
      for (let k = 0; k < o.spikes && spots.length; k++) {
        const i = Math.floor(rand() * spots.length);
        cells[spots[i]] = SPIKE;
        spots.splice(i, 1);
      }
      solution = solve(room, start);
      if (!solution) continue; // spikes made it impossible: try another room
    }
    found++;
    const level = { room, start, par: solution.length };
    if (!best || level.par > best.par) best = level;
  }
  if (!best) throw new Error(`Could not generate a room (seed ${seed})`);
  return best;
}

/* ---------------------------- Difficulty curve --------------------------- */

export type LevelSpec = GenOptions & { hard: boolean; timed: boolean; target: number };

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

/**
 * How a level is built.
 * - Levels 1–2 are the tutorial (small and gentle).
 * - Every level aims at a target number of turns that rises with the level, picking the hardest of several rooms
 *   that doesn't overshoot it (so difficulty climbs steadily instead of jumping).
 * - Every 5th level from 10 is HARD: two more spikes, one more crate, a higher target.
 * - Every 3rd level from 6 (that isn't hard) is TIMED.
 */
export function levelSpec(level: number): LevelSpec {
  let row = RAMP[0];
  for (const r of RAMP) if (level >= r[0]) row = r;
  const [, size, walls, spikes, crates] = row;
  const hard = level >= 10 && level % 5 === 0;
  const timed = !hard && level >= 6 && level % 3 === 0;
  const target = level <= 2 ? level + 1 : Math.min(22, Math.round(5 + level * 0.3)) + (hard ? 3 : 0);
  return { size, walls, spikes: spikes + (hard ? 2 : 0), crates: Math.min(2, crates + (hard ? 1 : 0)), candidates: level <= 2 ? 3 : Math.min(14, (hard ? 10 : 6) + Math.floor(level / 10)), hard, timed, target };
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

export type LevelInfo = Level & { limit: number | null; hard: boolean; timed: boolean };
const built = new Map<number, LevelInfo>();
const copy = (l: LevelInfo): LevelInfo => ({ ...l, room: { size: l.room.size, cells: l.room.cells.slice() }, start: { ...l.start, crates: l.start.crates.slice() } });

/** Everything about a numbered level (cached, and always handed out as a fresh copy). */
export function levelInfo(level: number): LevelInfo {
  let info = built.get(level);
  if (!info) {
    const spec = levelSpec(level);
    const l = generateForTarget(level * 7919 + 17, spec);
    info = { ...l, limit: spec.timed ? timeLimit(l.par, level) : null, hard: spec.hard, timed: spec.timed };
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
  const l = generateForTarget(seed, { size: 9, walls: 0.22, spikes: 3, crates: 1, candidates: 6, hard: false, timed: false, target: 14 });
  return { ...l, limit: null, hard: false, timed: false };
}

/** ★★★ within par (no hint) · ★★ within par + half (or used a hint) · ★ solved. Undo counts as a turn. */
export function starsFor({ moves, par, usedHint }: { moves: number; par: number; usedHint: boolean }) {
  if (moves <= par && !usedHint) return 3;
  if (moves <= par + Math.max(2, Math.ceil(par * 0.5))) return 2;
  return 1;
}
