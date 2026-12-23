/** Look of Leapline: a deep stadium-blue UI with a hot coral accent and a lime highlight. */

export const C = {
  bgTop: '#101A44',
  bgBottom: '#22357F',
  ink: '#F4F6FF',
  soft: '#B9C6F2',
  card: '#1A2A66',
  cardLight: '#2C4398',
  accent: '#FF5A3C',
  accentLight: '#FF8A5C',
  accentDark: '#C2361C',
  lime: '#B8F23F',
  gold: '#FFC83D',
  good: '#5CF2A6',
  bad: '#FF4F7B',
};

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };
export const CONFETTI = ['#FF5A3C', '#B8F23F', '#4FE3FF', '#FFC83D', '#FF4F7B', '#FFFFFF'];

/** Runner outfits, earned with stars. */
export type Outfit = { name: string; stars: number; shirt: string; stripe: string; shorts: string; shoes: string; band: string };
export const OUTFITS: Outfit[] = [
  { name: 'Sprinter', stars: 0, shirt: '#FF5A3C', stripe: '#FFFFFF', shorts: '#22305E', shoes: '#FFFFFF', band: '#FFD23F' },
  { name: 'Park jogger', stars: 15, shirt: '#3FB97A', stripe: '#D8FFE9', shorts: '#1F3B2C', shoes: '#F2F2F2', band: '#FFFFFF' },
  { name: 'Ocean blue', stars: 40, shirt: '#2E8CF0', stripe: '#BFE3FF', shorts: '#0E2A55', shoes: '#FFB020', band: '#FFFFFF' },
  { name: 'Sunset', stars: 80, shirt: '#FF8A2A', stripe: '#FF3D7F', shorts: '#40204A', shoes: '#FFD23F', band: '#FF3D7F' },
  { name: 'Stealth', stars: 140, shirt: '#2A2D3A', stripe: '#7CF2FF', shorts: '#15161D', shoes: '#7CF2FF', band: '#7CF2FF' },
  { name: 'Gold medal', stars: 220, shirt: '#F2C230', stripe: '#FFF3B0', shorts: '#7A5A00', shoes: '#FFFFFF', band: '#FFFFFF' },
  { name: 'Neon', stars: 330, shirt: '#B8F23F', stripe: '#FF3DF0', shorts: '#1A1030', shoes: '#FF3DF0', band: '#FF3DF0' },
  { name: 'Champion', stars: 480, shirt: '#EDEDF5', stripe: '#FF3B3B', shorts: '#1F4FD8', shoes: '#FF3B3B', band: '#FF3B3B' },
];

/** What trails behind the runner, earned with stars. */
export type TrailKind = 'dust' | 'spark' | 'leaf' | 'star' | 'flame' | 'rainbow';
export const TRAILS: { name: string; stars: number; kind: TrailKind; colors: string[] }[] = [
  { name: 'Dust', stars: 0, kind: 'dust', colors: ['#FFFFFF'] },
  { name: 'Sparks', stars: 25, kind: 'spark', colors: ['#FFE45C', '#FFB020'] },
  { name: 'Leaves', stars: 60, kind: 'leaf', colors: ['#7BD65A', '#3FA34D', '#C6E86B'] },
  { name: 'Stars', stars: 120, kind: 'star', colors: ['#FFFFFF', '#BFE3FF', '#FFE45C'] },
  { name: 'Flames', stars: 260, kind: 'flame', colors: ['#FFD23F', '#FF8A2A', '#FF3D3D'] },
  { name: 'Rainbow', stars: 420, kind: 'rainbow', colors: ['#FF4F7B', '#FF8A2A', '#FFD23F', '#5CF2A6', '#4FA8FF', '#A06BFF'] },
];

/** Skin tones: all free, chosen in the locker room. */
export const SKINS = ['#F6D2B5', '#E8B48C', '#C68A5E', '#94603C', '#5E3B24'];
export const HAIR = '#2B1B12';

/** Everything that opens with stars, in order, for the "next unlock" bar and the win card. */
export const UNLOCKS = [
  ...OUTFITS.slice(1).map((o) => ({ kind: 'Outfit', name: o.name, stars: o.stars })),
  ...TRAILS.slice(1).map((t) => ({ kind: 'Trail', name: t.name, stars: t.stars })),
].sort((a, b) => a.stars - b.stars);
