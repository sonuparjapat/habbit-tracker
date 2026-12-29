// Night twists: every early night brings something new, and each twist really does what its card says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { METEOR, NIGHTS, chooseUpgrade, createRun, dailySeed, heroR, lengthWith, nightLength, noMeta, runTwists, spawnEnemy, step } from '../src/engine/glow.ts';
import { BOSSES, TWISTS, bossOf, endlessTwists, twistsOf } from '../src/engine/twists.ts';
import { sample } from './bot.mjs';

const DT = 1 / 60;
const still = { mx: 0, my: 0 };
const run = (night, seed = 3, mode = 'night') => {
  const w = createRun({ mode, night, seed, meta: noMeta() });
  while (w.state === 'levelup') chooseUpgrade(w, 0);
  return w;
};
/** Steps the run with an immortal hero, noting every event. */
const play = (w, seconds, input = still, each = () => {}) => {
  const seen = new Set();
  for (let t = 0; t < seconds && w.state !== 'won' && w.state !== 'lost'; t += DT) {
    if (w.state === 'levelup') chooseUpgrade(w, 0);
    w.player.hp = w.player.maxHp;
    step(w, input, DT);
    w.events.forEach((e) => seen.add(e));
    w.events.length = 0;
    each(w);
  }
  return seen;
};

test('something new on every night from 2 to 13, no two nights in a row alike, twin bosses end every world', () => {
  const met = new Set();
  assert.deepEqual(twistsOf(1), []);
  for (let n = 2; n <= 13; n++) {
    assert.ok(twistsOf(n).some((t) => !met.has(t)), `night ${n} has nothing new`);
    twistsOf(n).forEach((t) => met.add(t));
  }
  assert.equal(met.size, Object.keys(TWISTS).length, 'every twist is met early');
  for (let n = 2; n <= NIGHTS; n++) {
    assert.ok(twistsOf(n).length > 0 && twistsOf(n).every((t) => TWISTS[t]), `night ${n}`);
    assert.notEqual(twistsOf(n).join(), twistsOf(n - 1).join(), `nights ${n - 1} and ${n} are the same`);
    if (n % 12 === 0) assert.ok(twistsOf(n).includes('twins'), `night ${n} ends a world`);
  }
  assert.equal(new Set([1, 2, 3, 4].map(bossOf)).size, BOSSES.length, 'four nights, four bosses');
});

test('power orbs: the star destroys what it touches, freeze stops everyone, nova clears, heart heals', () => {
  const use = (kind, setup = () => {}) => {
    const w = run(2);
    setup(w);
    w.drops.push({ x: w.player.x, y: w.player.y, kind, life: 5 });
    step(w, still, DT);
    return w;
  };
  const near = (w) => spawnEnemy(w, 'tank', w.player.x + 20, w.player.y, 1);
  const star = use('star', near);
  assert.ok(star.star > 5 && star.kills === 1 && star.player.hp === star.player.maxHp);
  const ice = use('freeze', (w) => spawnEnemy(w, 'drifter', 100, 0, 1));
  const x = ice.enemies[0].x;
  step(ice, still, DT);
  assert.equal(ice.enemies[0].x, x, 'frozen enemies stand still');
  assert.ok(use('nova', (w) => spawnEnemy(w, 'drifter', 100, 0, 1)).kills === 1);
  assert.equal(use('heart', (w) => (w.player.hp = 50)).player.hp, 75);
  assert.ok(use('magnet', (w) => w.gems.push({ x: 300, y: 0, v: 1 })).gems[0].x < 300, 'far gems fly in');
  assert.ok(play(run(2), 30).has('drop'), 'orbs appear by themselves');
});

test('the gold imp runs away and pays 10 coins', () => {
  const w = run(3);
  const e = spawnEnemy(w, 'imp', 60, 0, 1);
  e.timer = 9;
  w.weapons.spark = 0;
  step(w, still, DT);
  assert.ok(e.x > 60, 'it runs away');
  e.hp = 0;
  step(w, still, DT);
  assert.equal(w.bonus, 10);
  assert.ok(play(run(3), 30).has('imp'));
});

test('a stampede warns first, then crosses the screen with a gap to stand in', () => {
  const w = run(4);
  let warned = 0;
  let wall = null;
  play(w, 30, still, () => {
    if (w.herd.warn > 0) warned += DT;
    const r = w.enemies.filter((e) => e.kind === 'runner');
    if (!wall && r.length) wall = r.map((e) => e.y - w.player.y).sort((a, b) => a - b);
  });
  assert.ok(warned > 1.5, `warning lasted ${warned.toFixed(2)}s`);
  const gaps = wall.slice(1).map((y, i) => y - wall[i]);
  assert.ok(Math.max(...gaps) > 90, 'there is a hole to stand in');
  assert.ok(wall.length > 8);
});

test('meteors warn, then hurt enemies a lot and the hero a little', () => {
  const w = run(5);
  w.weapons.spark = 0;
  const e = spawnEnemy(w, 'splitter', w.player.x + 30, w.player.y, 1);
  e.speed = 0;
  w.meteors.push({ x: w.player.x, y: w.player.y, t: DT / 2 });
  const hp = w.player.hp;
  step(w, still, DT);
  assert.equal(w.player.hp, hp - METEOR.dmg);
  assert.ok(e.hp <= 0);
  assert.ok(METEOR.warn >= 1, 'enough time to walk out');
});

test('giant, tiny, ice, ring, rush, mirror and twins do what they say', () => {
  assert.ok(heroR(run(7)) > heroR(run(1)) && heroR(run(13)) < heroR(run(1)));
  assert.ok(run(13).player.maxHp < run(1).player.maxHp);
  const slide = run(8);
  play(slide, 1, { mx: 1, my: 0 });
  const x = slide.player.x;
  play(slide, 0.3);
  assert.ok(slide.player.x > x + 10, 'the hero slides on after letting go');
  const ring = run(9);
  ring.player.x = 2000;
  const hp = ring.player.hp;
  for (let i = 0; i < 60; i++) step(ring, still, DT);
  assert.ok(ring.player.hp < hp - 4, 'the dark outside the ring burns');
  assert.ok(lengthWith(10, twistsOf(10)) < nightLength(10) * 0.6);
  const flip = run(11);
  const seen = play(flip, 10);
  assert.ok(seen.has('flip-on') && flip.flipped);
  const fx = flip.player.x;
  step(flip, { mx: 1, my: 0 }, DT);
  assert.ok(flip.player.x < fx, 'right goes left under the spell');
  const twins = run(12);
  twins.t = 9999;
  step(twins, still, DT);
  const bosses = twins.enemies.filter((e) => e.kind === 'boss');
  assert.equal(bosses.length, 2);
  bosses[0].hp = 0;
  step(twins, still, DT);
  assert.equal(twins.state, 'play', 'one twin is left');
  bosses[1].hp = 0;
  step(twins, still, DT);
  assert.equal(twins.state, 'won');
});

test('all four bosses attack, and endless brings a new event every 45 seconds', () => {
  for (let b = 0; b < 4; b++) {
    const w = run(1);
    w.weapons.spark = 0;
    w.t = 9999;
    step(w, still, DT);
    const e = w.enemies.find((q) => q.kind === 'boss');
    e.boss = b;
    let shots = 0;
    play(w, 8, still, () => (shots = Math.max(shots, w.eshots.length)));
    assert.ok(shots >= 3, `${BOSSES[b].name} fired ${shots}`);
  }
  assert.deepEqual(endlessTwists(1, 10), []);
  for (let t = 45; t < 3000; t += 45) assert.notEqual(endlessTwists(5, t).join(), endlessTwists(5, t + 45).join(), `at ${t}s`);
  assert.ok(play(run(1, 5, 'endless'), 60).has('twist'));
  const s = dailySeed('2026-12-28');
  assert.deepEqual(runTwists({ mode: 'daily', night: 4, seed: s }), runTwists({ mode: 'daily', night: 4, seed: s }));
});

test('no twist makes an early night a wall: a decent player can win every one of the first 13', () => {
  const low = { health: 2, damage: 2, speed: 2, magnet: 2, head: 0 };
  for (let n = 2; n <= 13; n++) {
    const wins = sample(n, [51, 52, 53, 54, 55, 56], { skill: 0.9 }, low).filter((r) => r.won).length;
    assert.ok(wins >= 1, `night ${n} (${twistsOf(n)}): nobody won`);
  }
});
