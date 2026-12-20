import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWord } from '../src/engine/dict.ts';
import { play, swap, targetFor } from '../src/engine/lexicon.ts';
import { AWKWARD, FRESH, TRAINING, TRAINING_GOAL, plainPoints, trainingRun } from '../src/engine/training.ts';

test('the training floor works step by step with the real rules', () => {
  assert.ok(isWord('cat') && isWord('master'), 'both training words are in the word list');
  const run = trainingRun();
  let picked = [];
  let swapping = false;
  let swapPick = [];
  const scores = [];
  for (const [i, st] of TRAINING.entries()) {
    assert.ok(st.text.length > 1 && !/undefined|NaN/.test(st.text), `step ${i} text`);
    const d = st.do;
    if (d.kind === 'tile') {
      assert.ok(run.hand.some((t) => t.id === d.id), `step ${i}: tile ${d.id} is in the hand`);
      if (swapping) swapPick.push(d.id);
      else picked.push(d.id);
    } else if (d.kind === 'play') {
      const res = play(run, picked);
      assert.ok(res.ok, `step ${i}: the word plays (${res.why ?? ''})`);
      scores.push(res.points);
      picked = [];
      if (scores.length === 1) run.hand.push(...AWKWARD.map((t) => ({ ...t }))); // what the screen deals next
    } else if (d.kind === 'swapMode') {
      swapping = true;
    } else if (d.kind === 'swapGo') {
      assert.deepEqual(swapPick, AWKWARD.map((t) => t.id));
      assert.ok(swap(run, swapPick), 'the swap works');
      run.hand.push(...FRESH.map((t) => ({ ...t })));
      swapping = false;
      swapPick = [];
    }
  }
  assert.deepEqual(scores, [plainPoints('cat'), plainPoints('master')], 'the coach quotes the real points');
  assert.equal(scores[0] + scores[1], TRAINING_GOAL);
  assert.ok(scores[0] < TRAINING_GOAL, 'CAT alone does not reach the goal');
  assert.ok(targetFor(1) > 0);
  assert.equal(TRAINING[TRAINING.length - 1].do.kind, 'next');
});
