/**
 * The coached first run (level 1). At each lesson the game stops just before the obstacle,
 * the right control glows, and it waits until the player does the move themselves.
 * The move then happens at exactly the right moment, so the first jump always works.
 * Plain TypeScript, so the tests can play the coach through.
 */
import { DT, type Level } from './engine/run.ts';
import type { ControlMode } from './store';

export type Need = 'jump' | 'slide';
export type Lesson = {
  mark: number; // which planned press on the training track
  wait: boolean; // stop and wait for the player at that press
  need: Need | null;
  second?: boolean; // the second press of a double jump
  text: (m: ControlMode) => string;
};

const JUMP: Record<ControlMode, string> = { split: 'Tap the right side of the screen', buttons: 'Tap the JUMP button', swipe: 'Tap (or swipe up)' };
const SLIDE: Record<ControlMode, string> = { split: 'Tap the left side of the screen', buttons: 'Tap the SLIDE button', swipe: 'Swipe down' };
const HOLD: Record<ControlMode, string> = { split: 'Press and HOLD the right side', buttons: 'Press and HOLD the JUMP button', swipe: 'Press and HOLD the screen' };

export const LESSONS: Lesson[] = [
  { mark: 0, wait: true, need: 'jump', text: (m) => `${JUMP[m]} to jump the hurdle!` },
  { mark: 1, wait: false, need: null, text: () => 'Nice! Now on your own: jump this one.' },
  { mark: 2, wait: true, need: 'slide', text: (m) => `A low bar! ${SLIDE[m]} to slide under it.` },
  { mark: 3, wait: true, need: 'jump', text: (m) => `Tall crates. ${HOLD[m]} for a higher jump.` },
  { mark: 4, wait: false, need: null, text: () => 'A gap! Jump over it.' },
  { mark: 5, wait: true, need: 'jump', text: (m) => `A wide gap. ${JUMP[m].replace('Tap', 'Jump: tap')}…` },
  { mark: 5, wait: true, need: 'jump', second: true, text: () => '…and tap AGAIN in the air for a double jump!' },
];
export const LAST_TEXT = 'You’ve got it! Run to the finish line. Coins and no hits earn three stars.';

/** Where the runner stops for a lesson (the x of its press), or null if it does not stop. */
export function waitX(lv: Level, l: Lesson) {
  if (!l.wait) return null;
  const m = lv.marks[l.mark];
  if (!m) return null;
  // the second press of the double jump comes 15 steps after the first (see ACTS.double)
  return l.second ? m.x + 15 * lv.v * DT : m.x;
}

/** A lesson without a stop moves on once the runner is this far past its press. */
export const passX = (lv: Level, l: Lesson) => (lv.marks[l.mark]?.x ?? 0) + 4;
