/** Exercises as key poses. Write one side (the trainer's left) and the other is mirrored by itself. */
import { ANKLE, blend, type P3, type Pose, type Side } from './body.ts';

type Both = P3 | Side<P3>;
type Draft = Partial<Pick<Pose, 'hip' | 'lean' | 'tilt' | 'turn' | 'curl' | 'twist' | 'nod'>> & { hand?: Both; elbow?: Both; foot?: Both; knee?: Both; toe?: Both };
const both = (v: Both): Side<P3> => (Array.isArray(v) ? { l: v, r: [-v[0], v[1], v[2]] } : v);
const A = ANKLE;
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
export type Key = { p: Pose; s: number }; // go to this pose in s seconds (from the one before)
export type Move = { id: string; name: string; section: 'home' | 'gym' | 'yoga'; keys: Key[]; view: number; muscles: Muscle[]; gear?: 'dumbbells'; hold?: boolean };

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
/** A yoga pose is held: only the breath moves. */
const breathe = (p: Pose): Key[] => [{ p, s: 2 }, { p: { ...p, hip: [p.hip[0], p.hip[1] + 0.006, p.hip[2]], curl: p.curl - 2 }, s: 2 }];

const plank: Draft = { hip: [0, 0.4, 0], lean: 73, nod: -14, hand: [0.2, 0.05, 0.47], elbow: [0.5, 0, -1], foot: [0.09, 0.165, -0.79], knee: [0, -1, 0.2], toe: [0, -1, 0.25] };
const back: Draft = { hip: [0, 0.11, 0], lean: -90, hand: [0.3, 0.05, -0.05], elbow: [1, 0, 0], foot: [0.12, A, 0.42], knee: [0, 1, 0.2], toe: [0.1, 0, 1] };
const lunge: Draft = { hip: [0, 0.915, 0], foot: { l: [0.1, A, 0], r: [-0.1, A, 0] }, hand: [0.17, 0.98, 0.1], elbow: [1, 0, -0.6] };

export const MOVES: Move[] = [
  { id: 'squat', name: 'Squat', section: 'home', view: 38, muscles: ['legs', 'glutes'], keys: [
    { p: pose({ foot: [0.17, A, 0], toe: [0.35, 0, 1], hip: [0, 0.905, 0] }), s: 1.1 },
    { p: pose({ foot: [0.17, A, 0], toe: [0.35, 0, 1], knee: [0.35, 0, 1], hip: [0, 0.47, -0.26], lean: 42, curl: -4, nod: -25, hand: [0.13, 0.95, 0.52], elbow: [0.6, -0.8, 0] }), s: 1.5 }] },
  { id: 'pushup', name: 'Push-up', section: 'home', view: 62, muscles: ['chest', 'arms'], keys: [
    { p: pose({}, plank), s: 1 },
    { p: pose({ hip: [0, 0.235, 0.03], lean: 83, hand: [0.27, 0.05, 0.42], elbow: [0.9, 0.5, -0.8] }, { ...plank, hand: [0.27, 0.05, 0.42] }), s: 1.3 }] },
  { id: 'lunge', name: 'Lunge', section: 'home', view: 60, muscles: ['legs', 'glutes'], keys: [
    { p: pose({}, lunge), s: 1 },
    { p: pose({ hip: [0, 0.49, 0.29], lean: 4, foot: { l: [0.1, A, 0.62], r: [-0.1, 0.13, -0.24] }, toe: { l: [0.05, 0, 1], r: [0, -0.75, 1] }, hand: [0.17, 0.56, 0.38] }, lunge), s: 1.2 },
    { p: pose({}, lunge), s: 1 },
    { p: flip(pose({ hip: [0, 0.49, 0.29], lean: 4, foot: { l: [0.1, A, 0.62], r: [-0.1, 0.13, -0.24] }, toe: { l: [0.05, 0, 1], r: [0, -0.75, 1] }, hand: [0.17, 0.56, 0.38] }, lunge)), s: 1.2 }] },
  { id: 'jack', name: 'Jumping jack', section: 'home', view: 14, muscles: ['legs', 'shoulders'], keys: [
    { p: pose({ hip: [0, 0.9, 0] }), s: 0.45 },
    { p: pose({ hip: [0, 0.86, 0], foot: [0.36, A, 0], toe: [0.4, 0, 1], hand: [0.2, 1.86, 0.02], elbow: [1, 0.1, 0] }), s: 0.45 }] },
  { id: 'bridge', name: 'Glute bridge', section: 'home', view: 74, muscles: ['glutes', 'core'], keys: [
    { p: pose({}, back), s: 1.1 },
    { p: pose({ hip: [0, 0.36, 0.0], lean: -122, curl: 12, nod: 22, hand: [0.3, 0.05, -0.05] }, back), s: 1.2 }] },
  { id: 'crunch', name: 'Crunch', section: 'home', view: 70, muscles: ['core'], keys: [
    { p: pose({ hand: [0.1, 0.17, -0.63], elbow: [1, 0, 0.2] }, back), s: 1 },
    { p: pose({ curl: 42, nod: 8, hand: [0.1, 0.46, -0.52], elbow: [1, 0.2, 0.3] }, back), s: 1 }] },
  { id: 'climber', name: 'Mountain climber', section: 'home', view: 66, muscles: ['core', 'shoulders'], keys: [
    { p: pose({ hip: [0, 0.47, -0.02], foot: { l: [0.09, 0.24, 0.12], r: [-0.09, 0.165, -0.79] }, knee: { l: [0.1, -0.2, 1], r: [0, -1, 0.2] } }, plank), s: 0.5 },
    { p: flip(pose({ hip: [0, 0.47, -0.02], foot: { l: [0.09, 0.24, 0.12], r: [-0.09, 0.165, -0.79] }, knee: { l: [0.1, -0.2, 1], r: [0, -1, 0.2] } }, plank)), s: 0.5 }] },
  { id: 'curl', name: 'Biceps curl', section: 'gym', view: 32, muscles: ['arms'], gear: 'dumbbells', keys: [
    { p: pose({ hand: [0.23, 0.86, 0.08], elbow: [0.1, 0, -1] }), s: 1.4 },
    { p: pose({ hand: [0.21, 1.27, 0.25], elbow: [0.1, -0.4, -1] }), s: 1 }] },
  { id: 'press', name: 'Shoulder press', section: 'gym', view: 22, muscles: ['shoulders', 'arms'], gear: 'dumbbells', keys: [
    { p: pose({ hand: [0.31, 1.43, 0.07], elbow: [0.8, -1, 0.1] }), s: 1.3 },
    { p: pose({ hand: [0.2, 1.93, 0.02], elbow: [1, 0, 0.1] }), s: 1.1 }] },
  { id: 'row', name: 'Bent-over row', section: 'gym', view: 62, muscles: ['back', 'arms'], gear: 'dumbbells', keys: [
    { p: pose({ hip: [0, 0.83, -0.16], lean: 62, nod: -20, hand: [0.2, 0.57, 0.27], elbow: [0.3, 0.3, -1] }), s: 1.3 },
    { p: pose({ hip: [0, 0.83, -0.16], lean: 62, nod: -20, hand: [0.22, 0.86, 0.1], elbow: [0.35, 1, -0.6] }), s: 1 }] },
  { id: 'dog', name: 'Downward dog', section: 'yoga', view: 78, muscles: ['back', 'legs'], hold: true, keys: breathe(pose({ hip: [0, 0.82, -0.1], lean: 131, nod: 5, hand: [0.18, 0.05, 0.57], elbow: [1, 0, -0.3], foot: [0.1, 0.09, -0.46], knee: [0, 0, 1], toe: [0, -0.15, 1] })) },
  { id: 'cobra', name: 'Cobra', section: 'yoga', view: 66, muscles: ['back'], hold: true, keys: breathe(pose({ hip: [0, 0.115, 0], lean: 72, curl: -46, nod: -14, hand: [0.22, 0.05, 0.33], elbow: [0.4, 0, -1], foot: [0.09, 0.07, -0.846], knee: [0, -1, 0], toe: [0, 0.05, -1] })) },
  { id: 'warrior', name: 'Warrior II', section: 'yoga', view: 12, muscles: ['legs', 'shoulders'], hold: true, keys: breathe(pose({ hip: [0.08, 0.6, 0], hand: { l: [0.8, 1.04, 0], r: [-0.64, 1.04, 0] }, elbow: [0, -1, -0.2], foot: { l: [0.53, A, 0], r: [-0.6, A, 0] }, knee: { l: [1, 0, 0.15], r: [-0.4, 0, 1] }, toe: { l: [1, 0, 0], r: [-0.25, 0, 1] } })) },
  { id: 'tree', name: 'Tree', section: 'yoga', view: 14, muscles: ['legs', 'core'], hold: true, keys: breathe(pose({ hip: [-0.05, 0.91, 0], hand: { l: [-0.02, 1.86, 0.04], r: [-0.08, 1.86, 0.04] }, elbow: [1, 0, 0], foot: { l: [-0.02, 0.62, 0.05], r: [-0.12, A, 0] }, knee: { l: [1, 0, 0.25], r: [0, 0, 1] }, toe: { l: [-0.15, -1, 0.1], r: [0, 0, 1] } })) },
];
