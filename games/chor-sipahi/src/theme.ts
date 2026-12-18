/** Look of Chor Sipahi: a warm festive mela: saffron paper, maroon ink, gold crown, playing-chit colours. */

export const C = {
  bgTop: '#FFE3B8',
  bgBottom: '#FFF7EA',
  ink: '#3A1810',
  soft: '#6E4A3C',
  card: '#FFFFFF',
  accent: '#B8321E',
  accentDark: '#7F1F10',
  gold: '#F2A900',
  paper: '#FFF3D6',
  paperDark: '#E8C98E',
  good: '#0B7A4B',
  bad: '#C2262E',
};

/** The four chits: colour, symbol and name. */
export const ROLE_LOOK = [
  { name: 'Raja', icon: '👑', bg: '#F2A900', fg: '#3A1810', line: 'The king. Safe and proud.' },
  { name: 'Mantri', icon: '📜', bg: '#6B3FA0', fg: '#FFFFFF', line: 'The minister. Find the Chor!' },
  { name: 'Sipahi', icon: '💂', bg: '#1F6FD1', fg: '#FFFFFF', line: 'The guard. Honest and loyal.' },
  { name: 'Chor', icon: '🕶️', bg: '#2B2430', fg: '#FFFFFF', line: 'The thief. Stay unnoticed!' },
] as const;

export const CONFETTI = ['#F2A900', '#B8321E', '#0B7A4B', '#6B3FA0', '#1F6FD1', '#EC4A74', '#FF8A3D', '#3CC2EE'];

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };
