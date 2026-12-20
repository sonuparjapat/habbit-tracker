// The coached first level: driving the glowing trail really finishes each tip, in order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coachDone, TIPS, tipText } from '../src/coach.ts';
import * as m from '../src/engine/park.ts';
import { DAILY_DATA, LEVEL_DATA } from '../src/engine/levels.ts';

m.setLevelTable(LEVEL_DATA, DAILY_DATA);

test('level 1 is gentle: a small car, an open lot, the bay straight ahead', () => {
  const lot = m.levelFor(1);
  assert.equal(lot.vehicle, 'hatch');
  assert.equal(lot.obstacles.length, 0);
  assert.equal(lot.bay.face, 0);
  assert.ok(Math.abs(lot.bay.x + lot.bay.w / 2 - lot.start.x) < 0.01, 'bay is straight ahead');
});

test('driving the trail of level 1 completes every tip in order', () => {
  const lot = m.levelFor(1);
  const trail = m.tracePlan(lot, m.planFor(1));
  const c = { tip: 0, moved: 0, routeAt: 0 };
  const seen = [];
  // replay the robot's moves frame by frame, tracking exactly like the game screen does
  const plan = { prims: m.planFor(1), route: trail };
  let d = m.newDrive(lot);
  const total = plan.prims.reduce((a, p) => a + Math.abs(p.ds), 0);
  let rolled = 0;
  while (d.state === 'driving' && d.time < 60) {
    const before = d;
    const left = total - rolled;
    const want = left <= 0.004 ? 0 : Math.min(1.4, Math.sqrt(2 * 1.5 * left) + 0.04);
    d = m.step(lot, d, 0, Math.max(-1, Math.min(1, (want - d.v) * 4)));
    rolled += Math.abs(d.v) * m.STEP;
    c.moved += Math.hypot(d.pose.x - before.pose.x, d.pose.y - before.pose.y);
    c.routeAt = Math.max(c.routeAt, m.routeProgress(trail, d.pose));
    while (c.tip < TIPS.length && coachDone(TIPS[c.tip], { moved: c.moved, routeAt: c.routeAt, parked: d.state === 'parked' })) seen.push(TIPS[c.tip++]);
  }
  assert.equal(d.state, 'parked');
  assert.deepEqual(seen, TIPS);
});

test('every tip has text for every control', () => {
  for (const tip of TIPS)
    for (const mode of ['wheel', 'buttons', 'joystick', 'tilt']) {
      const t = tipText(tip, mode);
      assert.ok(t.length > 20, `${tip}/${mode}`);
    }
  assert.match(tipText('drive', 'joystick'), /point|push/i);
  assert.match(tipText('drive', 'wheel'), /wheel/i);
  assert.match(tipText('drive', 'tilt'), /tilt/i);
});
