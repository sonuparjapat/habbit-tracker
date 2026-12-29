import type { Workout } from './engine/workouts';

/** Every place in the app. Screens get `go` to open one and `back` to close it. */
export type Place =
  | { name: 'tabs' }
  | { name: 'plans' }
  | { name: 'plan'; id: string }
  | { name: 'workout'; workout: Workout; day?: { id: string; day: number } }
  | { name: 'move'; id: string }
  | { name: 'maker' }
  | { name: 'breathe' }
  | { name: 'settings' }
  | { name: 'player'; workout: Workout; day?: { id: string; day: number }; coach?: boolean };
export type Tab = 'today' | 'train' | 'food' | 'progress';
export type Go = (p: Place) => void;
