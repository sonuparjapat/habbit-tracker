/**
 * The coached first maze (level 1): tips that wait until the player has really done each thing.
 * Plain logic, so tests can check it (tests/coach.test.mjs).
 */
import type { ControlMode } from './store';

export type Tip = 'move' | 'follow' | 'cup';
export const TIPS: Tip[] = ['move', 'follow', 'cup'];

export function tipText(tip: Tip, controls: ControlMode) {
  if (tip === 'move')
    return controls === 'tilt'
      ? 'Tilt your phone gently and the marble rolls downhill. Try it now!'
      : controls === 'joystick'
        ? 'Put your thumb anywhere on the board and drag: the marble rolls that way. Try it now!'
        : 'Hold an arrow button to tip the board that way. Try it now!';
  if (tip === 'follow') return 'Follow the glowing trail. Go gently: the marble keeps rolling after you let go.';
  return 'Nearly there! Roll into the glowing cup to finish.';
}

export type CoachProgress = { moved: number; routeAt: number; routeLen: number; won: boolean };

/** Is this tip done? `moved` = how far the marble has rolled in total. */
export function coachDone(tip: Tip, p: CoachProgress) {
  if (tip === 'move') return p.moved >= 1.2;
  if (tip === 'follow') return p.routeAt >= Math.floor(p.routeLen * 0.6);
  return p.won;
}
