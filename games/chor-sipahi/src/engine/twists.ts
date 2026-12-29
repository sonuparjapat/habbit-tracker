/**
 * Special rounds and boss tables. Plain data and small pure functions, so the bots, the tests and the screen
 * all follow the same rules. A round has at most one twist; the player sees them coming on the round dots.
 */
export type Twist = 'double' | 'parrot' | 'heist' | 'mask' | 'twoface' | 'upside' | 'swap' | 'dark';
export const TWISTS: Record<Twist, { name: string; icon: string; text: string }> = {
  double: { name: 'Double round', icon: '✨', text: 'Every point in this round counts twice!' },
  parrot: { name: 'Tattletale parrot', icon: '🦜', text: 'A parrot shouts who the Chor is. It is right 3 times out of 4. Do you trust it?' },
  heist: { name: 'Big heist', icon: '💰', text: 'If the Chor gets away, he robs 300 from the Raja too!' },
  mask: { name: 'Masked guest', icon: '🎭', text: 'One suspect hides behind a mask. Judge the other face!' },
  twoface: { name: 'Two faces', icon: '👥', text: 'Each suspect shows TWO faces. Twice the clues, twice the bluff.' },
  upside: { name: 'Upside-down day', icon: '🙃', text: 'The Sipahi gets 1000 and the Raja only 500!' },
  swap: { name: 'Naughty wind', icon: '🌪️', text: 'The wind mixes the chits after you peek. Your role changes!' },
  dark: { name: 'Lights out', icon: '🕯️', text: 'The candle goes out. You see the faces for a moment only: remember them!' },
};
export const TWIST_KEYS = Object.keys(TWISTS) as Twist[];
/** Twists that change what the Mantri can see: best met first when YOU are the Mantri. */
export const CLUE: Twist[] = ['parrot', 'mask', 'twoface', 'dark'];

/** One new idea on every early table. */
export const EARLY: Record<number, Twist[]> = {
  2: ['double'], 3: ['parrot'], 4: ['heist'], 5: ['mask'], 6: ['twoface'], 7: ['upside'], 8: ['swap'], 9: ['dark'],
  11: ['parrot', 'double'], 12: ['mask', 'heist'], 13: ['twoface', 'upside'], 14: ['swap', 'dark'], 15: ['parrot', 'heist', 'double'],
};

export type Boss = { name: string; avatar: string; line: string; twists: Twist[]; blank: boolean };
/** Every tenth table one of them sits at the table, with a head start. Finish above the boss to clear it. */
export const BOSSES: Boss[] = [
  { name: 'Mask Queen', avatar: '👸', line: 'Her party is a masked ball.', twists: ['mask', 'double'], blank: false },
  { name: 'Stone Face', avatar: '🗿', line: 'Never nervous, never smug. No tell at all!', twists: ['twoface', 'heist'], blank: true },
  { name: 'Candle Thief', avatar: '🦇', line: 'Loves the dark. Remember the faces!', twists: ['dark', 'swap'], blank: false },
  { name: 'Parrot Baron', avatar: '🧛', line: 'His parrot is on his side... or is it?', twists: ['parrot', 'upside'], blank: false },
];
export const HEAD_START = 500;
export const isBoss = (level: number) => level >= 10 && level % 10 === 0;
export const bossOf = (level: number): Boss | null => (isBoss(level) ? BOSSES[(level / 10 - 1) % BOSSES.length] : null);

/** The kinds of special rounds a table uses (cheap: the level map asks for hundreds). Level 0 is the daily table. */
export function tableTwists(level: number, seed: number): Twist[] {
  if (level === 1) return [];
  if (EARLY[level]) return EARLY[level];
  const boss = bossOf(level);
  if (boss) return boss.twists;
  const n = 2 + (level >= 40 || level === 0 ? 1 : 0);
  const out: Twist[] = [];
  for (let i = 0; out.length < n; i++) {
    const k = TWIST_KEYS[((Math.imul(seed + i * 101, 0x9e3779b1) >>> 0) >>> 7) % TWIST_KEYS.length];
    if (!out.includes(k)) out.push(k);
  }
  return out;
}

/** Which round gets which twist. `mantri` = the rounds where the player is the Mantri. */
export function placeTwists(level: number, rounds: number, kinds: Twist[], mantri: number[], rnd: () => number): (Twist | null)[] {
  const out: (Twist | null)[] = Array(rounds).fill(null);
  if (!kinds.length) return out;
  if (level === 2) {
    out[rounds - 1] = 'double'; // the lesson ends with a big round
    return out;
  }
  const want = Math.min(rounds - 1, Math.max(2, kinds.length) + Math.floor(Math.max(0, level) / 60));
  for (let i = 0; i < want; i++) {
    const kind = kinds[i % kinds.length];
    const free = out.map((x, r) => (x === null && r > 0 ? r : -1)).filter((r) => r > 0); // the first round is always a plain one
    const mine = free.filter((r) => mantri.includes(r));
    const from = kind === 'double' && out[rounds - 1] === null ? [rounds - 1] : CLUE.includes(kind) && mine.length ? mine : free;
    out[from[Math.floor(rnd() * from.length)]] = kind;
  }
  return out;
}
