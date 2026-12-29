/**
 * "My plan": a week made for one person's goal, days, time and equipment. Everything in it can be changed by hand.
 *
 * The rules come from published guidelines for healthy adults:
 *  - WHO: at least 150 active minutes a week, and all major muscles on 2 or more days.
 *  - ACSM (2026): every major muscle at least twice a week, 2 to 3 sets of an exercise, about 10 sets a week for growth.
 *  - ACSM: stretches of 10 to 30 seconds, about a minute for each muscle, on 2 or more days.
 * tests/myplan.test.mjs checks every possible plan against them. No plan can promise a result; it can only be a good one.
 */
import type { Muscle, Section } from '../trainer/moves.ts';
import { moveOf } from '../trainer/library.ts';
import { shift, weekday, type Log } from './progress.ts';
import { build, CARDIO, canDo, minutesOf, mostReps, read, repSecs, workoutSecs, type Level, type Step, type Tools, type Workout } from './workouts.ts';

export type Goal = 'lean' | 'muscle' | 'fit' | 'flex';
export const GOALS: { id: Goal; name: string; sub: string; icon: string; food: string }[] = [
  { id: 'lean', name: 'Lose weight', sub: 'Strength to keep your muscles, cardio to use energy', icon: 'fire', food: 'Food decides most of this goal. Fill half of your plate with vegetables, choose water, and keep the protein.' },
  { id: 'muscle', name: 'Build muscle', sub: 'More sets, more weight, step by step', icon: 'arm-flex', food: 'Eat a palm of protein at every meal, and sleep well: muscles grow while you rest.' },
  { id: 'fit', name: 'Get fit', sub: 'Stronger, faster, more energy', icon: 'heart-pulse', food: 'Eat enough whole grains on training days. They are your fuel.' },
  { id: 'flex', name: 'Move freely', sub: 'Yoga, stretching and a little strength', icon: 'yoga', food: 'Drink enough water, and eat your last big meal two hours before yoga.' },
];
export type Kind = 'strength' | 'cardio' | 'soft';
/** One exercise in the plan: `n` is repetitions, or seconds for an exercise that is held. */
export type Item = { id: string; sets: number; n: number };
export type PlanDay = { name: string; kind: Kind; items: Item[] };
/** `days` goes from 0 (Monday) to 6 (Sunday). A day that is missing is a rest day. `extra` moves the amounts up or down, from “How did it feel?”. */
export type MyPlan = { goal: Goal; start: string; minutes: number; tools: Tools; variant: number; days: Partial<Record<number, PlanDay>>; extra?: number };
export const WEEKS = 12;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MAJOR: Muscle[] = ['legs', 'glutes', 'core', 'chest', 'back', 'shoulders', 'arms'];

/** For each kind of movement the exercises that do it best, for every kind of equipment. */
const DOES: Record<string, string> = {
  squat: 'backsquat goblet thruster squat sumo squatreach squatkick wallsit',
  hinge: 'deadlift rdl thrust sumodl swing slbridge slrdl bridge',
  lunge: 'bulgarian dblunge lungecurl stepup lunge curtsy sidelunge lungetwist',
  push: 'bench dbbench fly pushup kneepushup wallpush',
  press: 'ohp press cleanpress lateral front pikepushup shouldertap armcircles',
  row: 'barrow cablerow row renegade bagrow snowangel',
  pull: 'pullup pulldown invrow facepull reversefly pullover snowangel superman',
  arm: 'chinup hammer triceps curl skull pushdown barcurl kickback dips kneepushup wallpush',
  core: 'kneeraise woodchop farmer plank bicycle legraise sideplank crunch birddog bear hollow forearmplank',
  calf: 'calf',
  cardio: 'burpee squatjump skater highknees climber jack buttkick punches kneetoelbow plankjack march',
  many: 'cleanpress thruster renegade inchworm lungetwist squatkick shouldertap squatreach plankjack',
  flow: 'sunsal dog warrior2 warrior1 triangle sideangle goddess chair cobra catcow lowlunge tree garland bridgepose locust',
  open: 'hamstring pigeon hipflexor figure4 quad chestopen crossarm sidebend torsotwist seatedfold butterfly happybaby kneechest greatest calfstretch',
  calm: 'child legsup rest',
};
/** What is trained on each kind of day, the most important first, and what is added when there is more time. */
const DAYS: Record<string, { name: string; kind: Kind; list: string; more: string }> = {
  full: { name: 'Full body', kind: 'strength', list: 'squat push row hinge press core lunge pull arm', more: 'push many core' },
  upper: { name: 'Upper body', kind: 'strength', list: 'push row press pull push arm core arm', more: 'row press arm core' },
  lower: { name: 'Lower body', kind: 'strength', list: 'squat hinge lunge core hinge calf core', more: 'squat lunge core hinge' },
  cardio: { name: 'Cardio and core', kind: 'cardio', list: 'cardio core cardio many cardio core cardio', more: 'cardio many core' },
  yoga: { name: 'Yoga and stretch', kind: 'soft', list: 'flow flow open flow open flow open open flow calm', more: 'flow open flow open flow open flow open flow open' },
};
const WEEK: Record<Goal, string[]> = {
  muscle: ['full full', 'full full full', 'upper lower upper lower', 'upper lower full upper lower', 'upper lower upper lower upper lower'],
  lean: ['full full', 'full cardio full', 'full cardio full cardio', 'full cardio full cardio full', 'full cardio full cardio full yoga'],
  fit: ['full full', 'full cardio full', 'full cardio full yoga', 'full cardio full yoga cardio', 'full cardio full yoga full cardio'],
  flex: ['yoga yoga', 'yoga full yoga', 'yoga full yoga full', 'yoga full yoga full yoga', 'yoga full yoga yoga full yoga'],
};
/** Good training days for a number of days a week, with rest in between. */
export const SPREAD: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };

const RANK: Record<Tools, number> = { none: 0, dumbbells: 1, gym: 2 };
const needs = (id: string): number => (canDo(moveOf(id), 'none') ? 0 : canDo(moveOf(id), 'dumbbells') ? 1 : 2);
/** The exercises of one kind that this person can do, the best ones first. */
function choices(kind: string, tools: Tools, level: Level): string[] {
  const list = DOES[kind].split(' ').filter((id) => canDo(moveOf(id), tools) && moveOf(id).level <= level);
  const ok = list.length ? list : DOES[kind].split(' ').filter((id) => canDo(moveOf(id), tools)).slice(-1);
  // use the equipment that is there; without it, the exercise closest to the person's level
  const worth = (id: string) => (RANK[tools] ? needs(id) * 4 : 0) + moveOf(id).level;
  return kind === 'flow' || kind === 'open' || kind === 'calm' ? ok : [...ok].sort((a, b) => worth(b) - worth(a));
}
/** Sensible repetitions or seconds for the goal. */
export function amount(id: string, goal: Goal, level: Level, kind: Kind = 'strength'): number {
  const m = moveOf(id), soft = m.section === 'yoga' || m.section === 'stretch';
  if (m.hold) return soft ? (id === 'rest' || id === 'legsup' ? 60 : 30) : [20, 30, 40][level - 1];
  if (id === 'sunsal') return 3;
  if (soft) return 8;
  // cardio: about half a minute without a stop
  if (byClock(id)) return 20 + level * 5;
  if (kind === 'cardio') return Math.max(6, Math.round((22 + level * 6) / repSecs(m) / 2) * 2);
  const base = goal === 'muscle' ? 10 : goal === 'lean' ? 12 : 10, hard = m.level === 3 ? -3 : m.level === 2 ? -1 : 0;
  const n = Math.min(mostReps(m), Math.max(4, base + hard + (level - 1) + (repSecs(m) < 1.1 ? 8 : 0)));
  return m.sides ? Math.round(n / 2) * 2 : n;
}
/** Held exercises and fast cardio are done by the clock, everything else is counted. */
export const byClock = (id: string) => !!moveOf(id).hold || (CARDIO.includes(id) && repSecs(moveOf(id)) < 1.1);
const restOf = (goal: Goal, kind: Kind, level: Level) => (kind === 'soft' ? 5 : kind === 'cardio' ? 18 - level * 2 : goal === 'muscle' ? 60 : goal === 'lean' ? 25 : 35);
const sectionOf = (d: PlanDay): Section => (d.kind === 'soft' ? 'yoga' : d.items.some((x) => moveOf(x.id).section === 'gym') ? 'gym' : 'home');

/** The steps of one day. Losing weight and cardio go round in circles, building muscle does all sets of one exercise first. */
function stepsOf(d: PlanDay, goal: Goal, level: Level): Step[] {
  const rest = restOf(goal, d.kind, level), rounds = Math.max(1, ...d.items.map((x) => x.sets));
  const one = (x: Item) => build([{ id: x.id, n: x.n, secs: byClock(x.id) }], rest);
  const main = goal === 'muscle' && d.kind === 'strength' ? d.items.flatMap((x) => Array.from({ length: x.sets }, () => one(x)).flat()) : Array.from({ length: rounds }, (_, r) => d.items.filter((x) => x.sets > r).flatMap(one)).flat();
  if (d.kind === 'soft') return main;
  return [...build(read('march:30s armcircles:20s torsotwist:20s'), 5), ...main, ...build(read(d.kind === 'cardio' ? 'fold:25s hamstring:20s' : 'quad:20s chestopen:20s child:30s'), 5)];
}
const asWorkout = (d: PlanDay, goal: Goal, level: Level, id = 'mine'): Workout => ({ id, name: d.name, sub: '', section: sectionOf(d), level, steps: stepsOf(d, goal, level) });
export const dayMinutes = (d: PlanDay, goal: Goal, level: Level) => (d.items.length ? minutesOf(asWorkout(d, goal, level)) : 0);

/** Fills one training day: first every important movement, then more sets, until the time is used. */
function makeDay(kind: string, nth: number, p: Pick<MyPlan, 'goal' | 'minutes' | 'tools' | 'variant'>, level: Level): PlanDay {
  const T = DAYS[kind], used = new Set<string>(), day: PlanDay = { name: T.name, kind: T.kind, items: [] };
  const fits = () => workoutSecs(asWorkout(day, p.goal, level)) <= p.minutes * 60 + 45;
  const soft = T.kind === 'soft', seen: Record<string, number> = {};
  const add = (slot: string) => {
    const list = choices(slot, p.tools, level), turn = nth * (soft ? 3 : 1) + p.variant + (seen[slot] = (seen[slot] ?? -1) + 1) * (soft ? 2 : 1);
    const id = Array.from({ length: list.length }, (_, i) => list[(turn + i) % list.length]).find((x) => !used.has(x));
    if (!id) return true;
    used.add(id);
    const item = { id, sets: soft ? 1 : 2, n: amount(id, p.goal, level, T.kind) };
    day.items.push(item);
    // the first six movements cover the whole body, so they always stay
    if (!fits() && day.items.length > 6) {
      day.items.pop();
      return soft;
    }
    return true;
  };
  const moreSets = (most: number) => {
    for (let sets = 1; sets < most; sets++)
      for (const x of day.items) {
        if (x.sets !== sets || x.id === 'rest') continue;
        x.sets++;
        if (!fits()) x.sets--;
      }
  };
  // the important movements, then sets, then more exercises, then one last set
  T.list.split(' ').every(add);
  moreSets(soft ? 2 : 3);
  T.more.split(' ').every(add);
  moreSets(soft ? 3 : T.kind === 'cardio' ? 5 : 4);
  // a short day: fewer sets rather than fewer body parts
  for (const x of [...day.items].reverse()) if (!fits() && x.sets > 1) x.sets--;
  if (soft) day.items.sort((a, b) => Number(DOES.calm.includes(a.id)) - Number(DOES.calm.includes(b.id)));
  return day;
}
export function makePlan(goal: Goal, days: number[], minutes: number, tools: Tools, level: Level, start: string, variant = 0): MyPlan {
  const list = [...days].sort((a, b) => a - b).slice(0, 6), kinds = WEEK[goal][Math.max(0, list.length - 2)].split(' ');
  const plan: MyPlan = { goal, start, minutes, tools, variant, days: {} }, count: Record<string, number> = {};
  list.forEach((d, i) => {
    const kind = kinds[i % kinds.length];
    count[kind] = (count[kind] ?? -1) + 1;
    plan.days[d] = makeDay(kind, count[kind], plan, level);
  });
  return plan;
}

/** Which week of the plan it is (1, 2, 3 …). */
export function weekOf(plan: MyPlan, today: string): number {
  let monday = shift(today, -weekday(today)), n = 1;
  const first = shift(plan.start, -weekday(plan.start));
  while (monday > first && n < 500) {
    monday = shift(monday, -7);
    n++;
  }
  return n;
}
/** Every fourth week is lighter, so the body can catch up. */
export const isEasyWeek = (week: number) => week % 4 === 0;
/** This week's amounts: a little more every week, and each block of four weeks starts above the one before. */
export function thisWeek(x: Item, week: number, extra = 0): Item {
  const m = moveOf(x.id), w = Math.min(WEEKS, week) - 1, block = Math.floor(w / 4), at = w % 4;
  if (m.section === 'yoga' || m.section === 'stretch') return { ...x, n: m.hold ? Math.min(60, Math.max(x.n, x.n + block * 5)) : x.n };
  const up = (at === 3 ? block : block + at) + extra, sets = at === 3 ? Math.max(1, x.sets - 1) : x.sets;
  if (byClock(x.id)) return { ...x, sets, n: Math.max(10, Math.min(Math.max(90, x.n), x.n + up * 5)) };
  return { ...x, sets, n: Math.max(Math.min(4, x.n), Math.min(Math.max(x.n, mostReps(m)), x.n + up * (m.sides ? 2 : 1))) };
}
/** The workout for one day of my plan, in a certain week. */
export function myWorkout(plan: MyPlan, d: number, week: number, level: Level): Workout | null {
  const day = plan.days[d];
  if (!day?.items.length) return null;
  const w = asWorkout({ ...day, items: day.items.map((x) => thisWeek(x, week, plan.extra)) }, plan.goal, level, `mine-${d}`);
  return { ...w, sub: isEasyWeek(week) ? `Week ${week}: lighter on purpose, so you recover` : week === 1 ? 'Week 1: learn the moves' : `Week ${week}: a little more than last week` };
}

/** What is planned and done in the week of `today`. A missed day can still be done later in the same week. */
export function weekState(plan: MyPlan, log: Log[], today: string) {
  const now = weekday(today), first = shift(today, -now), done = new Set<number>();
  for (const l of log) if (l.day >= first && l.day <= today && /^mine-\d$/.test(l.id)) done.add(Number(l.id.slice(5)));
  const planned = Object.keys(plan.days).map(Number).filter((d) => plan.days[d]?.items.length).sort((a, b) => a - b);
  const missed = planned.filter((d) => d < now && !done.has(d) && shift(first, d) >= plan.start);
  const due = planned.includes(now) && !done.has(now) ? now : missed.length ? missed[0] : null;
  return { planned, done, missed, due, next: planned.find((d) => d > now && !done.has(d)) ?? null };
}

/** Looks at a plan like a coach: how many days and sets does each muscle get? */
export function checkPlan(plan: MyPlan): { m: Muscle; days: number; sets: number }[] {
  return MAJOR.map((m) => {
    let days = 0, sets = 0;
    for (const d of Object.values(plan.days)) {
      const here = (d?.items ?? []).filter((x) => moveOf(x.id).muscles.includes(m) && moveOf(x.id).section !== 'stretch');
      if (here.length) days++;
      sets += here.reduce((a, x) => a + x.sets, 0);
    }
    return { m, days, sets };
  });
}
/** Turns a ready workout into plan exercises, so it can be put into my plan. */
export function itemsOf(w: Workout, goal: Goal, level: Level): Item[] {
  const out: Item[] = [];
  for (const s of w.steps) {
    if (s.other) continue;
    const have = out.find((x) => x.id === s.id);
    if (have) have.sets++;
    else out.push({ id: s.id, sets: 1, n: (byClock(s.id) ? s.secs : s.reps) ?? amount(s.id, goal, level) });
  }
  return out;
}
