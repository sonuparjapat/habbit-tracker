// Marblewood engine tests: every maze is driven to the goal by the robot, difficulty rises, physics rules hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/engine/maze.ts';

const levels = Array.from({ length: m.LEVELS }, (_, i) => m.levelFor(i + 1));

test('all 600 mazes are built, and the robot driver finishes every one', () => {
  for (const l of levels) {
    assert.ok(l.par > 0, `level ${l.num} has a par`);
    const run = m.drive(l);
    assert.ok(run.won, `level ${l.num} drivable`);
    assert.ok(run.time < l.par, `level ${l.num}: robot ${run.time.toFixed(1)}s within par ${l.par}s`);
  }
});

test('mazes are the same on every phone (seeded)', () => {
  m.levelFor(1);
  const again = m.generateLevel(77);
  assert.deepEqual(again, levels[76]);
});

test('sideways (turned) mazes can be finished too', () => {
  for (const n of [1, 12, 33, 57, 75, 99, 150, 260, 444, 600]) {
    const t = m.transpose(levels[n - 1]);
    assert.equal(t.w, levels[n - 1].h);
    assert.ok(m.drive(t).won, `turned level ${n}`);
  }
});

test('start and goal are apart, and no hole sits on the start, the goal or a key', () => {
  for (const l of levels) {
    assert.ok(Math.hypot(l.start.x - l.goal.x, l.start.y - l.goal.y) >= 2, `level ${l.num} goal not next to start`);
    for (const h of l.holes) {
      for (const p of [l.start, l.goal, ...l.keys]) assert.ok(Math.hypot(h.x - p.x, h.y - p.y) > 0.45, `level ${l.num}: hole too close`);
    }
  }
});

test('difficulty rises: longer, trickier mazes later on, and Hard levels are harder than their neighbours', () => {
  const avg = (a, b, f) => levels.slice(a - 1, b).reduce((s, l) => s + f(l), 0) / (b - a + 1);
  const effort = m.toughness;
  const blocks = [[1, 10], [11, 50], [51, 120], [121, 250], [251, 400], [401, 600]].map(([a, b]) => avg(a, b, effort));
  for (let i = 1; i < blocks.length; i++) assert.ok(blocks[i] >= blocks[i - 1] - 0.5, `block ${i}: ${blocks.map((b) => b.toFixed(1))}`);
  let hard = 0;
  let harder = 0;
  for (const l of levels) {
    if (!l.hard || l.num >= m.LEVELS) continue;
    hard++;
    const around = (effort(levels[l.num - 2]) + effort(levels[l.num])) / 2;
    if (effort(l) >= around) harder++;
  }
  assert.ok(harder / hard >= 0.8, `hard levels harder: ${harder}/${hard}`);
  assert.equal(levels[0].holes.length, 0, 'level 1 has no holes');
});

test('each new twist is introduced once, on its own level, and the early levels all differ', () => {
  const news = levels.filter((l) => l.news).map((l) => [l.num, l.news]);
  assert.deepEqual(news, [[3, 'gems'], [4, 'ice'], [5, 'boost'], [6, 'holes'], [7, 'flip'], [8, 'big'], [9, 'mud'], [10, 'boss'], [11, 'dark'], [12, 'keys'], [13, 'corners'], [18, 'loops']]);
  // the twist is really there on its level
  const at = (n) => levels[n - 1];
  assert.equal(at(3).gems.length, 1);
  assert.ok(at(4).ice.length > 0);
  assert.equal(at(5).boosts.length, 2);
  assert.ok(at(6).holes.length > 0);
  assert.ok(at(7).flip);
  assert.ok(at(8).r > 0.3);
  assert.ok(at(9).mud.length > 0);
  assert.ok(at(11).dark);
  assert.equal(at(12).keys.length, 1);
  assert.ok(at(13).holes.length > 0);
  // no twist on a Hard level, every early level plays differently from the one before
  for (const l of levels) if (l.hard && !l.boss) assert.equal(l.news, null, `level ${l.num}: no new twist on a Hard level`);
  const look = (l) => JSON.stringify([l.gems.length, l.ice.length > 0, l.boosts.length, l.holes.length > 0, l.flip, l.r, l.mud.length > 0, l.boss, l.dark, l.keys.length, l.hard]);
  for (let n = 3; n <= 20; n++) assert.notEqual(look(at(n)), look(at(n - 1)), `level ${n} plays differently from level ${n - 1}`);
  // every 10th level is a Grand Maze; after 20 every level has a twist
  for (let n = 10; n <= 600; n += 10) assert.ok(at(n).boss && at(n).gems.length >= 2 && at(n).boosts.length >= 2, `level ${n} is a grand maze`);
  for (let n = 21; n <= 600; n++) {
    const l = at(n);
    assert.ok(l.gems.length || l.ice.length || l.boosts.length || l.flip || l.dark || l.r > 0.3, `level ${n} has a twist`);
  }
});

test('physics: gems shut the cup, ice slides, boost pads push', () => {
  const base = { ...levels[2] };
  // with a gem left, rolling over the goal does not win
  let p = m.newPlay(base);
  p = { ...p, ball: { x: base.goal.x, y: base.goal.y, vx: 0, vy: 0 } };
  assert.notEqual(m.step(base, p, 0, 0).state, 'won', 'cup is shut while a gem is out');
  p = { ...p, gems: base.gems.map(() => true) };
  assert.equal(m.step(base, p, 0, 0).state, 'won', 'and opens once every gem is taken');
  // ice: a rolling marble keeps far more speed than on wood
  const flat = { ...levels[0], walls: [], holes: [], mud: [], ice: [], boosts: [], gems: [], keys: [] };
  const icy = { ...flat, ice: [...Array(flat.w * flat.h).keys()] };
  const roll = (l) => {
    let q = { ...m.newPlay(l), ball: { x: 1.5, y: 1.5, vx: 3, vy: 0 } };
    for (let i = 0; i < 60; i++) q = m.step(l, q, 0, 0);
    return q.ball.vx;
  };
  assert.ok(roll(icy) > roll(flat) * 1.3, 'ice keeps the speed');
  // a boost pad pushes a resting marble
  const cell = 1 * flat.w + 1;
  const pad = { ...flat, boosts: [{ cell, dx: 1, dy: 0 }] };
  let q = { ...m.newPlay(pad), ball: { x: 1.5, y: 1.5, vx: 0, vy: 0 } };
  for (let i = 0; i < 10; i++) q = m.step(pad, q, 0, 0);
  assert.ok(q.ball.vx > 0.5, 'the pad pushes the marble along');
});

test('physics: with no tilt the marble slows to a stop and never leaves the board', () => {
  const l = levels[40];
  let p = { ...m.newPlay(l), ball: { ...l.start, vx: 5, vy: -4 } };
  for (let i = 0; i < 120 * 8; i++) p = m.step(l, p, 0, 0);
  assert.ok(Math.hypot(p.ball.vx, p.ball.vy) < 0.05, 'stopped');
  // full tilt into a corner for 10 seconds
  p = m.newPlay(l);
  for (let i = 0; i < 1200; i++) {
    p = m.step(l, p, -1, -1);
    assert.ok(p.ball.x >= m.R - 1e-9 && p.ball.y >= m.R - 1e-9 && p.ball.x <= l.w && p.ball.y <= l.h);
  }
});

test('physics: holes send the marble back to the start; a fall counts', () => {
  const l = levels.find((x) => x.holes.length > 0);
  const h = l.holes[0];
  let p = { ...m.newPlay(l), ball: { x: h.x + 0.05, y: h.y, vx: 0, vy: 0 } };
  p = m.step(l, p, 0, 0);
  assert.equal(p.state, 'fell');
  assert.equal(p.falls, 1);
  for (let i = 0; i < 120; i++) p = m.step(l, p, 0, 0);
  assert.equal(p.state, 'rolling');
  assert.deepEqual([p.ball.x, p.ball.y], [l.start.x, l.start.y]);
});

test('physics: a door blocks the marble until its key is taken', () => {
  const l = levels.find((x) => x.keys.length > 0);
  const door = l.walls.find((w) => w.door);
  const across = door.x1 === door.x2;
  // sit the marble against the door and push through it
  const mid = { x: (door.x1 + door.x2) / 2, y: (door.y1 + door.y2) / 2 };
  const push = (taken) => {
    let p = { ...m.newPlay(l), keys: l.keys.map(() => taken), ball: { x: across ? mid.x - 0.45 : mid.x, y: across ? mid.y : mid.y - 0.45, vx: 0, vy: 0 } };
    const startSide = across ? p.ball.x < door.x1 : p.ball.y < door.y1;
    for (let i = 0; i < 240; i++) p = m.step(l, p, across ? 1 : 0, across ? 0 : 1);
    const nowSide = across ? p.ball.x < door.x1 : p.ball.y < door.y1;
    return startSide !== nowSide || p.state !== 'rolling';
  };
  assert.equal(push(false), false, 'shut door holds');
  assert.equal(push(true), true, 'open door lets it through');
});

test('stars: no falls within par is 3', () => {
  const l = levels[20];
  assert.equal(m.starsFor(l, l.par - 1, 0), 3);
  assert.equal(m.starsFor(l, l.par + 1, 0), 2);
  assert.equal(m.starsFor(l, l.par, 1), 2);
  assert.equal(m.starsFor(l, l.par * 3, 4), 1);
});

test('daily maze: the same for everyone on a date, different the next day, and drivable', () => {
  const a = m.dailyLevel('2026-12-20');
  assert.deepEqual(m.generateLevel(120 + (m.dailySeed('2026-12-20') % 200), m.dailySeed('2026-12-20'), 'D').walls, a.walls);
  assert.notDeepEqual(m.dailyLevel('2026-12-21').walls, a.walls);
  assert.ok(m.drive(a).won);
});
