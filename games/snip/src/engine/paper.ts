/**
 * Exact paper folding. Plain TypeScript (no React, no drawing), so the tests can check everything.
 *
 * The sheet is n × n squares. Two things are followed through every fold:
 *  - each square: where it lies now and how it is turned (this decides where holes end up), and
 *  - the flat pieces of paper with their layers (this is what gets drawn).
 * A punch goes through every layer lying at that spot.
 */
export type V = [number, number];
/** Turns and flips: [a, b, c, d] sends (x, y) to (ax + by, cx + dy). */
export type M = [number, number, number, number];
/** Fold line nx·x + ny·y = c. The part on side s (1 = beyond the line, -1 = before it) folds over. */
export type Fold = { nx: number; ny: number; c: number; s: 1 | -1 };
export type Shape = 'circle' | 'diamond' | 'clover' | 'square' | 'heart' | 'arrow' | 'drop';
export const SYMMETRIC: Shape[] = ['circle', 'diamond', 'clover', 'square'];
/** These point somewhere, so a fold flips them. */
export const POINTING: Shape[] = ['heart', 'arrow', 'drop'];
export type Op = { k: 'fold'; f: Fold } | { k: 'punch'; x: number; y: number; shape: Shape } | { k: 'turn'; cw: boolean };
/** A hole in the opened sheet. `up` is the direction its top points to. */
export type Hole = { x: number; y: number; shape: Shape; up: V; op: number };
/** One flat piece of paper: its corners on the opened sheet and the move that brings it to where it lies. */
export type Piece = { orig: V[]; m: M; t: V };
/** `bent`: a diagonal crease runs through this square. */
export type Cell = { x: number; y: number; m: M; bent: boolean };
export type State = { cells: Cell[]; pieces: Piece[] };
export type Built = { n: number; ops: Op[]; states: State[]; holes: Hole[]; layers: number[] };

const mul = (a: M, b: M): M => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
export const apply = (m: M, t: V, p: V): V => [m[0] * p[0] + m[1] * p[1] + t[0], m[2] * p[0] + m[3] * p[1] + t[1]];
/** How far a point is beyond the fold line (in units of the line's normal). */
export const beyond = (f: Fold, x: number, y: number) => f.s * (f.nx * x + f.ny * y - f.c);
export function mirror(f: { nx: number; ny: number; c: number }): { m: M; t: V } {
  const q = f.nx * f.nx + f.ny * f.ny;
  return { m: [1 - (2 * f.nx * f.nx) / q, (-2 * f.nx * f.ny) / q, (-2 * f.nx * f.ny) / q, 1 - (2 * f.ny * f.ny) / q], t: [(2 * f.c * f.nx) / q, (2 * f.c * f.ny) / q] };
}

export function sheet(n: number): State {
  const cells: Cell[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cells.push({ x: x + 0.5, y: y + 0.5, m: [1, 0, 0, 1], bent: false });
  return { cells, pieces: [{ orig: [[0, 0], [n, 0], [n, n], [0, n]], m: [1, 0, 0, 1], t: [0, 0] }] };
}
/** Cuts a piece along the fold line into the part that stays and the part that moves. */
export function cut(p: Piece, f: Fold): { stay: Piece | null; move: Piece | null } {
  const side = (out: V[], keep: 1 | -1) => {
    for (let i = 0; i < p.orig.length; i++) {
      const a = p.orig[i], b = p.orig[(i + 1) % p.orig.length];
      const da = keep * beyond(f, ...apply(p.m, p.t, a)), db = keep * beyond(f, ...apply(p.m, p.t, b));
      if (da >= -1e-9) out.push(a);
      if ((da > 1e-9 && db < -1e-9) || (da < -1e-9 && db > 1e-9)) {
        const k = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
      }
    }
    let area = 0;
    for (let i = 0; i < out.length; i++) area += out[i][0] * out[(i + 1) % out.length][1] - out[(i + 1) % out.length][0] * out[i][1];
    return Math.abs(area) > 1e-6 ? { ...p, orig: out } : null;
  };
  return { stay: side([], -1), move: side([], 1) };
}
export function foldCells(cells: Cell[], f: Fold): Cell[] {
  const r = mirror(f);
  return cells.map((q) => {
    const d = beyond(f, q.x, q.y);
    if (Math.abs(d) < 0.45) return { ...q, bent: true };
    if (d < 0) return q;
    const [x, y] = apply(r.m, r.t, [q.x, q.y]);
    return { x, y, m: mul(r.m, q.m), bent: q.bent };
  });
}
export function fold(st: State, f: Fold): State {
  const r = mirror(f);
  const over = (p: Piece): Piece => ({ orig: p.orig, m: mul(r.m, p.m), t: apply(r.m, r.t, p.t) });
  const stay: Piece[] = [], moved: Piece[] = [];
  for (const p of st.pieces) {
    const c = cut(p, f);
    if (c.stay) stay.push(c.stay);
    if (c.move) moved.unshift(over(c.move)); // the folded part lands on top, upside down
  }
  return {
    cells: foldCells(st.cells, f),
    pieces: [...stay, ...moved],
  };
}
/** Turns the folded paper a quarter around the middle of the sheet. */
export const quarter = (n: number, cw: boolean): { m: M; t: V } => (cw ? { m: [0, -1, 1, 0], t: [n, 0] } : { m: [0, 1, -1, 0], t: [0, n] });
export function turnCells(cells: Cell[], n: number, cw: boolean): Cell[] {
  const { m, t } = quarter(n, cw);
  return cells.map((q) => {
    const [x, y] = apply(m, t, [q.x, q.y]);
    return { x, y, m: mul(m, q.m), bent: q.bent };
  });
}
export function turn(st: State, n: number, cw: boolean): State {
  const { m, t } = quarter(n, cw);
  return {
    cells: turnCells(st.cells, n, cw),
    pieces: st.pieces.map((p) => ({ orig: p.orig, m: mul(m, p.m), t: apply(m, t, p.t) })),
  };
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
/** The squares of the sheet lying at a spot (one per layer). */
export function under(st: { cells: Cell[] }, x: number, y: number) {
  const out: number[] = [];
  for (let i = 0; i < st.cells.length; i++) if (near(st.cells[i].x, x + 0.5) && near(st.cells[i].y, y + 0.5)) out.push(i);
  return out;
}
/** A punch must not sit on a crease (it would cut half shapes). */
export const onCrease = (st: { cells: Cell[] }, x: number, y: number) => under(st, x, y).some((i) => st.cells[i].bent);

/** Does everything in order and works out the holes of the opened sheet. */
export function build(n: number, ops: Op[]): Built {
  const states = [sheet(n)];
  const holes: Hole[] = [];
  const layers: number[] = [];
  ops.forEach((o, op) => {
    const st = states[states.length - 1];
    if (o.k === 'fold') states.push(fold(st, o.f));
    else if (o.k === 'turn') states.push(turn(st, n, o.cw));
    else {
      const hit = under(st, o.x, o.y);
      layers.push(hit.length);
      for (const i of hit) {
        const m = st.cells[i].m;
        // undo the square's turning (its transpose) to see which way the shape points on the open sheet
        const up: V = POINTING.includes(o.shape) ? [Math.round(-m[2]) + 0, Math.round(-m[3]) + 0] : [0, -1];
        const x = i % n, y = Math.floor(i / n);
        if (!holes.some((h) => h.x === x && h.y === y)) holes.push({ x, y, shape: o.shape, up, op });
      }
      states.push(st);
    }
  });
  return { n, ops, states, holes, layers };
}
/** Two patterns are the same when their signatures are the same. */
export const sign = (holes: Hole[]) => holes.map((h) => `${h.x},${h.y},${h.shape},${h.up.join('/')}`).sort().join(' ');

/** Every fold whose moving part lands on paper. `half` means it folds the paper exactly in half. */
export function foldsOf(cells: Cell[], n: number, diagonal: boolean): (Fold & { half: boolean })[] {
  const out: (Fold & { half: boolean })[] = [];
  const count = new Array<number>(n * n).fill(0);
  for (const q of cells) count[Math.floor(q.y) * n + Math.floor(q.x)]++;
  const spots: [number, number, number][] = [];
  count.forEach((k, i) => k && spots.push([(i % n) + 0.5, Math.floor(i / n) + 0.5, k]));
  const lines: [number, number][] = diagonal ? [[1, 0], [0, 1], [1, 1], [1, -1]] : [[1, 0], [0, 1]];
  for (const [nx, ny] of lines)
    for (let c = ny === -1 ? 1 - n : 1; c < (nx && ny === 1 ? 2 * n : n); c++)
      for (const s of [1, -1] as const) {
        const q = nx * nx + ny * ny;
        let sheets = 0, moving = 0, ok = true;
        for (const [x, y, k] of spots) {
          const d = nx * x + ny * y - c;
          if (s * d <= 1e-9) continue;
          moving++;
          sheets += k;
          const X = x - (2 * d * nx) / q, Y = y - (2 * d * ny) / q;
          if (X < 0 || Y < 0 || X > n || Y > n || !count[Math.floor(Y) * n + Math.floor(X)]) {
            ok = false;
            break;
          }
        }
        if (ok && sheets >= 2 && moving < spots.length) out.push({ nx, ny, c, s, half: moving * 2 === spots.length });
      }
  return out;
}
export const isDiagonal = (f: Fold) => f.nx !== 0 && f.ny !== 0;
