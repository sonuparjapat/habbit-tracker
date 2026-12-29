/**
 * The coached first run (level 1). At each lesson the game stops just before the obstacle, shows
 * which way to swipe, and waits until the player does it. The last two obstacles are on their own.
 * Plain TypeScript, so the tests can play the coach through.
 */
import type { Level, Move } from './engine/run.ts';
import type { ControlMode } from './store';

const DO: Record<ControlMode, Record<Move, string>> = {
  swipe: { L: 'Swipe LEFT', R: 'Swipe RIGHT', U: 'Swipe UP', D: 'Swipe DOWN' },
  tap: { L: 'Tap the LEFT side', R: 'Tap the RIGHT side', U: 'Tap the TOP middle', D: 'Tap the BOTTOM middle' },
  buttons: { L: 'Press ◀', R: 'Press ▶', U: 'Press ▲', D: 'Press ▼' },
};
const WHY = ['to dodge the stone!', 'to come back to the middle!', 'to jump over the log!', 'to slide under the beam!'];
export type Lesson = { step: number; wait: boolean; text: (m: ControlMode) => string };
export const lessonsFor = (lv: Level): Lesson[] =>
  lv.script.map((s, i) => (i < 4 ? { step: i, wait: true, text: (m) => `${DO[m][s.m]} ${WHY[i]}` } : { step: i, wait: false, text: () => (i === 4 ? 'Now on your own: find the open lane!' : 'One more: jump!') }));
export const LAST_TEXT = 'You’ve got it! Run to the golden gate.';
export const ARROW: Record<Move, string> = { L: '◀', R: '▶', U: '▲', D: '▼' };
