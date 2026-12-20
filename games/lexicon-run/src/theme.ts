/** Look of the game: a quiet library at night, ivory letter tiles, violet ink and gold. */

export const C = {
  bgTop: '#EFE6D3',
  bgBottom: '#FAF6EC',
  ink: '#2A2238',
  soft: '#6E6284',
  card: '#FFFFFF',
  accent: '#6C3FD1',
  accentDark: '#4E2A9E',
  gold: '#E8A33D',
  good: '#1F9D6B',
  bad: '#D64545',
  tile: '#FFF6E0',
  tileEdge: '#D9BE86',
  tileInk: '#3A2A12',
  rare: '#FFE3A3',
};

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

/**
 * Tile sets for the letter tiles. They open by playing words (lifetime words played), so they never cost
 * the stars you spend on perks. `rare` colours are for the gold letters J, K, Q, X and Z.
 */
export type TileSet = { name: string; words: number; top: string; bottom: string; edge: string; ink: string; value: string; rareTop: string; rareBottom: string };
export const TILE_SETS: TileSet[] = [
  { name: 'Ivory', words: 0, top: '#FFFBF0', bottom: '#F6E7C4', edge: '#C8A86A', ink: '#3A2A12', value: '#8A6A3A', rareTop: '#FFF0C2', rareBottom: '#FFD36E' },
  { name: 'Marble', words: 40, top: '#FFFFFF', bottom: '#E3E6EE', edge: '#9DA5B8', ink: '#2A2F3E', value: '#6B7286', rareTop: '#F4ECFF', rareBottom: '#D7C4FF' },
  { name: 'Jade', words: 120, top: '#D9FBEA', bottom: '#8EDDB8', edge: '#3E9C72', ink: '#0E3A26', value: '#2C6E50', rareTop: '#FFF3C4', rareBottom: '#FFCF5C' },
  { name: 'Ruby', words: 250, top: '#FFD9DE', bottom: '#F28A9A', edge: '#B23A4E', ink: '#4A0E18', value: '#8E2738', rareTop: '#FFF3C4', rareBottom: '#FFCF5C' },
  { name: 'Midnight', words: 450, top: '#4A4470', bottom: '#2A2448', edge: '#15112E', ink: '#F4EEFF', value: '#C7BCFF', rareTop: '#6E5A2A', rareBottom: '#3E3014' },
  { name: 'Gold leaf', words: 700, top: '#FFF0B8', bottom: '#E8B640', edge: '#9E7210', ink: '#3E2A00', value: '#7A5600', rareTop: '#FFFFFF', rareBottom: '#FFE9A8' },
];

/** Library rooms: the colours behind every screen. They open by climbing (best floor reached). All light. */
export type Library = { name: string; floor: number; top: string; bottom: string };
export const LIBRARIES: Library[] = [
  { name: 'Old library', floor: 0, top: C.bgTop, bottom: C.bgBottom },
  { name: 'Sunlit study', floor: 3, top: '#FFE7C2', bottom: '#FFF8EA' },
  { name: 'Moon tower', floor: 6, top: '#DCD8F5', bottom: '#F5F3FF' },
  { name: 'Garden archive', floor: 9, top: '#D6EEDC', bottom: '#F3FBF4' },
  { name: 'Royal reading room', floor: 12, top: '#F5D9DE', bottom: '#FFF5F6' },
];
