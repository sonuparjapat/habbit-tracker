import assert from 'node:assert/strict';
import test from 'node:test';
import * as c from '../src/engine/chor.ts';

test('a deal is one of each role, and every round is worth 2300 points', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const roles = c.dealRoles(seed);
    assert.deepEqual([...roles].sort(), [0, 1, 2, 3]);
    const chor = c.seatOf(roles, c.CHOR);
    for (const guess of [0, 1, 2, 3].filter((s) => s !== c.seatOf(roles, c.RAJA))) {
      const { points } = c.scoreRound(roles, guess);
      assert.equal(points.reduce((a, b) => a + b, 0), c.ROUND_TOTAL);
    }
    const right = c.scoreRound(roles, chor);
    assert.equal(right.correct, true);
    assert.equal(right.points[c.seatOf(roles, c.MANTRI)], 800);
    assert.equal(right.points[chor], 0);
    const wrong = c.scoreRound(roles, c.seatOf(roles, c.SIPAHI));
    assert.equal(wrong.correct, false);
    assert.equal(wrong.points[c.seatOf(roles, c.MANTRI)], 0, 'a wrong Mantri gets nothing');
    assert.equal(wrong.points[chor], 800, 'the Chor steals the 800');
    assert.equal(wrong.points[c.seatOf(roles, c.SIPAHI)], 500);
    assert.equal(wrong.points[c.seatOf(roles, c.RAJA)], 1000);
  }
});

test('tables are repeatable and the deals are fair to the player', () => {
  for (const level of [1, 2, 3, 17, 60, 250, 499]) {
    const a = c.levelInfo(level).table;
    const b = c.levelInfo(level).table;
    assert.deepEqual(a, b, 'same level, same table');
    assert.equal(new Set(a.names).size, 4, 'four different names');
    for (const r of a.roles) assert.deepEqual([...r].sort(), [0, 1, 2, 3]);
    // in every full block of four rounds the player gets each role exactly once
    for (let start = 0; level > 2 && start + 4 <= a.roles.length; start += 4) {
      assert.deepEqual(a.roles.slice(start, start + 4).map((r) => r[0]).sort(), [0, 1, 2, 3], `level ${level} block ${start / 4}`);
    }
  }
  assert.deepEqual(c.levelInfo(1).table.roles.map((r) => r[0]), [1, 0, 1, 2], 'the first tables are a fixed lesson');
});

test('a bluffing bot shows its tell much more often than an honest one', () => {
  const t = c.levelInfo(3).table; // generous leak
  let chorTell = 0, sipTell = 0;
  const N = 600;
  for (let i = 0; i < N; i++) {
    chorTell += c.botFace(t, i, 1, c.CHOR) === t.tells[1] ? 1 : 0;
    sipTell += c.botFace(t, i, 1, c.SIPAHI) === t.tells[1] ? 1 : 0;
  }
  assert.ok(chorTell > sipTell * 2.5, `chor ${chorTell} vs sipahi ${sipTell}`);
  assert.deepEqual([c.botFace(t, 4, 2, c.CHOR), c.botFace(t, 4, 2, c.CHOR)].length, 2);
  assert.equal(c.botFace(t, 4, 2, c.CHOR), c.botFace(t, 4, 2, c.CHOR), 'faces are repeatable');
});

test('readers learn: after seeing a tell, suspicion of that face goes up', () => {
  const m = c.newMemory();
  const before = c.suspicion(m, 1, 3);
  for (let i = 0; i < 4; i++) c.learn(m, [c.RAJA, c.CHOR, c.SIPAHI, c.MANTRI], [null, 3, 0, null]); // seat 1 was the Chor showing 😇 each time
  assert.ok(c.suspicion(m, 1, 3) > before + 1, 'seeing 😇 from the Chor makes 😇 suspicious for that seat');
  assert.ok(c.suspicion(m, 2, 0) <= 0.01, 'an honest calm face is not suspicious');
});

test('500 tables are built quickly and the schedule holds', () => {
  const start = Date.now();
  for (let level = 1; level <= 500; level++) {
    const info = c.levelInfo(level);
    assert.ok(info.spec.rounds >= 4 && info.spec.rounds <= 12);
    assert.ok(info.spec.target > 0);
    assert.ok(!(info.spec.hard && info.spec.timed), 'never both');
    assert.equal(info.spec.hard, level >= 10 && level % 5 === 0, `hard schedule level ${level}`);
    assert.equal(info.spec.timed, level >= 6 && level % 3 === 0 && !info.spec.hard, `timed schedule level ${level}`);
    assert.equal(info.limit !== null, info.spec.timed);
  }
  const ms = Date.now() - start;
  console.log(`  500 tables built in ${ms} ms`);
  assert.ok(ms / 500 < 25, `${ms / 500} ms a table`); // a table looks for a fair deal when it opens
  const d = c.dailyInfo('2026-12-18');
  assert.deepEqual(d.table, c.dailyInfo('2026-12-18').table);
  assert.notDeepEqual(d.table.roles, c.dailyInfo('2026-12-19').table.roles);
});

test('tables get harder: bots read better and hide better', () => {
  const stage = (from, to, policy) => {
    let rank = 0, n = 0, perRound = 0, clear = 0;
    for (let l = from; l <= to; l++) {
      for (let s = 1; s <= 30; s++) {
        const spec = c.fairSpec(l);
        const table = c.buildTable(spec);
        const r = c.playTable(spec, policy, s, table);
        rank += r.rank;
        clear += r.cleared ? 1 : 0;
        perRound += r.totals[0] / (spec.rounds + table.rounds.filter((x) => x === 'double').length);
        n++;
      }
    }
    return { rank: rank / n, perRound: perRound / n, clear: clear / n };
  };
  const stages = [stage(3, 8, c.goodPlayer), stage(12, 22, c.goodPlayer), stage(60, 90, c.goodPlayer), stage(250, 290, c.goodPlayer)];
  console.log('  careful player, average finishing place:', stages.map((s) => s.rank.toFixed(2)).join(' → '));
  for (let i = 1; i < stages.length; i++) assert.ok(stages[i].rank > stages[i - 1].rank - 0.12, `stage ${i} is not easier`);
  // deals are chosen to be fair (never impossible, never a gift), so what must fall steadily is how often a careful player clears a table
  console.log('  cleared by a careful player:', stages.map((s) => Math.round(s.clear * 100) + '%').join(' → '));
  for (let i = 1; i < stages.length; i++) assert.ok(stages[i].clear < stages[i - 1].clear, `stage ${i} is cleared less often`);
  assert.ok(stages[3].clear < stages[0].clear - 0.2 && stages[3].rank > stages[0].rank + 0.3, 'late tables are clearly harder than early ones');
  console.log('  points a round:', stages.map((s) => s.perRound.toFixed(0)).join(' → '));
  assert.ok(stages[3].perRound < stages[0].perRound - 25, 'and score less per round');
});

test('predictable play is punished: bots learn your habits', () => {
  const good = [], pred = [];
  for (let l = 100; l <= 160; l++) for (let s = 1; s <= 20; s++) {
    const spec = c.levelSpec(l);
    good.push(c.playTable(spec, c.goodPlayer, s).totals[0] / spec.rounds);
    pred.push(c.playTable(spec, c.predictablePlayer, s).totals[0] / spec.rounds);
  }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`  per round: mixed faces ${avg(good).toFixed(0)}, predictable faces ${avg(pred).toFixed(0)}`);
  assert.ok(avg(good) > avg(pred) + 30);
});

test('fair timers and stars', () => {
  for (let level = 6; level <= 500; level += 3) {
    const t = c.timeLimit(level);
    assert.ok(t >= 9 && t <= 15, `level ${level}: ${t}s`);
  }
  assert.equal(c.timeLimit(6), 15);
  assert.equal(c.extendedLimit(10, 1), 13);
  assert.equal(c.extendedLimit(10, 9), 20, 'extra time is capped at double');
  assert.equal(c.starsFor(1, 5000, 4000), 3);
  assert.equal(c.starsFor(1, 3000, 4000), 2);
  assert.equal(c.starsFor(2, 9999, 4000), 1);
  assert.equal(c.starsFor(3, 9999, 4000), 0);
  assert.equal(c.rankOf([100, 500, 500, 50], 0), 3);
  assert.equal(c.rankOf([500, 500, 100, 50], 1), 1, 'ties share the better place');
});
