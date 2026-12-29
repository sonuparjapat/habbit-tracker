/** Workouts, 30-day plans and the workout maker. Pure logic: no screens and no phone code in here. */
import { flip, type Move, type Muscle, type Section } from '../trainer/moves.ts';
import { MOVES, moveOf } from '../trainer/library.ts';

export type Tools = 'none' | 'dumbbells' | 'gym';
export type Level = 1 | 2 | 3;
/** One exercise in a workout: either some repetitions or some seconds. `other` = done on the other side. */
export type Step = { id: string; reps?: number; secs?: number; rest: number; other?: boolean };
export type Workout = { id: string; name: string; sub: string; section: Section; level: Level; steps: Step[]; tag?: 'challenge' | 'recovery' };

export const LEVELS = ['Beginner', 'Regular', 'Strong'];
export const TOOLS: { id: Tools; name: string; sub: string }[] = [
  { id: 'none', name: 'No equipment', sub: 'Just you and a mat' },
  { id: 'dumbbells', name: 'Dumbbells', sub: 'A pair at home' },
  { id: 'gym', name: 'Full gym', sub: 'Barbell, bench and dumbbells' },
];

/** How long one repetition takes (the trainer sets the pace). */
export const repSecs = (m: Move) => m.keys.reduce((a, k) => a + k.s, 0) / (m.sides ? 2 : 1);
/** What an exercise needs. */
export function toolsOf(m: Move): Tools {
  if (m.section !== 'gym') return 'none';
  return m.gear?.hold === 'barbell' || m.gear?.bench || m.gear?.bar || m.gear?.cable ? 'gym' : 'dumbbells';
}
const RANK: Record<Tools, number> = { none: 0, dumbbells: 1, gym: 2 };
export const canDo = (m: Move, tools: Tools) => RANK[toolsOf(m)] <= RANK[tools];

const same = (a: Move['keys'][0]['p'], b: Move['keys'][0]['p']) => {
  const far = (x: number[], y: number[]) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  return Math.abs(a.twist - b.twist) + Math.abs(a.tilt - b.tilt) + Math.abs(a.turn - b.turn) < 4 && far(a.hand.l, b.hand.l) + far(a.hand.r, b.hand.r) + far(a.foot.l, b.foot.l) + far(a.foot.r, b.foot.r) < 0.12;
};
const oneSided = new Map<string, boolean>();
/** True when an exercise works only one side, so it must be done again on the other side. */
export function isOneSided(m: Move): boolean {
  let v = oneSided.get(m.id);
  if (v === undefined) {
    v = !m.sides && m.id !== 'easyseat' && m.keys.some((k) => !m.keys.some((o) => same(flip(k.p), o.p)));
    oneSided.set(m.id, v);
  }
  return v;
}

export const stepSecs = (s: Step) => s.secs ?? (s.reps ?? 1) * repSecs(moveOf(s.id));
export const GET_READY = 10; // seconds before the first exercise
export const SWITCH = 5; // seconds to change sides
export const workoutSecs = (w: Workout) => GET_READY + w.steps.reduce((a, s, i) => a + stepSecs(s) + (i < w.steps.length - 1 ? s.rest : 0), 0);
export const minutesOf = (w: Workout) => Math.max(1, Math.round(workoutSecs(w) / 60));
export const musclesOf = (w: Workout): Muscle[] => [...new Set(w.steps.flatMap((s) => moveOf(s.id).muscles))];
/** "12 times", "30 sec" */
export const amountOf = (s: Step) => (s.secs ? `${s.secs} sec` : `${s.reps} reps`);

/** Turns a list of exercises into steps; one-sided ones are added twice, and paired ones get an even count. */
export function build(items: { id: string; n: number; secs?: boolean }[], rest: number, rounds = 1): Step[] {
  const out: Step[] = [];
  for (let r = 0; r < rounds; r++)
    for (const it of items) {
      const m = moveOf(it.id), timed = it.secs || m.hold;
      const amount = timed ? { secs: Math.round(it.n) } : { reps: Math.max(2, m.sides ? Math.round(it.n / 2) * 2 : Math.round(it.n)) };
      if (isOneSided(m)) out.push({ id: it.id, ...amount, rest: SWITCH }, { id: it.id, ...amount, rest, other: true });
      else out.push({ id: it.id, ...amount, rest });
    }
  return out;
}
/** Short way to write a workout: "squat:12 plank:30s" */
export const read = (text: string) => text.trim().split(/\s+/).map((x) => {
  const [id, n] = x.split(':');
  return { id, n: parseInt(n, 10), secs: n.endsWith('s') };
});
const w = (id: string, name: string, sub: string, section: Section, level: Level, list: string, rest: number, rounds = 1, warm = '', cool = ''): Workout => ({
  id, name, sub, section, level,
  steps: [...(warm ? build(read(warm), 5) : []), ...build(read(list), rest, rounds), ...(cool ? build(read(cool), 5) : [])],
});
export const WARM = 'march:30s armcircles:20s torsotwist:20s';
export const COOL = 'quad:20s crossarm:20s fold:30s';
const FLOOR_COOL = 'kneechest:20s cobra:20s child:30s';

export const WORKOUTS: Workout[] = [
  w('wake', 'Wake-up five', 'Shake off the sleep', 'home', 1, 'march:30s armcircles:20s squat:8 torsotwist:20s jack:12 kneetoelbow:10', 8),
  w('starter', 'Full body starter', 'The perfect first workout', 'home', 1, 'squat:10 kneepushup:8 bridge:12 birddog:8 plank:20s', 20, 2, WARM, FLOOR_COOL),
  w('nojump', 'Quiet cardio', 'No jumping, kind to neighbours', 'home', 1, 'march:40s kneetoelbow:16 punches:24 sidelunge:10 squat:12 calf:16', 15, 2, 'armcircles:20s torsotwist:20s', COOL),
  w('burn', 'Full body fire', 'Every muscle, no equipment', 'home', 2, 'squat:15 pushup:10 lunge:12 climber:20 bridge:15 plank:35s', 20, 3, WARM, FLOOR_COOL),
  w('core', 'Core crusher', 'Front, sides and back', 'home', 2, 'crunch:15 bicycle:16 legraise:10 sideplank:20s superman:10 plank:35s', 15, 2, 'march:30s catcow:4', FLOOR_COOL),
  w('legs', 'Legs of steel', 'Squats, lunges and lots of heart', 'home', 2, 'squat:15 lunge:12 sumo:12 sidelunge:12 calf:20 bridge:15', 20, 3, WARM, 'quad:20s hipflexor:20s fold:30s'),
  w('push', 'Push power', 'Chest, shoulders and arms', 'home', 2, 'pushup:10 dips:10 pikepushup:6 kneepushup:10 plank:30s', 30, 3, WARM, 'crossarm:20s chestopen:20s child:30s'),
  w('glutes', 'Glute lift', 'Slow, strong and low impact', 'home', 1, 'bridge:15 donkey:12 hydrant:12 sumo:12 birddog:10', 15, 3, 'march:30s torsotwist:20s', 'hipflexor:20s butterfly:30s child:30s'),
  w('hiit', 'HIIT storm', 'Short, fast, breathless', 'home', 3, 'jack:30s squatjump:8 highknees:30s burpee:6 skater:16 climber:30s', 15, 3, WARM, COOL),
  w('kicks', 'Cardio kick', 'Punch and run on the spot', 'home', 2, 'punches:30 buttkick:30s jack:30s highknees:25s kneetoelbow:16 skater:14', 15, 3, WARM, COOL),

  w('allinone', 'All in one', 'Every move trains many muscles', 'home', 2, 'squatreach:12 inchworm:6 lungetwist:10 shouldertap:16 squatkick:12 slrdl:10', 25, 2, WARM, FLOOR_COOL),
  w('pullhome', 'Strong back at home', 'All you need is a backpack', 'home', 1, 'bagrow:12 snowangel:8 superman:10 revplank:20s birddog:10', 20, 3, WARM, 'child:30s fold:30s'),
  w('easy', 'Gentle start', 'Wall and mat, for a careful beginning', 'home', 1, 'wallpush:8 squatreach:6 bridge:10 wallsit:15s birddog:8', 25, 2, WARM, FLOOR_COOL),

  w('dbfull', 'Dumbbell full body', 'One pair, whole body', 'gym', 1, 'goblet:10 press:10 row:12 curl:10 swing:12', 40, 3, WARM, COOL),
  w('arms', 'Arm builder', 'Biceps and triceps', 'gym', 1, 'curl:12 triceps:10 kickback:12 curl:10', 40, 3, WARM, 'crossarm:20s chestopen:20s'),
  w('delts', 'Shoulder builder', 'Three angles, round shoulders', 'gym', 2, 'press:10 lateral:12 front:10 shrug:14', 40, 3, WARM, 'crossarm:20s necknod:20s'),
  w('chest', 'Chest day', 'Press, fly, repeat', 'gym', 2, 'dbbench:10 fly:10 bench:8 pushup:10', 60, 3, WARM, 'chestopen:25s crossarm:20s child:30s'),
  w('backday', 'Back and biceps', 'Pull strong, stand tall', 'gym', 2, 'row:12 barrow:8 rdl:10 curl:12 superman:10', 50, 3, WARM, 'child:30s fold:30s'),
  w('legday', 'Leg day', 'The one nobody should skip', 'gym', 2, 'goblet:12 rdl:10 dblunge:12 stepup:10 calf:20', 50, 3, WARM, 'quad:20s hipflexor:20s fold:30s'),
  w('barbell', 'Barbell basics', 'The big lifts, light to start', 'gym', 3, 'backsquat:6 ohp:6 deadlift:5 barrow:8', 90, 4, WARM, 'quad:20s hipflexor:20s child:30s'),
  w('power', 'Power legs', 'Heavy hips and thighs', 'gym', 3, 'backsquat:8 thrust:10 bulgarian:8 stepup:10', 75, 3, WARM, 'quad:20s hipflexor:20s fold:30s'),

  w('total', 'Total body power', 'Four lifts, the whole body', 'gym', 2, 'thruster:10 lungecurl:10 swing:12 woodchop:10', 50, 3, WARM, COOL),
  w('pullday', 'Pull day', 'Bar and cables for a wide back', 'gym', 3, 'pullup:5 cablerow:12 pulldown:10 facepull:12 hammer:12 kneeraise:10', 60, 3, WARM, 'hang:20s child:30s'),
  w('machines', 'First day at the gym', 'Easy machines and light weights', 'gym', 1, 'pulldown:10 goblet:10 cablerow:10 press:10 pushdown:12 farmer:20', 45, 2, WARM, COOL),

  w('sunrise', 'Morning flow', 'Greet the day', 'yoga', 1, 'mountain:20s salute:20s fold:25s dog:30s cobra:20s dog:25s child:30s mountain:20s', 5),
  w('warrior', 'Strong warrior', 'Power, focus and heat', 'yoga', 2, 'mountain:20s chair:25s warrior1:25s warrior2:25s triangle:25s warrior3:15s dog:30s child:30s', 6),
  w('balance', 'Balance flow', 'Steady feet, steady mind', 'yoga', 2, 'mountain:25s tree:30s chair:20s warrior3:15s tree:30s fold:30s easyseat:40s', 6),
  w('gentle', 'Gentle floor yoga', 'Soft and slow, on the mat', 'yoga', 1, 'easyseat:40s catcow:6 child:40s cobra:20s bridgepose:25s kneechest:25s butterfly:40s rest:60s', 5),
  w('evening', 'Evening calm', 'Leave the day behind', 'yoga', 1, 'easyseat:40s necknod:4 seatedfold:40s butterfly:40s kneechest:30s bridgepose:25s rest:90s', 5),
  w('coreyoga', 'Yoga for a strong middle', 'Boats, planks and breath', 'yoga', 3, 'dog:30s plank:30s boat:25s sideplank:20s boat:25s warrior3:20s bridgepose:30s child:40s', 8, 2),

  w('sunflow', 'Sun salutations', 'One flow for the whole body', 'yoga', 2, 'mountain:20s sunsal:4 sideangle:20s sunsal:2 goddess:25s child:40s', 6),
  w('hips', 'Open hips', 'Slow and deep, on the mat', 'yoga', 2, 'lowlunge:30s garland:30s pigeon:40s happybaby:40s legsup:60s', 6),

  w('desk', 'Desk break', 'Unstick yourself in 3 minutes', 'stretch', 1, 'necknod:4 crossarm:20s chestopen:25s sidebend:6 torsotwist:8', 4),
  w('after', 'After-workout stretch', 'Slow everything down', 'stretch', 1, 'quad:25s hipflexor:25s fold:30s crossarm:20s chestopen:20s child:40s', 5),
  w('full', 'Head-to-toe stretch', 'All the big muscles', 'stretch', 1, 'necknod:5 crossarm:25s sidebend:6 torsotwist:8 quad:25s hipflexor:25s seatedfold:40s butterfly:40s kneechest:25s', 5),
  w('bed', 'Before-bed stretch', 'On the mat, lights low', 'stretch', 1, 'seatedfold:40s butterfly:40s kneechest:30s child:45s rest:60s', 5),
  w('runner', 'Runner’s legs', 'For tired thighs and hips', 'stretch', 1, 'calfstretch:30s hamstring:30s figure4:30s quad:30s hipflexor:30s sidelunge:8 fold:35s butterfly:40s', 5),
];
export const workoutOf = (id: string) => WORKOUTS.find((x) => x.id === id) ?? WORKOUTS[0];

/** The first workout: very short, with the coach showing how the app works. */
export const FIRST: Workout = { id: 'first', name: 'Your first workout', sub: 'Two minutes to learn it all', section: 'home', level: 1, steps: [{ id: 'march', secs: 15, rest: 20 }, { id: 'squat', reps: 5, rest: 10 }, { id: 'salute', secs: 12, rest: 0 }] };

/* ---------- the workout maker ---------- */

export type Focus = 'many' | 'full' | 'core' | 'legs' | 'upper' | 'cardio' | 'yoga' | 'stretch';
export const FOCUS: { id: Focus; name: string; sub: string }[] = [
  { id: 'full', name: 'Full body', sub: 'A bit of everything' },
  { id: 'many', name: 'Many muscles', sub: 'Each move trains three or more' },
  { id: 'core', name: 'Core', sub: 'Strong middle' },
  { id: 'legs', name: 'Legs and glutes', sub: 'Lower body' },
  { id: 'upper', name: 'Upper body', sub: 'Chest, back, arms' },
  { id: 'cardio', name: 'Cardio', sub: 'Heart up, sweat on' },
  { id: 'yoga', name: 'Yoga', sub: 'Flow and hold' },
  { id: 'stretch', name: 'Stretch', sub: 'Loosen up' },
];
export const CARDIO = ['jack', 'march', 'highknees', 'buttkick', 'skater', 'punches', 'climber', 'kneetoelbow', 'squatjump', 'burpee'];
/** True when one exercise trains at least three muscle groups. */
export const isMany = (m: Move) => m.muscles.length > 2;
const WARMUPS = ['march', 'armcircles', 'torsotwist', 'kneetoelbow'];
function fits(m: Move, focus: Focus): boolean {
  if (focus === 'yoga') return m.section === 'yoga' && m.id !== 'rest';
  if (focus === 'stretch') return m.section === 'stretch' || ['child', 'butterfly', 'seatedfold', 'catcow', 'cobra', 'fold'].includes(m.id);
  if (m.section === 'yoga' || m.section === 'stretch') return false;
  if (focus === 'cardio') return CARDIO.includes(m.id);
  if (WARMUPS.includes(m.id)) return false;
  if (focus === 'many') return isMany(m);
  const has = (...l: Muscle[]) => l.includes(m.muscles[0]);
  if (focus === 'core') return m.muscles.includes('core') && !CARDIO.includes(m.id);
  if (focus === 'legs') return has('legs', 'glutes');
  if (focus === 'upper') return has('chest', 'arms', 'back', 'shoulders');
  return true;
}
/** A small random generator, so the same number always gives the same workout. */
export function dice(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = <T,>(list: T[], rnd: () => number) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** How much of an exercise suits a person of this level (seconds or repetitions). */
/** No set is longer than about 75 seconds: slow exercises get fewer repetitions. */
export const mostReps = (m: Move) => Math.max(2, Math.floor(75 / repSecs(m) / 2) * 2);
export function dose(m: Move, level: Level, grow = 1): number {
  const soft = m.section === 'yoga' || m.section === 'stretch';
  if (m.hold) return Math.round((soft ? 26 : [18, 28, 38][level - 1] - (m.level - 1) * 4) * grow);
  const base = [9, 12, 15][level - 1] - (m.level - 1) * 2 + (repSecs(m) < 1.1 ? 8 : 0);
  return Math.min(mostReps(m), Math.max(4, Math.round(base * grow)));
}
/** Makes a new workout that lasts about `minutes`. */
export function makeWorkout(minutes: number, focus: Focus, tools: Tools, level: Level, seed: number): Workout {
  const rnd = dice(seed), soft = focus === 'yoga' || focus === 'stretch';
  let pool = shuffle(MOVES.filter((m) => fits(m, focus) && canDo(m, tools) && m.level <= level), rnd);
  // someone with weights wants to use them: they come first
  if (tools !== 'none' && !soft) pool = [...pool.filter((m) => m.section === 'gym'), ...pool.filter((m) => m.section !== 'gym')];
  const warm = soft ? [] : build(read(minutes > 8 ? 'march:30s armcircles:20s torsotwist:20s' : 'march:25s'), 5);
  const cool = focus === 'yoga' ? build(read('rest:45s'), 0) : soft ? [] : build(read(minutes > 8 ? 'quad:20s child:30s' : 'fold:20s'), 5);
  const rest = soft ? 5 : focus === 'cardio' ? 15 : level === 1 ? 25 : 20;
  const section: Section = soft ? (focus as Section) : tools === 'none' ? 'home' : 'gym';
  const time = (steps: Step[]) => workoutSecs({ id: '', name: '', sub: '', section, level, steps });
  const goal = minutes * 60 - time([...warm, ...cool]) + GET_READY;
  // choose 4 to 7 exercises (never two of the same main muscle in a row when it can be avoided), then repeat them in rounds
  const chosen: Move[] = [];
  const want = Math.min(pool.length, Math.max(3, Math.min(7, Math.round(minutes / 3) + 2)));
  while (chosen.length < want) {
    const last = chosen[chosen.length - 1];
    const at = Math.max(0, pool.findIndex((m) => !last || m.muscles[0] !== last.muscles[0]));
    chosen.push(...pool.splice(at, 1));
  }
  const round = build(chosen.map((m) => ({ id: m.id, n: dose(m, level) })), rest);
  const main: Step[] = [];
  let used = 0;
  for (let i = 0; i < 90; i++) {
    const s = round[i % round.length], cost = stepSecs(s) + s.rest;
    if (used + cost > goal + 20 && !s.other && main.length > 2) break;
    main.push(s);
    used += cost;
  }
  return { id: `make-${focus}-${minutes}-${seed}`, name: `${minutes}-minute ${FOCUS.find((f) => f.id === focus)!.name.toLowerCase()}`, sub: 'Made for you just now', section, level, steps: [...warm, ...main, ...cool] };
}

/* ---------- 30-day plans ---------- */

export type Plan = { id: string; name: string; sub: string; section: Section; tools: Tools; pool: string[]; why: string };
/** The exercises go from easy to hard: a new one joins on most days. */
export const PLANS: Plan[] = [
  { id: 'reset', name: 'Full body reset', sub: 'From zero to strong', section: 'home', tools: 'none', why: 'The best place to begin. Every big muscle, a little more each day.', pool: 'squat kneepushup bridge birddog crunch plank lunge jack donkey superman calf sidelunge pushup climber bicycle sideplank dips highknees legraise squatjump burpee'.split(' ') },
  { id: 'many30', name: 'Everything at once', sub: 'Many muscles, less time', section: 'home', tools: 'none', why: 'Every move works several body parts together, so a short workout does a lot.', pool: 'squatreach kneetoelbow plank bridge inchworm plankjack bear shouldertap lungetwist squatkick slbridge slrdl revplank burpee'.split(' ') },
  { id: 'core30', name: 'Solid core', sub: 'A strong middle', section: 'home', tools: 'none', why: 'Your middle holds up everything else you do.', pool: 'crunch plank bridge birddog superman forearmplank kneetoelbow bicycle flutter legraise climber sideplank twist hollow'.split(' ') },
  { id: 'lower30', name: 'Legs and glutes', sub: 'Climb any stairs', section: 'home', tools: 'none', why: 'The biggest muscles you have, trained kindly.', pool: 'squat bridge calf donkey hydrant lunge sumo buttkick sidelunge highknees skater squatjump'.split(' ') },
  { id: 'dumbbell30', name: 'Dumbbell strong', sub: 'One pair is enough', section: 'gym', tools: 'dumbbells', why: 'Learn every classic dumbbell lift, then add weight.', pool: 'goblet curl press shrug row lateral triceps rdl front kickback dblunge swing'.split(' ') },
  { id: 'gym30', name: 'Gym foundations', sub: 'Walk in with a plan', section: 'gym', tools: 'gym', why: 'From dumbbells to the barbell, step by step.', pool: 'goblet press row curl dbbench rdl lateral stepup triceps fly barcurl thrust dblunge barrow bench backsquat ohp deadlift bulgarian'.split(' ') },
  { id: 'yoga30', name: '30 days of yoga', sub: 'Steady, bendy, calm', section: 'yoga', tools: 'none', why: 'Start with a few easy poses. End with a whole flow.', pool: 'mountain salute fold child catcow cobra dog easyseat bridgepose tree butterfly seatedfold chair triangle warrior1 warrior2 boat warrior3'.split(' ') },
  { id: 'stretch30', name: 'Loosen up', sub: 'Ten easy minutes', section: 'stretch', tools: 'none', why: 'For stiff mornings and long days on a chair.', pool: 'necknod crossarm sidebend torsotwist chestopen fold quad child hipflexor catcow kneechest butterfly cobra seatedfold'.split(' ') },
];
export const planOf = (id: string) => PLANS.find((p) => p.id === id) ?? PLANS[0];
export const PLAN_DAYS = 30;
/** How many of the plan's exercises are open on this day. */
const openOn = (p: Plan, day: number) => Math.min(p.pool.length, 4 + Math.ceil((day - 1) * ((p.pool.length - 4) / 24)));
/** The exercise that is new on this day, if there is one. */
export function newOn(p: Plan, day: number): Move | null {
  const now = openOn(p, day);
  if (day < 2 || dayKind(p, day) === 'recovery') return null;
  // a new exercise that arrived on a rest day is shown the day after
  const before = openOn(p, dayKind(p, day - 1) === 'recovery' ? day - 2 : day - 1);
  return now > before ? moveOf(p.pool[now - 1]) : null;
}
export function dayKind(p: Plan, day: number): 'normal' | 'challenge' | 'recovery' {
  if (day % 10 === 0) return 'challenge';
  if (day % 10 === 4 || day % 10 === 7) return p.section === 'yoga' || p.section === 'stretch' ? 'normal' : 'recovery';
  return 'normal';
}
const RECOVER = ['necknod:4 sidebend:6 torsotwist:8 quad:25s hipflexor:25s child:40s', 'catcow:6 cobra:20s seatedfold:35s butterfly:40s kneechest:25s rest:45s', 'crossarm:25s chestopen:25s fold:30s dog:30s child:40s easyseat:40s'];
/** The workout for one day of a plan. It grows from day to day and with the person's level. */
export function planDay(p: Plan, day: number, level: Level): Workout {
  const kind = dayKind(p, day), soft = p.section === 'yoga' || p.section === 'stretch';
  const base = { id: `${p.id}-${day}`, section: p.section, level };
  if (kind === 'recovery') return { ...base, section: 'stretch', name: `Day ${day}: Recover`, sub: 'Muscles grow while you rest', tag: 'recovery', steps: build(read(RECOVER[Math.floor(day / 3) % 3]), 5) };
  const open = p.pool.slice(0, openOn(p, day)), rnd = dice(day * 97 + p.id.length * 13), fresh = newOn(p, day);
  const count = Math.min(open.length, (soft ? 5 : 4) + Math.floor(day / (soft ? 5 : 9)) + (kind === 'challenge' ? 1 : 0));
  // the newest exercise always takes part, the rest are mixed
  const newest = fresh?.id ?? open[open.length - 1];
  const picked = [newest, ...shuffle(open.filter((x) => x !== newest), rnd).slice(0, count - 1)];
  const order = p.pool.filter((x) => picked.includes(x));
  if (soft && day % 2 === 0) order.reverse(); // the flow runs the other way round every second day
  const grow = (soft ? 0.78 + day * 0.02 : 0.85 + day * 0.013) * (kind === 'challenge' ? 1.15 : 1);
  const rounds = soft ? 1 : kind === 'challenge' ? 3 : day < 12 ? 2 : 3;
  const rest = soft ? 5 : p.section === 'gym' ? 45 : Math.max(15, 27 - Math.floor(day / 3));
  const items = order.map((id) => ({ id, n: dose(moveOf(id), level, grow) }));
  const warm = soft ? [] : build(read(WARM), 5);
  const cool = p.section === 'yoga' ? build(read('rest:45s'), 0) : soft ? [] : build(read(['fold:25s child:30s', 'quad:20s child:30s', 'chestopen:20s kneechest:20s'][day % 3]), 5);
  return {
    ...base,
    name: kind === 'challenge' ? `Day ${day}: Challenge` : `Day ${day}`,
    sub: kind === 'challenge' ? 'Show yourself how far you came' : fresh ? `New today: ${fresh.name}` : 'A little more than last time',
    ...(kind === 'challenge' ? { tag: 'challenge' as const } : {}),
    steps: [...warm, ...build(items, rest, rounds), ...cool],
  };
}
