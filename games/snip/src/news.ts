import type { Twist } from './engine/levels';

/** The card shown the first time a level brings something new, and the badge on the level map. */
export const NEWS: Record<Twist | 'boss', { icon: string; title: string; text: string }> = {
  pick: { icon: '🖼️', title: 'Which one?', text: 'Four opened papers, only one is right. Unfold it in your head and pick!' },
  double: { icon: '📄', title: 'Two folds', text: 'Fold, fold, punch! One punch can make four holes now.' },
  many: { icon: '✌️', title: 'Two punches', text: 'The paper gets punched twice. Think about each hole on its own.' },
  place: { icon: '✂️', title: 'YOU hold the punch', text: 'Now it is the other way round: punch the folded paper so that it opens into the pattern you see.' },
  strip: { icon: '📏', title: 'Strips', text: 'Not every fold is in the middle. Where there is only one layer, there is only one hole!' },
  shapes: { icon: '🔷', title: 'Shape punches', text: 'Diamonds, clovers, squares. Watch which shape goes where.' },
  corner: { icon: '📐', title: 'Corner folds', text: 'The paper folds along a slanted line, so left becomes up.' },
  turn: { icon: '🔄', title: 'The paper turns', text: 'It is folded, then turned around. Remember which way was up!' },
  boss: { icon: '🐉', title: 'BOSS: living origami', text: 'Five papers against a burning fuse. Every right answer hits the origami beast!' },
  arrow: { icon: '💘', title: 'Shapes that flip', text: 'Hearts, arrows and drops point somewhere. Folded paper flips them over!' },
  memory: { icon: '🧠', title: 'Remember it', text: 'You see the folding once, then the steps are hidden. Keep them in your head.' },
  between: { icon: '🕳️', title: 'Punch, fold, punch', text: 'The first punch comes before the last fold, so it goes through fewer layers.' },
  detective: { icon: '🔎', title: 'Paper detective', text: 'You see the opened paper. Which folding made it?' },
  blitz: { icon: '🔥', title: 'Against the fuse', text: 'Five papers, each with a burning fuse. Answer before it runs out!' },
  big: { icon: '🗞️', title: 'Bigger paper', text: 'Six by six squares. Look closely where the punch lands.' },
  triple: { icon: '🤯', title: 'Three folds', text: 'One punch, up to eight holes. You can do this!' },
};
