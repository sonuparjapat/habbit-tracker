// The rules of the path, and proof that every level can be finished. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAST_T, DT, LEVELS, TWISTS, dailyLevel, difficulty, endlessLevel, extendEndless, feed, isBoss, levelFor, newRun, reactionFor, robot, speedFor, starsFor, step, trainingLevel, twistsFor } from '../src/engine/run.ts';
import { NEWS } from '../src/news.ts';

/** A tiny path with just the given obstacles. */
const path = (obs, more = {}) => ({ id: 't', n: 1, v: 10, picks: [], zones: [], finish: 200, script: [], world: 0, boss: false, beast: false, coins: 0, coinPar: 0, orbs: 0, news: null, tw: [], ...more, obs: obs.map((o) => ({ lane: 0, len: 0.6, ...o })) });
/** Runs a path and makes each move at its place. */
function play(lv, moves = [], hearts = 3) {
  const r = newRun({ ...lv, script: moves.map(([z, m]) => ({ z, m })) }, hearts);
  const at = { i: 0 }, evs = [];
  while (!r.won && !r.over && r.t < 60) {
    feed(r, at);
    step(r);
    evs.push(...r.events);
  }
  return { r, evs, kinds: evs.map((e) => e.type) };
}
const J = 40.3 - (10 * 0.64) / 2;

test('jump clears a log, slide goes under a beam, a change of lane passes a stone', () => {
  assert.equal(play(path([{ k: 'low', z: 40 }]), [[J, 'U']]).r.hits, 0);
  assert.equal(play(path([{ k: 'low', z: 40 }])).r.hits, 1);
  assert.equal(play(path([{ k: 'low', z: 40 }]), [[37, 'D']]).r.hits, 1);
  assert.equal(play(path([{ k: 'beam', z: 40 }]), [[37, 'D']]).r.hits, 0);
  assert.equal(play(path([{ k: 'beam', z: 40 }]), [[J, 'U']]).r.hits, 1);
  assert.equal(play(path([{ k: 'wall', z: 40, len: 1 }]), [[33, 'L']]).r.hits, 0);
  assert.equal(play(path([{ k: 'wall', z: 40, len: 1 }]), [[J, 'U']]).r.hits, 1);
});
test('a gap must be jumped; falling in costs one heart and puts the hero safely on the far side', () => {
  const lv = path([{ k: 'gap', z: 40, len: 3, mask: 7 }]);
  assert.equal(play(lv, [[38.3, 'U']]).r.hits, 0);
  const { r, kinds } = play(lv);
  assert.equal(r.hits, 1);
  assert.ok(kinds.includes('fall') && r.won);
  assert.equal(play(path([{ k: 'gap', z: 40, len: 9, mask: 0b101 }])).r.hits, 0, 'the middle lane is still there');
});
test('corners: swipe the right way in time, or bump into the wall (and still go on)', () => {
  const lv = path([{ k: 'turn', z: 40, len: 0, dir: 'L' }]);
  const good = play(lv, [[36, 'L']]);
  assert.equal(good.r.hits, 0);
  assert.equal(good.r.lane, 0, 'the swipe turned the corner instead of changing lane');
  assert.equal(play(lv).r.hits, 1);
  assert.equal(play(lv, [[36, 'R']]).r.hits, 1);
});
test('wagons: up the ramp and along the roof; from the side the hero bounces back without losing a heart', () => {
  const lv = path([{ k: 'wagon', z: 40, len: 12, ramp: true }]);
  const r = newRun(lv, 3);
  let top = 0;
  while (!r.won) {
    step(r);
    top = Math.max(top, r.y);
  }
  assert.ok(top > 1.8 && r.hits === 0, `reached ${top}`);
  const side = play(path([{ k: 'wagon', z: 40, len: 12 }], { }), [[30, 'L'], [46, 'R']]);
  assert.equal(side.r.hits, 0);
  assert.ok(side.kinds.includes('bump'));
  assert.equal(play(path([{ k: 'wagon', z: 40, len: 12 }])).r.hits, 1);
});
test('powers: magnet pulls coins from every lane, shield takes a hit, wings fly over everything', () => {
  const coins = Array.from({ length: 10 }, (_, i) => ({ x: i % 2 ? 2 : -2, y: 0.8, z: 40 + i * 2 }));
  assert.equal(play(path([], { picks: [{ x: 0, y: 0.9, z: 30, p: 'magnet' }, ...coins] })).r.coins, 10);
  assert.equal(play(path([], { picks: coins })).r.coins, 0);
  const sh = play(path([{ k: 'wall', z: 40, len: 1 }], { picks: [{ x: 0, y: 0.9, z: 30, p: 'shield' }] }));
  assert.equal(sh.r.hits, 0);
  assert.ok(sh.kinds.includes('block'));
  assert.equal(play(path([{ k: 'wall', z: 50, len: 1 }, { k: 'gap', z: 55, len: 8, mask: 7 }], { picks: [{ x: 0, y: 0.9, z: 30, p: 'wings' }] })).r.hits, 0);
});
test('the curse swaps left and right, and the beast bites twice when it is close', () => {
  const lv = path([{ k: 'wall', z: 40, len: 1 }, { k: 'wall', lane: 1, z: 40, len: 1 }], { zones: [{ k: 'cursed', z0: 10, z1: 60 }] });
  assert.equal(play(lv, [[33, 'R']]).r.hits, 0);
  assert.equal(play(lv, [[33, 'L']]).r.hits, 1);
  const two = [{ k: 'low', z: 40 }, { k: 'low', z: 60 }];
  assert.equal(play(path(two, { beast: true }), [], 5).r.hearts, 2);
  assert.equal(play(path(two), [], 5).r.hearts, 3);
  assert.equal(play(path([{ k: 'low', z: 40 }, { k: 'low', z: 60 + BEAST_T * 10 }], { beast: true }), [], 5).r.hearts, 3);
});
test('a pressed jump is remembered for a moment, and sliding in the air dives down into a slide', () => {
  const { kinds } = play(path([]), [[20, 'U'], [25.5, 'U']]);
  assert.equal(kinds.filter((k) => k === 'jump').length, 2);
  const dive = play(path([]), [[20, 'U'], [22, 'D']]);
  assert.ok(dive.kinds.includes('slide') && dive.kinds.indexOf('land') < dive.kinds.indexOf('slide'));
});

test('something new on every level from 2 to 17 (bosses on 10, 20, 30 …), and every idea has its card', () => {
  for (let n = 2; n <= 17; n++) assert.ok(levelFor(n).news, `level ${n}`);
  assert.equal(new Set(TWISTS.map((t) => t.t)).size, TWISTS.length);
  for (const t of [...TWISTS.map((x) => x.t), 'boss']) assert.ok(NEWS[t].title && NEWS[t].text);
  for (const { n, t } of TWISTS) {
    const lv = levelFor(n);
    const has = { gaps: 'gap', turns: 'turn', wagons: 'wagon', rollers: 'roller', sliders: 'slider', pads: 'pad', hops: 'wagon' }[t];
    if (has) assert.ok(lv.obs.filter((o) => o.k === has).length >= 2, `level ${n} shows ${t}`);
    if (['magnet', 'shield', 'wings'].includes(t)) assert.ok(lv.picks.some((p) => p.p === t), `level ${n} has ${t}`);
    if (t === 'crumble') assert.ok(lv.obs.some((o) => o.crumble));
    if (['dark', 'cursed'].includes(t)) assert.ok(lv.zones.some((z) => z.k === t));
    if (t === 'beast') assert.ok(lv.beast);
  }
  // later levels always bring at least one special idea, and rarely the same mix twice in a row
  let same = 0;
  for (let n = 18; n <= LEVELS; n++) {
    assert.ok(twistsFor(n).length >= 1);
    if (twistsFor(n).join() === twistsFor(n - 1).join()) same++;
  }
  assert.ok(same < 10, `${same} repeats`);
  for (let n = 10; n <= LEVELS; n += 10) assert.ok(isBoss(n));
  assert.ok(levelFor(20).orbs >= 3);
});
test('levels get faster and closer together all the way, and the same number is always the same path', () => {
  for (let n = 2; n <= LEVELS; n++) if (!isBoss(n) && !isBoss(n - 1)) assert.ok(difficulty(n) >= difficulty(n - 1), `level ${n}`);
  assert.ok(difficulty(600) > difficulty(2) * 2);
  assert.ok(speedFor(600) < 17);
  assert.equal(JSON.stringify(levelFor(77).obs), JSON.stringify((levelFor(1), levelFor(2), levelFor(3), levelFor(4), levelFor(5), levelFor(6), levelFor(7), levelFor(8), levelFor(77)).obs));
});

// every level, in parts, so a slow computer still shows where it is
for (let part = 0; part < 4; part++)
  test(`levels ${part * 150 + 1}–${part * 150 + 150}: a robot finishes each one with three stars, and also when it reacts late or early`, () => {
    for (let n = part * 150 + 1; n <= part * 150 + 150; n++) {
      const lv = levelFor(n);
      const r = robot(lv);
      assert.equal(starsFor(r), 3, `level ${n}: hits ${r.hits}, coins ${r.coins}/${lv.coinPar}, orbs ${r.orbs}/${lv.orbs}`);
      assert.ok(robot(lv, 0.05).won && robot(lv, -0.05).won, `level ${n} late or early`);
      assert.ok(r.t < 100, `level ${n} takes ${r.t.toFixed(0)} s`);
    }
  });
test('a year of daily paths can be finished with three stars', () => {
  for (let d = 0; d < 366; d++) {
    const key = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10);
    assert.equal(starsFor(robot(dailyLevel(key))), 3, key);
  }
});
test('endless never has an impossible stretch, gets faster, and stays the same length ahead', () => {
  for (let s = 0; s < 8; s++) {
    const r = newRun(endlessLevel(s * 991 + 3), 1), at = { i: 0 };
    const v0 = r.vBase;
    while (r.t < 180) {
      feed(r, at);
      step(r);
      assert.ok(!r.over, `seed ${s} at ${r.z.toFixed(0)} m`);
      extendEndless(r);
      assert.ok(r.lv.b.z > r.z + 150);
    }
    assert.ok(r.vBase > v0 * 1.3);
  }
});
test('doing nothing never wins a level after the first few', () => {
  for (let n = 3; n <= 200; n++) {
    const r = newRun(levelFor(n), 3);
    while (!r.won && !r.over && r.t < 200) step(r);
    assert.ok(r.over, `level ${n}`);
  }
});

/** A careful player: presses a little early or late, and now and then forgets a move
 *  (more often when the rows come faster). */
export function human(lv, seed, slip, hearts = 3) {
  let s = seed * 7919 + 13;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const plan = lv.script.map((q) => ({ m: q.m, z: q.z + (rnd() + rnd() - 1) * 0.12 * lv.v })).filter(() => rnd() > slip);
  return play({ ...lv }, plan.map((q) => [q.z, q.m]), hearts).r;
}
test('careful players clear most early levels, and later ones ask for more', () => {
  const rate = (from, to) => {
    let won = 0, all = 0;
    for (let n = from; n <= to; n++) for (let k = 0; k < 8; k++, all++) won += human(levelFor(n), n * 31 + k, 0.015 + 0.03 * (0.9 / reactionFor(n, isBoss(n))) ** 3).won ? 1 : 0;
    return won / all;
  };
  const early = rate(2, 9), mid = rate(41, 60), late = rate(500, 520);
  assert.ok(early > 0.6, `early ${early}`);
  assert.ok(late > 0.03, `late ${late}`);
  assert.ok(early > mid && mid > late, `${early} ${mid} ${late}`);
  console.log('clear rate of a careful player:', { early, mid, late });
});
test('the training level has one of each move and wastes no time', () => {
  const lv = trainingLevel();
  assert.deepEqual(lv.script.map((s) => s.m), ['L', 'R', 'U', 'D', 'R', 'U']);
  assert.ok(robot(lv).t < 25 && DT > 0);
});
