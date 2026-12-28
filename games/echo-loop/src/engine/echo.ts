/**
 * Echo Loop engine: pure TypeScript, no React. Tested with `node --test`.
 *
 * THE IDEA
 *   Every "loop" lasts exactly T ticks. You walk one step (or wait) per tick. Press Rewind and your run is saved as a
 *   GHOST: next loop it repeats your exact moves while you play again. Plates open doors of the same colour, but only
 *   while somebody (you or a ghost) stands on the plate. So you must cooperate with your own past selves to reach the exit.
 *   The fewer loops, the better (par = the proven minimum, found by the solver below).
 *
 * RULES (exact)
 *   - Everyone starts on the start cell at tick 0. A move takes one tick; "wait" also takes one tick.
 *   - A door cell can be ENTERED at tick t only if, at tick t, someone stands on a plate of its colour. Leaving is always free.
 *   - Ghosts never block anyone. After a rewind early, the ghost waits where you stopped until tick T.
 *   - You win by stepping onto the exit cell. Reaching it in the current loop ends the level.
 *   More ghosts can only open doors more often, so a saved ghost never becomes invalid: that is what makes the solver exact.
 *
 * TWISTS (none of them depend on the ghosts, so the solver stays exact)
 *   - One-way arrows ^ > v <: you can only step onto them moving the way they point.
 *   - Blinking gates 1 2: gate 1 is closed on odd ticks, gate 2 on even ticks. You can't step in while it is closed.
 *   - Portals o: step on one and you come out of the other at once.
 *   - Cracked floor %: it caves in halfway through the loop. After that nobody can step onto it.
 *   - Waiting where you stand is allowed on these tiles (only a shut door pushes you out).
 */

export const FLOOR = 0;
export const WALL = 1;
export const PLATE = 2;
export const DOOR = 3;
export const EXIT = 4;
export const ONEWAY = 5; // colour = the direction it allows (0 up, 1 right, 2 down, 3 left)
export const GATE = 6; // colour = 0: closed on odd ticks, 1: closed on even ticks
export const PORTAL = 7;
export const CRACK = 8;
const ARROWS = '^>v<';

/** Up, right, down, left; index 4 = wait. */
export const DIRS: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, 0],
];
export const MOVE_CHARS = 'URDLW';

export type Level = {
  w: number;
  h: number;
  cells: number[];
  color: number[]; // plate / door colour 0..2 (meaningless elsewhere)
  start: number;
  exit: number;
  T: number;
  colors: number; // how many colours the level uses
  /** For a portal cell, the cell of its partner (else -1). */
  partner: number[];
};

/** The tick the cracked floor caves in. */
export const crackTick = (level: Level) => Math.ceil(level.T / 2);

/**
 * Text form, rows joined by "/": . floor · # wall · S start · E exit · a b c plates · A B C doors.
 * Example: "S.#E/a.A./..#." (T is stored separately).
 */
export function parseLevel(grid: string, T: number): Level {
  const rows = grid.split('/');
  const h = rows.length;
  const w = rows[0].length;
  const cells = new Array<number>(w * h).fill(FLOOR);
  const color = new Array<number>(w * h).fill(0);
  let start = 0;
  let exit = 0;
  let colors = 0;
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const i = y * w + x;
      if (ch === '#') cells[i] = WALL;
      else if (ch === 'S') start = i;
      else if (ch === 'E') {
        cells[i] = EXIT;
        exit = i;
      } else if (ch >= 'a' && ch <= 'c') {
        cells[i] = PLATE;
        color[i] = ch.charCodeAt(0) - 97;
        colors = Math.max(colors, color[i] + 1);
      } else if (ch >= 'A' && ch <= 'C') {
        cells[i] = DOOR;
        color[i] = ch.charCodeAt(0) - 65;
        colors = Math.max(colors, color[i] + 1);
      } else if (ARROWS.includes(ch)) {
        cells[i] = ONEWAY;
        color[i] = ARROWS.indexOf(ch);
      } else if (ch === '1' || ch === '2') {
        cells[i] = GATE;
        color[i] = ch === '1' ? 0 : 1;
      } else if (ch === 'o') cells[i] = PORTAL;
      else if (ch === '%') cells[i] = CRACK;
    });
  });
  // portals come in a pair: each one leads to the other
  const partner = new Array<number>(w * h).fill(-1);
  const ports = cells.flatMap((c, i) => (c === PORTAL ? [i] : []));
  if (ports.length === 2) {
    partner[ports[0]] = ports[1];
    partner[ports[1]] = ports[0];
  } else for (const i of ports) cells[i] = FLOOR; // a lone portal is just floor
  return { w, h, cells, color, start, exit, T, colors, partner };
}

export function levelToString(l: Level): string {
  const rows: string[] = [];
  for (let y = 0; y < l.h; y++) {
    let r = '';
    for (let x = 0; x < l.w; x++) {
      const i = y * l.w + x;
      if (i === l.start) r += 'S';
      else if (l.cells[i] === WALL) r += '#';
      else if (l.cells[i] === EXIT) r += 'E';
      else if (l.cells[i] === PLATE) r += String.fromCharCode(97 + l.color[i]);
      else if (l.cells[i] === DOOR) r += String.fromCharCode(65 + l.color[i]);
      else if (l.cells[i] === ONEWAY) r += ARROWS[l.color[i]];
      else if (l.cells[i] === GATE) r += l.color[i] === 0 ? '1' : '2';
      else if (l.cells[i] === PORTAL) r += 'o';
      else if (l.cells[i] === CRACK) r += '%';
      else r += '.';
    }
    rows.push(r);
  }
  return rows.join('/');
}

/* ------------------------------------------------------------------ simulation */

/** A recorded loop: the cell the runner stood on at ticks 0..T. */
export type Run = number[];

/** Which plate colours are held (as bit masks over time) by these ghosts: occ[colour] has bit t set if held at tick t. */
export function occupancy(level: Level, ghosts: Run[]): number[] {
  const occ = [0, 0, 0];
  for (const g of ghosts) {
    g.forEach((cell, t) => {
      if (level.cells[cell] === PLATE) occ[level.color[cell]] |= 1 << t;
    });
  }
  return occ;
}

/** Is a door of colour `k` open at tick t, given the ghosts' occupancy and where the runner stands? */
export function doorOpen(level: Level, occ: number[], t: number, runnerCell: number, k: number) {
  if ((occ[k] >> t) & 1) return true;
  return level.cells[runnerCell] === PLATE && level.color[runnerCell] === k;
}

const neighbourCache = new WeakMap<Level, Int32Array>();
/** For every cell and direction, the cell you would land on (or -1 for a wall / the edge). Built once per level. */
function neighbours(level: Level): Int32Array {
  let nb = neighbourCache.get(level);
  if (nb) return nb;
  nb = new Int32Array(level.w * level.h * 5).fill(-1);
  for (let cell = 0; cell < level.w * level.h; cell++) {
    for (let d = 0; d < 5; d++) {
      const x = (cell % level.w) + DIRS[d][0];
      const y = Math.floor(cell / level.w) + DIRS[d][1];
      if (x < 0 || y < 0 || x >= level.w || y >= level.h) continue;
      const to = y * level.w + x;
      if (level.cells[to] !== WALL) nb[cell * 5 + d] = to;
    }
  }
  neighbourCache.set(level, nb);
  return nb;
}

/** Is a blinking gate shut for someone arriving at tick t + 1? */
export const gateShut = (level: Level, cell: number, t: number) => (t + 1) % 2 === (level.color[cell] === 0 ? 1 : 0);

/** Where does one step in direction `dir` (0..4) at tick t lead? -1 if blocked. */
export function stepFrom(level: Level, occ: number[], t: number, cell: number, dir: number): number {
  // waiting is allowed anywhere except inside a door that is shut (the original rule)
  if (dir === 4 && level.cells[cell] !== DOOR) return cell;
  const next = neighbours(level)[cell * 5 + dir];
  if (next < 0) return -1;
  switch (level.cells[next]) {
    case DOOR:
      return doorOpen(level, occ, t, cell, level.color[next]) ? next : -1;
    case ONEWAY:
      return level.color[next] === dir ? next : -1;
    case GATE:
      return gateShut(level, next, t) ? -1 : next;
    case CRACK:
      return t + 1 >= crackTick(level) ? -1 : next;
    case PORTAL:
      return level.partner[next] >= 0 ? level.partner[next] : next;
  }
  return next;
}

/** Replay a move string from the start under some ghosts. Returns the cells at ticks 0..T, or null if a move is blocked. */
export function replay(level: Level, ghosts: Run[], moves: string): Run | null {
  const occ = occupancy(level, ghosts);
  const run: Run = [level.start];
  let cell = level.start;
  for (let t = 0; t < level.T; t++) {
    const m = t < moves.length ? MOVE_CHARS.indexOf(moves[t]) : 4; // after the moves end, wait in place
    const next = stepFrom(level, occ, t, cell, m);
    if (next < 0) return null;
    cell = next;
    run.push(cell);
    if (cell === level.exit) {
      // keep the rest as waiting on the exit (only matters for ghosts, and exits end a level anyway)
      while (run.length <= level.T) run.push(cell);
      return run;
    }
  }
  return run;
}

export const reachedExit = (level: Level, run: Run) => run.includes(level.exit);

/* ------------------------------------------------------------------ the solver */

type Sched = number[]; // plate occupancy bit masks, one per colour

const newBits = (mask: number[], S: Sched) => mask.map((m, k) => m & ~S[k]);
const subset = (a: number[], b: number[]) => a.every((m, k) => (m & ~b[k]) === 0);
const union = (a: number[], b: number[]) => a.map((m, k) => m | b[k]);

/** Can a lone runner reach the exit under these ghosts? Returns the move string, or null. */
export function exitPath(level: Level, S: Sched): string | null {
  const n = level.w * level.h;
  const parent: Int32Array[] = [];
  const how: Int8Array[] = [];
  let layer = new Uint8Array(n);
  layer[level.start] = 1;
  parent.push(new Int32Array(n).fill(-1));
  how.push(new Int8Array(n).fill(-1));
  for (let t = 0; t < level.T; t++) {
    const next = new Uint8Array(n);
    const p = new Int32Array(n).fill(-1);
    const h = new Int8Array(n).fill(-1);
    for (let cell = 0; cell < n; cell++) {
      if (!layer[cell]) continue;
      for (let d = 0; d < 5; d++) {
        const to = stepFrom(level, S, t, cell, d);
        if (to < 0 || next[to]) continue;
        next[to] = 1;
        p[to] = cell;
        h[to] = d;
      }
    }
    parent.push(p);
    how.push(h);
    layer = next;
    if (layer[level.exit]) {
      let out = '';
      let cell = level.exit;
      for (let k = t + 1; k >= 1; k--) {
        out = MOVE_CHARS[how[k][cell]] + out;
        cell = parent[k][cell];
      }
      return out;
    }
  }
  return null;
}

/**
 * Every useful thing one more ghost could add: the maximal sets of (plate, tick) bits it can hold that the existing
 * schedule S does not already hold, each with a move string that produces it.
 */
export function contributions(level: Level, S: Sched, budget = 400000): { mask: number[]; moves: string }[] | null {
  const pos = [level.start];
  const m0 = [0];
  const m1 = [0];
  const m2 = [0];
  const parent = [-1];
  const mv = [-1];
  const nb = neighbours(level);
  const { cells, color } = level;
  let layer = new Map<number, number[]>([[level.start, [0]]]);
  for (let t = 0; t < level.T; t++) {
    const bit = 1 << (t + 1);
    const next = new Map<number, number[]>();
    for (const [cell, ids] of layer) {
      for (const id of ids) {
        for (let d = 0; d < 5; d++) {
          const raw = nb[cell * 5 + d];
          if (raw < 0) continue;
          // doors are checked against the schedule; the other tiles don't depend on anyone
          const to = cells[raw] === DOOR ? (doorOpen(level, S, t, cell, color[raw]) ? raw : -1) : stepFrom(level, S, t, cell, d);
          if (to < 0) continue;
          let a = m0[id];
          let b = m1[id];
          let c = m2[id];
          if (cells[to] === PLATE) {
            const k = color[to];
            if (!(S[k] & bit)) {
              if (k === 0) a |= bit;
              else if (k === 1) b |= bit;
              else c |= bit;
            }
          }
          let list = next.get(to);
          let dominated = false;
          if (list) {
            for (let i = 0; i < list.length; i++) {
              const o = list[i];
              if ((a & ~m0[o]) === 0 && (b & ~m1[o]) === 0 && (c & ~m2[o]) === 0) {
                dominated = true;
                break;
              }
            }
            if (dominated) continue;
            list = list.filter((o) => !((m0[o] & ~a) === 0 && (m1[o] & ~b) === 0 && (m2[o] & ~c) === 0));
          } else list = [];
          pos.push(to);
          m0.push(a);
          m1.push(b);
          m2.push(c);
          parent.push(id);
          mv.push(d);
          list.push(pos.length - 1);
          next.set(to, list);
          if (pos.length > budget) return null;
        }
      }
    }
    layer = next;
  }
  const finals: number[] = [];
  const sub = (x: number, y: number) => (m0[x] & ~m0[y]) === 0 && (m1[x] & ~m1[y]) === 0 && (m2[x] & ~m2[y]) === 0;
  for (const ids of layer.values()) {
    for (const id of ids) {
      if (m0[id] === 0 && m1[id] === 0 && m2[id] === 0) continue;
      if (finals.some((o) => sub(id, o))) continue;
      for (let i = finals.length - 1; i >= 0; i--) if (sub(finals[i], id)) finals.splice(i, 1);
      finals.push(id);
    }
  }
  return finals.map((id) => {
    let moves = '';
    for (let cur = id; parent[cur] >= 0; cur = parent[cur]) moves = MOVE_CHARS[mv[cur]] + moves;
    return { mask: [m0[id], m1[id], m2[id]], moves };
  });
}

export type Solution = { par: number; plan: string[]; /** true when no shortcut was taken, so par is the proven minimum */ exact: boolean }; // plan: one move string per loop, the last one reaches the exit

/**
 * The fewest loops needed (par), with a plan. Breadth-first over "what the ghosts hold so far". Returns null when the
 * search budget runs out (the generator then throws such a layout away) or when no solution exists.
 */
export function solve(level: Level, from: { ghosts: Run[] } = { ghosts: [] }, maxGhosts = 6, frontierCap = 300, nodeBudget = 400000, deadline = Infinity): Solution | null {
  const start: Sched = occupancy(level, from.ghosts).slice(0, 3);
  let frontier: { S: Sched; plan: string[] }[] = [{ S: start, plan: [] }];
  const seen: Sched[] = [start];
  let exact = true;
  for (let g = 0; g <= maxGhosts; g++) {
    for (const f of frontier) {
      const last = exitPath(level, f.S);
      if (last !== null) return { par: g + 1, plan: [...f.plan, last], exact };
    }
    if (g === maxGhosts) break;
    const next: { S: Sched; plan: string[] }[] = [];
    for (const f of frontier) {
      if (Date.now() > deadline) return null; // out of time: unknown
      const gain = contributions(level, f.S, nodeBudget);
      if (gain === null) return null;
      for (const c of gain) {
        const S2 = union(f.S, newBits(c.mask, f.S));
        if (seen.some((s) => subset(S2, s))) continue;
        for (let i = seen.length - 1; i >= 0; i--) if (subset(seen[i], S2) && seen[i] !== start) seen.splice(i, 1);
        seen.push(S2);
        next.push({ S: S2, plan: [...f.plan, c.moves] });
      }
    }
    // keep only schedules that are still non-dominated
    frontier = next.filter((n) => !next.some((o) => o !== n && subset(n.S, o.S) && !subset(o.S, n.S)));
    if (frontier.length === 0) return null;
    if (frontier.length > frontierCap) {
      frontier = frontier.slice(0, frontierCap);
      exact = false;
    }
  }
  return null;
}

/** Replay a whole plan from scratch, exactly as the game would. Returns true if the last loop reaches the exit. */
export function verifyPlan(level: Level, plan: string[]): boolean {
  const ghosts: Run[] = [];
  for (let i = 0; i < plan.length; i++) {
    const run = replay(level, ghosts, plan[i]);
    if (run === null) return false;
    if (i === plan.length - 1) return reachedExit(level, run);
    if (reachedExit(level, run)) return false; // an earlier loop would already have won: not a minimal plan
    ghosts.push(run);
  }
  return false;
}

export const starsFor = (loops: number, par: number) => (loops <= par ? 3 : loops <= par + 1 ? 2 : 1);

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

/** Every 5th level from 10 is a Hard level (more doors, more echoes needed). */
export const isHard = (n: number) => n >= 10 && n % 5 === 0;

/** Today's room index: the same for everyone on a date, picked from the middle-to-hard part of the list. */
export function dailyIndex(dateKey: string, count: number): number {
  let h = 0;
  for (const ch of dateKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const from = Math.min(150, count - 1);
  return from + (h % (count - from));
}

/** How hard a room is, for ordering: loops first, then doors, room size and loop length. */
export function difficultyScore(grid: string, T: number, par: number): number {
  const doors = (grid.match(/[A-C]/g) || []).length;
  const colors = new Set(grid.match(/[a-c]/g) || []).size;
  return par * 10 + colors * 2 + doors + grid.split('/')[0].length * 0.5 + T * 0.1;
}
