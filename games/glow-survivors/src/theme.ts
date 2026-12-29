/** Look of Glow Survivors: a dark night full of neon. */

export const C = {
  bgTop: '#0B0A1F',
  bgBottom: '#171340',
  ink: '#F1EFFF',
  soft: '#A9A4D8',
  card: '#1F1B4A',
  cardLight: '#2E2968',
  accent: '#00C2A8',
  accentDark: '#007F70',
  hero: '#4FE3FF',
  gold: '#FFC83D',
  good: '#5CF2A6',
  bad: '#FF4F7B',
  grid: '#1C1850',
};

/** Colours of the enemies (each kind also has its own SHAPE, so colour is never the only clue). */
export const ENEMY = {
  drifter: '#FF4F7B',
  dasher: '#FF9B3D',
  tank: '#B04FFF',
  splitter: '#FFE14F',
  mini: '#FFE14F',
  shooter: '#4F8BFF',
  imp: '#FFC83D',
  runner: '#FF6A3D',
  boss: '#FF2E63',
};

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };
export const CONFETTI = ['#4FE3FF', '#00C2A8', '#FF4F7B', '#FFC83D', '#B04FFF', '#FFFFFF'];

/**
 * The worlds: every 12 nights the sky changes colour. `neb` = nebula clouds, `rock` = ground crystals,
 * `glow` = the world's own colour (the hero can wear it once the world is cleared).
 */
export const WORLDS = [
  { name: 'Violet Rift', neb: ['#2A1A6E', '#0E4A5A', '#4A1A5A'], rock: ['#5A4AB0', '#3A3480'], glow: '#4FE3FF' },
  { name: 'Ember Wastes', neb: ['#5A1A0E', '#6E2A0E', '#3A0E1A'], rock: ['#B05A2A', '#803A20'], glow: '#FF8A3D' },
  { name: 'Frost Nebula', neb: ['#0E3A6E', '#1A5A7A', '#2A2A6E'], rock: ['#4AA0D0', '#2A6A9A'], glow: '#BDF4FF' },
  { name: 'Toxic Bloom', neb: ['#1A5A2A', '#3A5A0E', '#0E4A3A'], rock: ['#5AB04A', '#3A8030'], glow: '#9CFF5A' },
  { name: 'Golden Dunes', neb: ['#5A4A0E', '#6E3A0E', '#4A2A1A'], rock: ['#C0A040', '#806A20'], glow: '#FFC83D' },
  { name: 'Crimson Moon', neb: ['#5A0E2A', '#4A0E4A', '#6E1A1A'], rock: ['#B03A5A', '#802040'], glow: '#FF4F7B' },
  { name: 'Deep Ocean', neb: ['#0E2A5A', '#0E4A6E', '#1A1A5A'], rock: ['#3A6AB0', '#203A80'], glow: '#4F8BFF' },
  { name: 'Starfall Void', neb: ['#1A1A3A', '#2A2A4A', '#3A1A4A'], rock: ['#8A8AB0', '#5A5A80'], glow: '#E9B8FF' },
];
export const worldTheme = (worldIndex: number) => WORLDS[((worldIndex % WORLDS.length) + WORLDS.length) % WORLDS.length];
