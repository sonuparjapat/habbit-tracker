/**
 * Night twists: what makes each night different. Plain data, no graphics, so tests can read it.
 * Nights 2-12 each bring one new idea (with a NEW card the first time), later nights mix them.
 */
export type Twist = 'power' | 'gold' | 'stampede' | 'meteor' | 'dark' | 'giant' | 'ice' | 'ring' | 'rush' | 'flip' | 'twins' | 'tiny';

export const TWISTS: Record<Twist, { name: string; icon: string; text: string }> = {
  power: { name: 'Power orbs', icon: '⭐', text: 'Big orbs appear in the night. Grab one! A star makes you unstoppable, ice freezes everyone, a nova clears the screen.' },
  gold: { name: 'Gold imp', icon: '💰', text: 'A golden imp runs away from you. Catch it with your weapons before it escapes: +10 coins!' },
  stampede: { name: 'Stampede', icon: '🐂', text: 'A whole wall of enemies charges across the screen. Red arrows show the side. Find the gap!' },
  meteor: { name: 'Meteors', icon: '☄️', text: 'Fire falls from the sky. Get out of the red circles, and trick your enemies into them!' },
  dark: { name: 'Lights out', icon: '🌑', text: 'Only your own glow lights the night. Watch for eyes in the dark!' },
  giant: { name: 'Giant hero', icon: '🦖', text: 'Tonight you are HUGE. You hit much harder, but you are easy to bump into.' },
  ice: { name: 'Ice floor', icon: '❄️', text: 'The ground is frozen and you slide. Turn early!' },
  ring: { name: 'Ring of light', icon: '⭕', text: 'Stay inside the ring of light: it makes you stronger. But it moves and shrinks, and the dark outside burns!' },
  rush: { name: 'Rush night', icon: '⚡', text: 'Half as long, but twice as crowded. Hold on!' },
  flip: { name: 'Mirror spell', icon: '🔄', text: 'Every few seconds a spell turns your controls around: left is right and up is down. Then it wears off again.' },
  twins: { name: 'Twin bosses', icon: '👑', text: 'Two bosses at once! You win when both are gone.' },
  tiny: { name: 'Tiny hero', icon: '🐜', text: 'You are tiny and very fast, but you have less health. Slip through the crowd!' },
};

const EARLY: Record<number, Twist[]> = {
  2: ['power'], 3: ['gold'], 4: ['stampede'], 5: ['meteor'], 6: ['dark'], 7: ['giant'], 8: ['ice'], 9: ['ring'], 10: ['rush'], 11: ['flip'], 12: ['twins', 'meteor'],
  13: ['tiny'], 14: ['dark', 'gold'], 15: ['giant', 'stampede'], 16: ['ice', 'meteor'], 17: ['ring', 'gold'], 18: ['rush', 'power'], 19: ['dark', 'stampede'], 20: ['tiny', 'meteor'],
};
const LATER: Twist[][] = [
  ['stampede', 'gold'], ['dark', 'meteor'], ['giant', 'rush'], ['ice', 'gold'], ['ring', 'meteor'], ['flip'], ['tiny', 'stampede'], ['meteor', 'stampede'], ['dark', 'ice'], ['giant', 'meteor'], ['ring', 'power'],
];
const HARD: Twist[] = ['stampede', 'dark', 'meteor', 'ice'];

/** The twists of night n. The last night of every world (every 12th) always has twin bosses. */
export function twistsOf(n: number): Twist[] {
  if (n <= 1) return [];
  if (EARLY[n]) return EARLY[n];
  const world = Math.floor((n - 1) / 12);
  if (n % 12 === 0) return ['twins', HARD[world % HARD.length]];
  // 11 ordinary nights per world and 11 mixes: every mix once per world, in a different order each time
  return LATER[(((n - 1) % 12) * (1 + (world % 5)) + world * 3) % LATER.length];
}
/** The daily run: two twists picked by the date's seed. */
export const dailyTwists = (seed: number): Twist[] => LATER[seed % LATER.length];
/** Endless: a new event every 45 seconds. */
export const ENDLESS_EVERY = 45;
const ENDLESS: Twist[][] = [['gold'], ['stampede'], ['meteor'], ['dark'], ['giant'], ['ice'], ['gold', 'stampede'], ['meteor', 'dark']];
export const endlessTwists = (seed: number, t: number): Twist[] => {
  const i = Math.floor(t / ENDLESS_EVERY);
  return i === 0 ? [] : ENDLESS[(i - 1 + (seed % 7) * (i > 8 ? 1 : 0)) % ENDLESS.length];
};

/** Four bosses take turns, each with its own attack. */
export const BOSSES = [
  { name: 'The Ringer', hint: 'Slip between its rings of fire', color: '#FF2E63' },
  { name: 'The Charger', hint: 'It flashes, then charges: step aside!', color: '#FF8A3D' },
  { name: 'The Hive Queen', hint: 'She keeps calling her little ones', color: '#C94BFF' },
  { name: 'The Spinner', hint: 'Walk around it, with its spiral', color: '#3D9BFF' },
];
export const bossOf = (n: number) => (n - 1) % BOSSES.length;
