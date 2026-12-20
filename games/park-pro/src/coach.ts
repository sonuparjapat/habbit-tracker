/**
 * The coached first level: tips that wait until the player has really done each thing.
 * Plain logic, so tests can check it (tests/coach.test.mjs).
 */
import type { ControlMode } from './store';

export type Tip = 'drive' | 'follow' | 'park';
export const TIPS: Tip[] = ['drive', 'follow', 'park'];

export function tipText(tip: Tip, controls: ControlMode) {
  if (tip === 'drive')
    return controls === 'joystick'
      ? 'Put your thumb on the lot and push up: the car drives the way you point. Try it now!'
      : controls === 'tilt'
        ? 'Press the accelerator pedal (bottom right) to drive. Tilt the phone left or right to steer. Try it now!'
        : controls === 'buttons'
          ? 'Press the accelerator pedal (bottom right) and steer with the arrows on the left, both at once. Try it now!'
          : 'Press the accelerator pedal (bottom right) and turn the wheel with your other thumb, both at once. Try it now!';
  if (tip === 'follow') return 'Follow the glowing trail to the blue bay. Let go to slow down; the brake pedal stops you, then reverses.';
  return 'Stop inside the bay, nice and straight, and wait a moment. The ring fills up when you are parked.';
}

export type CoachProgress = { moved: number; routeAt: number; parked: boolean };

/** Is this tip done? `moved` = metres driven in total, `routeAt` = how far along the trail (0..1). */
export function coachDone(tip: Tip, p: CoachProgress) {
  if (tip === 'drive') return p.moved >= 1.5;
  if (tip === 'follow') return p.routeAt >= 0.6;
  return p.parked;
}
