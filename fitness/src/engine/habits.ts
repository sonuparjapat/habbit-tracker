/** Small daily habits, and the numbers that show real change. Pure logic. */
import { shift } from './progress.ts';

export type Habit = { id: string; name: string; icon: string };
/** Some habits tick themselves when the app sees them: a workout, 8 glasses of water, a breathing session. */
export const HABITS: (Habit & { why: string; auto?: boolean })[] = [
  { id: 'move', name: 'Move', icon: 'run', why: 'Ticks itself after a workout', auto: true },
  { id: 'water', name: '8 glasses of water', icon: 'cup-water', why: 'Ticks itself at 8 glasses', auto: true },
  { id: 'plants', name: '5 handfuls of plants', icon: 'carrot', why: 'Vegetables and fruit' },
  { id: 'sleep', name: 'Sleep 7 hours', icon: 'sleep', why: 'Your body repairs itself at night' },
  { id: 'walk', name: 'Walk 30 minutes', icon: 'walk', why: 'All your walks of the day count' },
  { id: 'breathe', name: 'Breathe calmly', icon: 'weather-windy', why: 'Ticks itself after a breathing session', auto: true },
  { id: 'sugar', name: 'No sugary drinks', icon: 'bottle-soda-outline', why: 'Water, tea or milk instead' },
  { id: 'screen', name: 'No phone in bed', icon: 'cellphone-off', why: 'Easier sleep' },
];
export type Ticks = Record<string, string[]>; // day → ids of the habits done
export const isDone = (t: Ticks, day: string, id: string) => !!t[day]?.includes(id);
/** Days in a row. Today never breaks it before it is over. */
export function habitStreak(t: Ticks, id: string, today: string): number {
  let day = isDone(t, today, id) ? today : shift(today, -1), n = 0;
  while (isDone(t, day, id) && n < 3000) {
    n++;
    day = shift(day, -1);
  }
  return n;
}
/** How often it was done in the last `days` days, 0 to 100. A habit that is new counts only from its first day. */
export function habitRate(t: Ticks, id: string, today: string, days = 30): number {
  let n = 0, since = 0;
  for (let i = 0; i < days; i++)
    if (isDone(t, shift(today, -i), id)) {
      n++;
      since = i + 1;
    }
  return since ? Math.round((n / Math.max(7, since)) * 100) : 0;
}
/** Keeps the last 400 days only. */
export function trim(t: Ticks, today: string): Ticks {
  const from = shift(today, -400);
  return Object.fromEntries(Object.entries(t).filter(([d]) => d >= from));
}

export type Units = 'metric' | 'imperial';
export type Test = 'pushups' | 'squats' | 'plank';
export type Measure = 'weight' | 'waist' | Test;
export const MEASURES: { id: Measure; name: string; how: string; icon: string; step: number; start: number; max: number; test?: boolean }[] = [
  { id: 'pushups', name: 'Push-ups', how: 'As many good ones as you can. On your knees is fine: do it the same way next time.', icon: 'arm-flex', step: 1, start: 10, max: 300, test: true },
  { id: 'squats', name: 'Squats in a minute', how: 'Start the clock and count your squats.', icon: 'human-handsdown', step: 1, start: 20, max: 200, test: true },
  { id: 'plank', name: 'Plank', how: 'Start the clock and stop when your hips drop.', icon: 'timer-outline', step: 5, start: 30, max: 1800, test: true },
  { id: 'weight', name: 'Body weight', how: 'In the morning, before breakfast. Only if you want to.', icon: 'scale-bathroom', step: 0.5, start: 70, max: 700 },
  { id: 'waist', name: 'Waist', how: 'Around your belly button, breathing out.', icon: 'tape-measure', step: 0.5, start: 85, max: 300 },
];
export const unitOf = (id: Measure, u: Units) => (id === 'weight' ? (u === 'metric' ? 'kg' : 'lb') : id === 'waist' ? (u === 'metric' ? 'cm' : 'in') : id === 'plank' ? 'sec' : '');
export type Point = { day: string; v: number };
export type Body = Partial<Record<Measure, Point[]>>;
/** Writes a number down. Only one a day is kept. */
export const note = (b: Body, id: Measure, day: string, v: number): Body => ({ ...b, [id]: [...(b[id] ?? []).filter((p) => p.day !== day), { day, v }].sort((x, y) => (x.day < y.day ? -1 : 1)).slice(-200) });
/** First number, newest number and the change between them. */
export function change(list: Point[] | undefined): { first: Point; last: Point; by: number } | null {
  if (!list?.length) return null;
  const first = list[0], last = list[list.length - 1];
  return { first, last, by: Math.round((last.v - first.v) * 10) / 10 };
}
/** A new test is due four weeks after the last one. */
export function testDue(b: Body, today: string): boolean {
  const days = MEASURES.filter((x) => x.test).flatMap((x) => (b[x.id] ?? []).map((p) => p.day)).sort();
  return !days.length || days[days.length - 1] <= shift(today, -28);
}
