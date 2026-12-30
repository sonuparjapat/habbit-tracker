/**
 * The coached first night. The coach shows one tip at a time and moves on when the player
 * has actually done it (moved, defeated shapes, picked up gems, levelled up). Plain TypeScript,
 * so tests can play the real game through it.
 */
export type ControlMode = 'joystick' | 'buttons' | 'tilt';
export type CoachKey = 'move' | 'fire' | 'gems' | 'level' | 'boss';

/** What the player did since the tip appeared. */
export type Seen = { t: number; moved: number; kills: number; gems: number; levelup: boolean };
export const fresh = (): Seen => ({ t: 0, moved: 0, kills: 0, gems: 0, levelup: false });

const MOVE: Record<ControlMode, string> = {
  joystick: 'Touch anywhere and drag your thumb to move your glowing hero, like the hand shows.',
  buttons: 'Hold an arrow on the pad to move your glowing hero. Between two arrows goes diagonally.',
  tilt: 'Tilt your phone to move your glowing hero.',
};

export const COACH: { key: CoachKey; text: (m: ControlMode) => string }[] = [
  { key: 'move', text: (m) => MOVE[m] },
  { key: 'fire', text: () => 'Your weapons fire all by themselves! Stay close enough to hit the monsters, but don’t let them touch you.' },
  { key: 'gems', text: () => 'Defeated monsters drop green gems. Walk over them to fill the bar at the very top.' },
  { key: 'level', text: () => 'When that bar is full you level up and pick 1 of 3 upgrades. Keep collecting!' },
  { key: 'boss', text: () => 'Survive until the boss arrives (the timer shows when), then defeat it to clear the night. Good luck!' },
];

/** Is the current tip done? Each has a time limit, so nobody can get stuck on a tip. */
export function coachDone(key: CoachKey, s: Seen) {
  switch (key) {
    case 'move':
      return s.moved >= 1.2; // seconds of moving
    case 'fire':
      return s.kills >= 3 || s.t > 15;
    case 'gems':
      return s.gems >= 3 || s.t > 15;
    case 'level':
      return s.levelup || s.t > 25;
    case 'boss':
      return s.t > 6;
  }
}

/** Count what happened in one game step. */
export function coachTrack(s: Seen, move: { mx: number; my: number }, dt: number, events: readonly string[]) {
  s.t += dt;
  if (Math.abs(move.mx) + Math.abs(move.my) > 0.1) s.moved += dt;
  for (const ev of events) {
    if (ev === 'kill') s.kills++;
    if (ev === 'gem') s.gems++;
    if (ev === 'levelup') s.levelup = true;
  }
}
