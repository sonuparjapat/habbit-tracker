import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWord } from '../src/engine/dict.ts';
import {
  bestWord, buy, check, createRun, dailySeed, guardianOf, handSize, keepClimbing, nextFloor, play, RELIC_KEYS, RELICS, scoreOf, sell, STARTER_RELICS, swap, targetFor, floorTwists, bossGuardianOf, timeUp, target, luckyOf, FUSE,
} from '../src/engine/lexicon.ts';

/** Put exact letters in the hand (for tests). */
function withHand(run, letters) {
  run.hand = [...letters].map((ch, i) => ({ id: 1000 + i, ch }));
  return run.hand.map((t) => t.id);
}

test('the dictionary knows common words and rejects nonsense and slurs', () => {
  for (const w of ['cat', 'house', 'garden', 'quiet', 'zebra', 'jumping']) assert.ok(isWord(w), w);
  for (const w of ['xqz', 'catt', 'housez', 'ab']) assert.ok(!isWord(w), w);
  for (const w of ['bitch', 'whore', 'nigger', 'fuck', 'cunt', 'faggot', 'shit']) assert.ok(!isWord(w), 'blocked word must not be valid');
});

test('a run starts on floor 1 with a full hand, 4 plays and 3 swaps', () => {
  const run = createRun({ seed: 42 });
  assert.equal(run.floor, 1);
  assert.equal(run.hand.length, handSize(run));
  assert.equal(run.playsLeft, 4);
  assert.equal(run.swapsLeft, 3);
  assert.equal(run.phase, 'play');
});

test('scoring: letter values times the length multiplier', () => {
  const run = createRun({ seed: 1 });
  const ids = withHand(run, 'cat');
  const s = scoreOf(run, run.hand.filter((t) => ids.includes(t.id)));
  assert.equal(s.base, 3 + 1 + 1);
  assert.equal(s.mult, 1);
  assert.equal(s.points, 5);
  const ids5 = withHand(run, 'zebra');
  assert.equal(scoreOf(run, run.hand.filter((t) => ids5.includes(t.id))).points, (9 + 1 + 3 + 1 + 1) * 2);
});

test('relics change the score', () => {
  const run = createRun({ seed: 1 });
  run.relics = ['vowel_echo', 'short_sweet'];
  const ids = withHand(run, 'cat');
  const s = scoreOf(run, run.hand.filter((t) => ids.includes(t.id)));
  assert.equal(s.base, 3 + 3 + 1);
  assert.equal(s.mult, 3); // Short & Sweet ×3
  assert.equal(s.points, 21);
});

test('playing a word scores it, uses a play and refills the hand', () => {
  const run = createRun({ seed: 3 });
  const ids = withHand(run, 'tableqzx');
  const r = play(run, ids.slice(0, 5)); // TABLE
  assert.ok(r.ok);
  assert.equal(r.word, 'table');
  assert.equal(run.playsLeft, 3);
  assert.equal(run.hand.length, handSize(run));
  assert.equal(run.score, r.points);
});

test('invalid words are refused and cost nothing', () => {
  const run = createRun({ seed: 3 });
  const ids = withHand(run, 'xqzbbbca');
  const r = play(run, ids.slice(0, 3));
  assert.equal(r.ok, false);
  assert.equal(run.playsLeft, 4);
  assert.equal(play(run, [ids[0], ids[0], ids[1]]).ok, false, 'the same tile twice is refused');
});

test('reaching the target clears the floor, pays coins and opens the shop', () => {
  const run = createRun({ seed: 5 });
  run.score = targetFor(1) - 1;
  const ids = withHand(run, 'catsdogs');
  const coins = run.coins;
  const r = play(run, ids.slice(0, 3));
  assert.ok(r.ok && r.cleared);
  assert.equal(run.phase, 'shop');
  assert.ok(run.coins > coins);
  assert.ok(run.offers.length >= 3);
});

test('running out of plays below the target loses the run', () => {
  const run = createRun({ seed: 5 });
  run.playsLeft = 1;
  const ids = withHand(run, 'catxxxxx');
  const r = play(run, ids.slice(0, 3));
  assert.ok(r.ok && r.lost);
  assert.equal(run.phase, 'lost');
});

test('swapping replaces tiles and uses a swap', () => {
  const run = createRun({ seed: 9 });
  const before = run.hand.map((t) => t.id);
  assert.ok(swap(run, before.slice(0, 3)));
  assert.equal(run.swapsLeft, 2);
  assert.equal(run.hand.length, handSize(run));
  for (const id of before.slice(0, 3)) assert.ok(!run.hand.some((t) => t.id === id));
});

test('Quill: a Q tile reads as QU', () => {
  const run = createRun({ seed: 2 });
  run.relics = ['quill'];
  const ids = withHand(run, 'qeen');
  const c = check(run, run.hand.filter((t) => ids.includes(t.id)));
  assert.ok(c.ok);
  assert.equal(c.word, 'queen');
});

test('guardians: every third floor, with their rules', () => {
  const run = createRun({ seed: 11 });
  assert.equal(guardianOf(run, 1), null);
  assert.ok(guardianOf(run, 3));
  run.floor = 3;
  run.guardians = ['long', 'hush', 'no_e', 'no_swap', 'fewer', 'fresh'];
  const ids = withHand(run, 'catshore');
  assert.equal(check(run, run.hand.filter((t) => ids.slice(0, 3).includes(t.id))).ok, false, 'Long Shadow refuses short words');
  run.guardians = ['hush'];
  const s = scoreOf(run, run.hand.filter((t) => ids.slice(0, 3).includes(t.id)));
  assert.equal(s.base, 3 + 1, 'Hush: the vowel scores nothing');
});

test('the shop: buy a relic, sell it back for half', () => {
  const run = createRun({ seed: 21 });
  run.phase = 'shop';
  run.coins = 50;
  run.offers = [{ kind: 'relic', relic: 'piggy', price: 4 }];
  assert.equal(buy(run, 0), null);
  assert.deepEqual(run.relics, ['piggy']);
  assert.equal(run.coins, 46);
  sell(run, 'piggy');
  assert.equal(run.coins, 46 + Math.floor(RELICS.piggy.price / 2));
  run.offers = [{ kind: 'relic', relic: 'vowel_echo', price: 99 }];
  assert.equal(buy(run, 0), 'Not enough coins');
});

test('shop offers never repeat a relic you own, and locked relics never appear', () => {
  for (let s = 1; s < 40; s++) {
    const run = createRun({ seed: s });
    run.relics = ['vowel_echo', 'piggy'];
    run.phase = 'shop';
    run.score = 9999;
    run.offers = [];
    const ids = withHand(run, 'catsdogs');
    run.phase = 'play';
    play(run, ids.slice(0, 3));
    for (const o of run.offers) if (o.kind === 'relic') {
      assert.ok(!run.relics.includes(o.relic));
      assert.ok(STARTER_RELICS.includes(o.relic));
    }
  }
});

test('a saved run (JSON) continues exactly like the original', () => {
  const a = createRun({ seed: 77 });
  const b = JSON.parse(JSON.stringify(a));
  for (const run of [a, b]) {
    const best = bestWord(run);
    play(run, best.ids);
    swap(run, run.hand.slice(0, 2).map((t) => t.id));
  }
  assert.deepEqual(a, b);
});

test('the daily run is the same for everyone on a day and uses only starter relics', () => {
  const s = dailySeed('2026-12-19');
  const a = createRun({ seed: s, daily: true, unlocked: RELIC_KEYS, perks: { headStart: 3, spare: 1, sharpEye: 1, hints: 2 } });
  const b = createRun({ seed: s, daily: true });
  assert.deepEqual(a.hand, b.hand);
  assert.equal(a.coins, b.coins);
  assert.deepEqual(a.unlocked, STARTER_RELICS);
  assert.notEqual(dailySeed('2026-12-20'), s);
});

test('bestWord finds a valid word from the hand', () => {
  for (let s = 1; s <= 20; s++) {
    const run = createRun({ seed: s * 13 });
    const b = bestWord(run);
    assert.ok(b, 'a normal hand always has a word');
    assert.ok(isWord(b.word));
    const r = play(run, b.ids);
    assert.ok(r.ok);
    assert.equal(r.points, b.points);
  }
});

test('targets rise every floor and guardian floors are a little harder', () => {
  for (let f = 2; f <= 20; f++) assert.ok(targetFor(f) > targetFor(f - 1));
  assert.ok(targetFor(3) / targetFor(2) > targetFor(2) / targetFor(1));
});

test('difficulty: floor 3 is almost always reachable, winning a run is not easy', () => {
  // a simple bot that plays the best word of up to 5 letters (weaker than an expert, like a casual player)
  let three = 0;
  let twelve = 0;
  const N = 25;
  for (let s = 1; s <= N; s++) {
    const run = createRun({ seed: s * 101 });
    while (run.floor <= 12 && run.phase !== 'lost') {
      if (run.phase === 'play') {
        const b = bestWord(run, (w) => w.length <= 5);
        if (!b) break;
        play(run, b.ids);
      } else {
        if (run.phase === 'won') break;
        for (let i = run.offers.length - 1; i >= 0; i--) buy(run, i);
        nextFloor(run);
      }
    }
    if (run.stats.floorsCleared >= 3) three++;
    if (run.stats.floorsCleared >= 12) twelve++;
  }
  assert.ok(three / N >= 0.85, `floor 3 reached ${three}/${N}`);
  assert.ok(twelve / N <= 0.2, `a casual bot should rarely win: ${twelve}/${N}`);
});

test('after floor 12 you can keep climbing', () => {
  const run = createRun({ seed: 4 });
  run.floor = 12;
  run.score = 1e6;
  run.playsLeft = 2;
  const ids = withHand(run, 'plantxyz');
  play(run, ids.slice(0, 5)); // 5 letters: fine even if The Long Shadow is one of the boss's guardians
  assert.equal(run.phase, 'won');
  keepClimbing(run);
  assert.equal(run.phase, 'shop');
  nextFloor(run);
  assert.equal(run.floor, 13);
  assert.equal(run.phase, 'play');
});

test('every relic has a name, a description and a fair price', () => {
  for (const k of RELIC_KEYS) {
    const r = RELICS[k];
    assert.ok(r.name && r.text && r.icon);
    assert.ok(r.price >= 3 && r.price <= 10);
  }
});

test('floor twists: something new on every floor from 2 to 12, and a boss with two guardians on 12', () => {
  const run = createRun({ seed: 9 });
  for (let f = 2; f <= 12; f++) assert.ok(floorTwists(run, f).length > 0 || f % 3 === 0, `floor ${f} has nothing new`);
  assert.ok(floorTwists(run, 12).includes('boss'));
  run.floor = 12;
  const a = guardianOf(run);
  const b = bossGuardianOf(run);
  assert.ok(a && b && a !== b, 'the boss has two different guardians');
  for (let f = 13; f <= 40; f++) assert.ok(floorTwists(run, f).length > 0, `floor ${f}`);
});

test('special tiles go into the hand: gold on floor 2, a bomb on 4, ice on 5, coins on 10', () => {
  const at = (f) => {
    const run = createRun({ seed: 21 });
    run.phase = 'shop';
    run.floor = f - 1;
    nextFloor(run);
    return run;
  };
  assert.equal(at(2).hand.filter((t) => t.fx === 'gold').length, 1);
  assert.equal(at(4).hand.filter((t) => t.fx === 'bomb' && t.n === FUSE).length, 1);
  assert.equal(at(5).hand.filter((t) => t.fx === 'ice').length, 2);
  assert.equal(at(10).hand.filter((t) => t.fx === 'coin').length, 2);
  assert.equal(at(2).hand.length, handSize(at(2)));
});

test('gold and a defused bomb double the word; a frozen tile is refused; bombs and ice cannot be swapped', () => {
  const run = createRun({ seed: 3 });
  const ids = withHand(run, 'catdogxy');
  const plain = scoreOf(run, run.hand.slice(0, 3)).points;
  run.hand[0].fx = 'gold';
  assert.equal(scoreOf(run, run.hand.slice(0, 3)).points, plain * 2);
  run.hand[0].fx = 'bomb';
  run.hand[0].n = 2;
  assert.equal(scoreOf(run, run.hand.slice(0, 3)).points, plain * 2);
  run.hand[3].fx = 'ice';
  run.hand[3].n = 1;
  assert.equal(check(run, run.hand.slice(3, 6)).ok, false);
  assert.equal(swap(run, [ids[0], ids[3]]), false, 'only a bomb and an ice tile picked: nothing to swap');
  assert.equal(run.swapsLeft, 3);
});

test('a bomb that is not used goes BOOM and blows away points; ice melts after a word', () => {
  const run = createRun({ seed: 3 });
  const ids = withHand(run, 'catdogxy');
  run.hand[6].fx = 'bomb';
  run.hand[6].n = 1;
  run.hand[7].fx = 'ice';
  run.hand[7].n = 1;
  run.score = 20;
  const r = play(run, ids.slice(0, 3));
  assert.ok(r.ok);
  assert.ok(r.boom > 0, 'the bomb went off');
  assert.equal(run.score, 20 + r.points - r.boom);
  assert.ok(r.thawed);
  assert.ok(!run.hand.some((t) => t.fx), 'no specials left');
});

test('hurry: when the clock runs out the play is lost; the last one ends the run', () => {
  const run = createRun({ seed: 5 });
  run.playsLeft = 2;
  assert.equal(timeUp(run).lost, false);
  assert.equal(run.playsLeft, 1);
  assert.equal(timeUp(run).lost, true);
  assert.equal(run.phase, 'lost');
});

test('the lucky letter doubles its tiles; jackpot floors have a bigger target', () => {
  const run = createRun({ seed: 8 });
  run.floor = 7;
  const L = luckyOf(run, 7);
  assert.ok(L && 'ersatnlodi'.includes(L));
  withHand(run, 'xxxxxxxx');
  run.hand[0].ch = L;
  run.floor = 1;
  const plain = scoreOf(run, run.hand.slice(0, 1)).base;
  run.floor = 7;
  assert.equal(scoreOf(run, run.hand.slice(0, 1)).base, plain * 2);
  run.floor = 10;
  assert.ok(target(run) > targetFor(10));
});
