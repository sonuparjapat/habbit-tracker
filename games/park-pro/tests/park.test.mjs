// Park Pro engine: every stored level really parks, difficulty rises, the physics and rules behave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/engine/park.ts';
import { DAILY_DATA, LEVEL_DATA } from '../src/engine/levels.ts';

m.setLevelTable(LEVEL_DATA, DAILY_DATA);

const effort = (n) => {
  const lot = m.levelFor(n);
  const prims = m.planFor(n);
  let cusps = 0;
  for (let i = 1; i < prims.length; i++) if (Math.sign(prims[i].ds) !== Math.sign(prims[i - 1].ds)) cusps++;
  const V = m.VEHICLES[lot.vehicle];
  const spare = Math.min(lot.bay.w, lot.bay.h) - V.wid; // room either side in the bay
  return lot.par + cusps * 4 + Math.max(0, 1.6 - spare) * 8;
};

test('the table has all 600 levels and the daily lots', () => {
  assert.equal(LEVEL_DATA.length, m.LEVELS);
  assert.ok(DAILY_DATA.length >= 100);
});

test('every level: the lot is sound and the robot parks it with no scratch, within par', () => {
  for (let n = 1; n <= m.LEVELS; n++) {
    const lot = m.levelFor(n);
    assert.ok(!m.collides(lot, lot.start), `level ${n}: start is clear`);
    assert.ok(lot.bay.x >= 0 && lot.bay.y >= 0 && lot.bay.x + lot.bay.w <= lot.w && lot.bay.y + lot.bay.h <= lot.h, `level ${n}: bay inside the lot`);
    const prims = m.planFor(n);
    assert.ok(prims.length > 0, `level ${n}: stored moves`);
    const { d, ok } = m.robotDrive(lot, { prims, route: [] });
    assert.ok(ok, `level ${n}: robot parked (state ${d.state}, scratches ${d.scratches})`);
    assert.equal(m.parFrom(d.time), lot.par, `level ${n}: par matches the robot`);
    assert.ok(d.time < lot.par, `level ${n}: robot within par`);
    if (lot.timed) assert.ok(lot.limit > lot.par, `level ${n}: timed limit above par`);
  }
});

test('every daily lot parks too, and differs from day to day', () => {
  for (let i = 0; i < DAILY_DATA.length; i++) {
    const lot = m.dailyLotAt(i);
    const { ok } = m.robotDrive(lot, { prims: m.dailyPlan(i), route: [] });
    assert.ok(ok, `daily ${i}`);
  }
  const a = m.dailyLot('2027-01-01'), b = m.dailyLot('2027-01-02');
  assert.notDeepEqual(a.bay, b.bay);
  assert.deepEqual(m.dailyLot('2027-01-01').bay, a.bay);
});

test('difficulty rises from block to block', () => {
  const blocks = [[1, 10], [11, 40], [41, 120], [121, 300], [301, 450], [451, 600]];
  const avg = blocks.map(([a, b]) => {
    let s = 0;
    for (let n = a; n <= b; n++) s += effort(n);
    return s / (b - a + 1);
  });
  for (let i = 1; i < avg.length; i++) assert.ok(avg[i] > avg[i - 1], `block ${i}: ${avg.map((x) => x.toFixed(1)).join(' < ')}`);
});

test('Hard levels are harder than the levels just before them', () => {
  let harder = 0, total = 0;
  for (let n = 10; n <= m.LEVELS; n += 5) {
    if (!m.isHard(n)) continue;
    total++;
    const before = [1, 2, 3, 4].map((k) => effort(n - k));
    if (effort(n) >= before.reduce((a, b) => a + b, 0) / 4) harder++;
  }
  assert.ok(harder / total >= 0.8, `${harder}/${total}`);
});

test('every new idea is introduced by a card on its first level', () => {
  for (const tw of ['rows', 'reverse', 'timed', 'side', 'parallel', 'van', 'lanes', 'truck', 'pillars', 'coins', 'night', 'mirror', 'careful', 'boss']) {
    const n = m.twistLevel(tw);
    assert.ok(n > 1 && n <= 20, `${tw} at ${n}: every idea arrives in the first 20 levels`);
    assert.equal(m.levelFor(n).news, tw);
  }
});

test('something new on every early level, bosses every 10th, twists keep mixing later', () => {
  const sig = (n) => {
    const l = m.levelFor(n);
    const e = m.extrasOf(n);
    return [l.vehicle, l.timed ? 'T' : '', l.boss ? 'B' : '', e.coins ? 'c' : '', e.night ? 'n' : '', e.mirror ? 'm' : '', e.careful ? 'k' : '', l.obstacles.length, l.news ?? ''].join('/');
  };
  const early = Array.from({ length: 18 }, (_, i) => sig(i + 3));
  assert.equal(new Set(early).size, early.length, `levels 3-20 all differ: ${early.join(' | ')}`);
  for (let n = 3; n <= 20; n++) {
    const l = m.levelFor(n);
    const e = m.extrasOf(n);
    assert.ok(l.news || l.hard || l.boss || e.coins || e.night || e.mirror || e.careful, `level ${n} brings something`);
  }
  for (let n = 10; n <= m.LEVELS; n += 10) assert.ok(m.levelFor(n).boss && m.levelFor(n).timed, `level ${n} is a timed boss`);
  // coins sit on the robot's route, so a clean drive can grab them all
  for (let n = 1; n <= m.LEVELS; n++) {
    const l = m.levelFor(n);
    if (m.extrasOf(n).coins) {
      assert.equal(l.coins.length, 3, `level ${n}: three coins`);
      for (const c of l.coins) assert.ok(c.x >= 0 && c.y >= 0 && c.x <= l.w && c.y <= l.h, `level ${n}: coin inside the lot`);
    } else assert.equal(l.coins.length, 0);
  }
  const late = Array.from({ length: 500 }, (_, i) => m.extrasOf(i + 101));
  for (const k of ['night', 'mirror', 'careful', 'coins']) assert.ok(late.filter((e) => e[k]).length >= 40, `${k} keeps coming after level 100`);
});

test('physics: rests, drives, reverses, steers', () => {
  const lot = m.buildLot(1, 0);
  let d = m.newDrive(lot);
  for (let i = 0; i < 60; i++) d = m.step(lot, d, 0, 0);
  assert.ok(Math.hypot(d.pose.x - lot.start.x, d.pose.y - lot.start.y) < 1e-9 && Math.abs(d.pose.h) < 1e-9, 'no input, no movement');
  for (let i = 0; i < 60; i++) d = m.step(lot, d, 0, 1);
  assert.ok(d.pose.y < lot.start.y - 1, 'the accelerator drives up the screen');
  const y = d.pose.y;
  for (let i = 0; i < 120; i++) d = m.step(lot, d, 0, -1);
  assert.ok(d.v < 0 && d.pose.y > y - 0.5, 'the brake stops, then reverses');
  let r = m.newDrive(lot);
  for (let i = 0; i < 90; i++) r = m.step(lot, r, 1, 0.6);
  assert.ok(r.pose.h > 0.3, 'steering right turns clockwise');
});

test('hitting something is one scratch and the car never ends up inside it', () => {
  const lot = { ...m.buildLot(1, 0), obstacles: [{ kind: 'wall', x: 0, y: 10, w: 16, h: 1 }] };
  let d = m.newDrive(lot);
  for (let i = 0; i < 600; i++) {
    d = m.step(lot, d, 0, 1);
    assert.ok(!m.collides(lot, d.pose));
  }
  assert.equal(d.scratches, 1, 'pushing into the wall counts once');
  for (let i = 0; i < 60; i++) d = m.step(lot, d, 0, -1);
  for (let i = 0; i < 200; i++) d = m.step(lot, d, 0, 1);
  assert.equal(d.scratches, 2, 'backing off and hitting again counts again');
});

test('Hard levels end after three scratches', () => {
  const n = 25;
  assert.ok(m.isHard(n));
  const lot = { ...m.levelFor(n), obstacles: [...m.levelFor(n).obstacles, { kind: 'wall', x: 0, y: m.levelFor(n).start.y - 4, w: 30, h: 0.5 }] };
  let d = m.newDrive(lot);
  for (let k = 0; k < 6 && d.state === 'driving'; k++) {
    for (let i = 0; i < 200 && d.state === 'driving'; i++) d = m.step(lot, d, 0, 1);
    for (let i = 0; i < 60 && d.state === 'driving'; i++) d = m.step(lot, d, 0, -1);
  }
  assert.equal(d.state, 'wrecked');
  assert.equal(d.scratches, 3);
});

test('stars, fair timers and the joystick', () => {
  const lot = m.levelFor(30);
  assert.equal(m.starsFor(lot, lot.par - 1, 0), 3);
  assert.equal(m.starsFor(lot, lot.par + 5, 0), 2);
  assert.equal(m.starsFor(lot, 10, 2), 2);
  assert.equal(m.starsFor(lot, 10, 3), 1);
  const timed = m.levelFor(m.twistLevel('timed'));
  assert.ok(timed.timed && timed.limit > 0);
  assert.equal(m.timeFor(timed, 1), Math.round(timed.limit * 1.25));
  assert.equal(m.timeFor(timed, 2), Math.round(timed.limit * 1.5));
  const p = { x: 5, y: 5, h: 0 };
  const ahead = m.stickToDrive(p, 0, -1, 0);
  assert.ok(ahead.throttle > 0.9 && Math.abs(ahead.steer) < 0.01);
  const right = m.stickToDrive(p, 1, -1, 0);
  assert.ok(right.steer > 0.9 && right.throttle > 0);
  const behind = m.stickToDrive(p, 0, 1, 0);
  assert.ok(behind.throttle < -0.9);
});

test('moves pack and unpack exactly', () => {
  const prims = [{ ds: 0.6, steer: -1 }, { ds: -0.6, steer: 0.5 }, { ds: 2.37, steer: 0 }, { ds: -1.05, steer: 0 }];
  assert.deepEqual(m.unpackPrims(m.packPrims(prims)), prims);
});
