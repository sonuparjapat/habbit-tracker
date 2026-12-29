/** Exercises as key poses. Write one side (the trainer's left) and the other is mirrored by itself. */
import { ANKLE, blend, type P3, type Pose, type Side } from './body.ts';

type Both = P3 | Side<P3>;
export type Draft = Partial<Pick<Pose, 'hip' | 'lean' | 'tilt' | 'turn' | 'curl' | 'twist' | 'nod'>> & { hand?: Both; elbow?: Both; foot?: Both; knee?: Both; toe?: Both };
const both = (v: Both): Side<P3> => (Array.isArray(v) ? { l: v, r: [-v[0], v[1], v[2]] } : v);
export const A = ANKLE;
const STAND: Draft = { hip: [0, 0.915, 0], lean: 0, tilt: 0, turn: 0, curl: 0, twist: 0, nod: 0, hand: [0.24, 0.84, 0.04], elbow: [0.3, 0, -1], foot: [0.1, A, 0], knee: [0.1, 0, 1], toe: [0.15, 0, 1] };
/** A pose: what is not said stays as in `base`. */
export const pose = (d: Draft, base: Draft = STAND): Pose => {
  const m = { ...STAND, ...base, ...d } as Required<Draft>;
  return { hip: m.hip, lean: m.lean, tilt: m.tilt, turn: m.turn, curl: m.curl, twist: m.twist, nod: m.nod, hand: both(m.hand), elbow: both(m.elbow), foot: both(m.foot), knee: both(m.knee), toe: both(m.toe) };
};
export const flip = (p: Pose): Pose => {
  const x = (v: P3): P3 => [-v[0], v[1], v[2]], s = (v: Side<P3>): Side<P3> => ({ l: x(v.r), r: x(v.l) });
  return { ...p, hip: x(p.hip), tilt: -p.tilt, turn: -p.turn, twist: -p.twist, hand: s(p.hand), elbow: s(p.elbow), foot: s(p.foot), knee: s(p.knee), toe: s(p.toe) };
};

export type Muscle = 'legs' | 'glutes' | 'core' | 'chest' | 'shoulders' | 'arms' | 'back';
export type Section = 'home' | 'gym' | 'yoga' | 'stretch';
/**
 * What stands in the room or lies in the hands.
 * `bench` is a box: middle x, middle z, width, length, height. `bar` is a pull-up bar: height, z.
 * `cable` is where the cable of a gym machine comes from. `wall` is the z of a wall. `along`: dumbbells point forward.
 */
export type Gear = {
  hold?: 'dumbbells' | 'one' | 'barbell' | 'handle' | 'bag'; along?: boolean;
  bench?: [number, number, number, number, number]; bar?: [number, number]; cable?: P3; wall?: number;
};
export type Key = { p: Pose; s: number }; // go to this pose in s seconds (from the one before)
export type Move = {
  id: string; name: string; section: Section;
  level: 1 | 2 | 3; view: number; muscles: Muscle[]; keys: Key[];
  how: string[]; // what to do, in short steps
  avoid: string; // the most common mistake
  hold?: boolean; // held for some seconds instead of repeated
  sides?: boolean; // the keys show the left and then the right side: one round is two reps
  gear?: Gear;
};

/** The pose at a moment; the keys go round and round. */
export function poseAt(m: Move, time: number): Pose {
  const total = m.keys.reduce((a, k) => a + k.s, 0);
  let t = ((time % total) + total) % total;
  for (let i = 0; i < m.keys.length; i++) {
    const k = m.keys[i];
    if (t < k.s) {
      const u = t / k.s;
      return blend(m.keys[(i + m.keys.length - 1) % m.keys.length].p, k.p, u * u * (3 - 2 * u));
    }
    t -= k.s;
  }
  return m.keys[m.keys.length - 1].p;
}
/** A pose that is held: only the breath moves. */
export const breathe = (p: Pose): Key[] => [{ p, s: 2 }, { p: { ...p, hip: [p.hip[0], p.hip[1] + 0.006, p.hip[2]], curl: p.curl - 2 }, s: 2 }];
export const PLANK: Draft = { hip: [0, 0.4, 0], lean: 73, nod: -14, hand: [0.2, 0.05, 0.47], elbow: [0.5, 0, -1], foot: [0.09, 0.165, -0.79], knee: [0, -1, 0.2], toe: [0, -1, 0.25] };
export const BACK: Draft = { hip: [0, 0.11, 0], lean: -90, hand: [0.3, 0.05, -0.05], elbow: [1, 0, 0], foot: [0.12, A, 0.42], knee: [0, 1, 0.2], toe: [0.1, 0, 1] };
export const FOURS: Draft = { hip: [0, 0.5, -0.2], lean: 80, nod: -8, hand: [0.18, 0.05, 0.27], elbow: [0.4, 0, -1], foot: [0.1, 0.08, -0.61], knee: [0, -1, 0.3], toe: [0, 0, -1] };
export const SIT: Draft = { hip: [0, 0.11, 0], lean: 0, foot: [0.1, 0.075, 0.84], knee: [0, 1, 0], toe: [0, 1, 0.1], hand: [0.24, 0.05, -0.08], elbow: [0.3, 0, -1] };
