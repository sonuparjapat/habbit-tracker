import { useMemo } from 'react';
import type { Twist } from '../engine/levels';
import { EMPTY, firstDay, GREEN, grow, ICE, PLAIN, RED, ROCK, SUGAR, type Cell, type Dish, type Tile } from '../engine/life';
import { DishView } from './DishView';

/** A little dish that plays by itself: one creature living its life. */
export function DemoDish({ rows, size, skin, world = 0, squares = 7, days = 28 }: { rows: string[]; size: number; skin: number; world?: number; squares?: number; days?: number }) {
  const dish = useMemo<Dish>(() => ({ w: squares, h: squares, tiles: new Array(squares * squares).fill(0), wrap: true }), [squares]);
  const all = useMemo(() => {
    const start = new Array<Cell>(squares * squares).fill(0);
    const x0 = Math.floor((squares - rows[0].length) / 2);
    const y0 = Math.floor((squares - rows.length) / 2);
    rows.forEach((r, y) => [...r].forEach((c, x) => (start[(y + y0) * squares + x + x0] = c === '#' ? 1 : 0)));
    return grow(dish, start, days);
  }, [dish, rows, squares, days]);
  return <DishView dish={dish} size={size} world={world} skin={skin} days={all} at={0} loop speed={1.5} label="A small creature lives in the dish" />;
}

/**
 * A living example for every NEW card. In `cells`: g = our cell, r = virus, X = rock, s = sugar, i = ice.
 * In `marks`: T = nest, a = acid, * = crystal, c = the cell the scalpel cuts out.
 */
type Example = { cells: string[]; marks?: string[]; days: number; wrap?: boolean; asleep?: boolean };
const ROW = ['.....', '..g..', '..g..', '..g..', '.....'];
const WALKER = ['......', '..g...', '...g..', '.ggg..', '......', '......'];
const EXAMPLES: Record<Twist | 'boss', Example> = {
  two: { cells: ['.....', '.gg..', '.g...', '.....', '.....'], marks: ['.....', '.....', '..T..', '.....', '.....'], days: 1 },
  days: { cells: ROW, days: 2 },
  rock: { cells: ['.....', '.gg..', '.gX..', '.....', '.....'], days: 2 },
  acid: { cells: ROW, marks: ['.....', '..a..', '.T.T.', '..a..', '.....'], days: 1 },
  scalpel: { cells: ['.....', '.ggg.', '..g..', '.....', '.....'], marks: ['.....', '.....', '..c..', '.....', '.....'], days: 1 },
  gem: { cells: ROW, marks: ['.....', '.....', '.*.*.', '.....', '.....'], days: 2 },
  sugar: { cells: ['.....', '.g.g.', '..s..', '.....', '.....'], days: 1 },
  three: { cells: ['.....', '..g..', '.ggg.', '.....', '.....'], days: 3 },
  ice: { cells: ['.....', '.gg..', '.gi..', '.....', '.....'], days: 2 },
  wrap: { cells: WALKER, days: 24, wrap: true },
  virus: { cells: ['.....', '.....', '.rgr.', '.....', '.....'], days: 2 },
  picture: { cells: ROW, marks: ['.....', '.....', '.TTT.', '.....', '.....'], days: 1 },
  blitz: { cells: ROW, days: 4 },
  big: { cells: WALKER, days: 24, wrap: true },
  blind: { cells: ROW, days: 4, asleep: true },
  boss: { cells: ['.....', '.rr..', '.rr..', '.....', '.....'], days: 2 },
};
export function NewsDemo({ about, size, skin, world }: { about: Twist | 'boss'; size: number; skin: number; world: number }) {
  const v = useMemo(() => {
    const e = EXAMPLES[about];
    const all = [...e.cells.join('')];
    const marks = [...(e.marks ?? []).join('')];
    const where = (m: string) => marks.flatMap((c, i) => (c === m ? [i] : []));
    const dish: Dish = { w: e.cells[0].length, h: e.cells.length, tiles: all.map((c): Tile => (c === 'X' ? ROCK : c === 's' ? SUGAR : c === 'i' ? ICE : PLAIN)), wrap: !!e.wrap };
    const start = all.map((c): Cell => (c === 'g' ? GREEN : c === 'r' ? RED : EMPTY));
    const cut = where('c');
    // the scalpel: first the cell is there, then it is gone
    const days = cut.length ? [firstDay(dish, start), firstDay(dish, start.map((c, i) => (cut.includes(i) ? EMPTY : c)))] : grow(dish, start, e.days);
    return { dish, start, days, cut, targets: where('T'), acid: where('a'), gems: where('*'), faces: !e.asleep };
  }, [about]);
  return <DishView dish={v.dish} size={size} world={world} skin={skin} days={v.days} at={0} loop speed={1.1} faces={v.faces} spots={v.cut} chosen={v.cut} start={v.start} targets={v.targets} acid={v.acid} gems={v.gems} label="A small example of the new idea" />;
}
