/**
 * Which twists each level gets. Levels 3-20 bring something new (or a new mix) every time, every 10th level is a
 * boss room with several twists at once, and later levels mix one or two. scripts/add-twists.mjs places them in the
 * proven rooms (and proves the rooms again); the app reads the result from levels.ts.
 */
export type Twist = 'gate' | 'arrow' | 'dark' | 'portal' | 'crack' | 'rush';

export const TWISTS: Twist[] = ['gate', 'arrow', 'dark', 'portal', 'crack', 'rush'];

const EARLY: Record<number, Twist[]> = {
  3: ['gate'],
  4: ['arrow'],
  5: ['dark'],
  6: ['portal'],
  7: ['crack'],
  8: ['rush'],
  9: ['arrow', 'gate'],
  11: ['crack', 'dark'],
  12: ['portal', 'rush'],
  13: ['gate', 'gate'],
  14: ['arrow', 'arrow', 'crack'],
  15: ['gate'],
  16: ['portal', 'dark'],
  17: ['crack', 'rush'],
  18: ['arrow', 'portal'],
  19: ['gate', 'crack', 'dark'],
};

/** Every 10th level is a boss room. */
export const isBoss = (n: number) => n % 10 === 0;

/** Mixes the level number into a stable value 0..4095 (the same on every phone). */
const mixOf = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 4096;

export function twistsFor(n: number): Twist[] {
  if (n <= 2) return [];
  if (isBoss(n)) return n === 10 ? ['gate', 'arrow', 'portal'] : ['portal', 'gate', 'arrow', 'crack', 'rush'].slice(0, n < 100 ? 4 : 5) as Twist[];
  if (EARLY[n]) return EARLY[n];
  const m = mixOf(n);
  const a = TWISTS[m % TWISTS.length];
  const b = TWISTS[(m >> 4) % TWISTS.length];
  // one twist early on, often two later; the same twist twice means two of that tile
  return n < 60 || m % 3 === 0 ? [a] : [a, b];
}
