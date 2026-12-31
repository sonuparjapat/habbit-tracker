/**
 * The living dish. Every square is empty or holds one cell, and each day all squares change together:
 *   - a cell with 2 or 3 living neighbours stays alive, any other cell dies;
 *   - an empty square with exactly 3 living neighbours gets a new cell.
 * Some squares are special (rock, sugar, ice). Plain TypeScript, no React: the tests use the same code.
 */
export const EMPTY = 0;
export const GREEN = 1; // our cells
export const RED = 2; // the virus
export type Cell = 0 | 1 | 2;

export const PLAIN = 0;
export const ROCK = 1; // nothing can ever live here
export const SUGAR = 2; // a new cell needs only 2 neighbours here
export const ICE = 3; // nothing is born here until a living cell has been next to it for a day
export type Tile = 0 | 1 | 2 | 3;

/** `wrap` joins the edges: what leaves on the right comes back on the left. */
export type Dish = { w: number; h: number; tiles: Tile[]; wrap: boolean };
export type Day = { cells: Cell[]; ice: boolean[] };

const known = new Map<string, number[][]>();
/** The squares around every square, worked out once for each size of dish. */
export function around(w: number, h: number, wrap: boolean): number[][] {
  const key = `${w}x${h}${wrap ? 'w' : ''}`;
  const old = known.get(key);
  if (old) return old;
  const all: number[][] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const list: number[] = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = wrap ? (x + dx + w) % w : x + dx;
          const ny = wrap ? (y + dy + h) % h : y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) list.push(ny * w + nx);
        }
      all.push(list);
    }
  known.set(key, all);
  return all;
}

export const firstDay = (dish: Dish, cells: Cell[]): Day => ({ cells: [...cells], ice: dish.tiles.map((t) => t === ICE) });

/** One day later. The given day is never changed. */
export function nextDay(dish: Dish, day: Day): Day {
  const near = around(dish.w, dish.h, dish.wrap);
  const size = dish.tiles.length;
  const cells = new Array<Cell>(size);
  const ice = new Array<boolean>(size);
  // every living cell tells its neighbours that it is there: much faster than asking around each square
  const count = new Uint8Array(size);
  const reds = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    if (!day.cells[i]) continue;
    for (const j of near[i]) {
      count[j]++;
      if (day.cells[i] === RED) reds[j]++;
    }
  }
  for (let i = 0; i < size; i++) {
    const n = count[i];
    const red = reds[i];
    const green = n - red;
    ice[i] = day.ice[i] && n === 0;
    const tile = dish.tiles[i];
    if (day.cells[i]) cells[i] = n === 2 || n === 3 ? day.cells[i] : EMPTY;
    else if (tile === ROCK || day.ice[i]) cells[i] = EMPTY;
    // a new cell takes the colour that most of its parents have
    else cells[i] = n === 3 || (tile === SUGAR && n === 2) ? (red > green ? RED : GREEN) : EMPTY;
  }
  return { cells, ice };
}

/** Every day from the start (index 0) to the last one. */
export function grow(dish: Dish, cells: Cell[], days: number): Day[] {
  const all = [firstDay(dish, cells)];
  for (let d = 0; d < days; d++) all.push(nextDay(dish, all[d]));
  return all;
}

export type Fate = 'lives' | 'lonely' | 'crowded' | 'born' | 'none';
/** What tomorrow brings for every square: this is what the faces and the buds show. */
export function fates(dish: Dish, day: Day): Fate[] {
  const next = nextDay(dish, day);
  const near = around(dish.w, dish.h, dish.wrap);
  return day.cells.map((c, i) => {
    if (!c) return next.cells[i] ? 'born' : 'none';
    if (next.cells[i]) return 'lives';
    return near[i].filter((j) => day.cells[j]).length < 2 ? 'lonely' : 'crowded';
  });
}
