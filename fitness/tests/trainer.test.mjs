// The trainer must be able to do every exercise for real: hands and feet reach, nothing sinks into the floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { poseAt } from '../src/trainer/moves.ts';
import { MOVES } from '../src/trainer/library.ts';
import { len, skeleton, sub } from '../src/trainer/body.ts';
import { drawTrainer, frameFor, TRAINERS } from '../src/trainer/shape.ts';

for (const m of MOVES)
  test(m.name, () => {
    const total = m.keys.reduce((a, k) => a + k.s, 0), cam = frameFor(m.keys.map((k) => k.p), m.view, 300, 300);
    let before = null;
    for (let t = 0; t <= total; t += 0.04) {
      const p = poseAt(m, t), s = skeleton(p);
      assert.ok(s.far < 0.02, `a hand or foot misses by ${(s.far * 100).toFixed(1)} cm at ${t.toFixed(2)} s`);
      for (const [name, q, r] of [['head', s.head, 0.06], ['hip', s.hip, 0.08], ['chest', s.chest, 0.05], ...['l', 'r'].flatMap((k) => [['knee', s.knee[k], 0.035], ['elbow', s.elbow[k], 0.02], ['wrist', s.wrist[k], 0.02], ['toe', s.toe[k], 0.01], ['heel', s.heel[k], 0.01]])])
        assert.ok(q[1] >= r, `${name} is in the floor (${q[1].toFixed(3)}) at ${t.toFixed(2)} s`);
      for (const k of ['l', 'r']) if (before) assert.ok(len(sub(s.knee[k], before.knee[k])) < 0.2 && len(sub(s.elbow[k], before.elbow[k])) < 0.2, `a knee or elbow jumps at ${t.toFixed(2)} s`);
      before = s;
      for (const turn of [0, 200]) for (const x of drawTrainer(p, { ...cam, turn }, TRAINERS[turn ? 1 : 0].look, m.muscles, m.gear)) assert.ok(x.pts.length >= 6 && x.pts.every(Number.isFinite) && /^#[0-9a-f]{6}$/i.test(x.color));
    }
  });
test('every exercise has its own id, name and clear instructions', () => {
  assert.equal(new Set(MOVES.map((m) => m.id)).size, MOVES.length);
  assert.equal(new Set(MOVES.map((m) => m.name)).size, MOVES.length);
  for (const m of MOVES) assert.ok(m.how.length === 3 && m.how.every((x) => x.length > 8 && x.length < 90) && m.avoid.length > 8, m.id);
  console.log(`  ${MOVES.length} exercises`);
});
