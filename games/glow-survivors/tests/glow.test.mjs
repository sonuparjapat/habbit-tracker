import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRun, step, chooseUpgrade, noMeta, starsFor, dailySeed, nightLength, hpMul, spawnRate, xpNeed,
  MAX_ENEMIES, MAX_GEMS, NIGHTS, WEAPON_MAX, PASSIVE_MAX, kindWeights, metaCost, META_MAX, makeRng,
  toughness, isHard, worldOf, WORLD_SIZE,
} from '../src/engine/glow.ts';
import { playBot, sample } from './bot.mjs';

const cfg = (night = 1, seed = 7, mode = 'night', meta = noMeta()) => ({ mode, night, seed, meta });
const winRate = (rs) => rs.filter((r) => r.won).length / rs.length;
const seeds = [21, 22, 23, 24, 25, 26];

test('the same seed and inputs give exactly the same run', () => {
  const run = () => {
    const w = createRun(cfg(3, 99));
    const rng = makeRng(5);
    for (let i = 0; i < 1500; i++) {
      if (w.state === 'levelup') chooseUpgrade(w, 0);
      step(w, { mx: Math.cos(i / 40), my: Math.sin(i / 53) + rng() * 0.1 }, 1 / 30);
    }
    return JSON.stringify([w.t, w.kills, w.player, w.enemies.length, w.gems.length, w.weapons]);
  };
  assert.equal(run(), run());
});

test('a run stays sane: no NaN, hero health in range, caps respected', () => {
  for (const [night, mode] of [[1, 'night'], [12, 'night'], [1, 'endless']]) {
    const w = createRun(cfg(night, 3, mode));
    for (let i = 0; i < 6000 && w.state !== 'lost' && w.state !== 'won'; i++) {
      if (w.state === 'levelup') chooseUpgrade(w, i % 3);
      step(w, { mx: Math.sin(i / 30), my: Math.cos(i / 21) }, 1 / 30);
      w.events.length = 0;
      assert.ok(Number.isFinite(w.player.x + w.player.y + w.player.hp), 'finite hero');
      assert.ok(w.player.hp <= w.player.maxHp + 1e-9 && w.player.hp >= 0, 'hp range');
      assert.ok(w.enemies.length <= MAX_ENEMIES + 60, `enemies ${w.enemies.length}`);
      assert.ok(w.gems.length <= MAX_GEMS, 'gems capped');
      for (const e of w.enemies) assert.ok(Number.isFinite(e.x + e.y), 'finite enemy');
    }
  }
});

test('levelling up: XP opens 3 different choices, picking one applies it and resumes play', () => {
  const w = createRun(cfg(1, 5));
  w.player.xp = w.player.need - 1;
  w.gems.push({ x: w.player.x, y: w.player.y, v: 3 });
  step(w, { mx: 0, my: 0 }, 1 / 30);
  assert.equal(w.state, 'levelup');
  assert.equal(w.options.length, 3);
  assert.equal(new Set(w.options).size, 3, 'distinct');
  const before = w.player.level;
  const pick = w.options[0];
  chooseUpgrade(w, 0);
  assert.equal(w.state, 'play');
  assert.equal(before, 2);
  const owned = pick in w.weapons ? w.weapons[pick] : w.passives[pick];
  assert.ok(owned >= 1, `${pick} applied`);
});

test('weapons and passives never exceed their maximum level; maxed upgrades turn into healing', () => {
  const w = createRun(cfg(1, 5));
  for (let i = 0; i < 80; i++) {
    w.pending = 1;
    w.state = 'play';
    w.player.xp = w.player.need;
    w.gems.push({ x: w.player.x, y: w.player.y, v: 0 });
    step(w, { mx: 0, my: 0 }, 1 / 30);
    if (w.state === 'levelup') chooseUpgrade(w, 0);
  }
  for (const v of Object.values(w.weapons)) assert.ok(v <= WEAPON_MAX);
  for (const v of Object.values(w.passives)) assert.ok(v <= PASSIVE_MAX);
});

test('the boss arrives at the end of the night and the night is only won by defeating it', () => {
  const w = createRun(cfg(1, 8));
  const len = nightLength(1);
  while (w.t < len + 1 && w.state !== 'lost') {
    if (w.state === 'levelup') chooseUpgrade(w, 0);
    w.player.hp = w.player.maxHp; // immortal for this check
    step(w, { mx: 0, my: 0 }, 1 / 30);
  }
  assert.ok(w.bossSpawned, 'boss spawned');
  assert.ok(w.enemies.some((e) => e.kind === 'boss'));
  assert.notEqual(w.state, 'won', 'not won while the boss lives');
  w.enemies.find((e) => e.kind === 'boss').hp = 0;
  step(w, { mx: 0, my: 0 }, 1 / 30);
  assert.equal(w.state, 'won');
});

test('difficulty rises night by night (the same auto-player gets less and less far)', () => {
  // "progress": a win counts 1 plus health left, a loss counts the share of the way to the boss
  const progress = (r, n) => (r.won ? 1 + r.hpLeft / 150 : Math.min(1, r.time / nightLength(n)));
  const group = (nights) => {
    const rs = nights.flatMap((n) => sample(n, seeds, { skill: 0.7 }).map((r) => progress(r, n)));
    return rs.reduce((a, b) => a + b, 0) / rs.length;
  };
  const g = [group([1, 3]), group([4, 6]), group([7, 9]), group([10, 12])];
  for (let i = 1; i < g.length; i++) assert.ok(g[i] < g[i - 1] - 0.05, `stage ${i}: ${g.map((x) => x.toFixed(2))}`);
  assert.ok(g[0] >= 1.3, 'the first nights are a win for a decent player');
  assert.ok(g[3] <= 0.85, 'the last nights are a real challenge');
  // and the numbers behind it only ever go up
  for (let n = 2; n <= NIGHTS; n++) {
    assert.ok(hpMul(n) > hpMul(n - 1) && spawnRate(n, 30) > spawnRate(n - 1, 30) && nightLength(n) >= nightLength(n - 1));
  }
});

test('permanent upgrades help (a maxed hero survives a night the plain hero usually loses)', () => {
  const full = { health: 5, damage: 5, speed: 5, magnet: 5, head: 3 };
  const plain = winRate(sample(7, seeds, { skill: 0.7 }));
  const boosted = winRate(sample(7, seeds, { skill: 0.7 }, full));
  assert.ok(boosted > plain, `${boosted} > ${plain}`);
});

test('new enemy kinds unlock as the night goes on', () => {
  const kinds = (n, t) => kindWeights(n, t).map((k) => k[0]);
  assert.deepEqual(kinds(1, 0), ['drifter']);
  assert.ok(kinds(1, 90).includes('dasher'));
  assert.ok(!kinds(2, 0).includes('shooter'), 'no shooters in the early nights');
  assert.ok(kinds(7, 0).includes('shooter') && kinds(7, 0).includes('tank'));
});

test('stars: 1 for clearing, 2 for 40% health left, 3 for 75%; none for a loss', () => {
  assert.equal(starsFor(false, 1), 0);
  assert.equal(starsFor(true, 0.1), 1);
  assert.equal(starsFor(true, 0.4), 2);
  assert.equal(starsFor(true, 0.75), 3);
});

test('endless mode never ends by itself and gets crowded as time passes', () => {
  const crowd = (t) => {
    const w = createRun(cfg(1, 31, 'endless'));
    while (w.t < t && w.state !== 'lost') {
      if (w.state === 'levelup') chooseUpgrade(w, 0);
      w.player.hp = w.player.maxHp;
      step(w, { mx: Math.sin(w.t), my: Math.cos(w.t) }, 1 / 30);
    }
    return { n: w.enemies.length, state: w.state };
  };
  const a = crowd(20);
  const b = crowd(240);
  assert.equal(b.state, 'play');
  assert.ok(b.n > a.n, `${b.n} > ${a.n}`);
});

test('the daily run is the same for everyone on a date and different on other days', () => {
  assert.equal(dailySeed('2026-12-19'), dailySeed('2026-12-19'));
  assert.notEqual(dailySeed('2026-12-19'), dailySeed('2026-12-20'));
  const a = playBot(cfg(1, dailySeed('2026-12-19'), 'daily'), { skill: 0.7 }).r;
  const b = playBot(cfg(1, dailySeed('2026-12-19'), 'daily'), { skill: 0.7 }).r;
  assert.deepEqual(a, b);
});

test('coins are earned for kills, time and wins; shop prices only go up', () => {
  const r = playBot(cfg(1, 5), { skill: 0.8 }).r;
  assert.ok(r.coins > 20);
  for (const k of Object.keys(META_MAX)) for (let l = 1; l < META_MAX[k]; l++) assert.ok(metaCost(k, l) > metaCost(k, l - 1));
  assert.ok(xpNeed(10) > xpNeed(5) && xpNeed(5) > xpNeed(2));
});

test('600 nights in worlds of 12: each world climbs, starts a bit tougher than the last, and ends on its hardest night', () => {
  assert.ok(NIGHTS >= 500, 'at least 500 nights');
  for (let n = 1; n <= 12; n++) assert.equal(toughness(n), n, 'the first 12 nights keep their tested tuning');
  const worlds = Math.ceil(NIGHTS / WORLD_SIZE);
  for (let w = 1; w < worlds; w++) {
    const first = w * WORLD_SIZE + 1;
    const last = Math.min(NIGHTS, first + WORLD_SIZE - 1);
    for (let n = first + 1; n <= last; n++) assert.ok(toughness(n) > toughness(n - 1), `night ${n} is tougher than night ${n - 1}`);
    if (w > 1) assert.ok(toughness(first) > toughness(first - WORLD_SIZE), `world ${w + 1} starts tougher than world ${w}`);
    assert.ok(isHard(last) && worldOf(last) === w, `night ${last} is the Hard boss night of world ${w + 1}`);
  }
  // it levels off, so the last nights stay winnable
  assert.ok(toughness(NIGHTS) < 16);
});

test('a strong hero with full upgrades can still win the late Hard nights', () => {
  const full = { health: 5, damage: 5, speed: 5, magnet: 5, head: 3 };
  for (const n of [240, NIGHTS]) {
    const wins = winRate(sample(n, seeds, { skill: 0.9 }, full));
    assert.ok(wins >= 0.33, `night ${n}: won ${wins}`);
  }
});
