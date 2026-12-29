import type { Twist } from './engine/run';

/** The card shown the first time a level brings something new, and the badge on the level map. */
export const NEWS: Record<Twist | 'boss', { icon: string; title: string; text: string }> = {
  gaps: { icon: '🕳️', title: 'Broken floor', text: 'The path has holes now. Jump right before the edge!' },
  turns: { icon: '↪️', title: 'Corners', text: 'The path bends! When the arrows flash, swipe that way. Miss it and you hit the wall.' },
  wagons: { icon: '🚃', title: 'Wagons', text: 'Run up a ramp and along the roof for a row of coins. No ramp? Go around.' },
  magnet: { icon: '🧲', title: 'Coin magnet', text: 'Grab it and every coin on all three lanes flies to you.' },
  rollers: { icon: '🌑', title: 'Rolling boulders', text: 'They roll towards you, so they arrive sooner than you think. Change lane early!' },
  beast: { icon: '👹', title: 'Something is chasing you', text: 'Stumble once and it is right behind you. Stumble again while it is close and it costs TWO hearts!' },
  wings: { icon: '🕊️', title: 'Wings', text: 'Fly over everything for a few seconds. Swipe to follow the ribbon of coins.' },
  dark: { icon: '🌘', title: 'Lights out', text: 'You only see what your torch lights up. Stay ready!' },
  boss: { icon: '🗿', title: 'BOSS: the Stone Giant', text: 'He throws boulders: leave the red circles! Grab every blue orb to throw it back at him.' },
  sliders: { icon: '↔️', title: 'Sliding blocks', text: 'The striped block glides to another lane. Its arrow shows where it goes: take the lane it leaves.' },
  pads: { icon: '🚀', title: 'Launch pads', text: 'Run onto the pad and fly over a huge hole.' },
  cursed: { icon: '💜', title: 'The purple curse', text: 'While everything glows purple, LEFT and RIGHT are swapped!' },
  hops: { icon: '🚂', title: 'Train hopping', text: 'A whole train! Jump from roof to roof without falling between the wagons.' },
  shield: { icon: '🛡️', title: 'Shield', text: 'It takes the next hit for you, so you keep your heart.' },
  crumble: { icon: '⚠️', title: 'Crumbling floor', text: 'Red, cracked floor falls away as you come near. Get to the solid lane!' },
  rush: { icon: '⚡', title: 'Rush', text: 'Everything is much faster on this path. Look far ahead!' },
};
