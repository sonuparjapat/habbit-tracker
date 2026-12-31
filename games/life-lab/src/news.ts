import type { Twist } from './engine/levels';

/** The card shown the first time a level brings something new, and the badge on the level map. */
export const NEWS: Record<Twist | 'boss', { icon: string; title: string; text: string }> = {
  two: { icon: '🌱', title: 'Two seeds', text: 'A new cell is born where exactly THREE cells meet. You have two seeds: make a trio!' },
  days: { icon: '🌙', title: 'Two days', text: 'Now the dish grows for two days. You see tomorrow. Can you imagine the day after?' },
  rock: { icon: '⛰️', title: 'Rocks', text: 'Nothing can live on a rock. Use them to stop cells from growing.' },
  acid: { icon: '🧪', title: 'Acid', text: 'On the last day no cell may sit in the acid. Grow around it!' },
  scalpel: { icon: '✂️', title: 'The scalpel', text: 'Cells in a dashed ring can be cut out. Sometimes less is more.' },
  gem: { icon: '💎', title: 'Crystals', text: 'Collect them on the way: a cell must touch each crystal on any day.' },
  sugar: { icon: '🍬', title: 'Sugar', text: 'Sweet! On sugar a new cell needs only TWO neighbours instead of three.' },
  three: { icon: '🌿', title: 'Three days', text: 'Three seeds and three days. The microscope lets you look one day further.' },
  boss: { icon: '🦠', title: 'BOSS: the virus', text: 'It lives forever if you leave it alone. Plant beside it so that it chokes. No red cell may be left!' },
  ice: { icon: '🧊', title: 'Ice', text: 'Nothing grows on ice until a living cell has warmed it for one day.' },
  wrap: { icon: '🌀', title: 'No edges', text: 'What leaves on the right comes back on the left. Top and bottom are joined too!' },
  virus: { icon: '🔴', title: 'Virus on the loose', text: 'Red cells infect: a new cell takes the colour of most of its parents. Fill the nests AND clear every red cell.' },
  picture: { icon: '🖼️', title: 'Exact picture', text: 'Every nest full, and not one cell anywhere else.' },
  blitz: { icon: '⏱️', title: 'Against the clock', text: 'The lamp is going out! Find the answer before the time is over.' },
  big: { icon: '🔭', title: 'Bigger dish', text: 'More room, more life. Keep an eye on the whole colony.' },
  blind: { icon: '😴', title: 'Sleeping cells', text: 'The cells are asleep, so no face tells you about tomorrow. You know the rules!' },
};
