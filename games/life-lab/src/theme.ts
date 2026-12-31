/** Look of Life Lab: a glowing night laboratory. Deep teal, lime buttons, and jelly cells that shine. */
export const C = {
  bgTop: '#062B33',
  bgBottom: '#0E5560',
  ink: '#F4FFFB',
  soft: '#B9DEDD',
  card: '#0C3E48',
  cardLight: '#1F6F78',
  accent: '#58C322',
  accentLight: '#A6EE5B',
  accentDark: '#2F8412',
  lime: '#8DF5C8',
  gold: '#FFD04A',
  good: '#8BF08A',
  bad: '#FF7A6B',
};
export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };
export const CONFETTI = ['#7BDD3C', '#8DF5C8', '#FFD04A', '#6FC8FF', '#FF9DE0', '#FFFFFF'];

/** Families of cells, earned with stars. */
export type Skin = { name: string; stars: number; body: string; core: string };
export const SKINS: Skin[] = [
  { name: 'Lime', stars: 0, body: '#7BD93B', core: '#D9FF9A' },
  { name: 'Lagoon', stars: 15, body: '#2FC7D6', core: '#C4FBFF' },
  { name: 'Peach', stars: 40, body: '#FF9E5E', core: '#FFE3BF' },
  { name: 'Grape', stars: 80, body: '#A56BF0', core: '#EBD6FF' },
  { name: 'Honey', stars: 140, body: '#F5BE2E', core: '#FFF3B0' },
  { name: 'Bubblegum', stars: 220, body: '#FF7DBB', core: '#FFE0F0' },
  { name: 'Pearl', stars: 330, body: '#C9D6E8', core: '#FFFFFF' },
  { name: 'Midnight', stars: 480, body: '#4B63D8', core: '#A9F0FF' },
];
export const UNLOCKS = SKINS.slice(1).map((s) => ({ kind: 'Cells', name: s.name, stars: s.stars }));

/** Eight labs. `gel` is the jelly in the dish, `bench` the table under it, `glow` the lamp. */
export type Lab = { name: string; icon: string; gel: [string, string]; bench: [string, string, string]; glow: string };
export const LABS: Lab[] = [
  { name: 'Night Lab', icon: '🔬', gel: ['#1C6A70', '#0D4149'], bench: ['#0F4650', '#0A313A', '#051D24'], glow: '#7DF3E0' },
  { name: 'Greenhouse', icon: '🌿', gel: ['#2E6B3E', '#174528'], bench: ['#33603A', '#1F4227', '#102617'], glow: '#E9FFA0' },
  { name: 'Deep Sea', icon: '🌊', gel: ['#1F5C9A', '#10355F'], bench: ['#174A7C', '#0E2F55', '#061A33'], glow: '#8AD8FF' },
  { name: 'Lava Cave', icon: '🌋', gel: ['#74392F', '#46201C'], bench: ['#5C2B24', '#3A1917', '#1F0C0D'], glow: '#FFB36B' },
  { name: 'Ice Station', icon: '❄️', gel: ['#4C7F9C', '#2A5470'], bench: ['#5E8FA9', '#345F79', '#183646'], glow: '#F0FCFF' },
  { name: 'Candy Lab', icon: '🍬', gel: ['#8A3F78', '#57244E'], bench: ['#7D3A6E', '#512449', '#2B1028'], glow: '#FFC4EC' },
  { name: 'Desert Dome', icon: '🌵', gel: ['#80602E', '#513A19'], bench: ['#7A5A30', '#4E371C', '#291B0C'], glow: '#FFE7A6' },
  { name: 'Moon Base', icon: '🌙', gel: ['#47477F', '#29294F'], bench: ['#3B3B66', '#232343', '#0F0F22'], glow: '#D5D8FF' },
];
export const labOf = (world: number) => LABS[((world % LABS.length) + LABS.length) % LABS.length];
/** The six virus bosses. */
export const VIRUSES = ['Spikerella', 'Baron Itch', 'Crimson Fuzz', 'Sir Sneeze', 'Madame Rash', 'The Blot'];
