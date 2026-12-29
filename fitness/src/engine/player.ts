/**
 * The clock of a workout: get ready → exercise → rest → next exercise … → done.
 * Pure logic: `tick` moves the time and tells what happened, and the screen shows and says it.
 */
import { moveOf } from '../trainer/library.ts';
import { GET_READY, repSecs, stepSecs, type Step } from './workouts.ts';

export type Phase = 'ready' | 'work' | 'rest' | 'done';
export type Play = { i: number; phase: Phase; t: number; long: number; done: number; skipped: number; active: number };
export type Event = { k: 'go' | 'half' | 'next' | 'done' } | { k: 'rep' | 'count'; n: number };

export const begin = (): Play => ({ i: 0, phase: 'ready', t: 0, long: GET_READY, done: 0, skipped: 0, active: 0 });
/** Repetitions finished so far in this exercise. */
export const repsNow = (s: Step, t: number) => (s.reps ? Math.min(s.reps, Math.floor(t / repSecs(moveOf(s.id)) + 1e-6)) : 0);

function toWork(p: Play, steps: Step[], i: number): Play {
  return { ...p, i, phase: 'work', t: 0, long: stepSecs(steps[i]) };
}
/** Leaves the exercise that is running now. */
function leave(p: Play, steps: Step[], finished: boolean): Play {
  const q = { ...p, done: p.done + (finished ? 1 : 0), skipped: p.skipped + (finished ? 0 : 1) };
  if (p.i >= steps.length - 1) return { ...q, phase: 'done', t: 0, long: 0 };
  if (!steps[p.i].rest) return toWork(q, steps, p.i + 1);
  return { ...q, phase: 'rest', t: 0, long: steps[p.i].rest };
}
export function tick(p: Play, steps: Step[], dt: number): { play: Play; events: Event[] } {
  if (p.phase === 'done' || !(dt > 0)) return { play: p, events: [] };
  const events: Event[] = [], t = p.t + dt, left = Math.ceil(p.long - t - 1e-6), before = Math.ceil(p.long - p.t - 1e-6);
  const s = steps[p.i];
  if (p.phase === 'work') {
    const a = repsNow(s, p.t), b = repsNow(s, t);
    if (b > a) events.push({ k: 'rep', n: b });
    if (p.long >= 16 && p.t < p.long / 2 && t >= p.long / 2) events.push({ k: 'half' });
  }
  // the last three seconds are counted (repetitions already count themselves)
  if (left < before && left > 0 && left <= 3 && !(p.phase === 'work' && s.reps)) events.push({ k: 'count', n: left });
  const moved = { ...p, t, active: p.active + (p.phase === 'work' ? dt : 0) };
  if (t < p.long - 1e-6) return { play: moved, events };
  if (p.phase === 'work') {
    const next = leave(moved, steps, true);
    events.push({ k: next.phase === 'done' ? 'done' : next.phase === 'work' ? 'go' : 'next' });
    return { play: next, events };
  }
  events.push({ k: 'go' });
  return { play: toWork(moved, steps, p.phase === 'ready' ? p.i : p.i + 1), events };
}
/** The Next button: skip the exercise, or end the rest early. A repetition set that is more than half done counts. */
export function next(p: Play, steps: Step[]): Play {
  if (p.phase === 'work') return leave(p, steps, p.t >= p.long / 2);
  if (p.phase === 'rest') return toWork(p, steps, p.i + 1);
  if (p.phase === 'ready') return toWork(p, steps, p.i);
  return p;
}
/** The Back button: start this exercise again, or go to the one before if it only just began. */
export function back(p: Play, steps: Step[]): Play {
  if (p.phase === 'done') return p;
  const i = p.phase === 'work' && p.t < 3 ? Math.max(0, p.i - 1) : p.i;
  return toWork(p, steps, i);
}
export const addTime = (p: Play, secs = 10): Play => (p.phase === 'rest' || p.phase === 'ready' ? { ...p, long: Math.min(180, p.long + secs) } : p);
/** The exercise to show: while resting it is already the next one. */
export const shown = (p: Play, steps: Step[]) => steps[Math.min(steps.length - 1, p.phase === 'rest' ? p.i + 1 : p.i)];
/** 0 to 1 over the whole workout. */
export const progress = (p: Play, steps: Step[]) => (p.phase === 'done' ? 1 : (p.i + (p.phase === 'work' ? Math.min(1, p.t / p.long) : p.phase === 'rest' ? 1 : 0)) / steps.length);
