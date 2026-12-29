/** Look of Ruin Runner: deep jungle green with warm torch-gold and a turquoise glow. */
export const C = {
  bgTop: '#08262B',
  bgBottom: '#12504A',
  ink: '#F6FBF4',
  soft: '#B7DDD0',
  card: '#103B3D',
  cardLight: '#2A736A',
  accent: '#F08A1D',
  accentLight: '#FFB648',
  accentDark: '#A64E08',
  lime: '#5CF2D0',
  gold: '#FFCF4A',
  good: '#7CF28A',
  bad: '#FF5A5F',
};
export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };
export const CONFETTI = ['#F08A1D', '#5CF2D0', '#FFCF4A', '#FF5A5F', '#7CF28A', '#FFFFFF'];

/** Heroes, bought with coins found on the path. */
export type Hat = 'band' | 'explorer' | 'cap' | 'hood' | 'bun' | 'goggles' | 'horns' | 'mask' | 'crown' | 'antenna';
export type Hero = { name: string; cost: number; shirt: string; trim: string; pants: string; shoes: string; pack: string; hat: Hat; hatColor: string; hair: string };
export const HEROES: Hero[] = [
  { name: 'Scout', cost: 0, shirt: '#F08A1D', trim: '#FFE2A8', pants: '#2F4858', shoes: '#F4F1E8', pack: '#7A4A22', hat: 'band', hatColor: '#E5383B', hair: '#2B1B12' },
  { name: 'Digger', cost: 300, shirt: '#C9A66B', trim: '#6B4A22', pants: '#5B4A33', shoes: '#3A2A1A', pack: '#3F6B4A', hat: 'explorer', hatColor: '#A67C46', hair: '#4A2C17' },
  { name: 'Railhand', cost: 700, shirt: '#2E6FD8', trim: '#BFE0FF', pants: '#1D2F55', shoes: '#D8452F', pack: '#D8452F', hat: 'cap', hatColor: '#1D2F55', hair: '#1E1712' },
  { name: 'Shade', cost: 1300, shirt: '#3A2F5E', trim: '#9C7CF2', pants: '#1F1A33', shoes: '#9C7CF2', pack: '#241C40', hat: 'hood', hatColor: '#4B3C80', hair: '#1A1424' },
  { name: 'Dune', cost: 2000, shirt: '#E8C27A', trim: '#1FA3A0', pants: '#A5703A', shoes: '#5E3B1C', pack: '#1FA3A0', hat: 'bun', hatColor: '#1FA3A0', hair: '#3A2115' },
  { name: 'Pilot', cost: 3000, shirt: '#8A4B2A', trim: '#F3DDB0', pants: '#4C5A3A', shoes: '#2A2018', pack: '#C8B08A', hat: 'goggles', hatColor: '#5B3220', hair: '#6B3E1E' },
  { name: 'Northwind', cost: 4200, shirt: '#5C8FB8', trim: '#F4F8FF', pants: '#3A4C66', shoes: '#7A5638', pack: '#B9864E', hat: 'horns', hatColor: '#9AA7B5', hair: '#D9A04A' },
  { name: 'Tidecaller', cost: 5600, shirt: '#0FA39A', trim: '#B8FFF0', pants: '#0A4B63', shoes: '#FF8A5C', pack: '#0A4B63', hat: 'mask', hatColor: '#FF8A5C', hair: '#0C2A33' },
  { name: 'Unit Seven', cost: 7500, shirt: '#D9E2EC', trim: '#FF4FA3', pants: '#5E6E82', shoes: '#FF4FA3', pack: '#8FA2B8', hat: 'antenna', hatColor: '#D9E2EC', hair: '#B8C5D4' },
  { name: 'Sunking', cost: 10000, shirt: '#F2C230', trim: '#FFFFFF', pants: '#8C1C3A', shoes: '#F2C230', pack: '#C22E50', hat: 'crown', hatColor: '#FFD84A', hair: '#241408' },
];

/** What trails behind the hero, earned with stars. */
export const TRAILS: { name: string; stars: number; colors: string[] }[] = [
  { name: 'Dust', stars: 0, colors: ['#E9DCC0'] },
  { name: 'Sparks', stars: 20, colors: ['#FFE45C', '#FFB020'] },
  { name: 'Leaves', stars: 50, colors: ['#7BD65A', '#3FA34D', '#C6E86B'] },
  { name: 'Frost', stars: 100, colors: ['#FFFFFF', '#BFE9FF', '#7CC8FF'] },
  { name: 'Embers', stars: 200, colors: ['#FFD23F', '#FF8A2A', '#FF3D3D'] },
  { name: 'Rainbow', stars: 350, colors: ['#FF4F7B', '#FF8A2A', '#FFD23F', '#5CF2A6', '#4FA8FF', '#A06BFF'] },
];
/** Skin tones: all free. */
export const SKINS = ['#F6D2B5', '#E8B48C', '#C68A5E', '#94603C', '#5E3B24'];
export const UNLOCKS = TRAILS.slice(1).map((t) => ({ kind: 'Trail', name: t.name, stars: t.stars }));
