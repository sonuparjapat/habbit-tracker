import test from 'node:test';
import assert from 'node:assert/strict';
import { playBot } from './bot.mjs';
import { COACH, coachDone, coachTrack, fresh } from '../src/coach.ts';
import { noMeta } from '../src/engine/glow.ts';

// An ordinary player follows the coach on night 1: every tip finishes, and mostly by really doing it.
test('the coach finishes on night 1, with real kills, gems and a level up', () => {
  for (const seed of [1, 2, 3, 5, 8, 13, 21, 34]) {
    let i = 0;
    let seen = fresh();
    const how = [];
    let lastT = 0;
    playBot({ mode: 'night', night: 1, seed, meta: noMeta() }, {
      skill: 0.6,
      maxSeconds: 120,
      onFrame: (w) => {
        if (i >= COACH.length) return;
        const dt = w.t - lastT;
        lastT = w.t;
        coachTrack(seen, { mx: 1, my: 0 }, dt, w.events); // the bot is always moving
        if (coachDone(COACH[i].key, seen)) {
          const k = COACH[i].key;
          const real = k === 'fire' ? seen.kills >= 3 : k === 'gems' ? seen.gems >= 3 : k === 'level' ? seen.levelup : true;
          how.push(real ? k : `${k}(timeout)`);
          i++;
          seen = fresh();
        }
      },
    });
    assert.equal(i, COACH.length, `seed ${seed}: all tips done (${how.join(', ')})`);
    assert.ok(!how.some((h) => h.includes('timeout')), `seed ${seed}: every tip was done for real (${how.join(', ')})`);
  }
});

test('every tip has words for every control mode', () => {
  for (const c of COACH) for (const m of ['joystick', 'buttons', 'tilt']) assert.ok(c.text(m).length > 20 && !/undefined/.test(c.text(m)));
});
