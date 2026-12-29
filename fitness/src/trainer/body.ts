/**
 * The trainer's body: a 3D skeleton in metres (x = the trainer's left, y = up, z = the way they face).
 * An exercise only says where the hips, hands and feet are. The knees and elbows are worked out here,
 * so arms and legs always keep their real length and planted feet never slide.
 */
export type P3 = [number, number, number];
export type Side<T> = { l: T; r: T };

export type Pose = {
  hip: P3; // middle of the pelvis
  lean: number; // degrees: 0 upright, 90 face down, -90 on the back
  tilt: number; // degrees to the trainer's left
  turn: number; // degrees around the up axis
  curl: number; // the upper back bends forward (+) or arches back (-)
  twist: number; // the chest turns against the hips
  nod: number; // the head bends forward (+) or back (-)
  hand: Side<P3>;
  elbow: Side<P3>; // the direction the elbow points
  foot: Side<P3>; // the ankle
  knee: Side<P3>; // the direction the knee points
  toe: Side<P3>; // the direction the toes point
};

export const BONE = { thigh: 0.43, shin: 0.42, upper: 0.29, fore: 0.27, low: 0.22, chest: 0.27, neck: 0.1, hipW: 0.095, shoulderW: 0.175 };
export const ANKLE = 0.075; // height of the ankle when the foot is flat

const rad = Math.PI / 180;
export const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: P3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: P3): P3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Turns v around an axis by some degrees. */
function spin(v: P3, axis: P3, deg: number): P3 {
  const c = Math.cos(deg * rad), s = Math.sin(deg * rad), k = dot(axis, v) * (1 - c), x = cross(axis, v);
  return [v[0] * c + x[0] * s + axis[0] * k, v[1] * c + x[1] * s + axis[1] * k, v[2] * c + x[2] * s + axis[2] * k];
}

/** The middle joint of a two-bone limb (knee or elbow). `far` tells how much the target was out of reach. */
export function limb(from: P3, to: P3, a: number, b: number, pole: P3): { mid: P3; end: P3; far: number } {
  const way = sub(to, from), d0 = len(way), dir = unit(way);
  const d = Math.max(Math.abs(a - b) + 0.001, Math.min(a + b - 0.0005, d0));
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
  let side = add(pole, dir, -dot(pole, dir));
  if (len(side) < 0.05) side = add([0, 0, 1], dir, -dir[2]);
  if (len(side) < 0.05) side = add([0, 1, 0], dir, -dir[1]);
  return { mid: add(add(from, dir, along), unit(side), out), end: add(from, dir, d), far: Math.max(0, d0 - (a + b)) };
}

export type Skeleton = {
  hip: P3; waist: P3; chest: P3; neck: P3; head: P3; face: P3; chestFwd: P3; hipFwd: P3; crown: P3;
  hipJ: Side<P3>; knee: Side<P3>; ankle: Side<P3>; toe: Side<P3>; heel: Side<P3>;
  shoulder: Side<P3>; elbow: Side<P3>; wrist: Side<P3>; fist: Side<P3>;
  far: number; // the furthest a hand or foot missed its target (tests keep this at zero)
};

export function skeleton(p: Pose): Skeleton {
  const frame = (v: P3): P3 => spin(spin(spin(v, [1, 0, 0], p.lean), [0, 0, 1], -p.tilt), [0, 1, 0], p.turn);
  const left = frame([1, 0, 0]), up = frame([0, 1, 0]), fwd = frame([0, 0, 1]);
  // the lower back takes a third of the bend, the chest the rest
  const lowUp = spin(up, left, p.curl * 0.35), waist = add(p.hip, lowUp, BONE.low);
  let cUp = spin(up, left, p.curl), cFwd = spin(fwd, left, p.curl), cLeft = left;
  cLeft = spin(cLeft, cUp, p.twist);
  cFwd = spin(cFwd, cUp, p.twist);
  const chest = add(waist, cUp, BONE.chest);
  const hUp = spin(cUp, cLeft, p.nod), hFwd = spin(cFwd, cLeft, p.nod);
  const neck = add(chest, cUp, 0.03), head = add(neck, hUp, BONE.neck + 0.04);
  let far = 0;
  const leg = (s: 'l' | 'r', k: number) => {
    const j = add(p.hip, left, BONE.hipW * k);
    const r = limb(j, p.foot[s], BONE.thigh, BONE.shin, p.knee[s]);
    far = Math.max(far, r.far);
    const dir = unit(p.toe[s]);
    // the sole is under the ankle, at a right angle to the foot
    const down = unit(add(sub(r.end, r.mid), dir, -dot(sub(r.end, r.mid), dir)));
    return { j, knee: r.mid, ankle: r.end, toe: add(add(r.end, dir, 0.145), down, 0.04), heel: add(add(r.end, dir, -0.05), down, 0.035) };
  };
  const arm = (s: 'l' | 'r', k: number) => {
    const j = add(add(chest, cLeft, BONE.shoulderW * k), cUp, -0.02);
    const r = limb(j, p.hand[s], BONE.upper, BONE.fore, p.elbow[s]);
    far = Math.max(far, r.far);
    return { j, elbow: r.mid, wrist: r.end, fist: add(r.end, unit(sub(r.end, r.mid)), 0.06) };
  };
  const L = leg('l', 1), R = leg('r', -1), AL = arm('l', 1), AR = arm('r', -1);
  return {
    hip: p.hip, waist, chest, neck, head, face: hFwd, crown: hUp, chestFwd: cFwd, hipFwd: fwd, far,
    hipJ: { l: L.j, r: R.j }, knee: { l: L.knee, r: R.knee }, ankle: { l: L.ankle, r: R.ankle }, toe: { l: L.toe, r: R.toe }, heel: { l: L.heel, r: R.heel },
    shoulder: { l: AL.j, r: AR.j }, elbow: { l: AL.elbow, r: AR.elbow }, wrist: { l: AL.wrist, r: AR.wrist }, fist: { l: AL.fist, r: AR.fist },
  };
}

const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: P3, b: P3, t: number): P3 => [mixN(a[0], b[0], t), mixN(a[1], b[1], t), mixN(a[2], b[2], t)];
const mixS = (a: Side<P3>, b: Side<P3>, t: number): Side<P3> => ({ l: mix3(a.l, b.l, t), r: mix3(a.r, b.r, t) });
export function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: mix3(a.hip, b.hip, t), lean: mixN(a.lean, b.lean, t), tilt: mixN(a.tilt, b.tilt, t), turn: mixN(a.turn, b.turn, t), curl: mixN(a.curl, b.curl, t),
    twist: mixN(a.twist, b.twist, t), nod: mixN(a.nod, b.nod, t),
    hand: mixS(a.hand, b.hand, t), elbow: mixS(a.elbow, b.elbow, t), foot: mixS(a.foot, b.foot, t), knee: mixS(a.knee, b.knee, t), toe: mixS(a.toe, b.toe, t),
  };
}
