// The coached first maze: following the tips really leads to the cup, and each tip finishes for real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coachDone, TIPS, tipText } from '../src/coach.ts';
import * as m from '../src/engine/maze.ts';

test('level 1 is gentle: small, no hazards', () => {
  const l = m.levelFor(1);
  assert.ok(l.w * l.h <= 30);
  assert.equal(l.holes.length + l.keys.length + l.mud.length, 0);
});

test('driving level 1 completes every tip in order', () => {
  const l = m.levelFor(1);
  let p = m.newPlay(l);
  const c = { tip: 0, moved: 0, routeAt: 0 };
  const seen = [];
  // the robot's own steering, frame by frame, with the same tracking as the game screen
  const pts = l.route.map((cell) => m.cellCentre(l, cell));
  let i = 1;
  while (p.time < 60 && c.tip < TIPS.length) {
    const b = p.ball;
    while (i < pts.length - 1 && Math.hypot(pts[i].x - b.x, pts[i].y - b.y) < 0.22) i++;
    const dx = pts[i].x - b.x;
    const dy = pts[i].y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = Math.min(2.5, 2.2 * d + 0.4);
    const before = p.ball;
    p = m.step(l, p, ((dx / d) * want - b.vx) * 0.9, ((dy / d) * want - b.vy) * 0.9);
    c.moved += Math.hypot(p.ball.x - before.x, p.ball.y - before.y);
    c.routeAt = Math.max(c.routeAt, m.routeIndex(l, p.ball));
    if (coachDone(TIPS[c.tip], { moved: c.moved, routeAt: c.routeAt, routeLen: l.route.length, won: p.state === 'won' })) {
      seen.push(TIPS[c.tip]);
      c.tip++;
    }
  }
  assert.deepEqual(seen, TIPS);
  assert.equal(p.state, 'won');
});

test('tips speak to the chosen controls', () => {
  assert.match(tipText('move', 'tilt'), /Tilt/);
  assert.match(tipText('move', 'joystick'), /drag/);
  assert.match(tipText('move', 'buttons'), /arrow/);
  assert.ok(!coachDone('move', { moved: 0.5, routeAt: 0, routeLen: 20, won: false }));
});
