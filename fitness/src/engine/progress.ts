/** Streaks, weeks, points and badges. Pure logic on the list of finished workouts. */
import type { Muscle, Section } from '../trainer/moves.ts';

/** One finished workout. */
export type Log = { day: string; id: string; name: string; section: Section; mins: number; moves: number; muscles: Muscle[]; full: boolean };

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The day some days before or after. Noon is used, so clock changes never skip a day. */
export function shift(day: string, by: number) {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + by, 12));
}
/** Monday = 0 … Sunday = 6 */
export const weekday = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return (new Date(y, m - 1, d, 12).getDay() + 6) % 7;
};
/**
 * The streak: days in a row with a workout. One missed day in seven is forgiven (a rest day keeps you going),
 * and today never breaks it before it is over. With a plan (`train` = its weekdays), planned rest days never break it.
 */
export function streakOf(days: Set<string>, today: string, train?: number[]): { now: number; rest: boolean } {
  let day = days.has(today) ? today : shift(today, -1), now = 0, since = 7, rest = false;
  const free = (d: string) => !!train?.length && !days.has(d) && !train.includes(weekday(d));
  for (;;) {
    while (free(day)) day = shift(day, -1);
    if (days.has(day)) {
      now++;
      since++;
    } else if (since >= 6 && now + (day === shift(today, -1) ? 1 : 0) > 0 && days.has(shift(day, -1))) {
      since = 0;
      if (day === shift(today, -1)) rest = true;
    } else break;
    day = shift(day, -1);
  }
  return { now, rest };
}
export function bestStreak(days: Set<string>, train?: number[]): number {
  let best = 0;
  for (const d of days) best = Math.max(best, streakOf(days, d, train).now);
  return best;
}
/** Minutes for each day of this week, Monday first. */
export function week(log: Log[], today: string): number[] {
  const first = shift(today, -weekday(today));
  return Array.from({ length: 7 }, (_, i) => log.filter((l) => l.day === shift(first, i)).reduce((a, l) => a + l.mins, 0));
}
/** Muscles trained in the last seven days, most first. */
export function muscleWeek(log: Log[], today: string): { m: Muscle; n: number }[] {
  const from = shift(today, -6), count = new Map<Muscle, number>();
  for (const l of log) if (l.day >= from && l.day <= today) for (const m of l.muscles) count.set(m, (count.get(m) ?? 0) + 1);
  return [...count].map(([m, n]) => ({ m, n })).sort((a, b) => b.n - a.n);
}
export const pointsOf = (l: Log) => l.mins * 10 + l.moves * 2 + (l.full ? 20 : 0);
/** Points → level. Every level needs a bit more than the one before. */
export function rank(points: number) {
  let level = 1, need = 150, left = points;
  while (left >= need) {
    left -= need;
    level++;
    need = 150 + (level - 1) * 60;
  }
  return { level, have: left, need, title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))] };
}
const TITLES = ['Mover', 'Steady', 'Strong', 'Fearless', 'Unstoppable', 'Titan', 'Legend'];

export type Badge = { id: string; name: string; what: string; icon: string; goal: number; have: number };
export function badges(log: Log[], today: string, extra: { water: number; meals: number; breaths: number; plans: number; train?: number[]; habits?: number; tests?: number }): Badge[] {
  const days = new Set(log.map((l) => l.day)), best = bestStreak(days, extra.train), mins = log.reduce((a, l) => a + l.mins, 0);
  const of = (s: Section) => log.filter((l) => l.section === s).length;
  const kinds = new Set(log.map((l) => l.section)).size, muscles = muscleWeek(log, today).length;
  const list: [string, string, string, string, number, number][] = [
    ['first', 'First step', 'Finish a workout', '★', 1, log.length],
    ['ten', 'Ten strong', 'Finish 10 workouts', '10', 10, log.length],
    ['fifty', 'Half a hundred', 'Finish 50 workouts', '50', 50, log.length],
    ['hundred', 'The hundred', 'Finish 100 workouts', '100', 100, log.length],
    ['s3', 'Spark', '3 days in a row', '3', 3, best],
    ['s7', 'On fire', '7 days in a row', '7', 7, best],
    ['s30', 'Unbreakable', '30 days in a row', '30', 30, best],
    ['hour', 'One hour', 'Move for 60 minutes in total', '1h', 60, mins],
    ['tenhours', 'Ten hours', 'Move for 600 minutes in total', '10h', 600, mins],
    ['iron', 'Iron friend', 'Finish 10 gym workouts', '▲', 10, of('gym')],
    ['mat', 'Mat master', 'Finish 10 yoga workouts', '◆', 10, of('yoga')],
    ['bendy', 'Bendy', 'Finish 10 stretch workouts', '●', 10, of('stretch')],
    ['mix', 'All-rounder', 'Try home, gym, yoga and stretch', '✦', 4, kinds],
    ['whole', 'Whole body', 'Train all 7 muscle groups in a week', '✚', 7, muscles],
    ['plan', 'Thirty for thirty', 'Finish a 30-day plan', '♛', 1, extra.plans],
    ['habit', 'New habit', 'Keep one habit 21 days in a row', '21', 21, extra.habits ?? 0],
    ['proof', 'Proof', 'Do the fitness test twice', '✓', 2, extra.tests ?? 0],
    ['three', 'Three months', 'Train 36 times', '36', 36, log.length],
    ['calm', 'Deep breath', 'Finish 10 breathing sessions', '○', 10, extra.breaths],
    ['water', 'Well watered', 'Drink 8 glasses on 7 days', '♦', 7, extra.water],
    ['plate', 'Good plate', 'Tick 30 balanced meals', '♥', 30, extra.meals],
  ];
  return list.map(([id, name, what, icon, goal, have]) => ({ id, name, what, icon, goal, have: Math.min(goal, have) }));
}
