/**
 * The training floor: a coach walks a new player through one small floor with fixed letters,
 * using the real scoring rules. Every step is done by the player (the tile or button to use glows).
 * Kept as plain data so tests can check that the words are real and the steps fit together.
 */
import { createRun, LENGTH_MULT, VALUE, type Run, type Tile } from './lexicon.ts';

const tiles = (letters: string, firstId: number): Tile[] => [...letters].map((ch, i) => ({ id: firstId + i, ch }));

/** The first hand: C A T R E S M O (ids 1-8). */
export const HAND_1 = tiles('catresmo', 1);
/** After CAT is played, three awkward letters arrive (ids 9-11)... */
export const AWKWARD = tiles('qxz', 9);
/** ...and the swap trades them for these (ids 12-14). */
export const FRESH = tiles('tan', 12);

export function trainingRun(): Run {
  const run = createRun({ seed: 7 });
  run.hand = HAND_1.map((t) => ({ ...t }));
  run.bag = [];
  run.nextId = 15;
  run.playsLeft = 4;
  run.swapsLeft = 3;
  return run;
}

export type Do =
  | { kind: 'next' } // read, then press Next
  | { kind: 'tile'; id: number } // tap this tile (spelling or picking for a swap)
  | { kind: 'play' } // press Play
  | { kind: 'swapMode' } // press Swap
  | { kind: 'swapGo' }; // press Swap again to trade the picked tiles

export type LStep = { text: string; do: Do };

/** Points for a word with no relics: letters added up, times the length multiplier. */
export const plainPoints = (word: string) => Math.round([...word].reduce((s, ch) => s + VALUE[ch], 0) * LENGTH_MULT[word.length]);

const sum = (word: string) => [...word].map((ch) => VALUE[ch]).join(' + ');

export const TRAINING: LStep[] = [
  { do: { kind: 'next' }, text: 'Welcome to the library! You spell words with letter tiles to beat each floor’s target score. Let’s try one together.' },
  { do: { kind: 'tile', id: 1 }, text: 'Tap the glowing C.' },
  { do: { kind: 'tile', id: 2 }, text: 'Now tap the A.' },
  { do: { kind: 'tile', id: 3 }, text: 'And the T. You spelled CAT!' },
  { do: { kind: 'play' }, text: 'CAT is a real word. Press Play to score it.' },
  {
    do: { kind: 'next' },
    text: `CAT scored ${plainPoints('cat')}: the small numbers on the tiles add up (${sum('cat')}). Longer words multiply them: 5 letters ×${LENGTH_MULT[5]}, 6 letters ×${LENGTH_MULT[6]}, 7 letters ×${LENGTH_MULT[7]}!`,
  },
  { do: { kind: 'swapMode' }, text: 'New tiles arrived, but Q, X and Z are hard to use. Press Swap to trade tiles for new ones.' },
  { do: { kind: 'tile', id: 9 }, text: 'Tap the Q…' },
  { do: { kind: 'tile', id: 10 }, text: '…the X…' },
  { do: { kind: 'tile', id: 11 }, text: '…and the Z.' },
  { do: { kind: 'swapGo' }, text: 'Press Swap 3 to trade them. You get 3 swaps on each floor.' },
  { do: { kind: 'tile', id: 7 }, text: 'Fresh letters! Now a long word: MASTER. Tap the M.' },
  { do: { kind: 'tile', id: 13 }, text: 'A…' },
  { do: { kind: 'tile', id: 6 }, text: 'S…' },
  { do: { kind: 'tile', id: 12 }, text: 'T…' },
  { do: { kind: 'tile', id: 5 }, text: 'E…' },
  { do: { kind: 'tile', id: 4 }, text: '…and R.' },
  { do: { kind: 'play' }, text: 'Press Play.' },
  {
    do: { kind: 'next' },
    text: `MASTER scored ${plainPoints('master')}: six letters count ×${LENGTH_MULT[6]}. You reached the target, so the floor is cleared!`,
  },
  { do: { kind: 'next' }, text: 'In a run you have 4 plays to reach each floor’s target. Stuck? ✦ shows a good word. Clear floors to earn coins, then buy relics in the shop: they bend the rules for bigger scores.' },
  { do: { kind: 'next' }, text: 'Every third floor a guardian adds a twist, like no swaps. Clear 12 floors to conquer the library. Good luck!' },
];

/** The training target: exactly what CAT and MASTER score together. */
export const TRAINING_GOAL = plainPoints('cat') + plainPoints('master');
