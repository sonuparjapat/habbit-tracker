// The coached first run, played the way GameScreen runs it: the run stops at each lesson's spot and
// goes on only when the player does the move. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, passX, waitX } from '../src/coach.ts';
import { DT, PRESS, RELEASE, SLIDE, levelFor, newRun, step } from '../src/engine/run.ts';

/** Play the training track. `player(lesson)` returns the input given when the coach stops (or null). */
function coached(player, holdTicks = 16) {
  const lv = levelFor(1);
  const r = newRun(lv, 99);
  let lesson = 0;
  const stops = [];
  let releaseAt = -1;
  for (let n = 0; n < 60 * 120 && !r.done; n++) {
    if (lesson < LESSONS.length) {
      const ls = LESSONS[lesson];
      const wx = waitX(lv, ls);
      if (wx !== null && r.x >= wx - (lv.v * DT) / 2) {
        if (ls.second && r.jumps > 0) lesson++;
        else {
          stops.push(lesson);
          const input = player(ls);
          if (input !== ls.need) return { r, stops, stuck: lesson };
          r.q.push(input === 'jump' ? PRESS : SLIDE);
          if (input === 'jump') releaseAt = r.tick + 1 + (ls.mark === 3 ? holdTicks : 3);
          lesson++;
        }
      } else if (wx === null && r.x > passX(lv, ls)) lesson++;
    }
    // the player does the lessons without a stop themselves, like the robot
    if (lesson < LESSONS.length && !LESSONS[lesson].wait) {
      const m = lv.marks[LESSONS[lesson].mark];
      if (Math.abs(r.x - m.x) < (lv.v * DT) / 2) {
        r.q.push(PRESS);
        releaseAt = r.tick + 4;
      }
    }
    if (r.tick + 1 === releaseAt) r.q.push(RELEASE);
    step(r);
  }
  return { r, stops, stuck: -1 };
}

test('the training track has the six lessons in order: hurdle, hurdle, bar, tall crates, gap, wide gap', () => {
  const lv = levelFor(1);
  assert.deepEqual(lv.marks.map((m) => [m.k, m.act]), [['hurdle', 'tap'], ['hurdle', 'tap'], ['bar', 'slide'], ['tall', 'hold'], ['gap', 'tap'], ['gap', 'double']]);
});

test('a player who does each move when the coach stops finishes the first run with no hits', () => {
  const { r, stops } = coached((ls) => ls.need);
  assert.equal(r.done, true);
  assert.equal(r.hits, 0, `${r.hits} hits`);
  assert.deepEqual(stops, [0, 2, 3, 5, 6]);
});

test('the coach waits: a wrong move does not start the run again', () => {
  const { stuck } = coached((ls) => (ls.need === 'jump' ? 'slide' : 'jump'));
  assert.equal(stuck, 0);
});

test('letting go of the jump too soon on the tall crates bumps them (the lesson is real)', () => {
  const { r } = coached((ls) => ls.need, 1);
  assert.ok(r.hits >= 1);
});

test('the second press of the double jump is where the robot presses it', () => {
  const lv = levelFor(1);
  const m = lv.marks[5];
  const second = waitX(lv, LESSONS[6]);
  const k = Math.round(m.x / (lv.v * DT)) + 1;
  assert.ok(lv.script.includes(k + 15));
  assert.ok(Math.abs(second - (k + 15 - 1) * lv.v * DT) < 1e-6);
});
