// The coached first quilt: every step must work exactly as the coach says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canPlace, gemsLeft, placePiece } from '../src/engine/quilt.ts';
import { TRAINING, trainingLevel } from '../src/engine/training.ts';

test('the training board starts with no full line and three buttons on patches', () => {
  const l = trainingLevel();
  assert.equal(gemsLeft(l.gems), 3);
  l.gems.forEach((g, i) => g && assert.ok(l.cells[i] > 0, `button ${i} sits on a patch`));
  const res = placePiece(l.cells, l.gems, 'o1', 7, 7, 1); // a harmless check move far away
  assert.equal(res.lines.length, 0);
});

test('each coached move fits, stitches exactly one line and collects one button', () => {
  const l = trainingLevel();
  let cells = l.cells;
  let gems = l.gems;
  const moves = TRAINING.filter((s) => typeof s.do === 'object').map((s) => s.do);
  assert.equal(moves.length, 3);
  moves.forEach((m, n) => {
    const id = l.pieces[m.piece];
    assert.ok(canPlace(cells, id, m.r, m.c), `step ${n + 1} fits`);
    const before = gemsLeft(gems);
    const res = placePiece(cells, gems, id, m.r, m.c, 1);
    assert.equal(res.lines.length, 1, `step ${n + 1} stitches one line`);
    assert.equal(gemsLeft(res.gems), before - 1, `step ${n + 1} collects a button`);
    cells = res.cells;
    gems = res.gems;
  });
  assert.equal(gemsLeft(gems), 0);
});

test('the coach uses each tray piece once, in order, and ends with a finish step', () => {
  const steps = TRAINING.filter((s) => typeof s.do === 'object');
  assert.deepEqual(steps.map((s) => s.do.piece), [0, 1, 2]);
  assert.equal(TRAINING.at(-1).do, 'finish');
  for (const s of TRAINING) assert.ok(s.say.length > 10 && s.say.length < 260);
});
