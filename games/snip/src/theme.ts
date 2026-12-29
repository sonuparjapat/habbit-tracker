/** Look of Snip: a cosy craft evening. Deep plum, coral buttons, and bright paper that pops. */
export const C = {
  bgTop: '#24163F',
  bgBottom: '#4B2A6E',
  ink: '#FFF8F0',
  soft: '#D9C8EE',
  card: '#38235C',
  cardLight: '#6B4A99',
  accent: '#F2496B',
  accentLight: '#FF7E8E',
  accentDark: '#B0244A',
  lime: '#7CF0CE',
  gold: '#FFCF4A',
  good: '#6EE79A',
  bad: '#FF6B6B',
};
export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };
export const CONFETTI = ['#F2496B', '#7CF0CE', '#FFCF4A', '#8FB8FF', '#FF9DE0', '#FFFFFF'];

/** Papers, earned with stars. `mark` is the print on the front. */
export type Mark = 'none' | 'dots' | 'stripes' | 'checks' | 'stars' | 'waves' | 'hearts' | 'leaves' | 'rings' | 'sky';
export type Paper = { name: string; stars: number; front: string; back: string; print: string; mark: Mark };
export const PAPERS: Paper[] = [
  { name: 'Lemon', stars: 0, front: '#FFD85C', back: '#FFF3C9', print: '#F2B92E', mark: 'none' },
  { name: 'Mint dots', stars: 12, front: '#7FE3C0', back: '#E9FFF6', print: '#FFFFFF', mark: 'dots' },
  { name: 'Candy cane', stars: 30, front: '#FF8FA3', back: '#FFF0F2', print: '#FFFFFF', mark: 'stripes' },
  { name: 'Picnic', stars: 55, front: '#FFFFFF', back: '#FFE3E3', print: '#F0616D', mark: 'checks' },
  { name: 'Starlight', stars: 90, front: '#6C7BFF', back: '#E4E7FF', print: '#FFE27A', mark: 'stars' },
  { name: 'Ocean', stars: 135, front: '#4FB8F0', back: '#E3F6FF', print: '#FFFFFF', mark: 'waves' },
  { name: 'Sweetheart', stars: 190, front: '#FFC2DD', back: '#FFF4F9', print: '#E8437F', mark: 'hearts' },
  { name: 'Forest', stars: 260, front: '#9BD66B', back: '#F3FFE6', print: '#3E8E4C', mark: 'leaves' },
  { name: 'Golden', stars: 350, front: '#F5C242', back: '#FFF7D6', print: '#B97A0A', mark: 'rings' },
  { name: 'Galaxy', stars: 480, front: '#6B45C9', back: '#E9DDFF', print: '#FFFFFF', mark: 'sky' },
];
export const UNLOCKS = PAPERS.slice(1).map((t) => ({ kind: 'Paper', name: t.name, stars: t.stars }));
export const ANIMALS = ['Crane', 'Fox', 'Whale', 'Butterfly', 'Frog', 'Dragon'];
