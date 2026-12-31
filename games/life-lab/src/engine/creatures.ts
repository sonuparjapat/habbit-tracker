/**
 * Creatures: groups of cells that go on living by themselves. When one stands alone in the dish,
 * the player has discovered it and it moves into the album.
 */
import type { Cell } from './life.ts';

export type Creature = { id: string; name: string; about: string; rows: string[] };
export const CREATURES: Creature[] = [
  { id: 'cube', name: 'Cubby', about: 'Four friends in a hug. Never moves.', rows: ['##', '##'] },
  { id: 'flip', name: 'Flipflop', about: 'Turns round every single day.', rows: ['###'] },
  { id: 'hive', name: 'Honeypot', about: 'Six cells around a cosy hole.', rows: ['.##.', '#..#', '.##.'] },
  { id: 'tub', name: 'Donut', about: 'Four cells that only touch at the corners.', rows: ['.#.', '#.#', '.#.'] },
  { id: 'boat', name: 'Paddle', about: 'A donut with a nose.', rows: ['##.', '#.#', '.#.'] },
  { id: 'loaf', name: 'Bun', about: 'A little lopsided, and proud of it.', rows: ['.##.', '#..#', '.#.#', '..#.'] },
  { id: 'glider', name: 'Zippy', about: 'Walks across the dish forever!', rows: ['.#.', '..#', '###'] },
  { id: 'glider2', name: 'Zippy', about: 'Walks across the dish forever!', rows: ['#.#', '.##', '.#.'] },
  { id: 'ship', name: 'Lantern', about: 'Two corners filled, perfectly calm.', rows: ['##.', '#.#', '.##'] },
  { id: 'pond', name: 'Puddle', about: 'Eight cells around still water.', rows: ['.##.', '#..#', '#..#', '.##.'] },
  { id: 'toad', name: 'Hiccup', about: 'Breathes in, breathes out.', rows: ['.###', '###.'] },
  { id: 'toad2', name: 'Hiccup', about: 'Breathes in, breathes out.', rows: ['..#.', '#..#', '#..#', '.#..'] },
  { id: 'beacon', name: 'Winky', about: 'Two cubbies that wink at each other.', rows: ['##..', '#...', '...#', '..##'] },
  { id: 'beacon2', name: 'Winky', about: 'Two cubbies that wink at each other.', rows: ['##..', '##..', '..##', '..##'] },
  { id: 'barge', name: 'Raft', about: 'A long donut.', rows: ['.#..', '#.#.', '.#.#', '..#.'] },
  { id: 'snake', name: 'Squiggle', about: 'Rare. Six cells in a wiggle.', rows: ['##.#', '#.##'] },
  { id: 'eater', name: 'Hook', about: 'Rare. Eats Zippies for breakfast.', rows: ['##..', '#.#.', '..#.', '..##'] },
  { id: 'longboat', name: 'Canoe', about: 'Rare. A raft with a nose.', rows: ['##..', '#.#.', '.#.#', '..#.'] },
];
/** One card in the album for each name (some creatures have two faces). */
export const ALBUM = CREATURES.filter((c, i) => CREATURES.findIndex((o) => o.name === c.name) === i);

type P = [number, number];
const key = (cells: P[]) => {
  const x0 = Math.min(...cells.map((c) => c[0]));
  const y0 = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => `${x - x0},${y - y0}`).sort().join(' ');
};
const TURNS: ((p: P) => P)[] = [([x, y]) => [x, y], ([x, y]) => [-x, y], ([x, y]) => [x, -y], ([x, y]) => [-x, -y], ([x, y]) => [y, x], ([x, y]) => [-y, x], ([x, y]) => [y, -x], ([x, y]) => [-y, -x]];
const cellsOf = (rows: string[]): P[] => rows.flatMap((r, y) => [...r].flatMap((c, x): P[] => (c === '#' ? [[x, y]] : [])));
const names = new Map<string, string>();
for (const c of CREATURES) for (const t of TURNS) names.set(key(cellsOf(c.rows).map(t)), c.name);

/** Which creatures live in the dish right now? Only groups with an empty ring around them count. */
export function creaturesIn(cells: Cell[], w: number): { name: string; at: number[] }[] {
  const seen = new Set<number>();
  const found: { name: string; at: number[] }[] = [];
  cells.forEach((c, first) => {
    if (!c || seen.has(first)) return;
    // everything that could touch each other within two squares belongs to one group
    const group = [first];
    seen.add(first);
    for (let k = 0; k < group.length; k++) {
      const x = group[k] % w;
      const y = Math.floor(group[k] / w);
      cells.forEach((d, j) => {
        if (d && !seen.has(j) && Math.abs((j % w) - x) <= 2 && Math.abs(Math.floor(j / w) - y) <= 2) {
          seen.add(j);
          group.push(j);
        }
      });
    }
    const name = names.get(key(group.map((i): P => [i % w, Math.floor(i / w)])));
    if (name && group.every((i) => cells[i] === 1)) found.push({ name, at: group });
  });
  return found;
}
