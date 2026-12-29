// The trainer must be able to do every exercise for real: hands and feet reach, nothing sinks into the floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, poseAt } from '../src/trainer/moves.ts';
import { len, skeleton, sub } from '../src/trainer/body.ts';
import { drawTrainer, frameFor } from '../src/trainer/shape.ts';

for (const m of MOVES)
  test(m.name, () => {
    const total = m.keys.reduce((a, k) => a + k.s, 0), cam = frameFor(m.keys.map((k) => k.p), m.view, 300, 300);
    let before = null;
    for (let t = 0; t <= total; t += 0.03) {
      const p = poseAt(m, t), s = skeleton(p);
      assert.ok(s.far < 0.02, `a hand or foot misses by ${(s.far * 100).toFixed(1)} cm at ${t.toFixed(2)} s`);
      for (const [name, q, r] of [['head', s.head, 0.06], ['hip', s.hip, 0.08], ['chest', s.chest, 0.05], ...['l', 'r'].flatMap((k) => [['knee', s.knee[k], 0.035], ['elbow', s.elbow[k], 0.02], ['wrist', s.wrist[k], 0.02], ['toe', s.toe[k], 0.01], ['heel', s.heel[k], 0.01]])])
        assert.ok(q[1] >= r, `${name} is in the floor (${q[1].toFixed(3)}) at ${t.toFixed(2)} s`);
      for (const k of ['l', 'r']) if (before) assert.ok(len(sub(s.knee[k], before.knee[k])) < 0.2 && len(sub(s.elbow[k], before.elbow[k])) < 0.2, `a knee or elbow jumps at ${t.toFixed(2)} s`);
      before = s;
      for (const turn of [0, 90, 200]) for (const x of drawTrainer(p, { ...cam, turn }, undefined, m.muscles, m.gear)) assert.ok(x.pts.length >= 6 && x.pts.every(Number.isFinite) && /^#[0-9a-f]{6}$/i.test(x.color));
    }
  });
