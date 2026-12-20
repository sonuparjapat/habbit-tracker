import test from 'node:test';
import assert from 'node:assert/strict';
import { COACH, coachDone, coachTrack, fresh } from '../src/coach.ts';
import { createRun, noLevels, step } from '../src/engine/hill.ts';

const STEP = 1 / 60; // the game's physics step (GameScreen)

// A new player follows the coach on the first drive: gas, brake, gas over the hills.
test('a player who follows the coach finishes every tip on the first drive, before it ends', () => {
  for (const seed of [1, 2, 3, 7, 11, 42, 99, 1234]) {
    const r = createRun({ seed, stage: 'hills', vehicle: 'jeep', levels: noLevels(), mode: 'free' });
    let i = 0;
    let seen = fresh();
    const how = [];
    let t = 0;
    while (i < COACH.length && !r.over && t < 120) {
      const key = COACH[i].key;
      // what the coach asks for: brake on the brake tip, gas otherwise (and level out in the air)
      const pedal = key === 'brake' ? -1 : 1;
      step(r, pedal, STEP);
      t += STEP;
      coachTrack(seen, pedal, STEP, r.events);
      if (coachDone(key, seen)) {
        how.push(`${key}${key === 'air' && !seen.landed ? '(timeout)' : ''}${key === 'fuel' && !seen.fuel ? '(timeout)' : ''}`);
        i++;
        seen = fresh();
      }
    }
    assert.equal(i, COACH.length, `seed ${seed}: all tips done (${how.join(', ')}), drive over: ${r.over}`);
    assert.ok(how.includes('air'), `seed ${seed}: a real landing taught the air tip (${how.join(', ')})`);
  }
});

test('every tip has words for every control mode', () => {
  for (const c of COACH) for (const m of ['pedals', 'slide', 'tilt']) assert.ok(c.text(m).length > 20 && !/undefined/.test(c.text(m)));
});
