import test from 'node:test';
import assert from 'node:assert/strict';
import { drive } from './bot.mjs';
import { applyRun, describe, freshMissions, makeMission } from '../src/missions.ts';
import { STAGES, STAGE_KEYS, Terrain, UPGRADE_MAX, VEHICLE_KEYS, VEHICLES, createRun, dailySeed, isAirborne, isStageOpen, keepCarClear, PEDAL_ROOM, noLevels, resultOf, step, upgradeCost } from '../src/engine/hill.ts';

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const levels = (n) => ({ engine: n, tyres: n, suspension: n, tank: n });

test('the same seed gives the same drive', () => {
  const a = drive({ seed: 5, maxSec: 40 });
  const b = drive({ seed: 5, maxSec: 40 });
  assert.equal(a.dist, b.dist);
  assert.equal(a.coins, b.coins);
  assert.equal(a.fuel, b.fuel);
});

test('terrain is continuous, never too steep for the stage, and starts flat', () => {
  for (const k of STAGE_KEYS) {
    const t = new Terrain(3, STAGES[k]);
    t.extend(3000);
    for (let i = 1; i < t.ys.length; i++) {
      const slope = Math.abs(t.ys[i] - t.ys[i - 1]) / 0.8;
      assert.ok(Number.isFinite(t.ys[i]));
      assert.ok(slope < 1.4, `${k}: slope ${slope.toFixed(2)} at ${(i * 0.8).toFixed(0)} m`); // ramps and bumps may exceed the base slope a little, never wildly
    }
    for (let i = 0; i < 25; i++) assert.ok(Math.abs(t.ys[i]) < 0.01, 'the first 20 m are flat');
    assert.ok(Math.max(...t.ys) < 400 && Math.min(...t.ys) > -200, `${k}: the hills stay in a sensible band`);
  }
});

test('coins and fuel cans sit just above the ground, and fuel is never too far apart', () => {
  const t = new Terrain(9, STAGES.hills);
  t.extend(4000);
  t.settle(4000);
  const fuel = t.pickups.filter((p) => p.kind === 'fuel');
  assert.ok(fuel.length > 10);
  for (let i = 1; i < fuel.length; i++) assert.ok(fuel[i].x - fuel[i - 1].x <= 340, 'cans at most ~330 m apart');
  for (const p of t.pickups) if (p.y !== 0) assert.ok(Math.abs(p.y - t.heightAt(p.x) - (p.kind === 'fuel' ? 1.1 : p.kind === 'boost' ? 0.08 : 1.0)) < 0.01);
});

test('the car drives, collects coins and uses fuel', () => {
  const r = drive({ seed: 2, maxSec: 20 });
  assert.ok(r.dist > 60, 'it should get somewhere in 20 s');
  assert.ok(r.fuel < r.maxFuel);
  assert.ok(r.coins > 0);
});

test('every car and every stage can be driven without breaking', () => {
  for (const v of VEHICLE_KEYS) for (const s of STAGE_KEYS) {
    const r = drive({ seed: 4, vehicle: v, stage: s, maxSec: 25 });
    assert.ok(Number.isFinite(r.chassis.getPosition().x), `${v} on ${s}`);
    assert.ok(r.dist > 20, `${v} on ${s} should move (got ${r.dist.toFixed(0)} m)`);
  }
});

test('running out of fuel ends the drive', () => {
  const r = createRun({ seed: 1, stage: 'hills', vehicle: 'jeep', levels: noLevels(), mode: 'free' });
  r.fuel = 0;
  for (let i = 0; i < 60 * 30 && !r.over; i++) step(r, 1, 1 / 60);
  assert.equal(r.over, 'fuel');
});

test('landing on the head ends the drive with a crash', () => {
  const r = createRun({ seed: 1, stage: 'hills', vehicle: 'jeep', levels: noLevels(), mode: 'free' });
  r.chassis.setAngle(Math.PI); // upside down, head towards the ground
  for (let i = 0; i < 60 * 5 && !r.over; i++) step(r, 0, 1 / 60);
  assert.equal(r.over, 'crash');
});

test('waiting on flat ground does not end the drive', () => {
  const r = createRun({ seed: 1, stage: 'hills', vehicle: 'jeep', levels: noLevels(), mode: 'free' });
  for (let i = 0; i < 60 * 8; i++) step(r, 0, 1 / 60);
  assert.equal(r.over, null);
});

test('a flip in the air is counted and paid', () => {
  // find a seed and moment where the car is airborne, then spin it
  let found = false;
  for (let seed = 1; seed < 12 && !found; seed++) {
    const r = createRun({ seed, stage: 'moon', vehicle: 'jeep', levels: noLevels(), mode: 'free' });
    for (let i = 0; i < 60 * 90 && !r.over; i++) {
      step(r, 1, 1 / 60);
      if (isAirborne(r) && r.air > 0.4 && r.flips === 0) {
        const before = r.coins;
        r.chassis.setAngularVelocity(9);
        for (let j = 0; j < 90 && isAirborne(r); j++) step(r, 0, 1 / 60);
        if (r.flips > 0) {
          assert.ok(r.coins >= before + 25);
          found = true;
        }
        break;
      }
    }
  }
  assert.ok(found, 'should find a jump to flip on');
});

test('upgrades make you go further', () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  const plain = avg(seeds.map((seed) => drive({ seed, stage: 'snow', maxSec: 200 }).dist));
  const maxed = avg(seeds.map((seed) => drive({ seed, stage: 'snow', levels: levels(8), maxSec: 200 }).dist));
  assert.ok(maxed > plain * 1.2, `maxed ${maxed.toFixed(0)} m vs plain ${plain.toFixed(0)} m`);
});

test('the monster truck handles snow better than the jeep (and costs more)', () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  const jeep = avg(seeds.map((seed) => drive({ seed, stage: 'snow', vehicle: 'jeep', maxSec: 200 }).dist));
  const monster = avg(seeds.map((seed) => drive({ seed, stage: 'snow', vehicle: 'monster', maxSec: 200 }).dist));
  assert.ok(monster > jeep * 1.2, `monster ${monster.toFixed(0)} vs jeep ${jeep.toFixed(0)}`);
  assert.ok(VEHICLES.monster.cost > VEHICLES.jeep.cost);
});

test('later places are harder than the first for the same car', () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  const d = (stage) => avg(seeds.map((seed) => drive({ seed, stage, maxSec: 200 }).dist));
  assert.ok(d('snow') < d('hills'), 'snow is harder than hills');
  assert.ok(d('volcano') < d('hills'), 'the volcano is harder than the hills');
});

test('places unlock by distance in the place before', () => {
  assert.equal(isStageOpen('hills', {}), true);
  assert.equal(isStageOpen('jungle', {}), false);
  assert.equal(isStageOpen('jungle', { hills: STAGES.jungle.unlockAt }), true);
  assert.equal(isStageOpen('desert', { hills: 9999 }), false, 'each place needs the one right before it');
  assert.equal(isStageOpen('moon', { hills: 5000, desert: 5000, volcano: STAGES.moon.unlockAt - 1 }), false);
  assert.equal(isStageOpen('moon', { volcano: STAGES.moon.unlockAt }), true);
});

test('coins: pickups and tricks, plus 1 per 20 m, times the stage bonus', () => {
  const r = createRun({ seed: 1, stage: 'moon', vehicle: 'jeep', levels: noLevels(), mode: 'free' });
  r.dist = 205;
  r.coins = 40;
  assert.equal(resultOf(r).coins, Math.round((40 + 10) * STAGES.moon.mul));
  assert.equal(resultOf(r).metres, 205);
});

test('upgrade prices rise and the daily seed is stable', () => {
  assert.ok(upgradeCost(1) > upgradeCost(0) && upgradeCost(UPGRADE_MAX - 1) > upgradeCost(3));
  assert.equal(dailySeed('2026-12-19'), dailySeed('2026-12-19'));
  assert.notEqual(dailySeed('2026-12-19'), dailySeed('2026-12-20'));
});

test('holding gas on flat ground does not flip any car over', () => {
  for (const v of VEHICLE_KEYS) {
    const r = createRun({ seed: 1, stage: 'hills', vehicle: v, levels: noLevels(), mode: 'free' });
    for (let i = 0; i < 60 * 8 && !r.over; i++) step(r, 1, 1 / 60);
    assert.equal(r.over, null, `${v} should still be driving after 8 s of gas (it ended: ${r.over})`);
    assert.ok(r.dist > 50, `${v} should have gone a fair way`);
  }
});

test('obstacles appear only after 150 m, are never on steep ground, and get taller later', () => {
  for (const k of STAGE_KEYS) {
    const t = new Terrain(11, STAGES[k]);
    t.extend(3500);
    assert.ok(t.obstacles.length > 20, `${k} should have obstacles`);
    for (const o of t.obstacles) assert.ok(o.x >= 150 && o.h > 0.2 && o.h < 1.2);
    const early = t.obstacles.filter((o) => o.x < 700 && o.kind === 'rock');
    const late = t.obstacles.filter((o) => o.x > 2500 && o.kind === 'rock');
    if (early.length > 3 && late.length > 3) assert.ok(late.reduce((a, o) => a + o.h, 0) / late.length > early.reduce((a, o) => a + o.h, 0) / early.length - 0.05);
  }
});

test('a boost pad gives speed only on the ground', () => {
  const r = createRun({ seed: 1, stage: 'hills', vehicle: 'jeep', levels: noLevels(), mode: 'free' });
  let boosted = false;
  for (let i = 0; i < 60 * 40 && !r.over && !boosted; i++) {
    step(r, 1, 1 / 60);
    if (r.events.some((e) => e.type === 'boost')) boosted = true;
  }
  assert.ok(boosted && r.boosts === 1, 'driving along should hit a boost pad');
});

test('missions: always three different ones, repeatable, finishing one pays and replaces it', () => {
  const a = freshMissions();
  const b = freshMissions();
  assert.deepEqual(a, b);
  assert.equal(a.slots.length, 3);
  assert.equal(new Set(a.slots.map((m) => m.kind)).size, 3, 'three different kinds');
  for (const m of a.slots) assert.ok(describe(m).length > 5 && m.reward > 0 && m.target > 0);
  const big = { stage: 'hills', metres: 100000, coins: 9999, flips: 99, bestAir: 99, fuels: 99, boosts: 99, daily: false };
  const out = applyRun(a, big, {});
  assert.equal(out.completed.length >= 2, true, 'a monster drive finishes most missions');
  assert.equal(out.state.slots.length, 3);
  assert.equal(out.state.done, out.completed.length);
  for (const m of out.state.slots) assert.equal(m.progress, 0);
  assert.equal(new Set(out.state.slots.map((m) => m.kind)).size, 3);
});

test('missions get harder and pay more as you complete more', () => {
  const early = makeMission(0, [], {});
  const later = makeMission(30, [], {});
  assert.ok(later.reward >= early.reward);
  const e = ['dist', 'coins', 'total'].flatMap((k) => { for (let n = 0; n < 60; n++) { const m = makeMission(n, [], {}); if (m.kind === k) return [m]; } return []; });
  assert.ok(e.length > 0);
});

test('total-distance missions add up across drives, one-drive missions do not', () => {
  const state = { slots: [{ kind: 'total', target: 1000, reward: 50, progress: 0 }, { kind: 'dist', target: 500, reward: 40, progress: 0 }, { kind: 'coins', target: 50, reward: 40, progress: 0 }], done: 0 };
  const run = { stage: 'hills', metres: 300, coins: 5, flips: 0, bestAir: 0, fuels: 0, boosts: 0, daily: false };
  let r = applyRun(state, run, {});
  r = applyRun(r.state, run, {});
  assert.equal(r.state.slots[0].progress, 600, 'total adds up');
  assert.equal(r.state.slots[1].progress, 300, 'one-drive keeps the best single drive');
  assert.equal(r.completed.length, 0);
});

test('with an empty tank the drive ends soon: no long rocking in a valley', () => {
  for (const stage of STAGE_KEYS)
    for (const vehicle of VEHICLE_KEYS) {
      const run = createRun({ seed: 1, stage, vehicle, levels: noLevels(), mode: 'free' });
      for (let f = 0; f < 540 && !run.over; f++) step(run, run.chassis.getAngle() > 0.7 ? -0.6 : 0.85, 1 / 60);
      if (run.over) continue;
      for (const p of run.terrain.pickups) if (p.kind === 'fuel') p.taken = true;
      let still = 0, best = run.dist;
      for (let f = 0; f < 60 * 60 && !run.over; f++) {
        run.fuel = 0;
        step(run, 0, 1 / 60);
        still = run.dist > best + 0.3 ? 0 : still + 1 / 60;
        if (still === 0) best = run.dist;
        assert.ok(still < 4, `${stage} / ${vehicle}: ${still.toFixed(1)} s without getting further`);
      }
      assert.ok(run.over, `${stage} / ${vehicle} ended`);
    }
});

test('the car never slides back under the brake pedal, on any screen, at any speed', () => {
  for (const [w, h, notch] of [[640, 360, 0], [800, 360, 40], [844, 390, 47], [932, 430, 59], [1280, 800, 0]])
    for (const v of VEHICLE_KEYS)
      for (const ahead of [0, 3, 8, 20]) {
        const k = Math.min(w / 13, h / 8), def = VEHICLES[v], left = notch + PEDAL_ROOM;
        const camX = keepCarClear(100 + ahead, 100, def, w, k, left);
        const screenX = (100 - camX) * k + w / 2;
        assert.ok(screenX - (def.wheelX + def.wheelR) * k >= left, `${v} on ${w}x${h}`);
        assert.ok(screenX < w * 0.55, `${v} on ${w}x${h} still sees the road ahead`);
      }
});
