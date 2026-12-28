// Tests for the game rules, level generator and difficulty curve.  Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAPACITY, blocked, canPour, hintFor, moveLimitFor, speedLimit, dailyBoard, dailyInfo, extendedLimit, generate, isSolved, levelBoard, levelInfo, levelSpec, pour, solve, starsFor, timeLimit } from '../src/engine/puzzle.ts';

test('pouring follows the rules', () => {
  const b = [[0, 1, 1], [2, 1], [], [0, 0, 0, 0]];
  assert.equal(canPour(b, 0, 1), true, 'same flavour on top');
  assert.equal(canPour(b, 0, 2), true, 'into an empty glass');
  assert.equal(canPour(b, 1, 3), false, 'target is full');
  assert.equal(canPour(b, 2, 0), false, 'nothing to pour');
  assert.equal(canPour(b, 0, 0), false, 'same glass');
  const { board, amount } = pour(b, 0, 1);
  assert.equal(amount, 2, 'moves both matching layers');
  assert.deepEqual(board[0], [0]);
  assert.deepEqual(board[1], [2, 1, 1, 1]);
  assert.deepEqual(b[0], [0, 1, 1], 'original board is unchanged');
});

test('pour stops when the target is full', () => {
  const { board, amount } = pour([[1, 1, 1], [0, 1, 1]], 0, 1);
  assert.equal(amount, 1);
  assert.deepEqual(board, [[1, 1], [0, 1, 1, 1]]);
});

test('solved means every glass is empty or one full flavour', () => {
  assert.equal(isSolved([[1, 1, 1, 1], [], [2, 2, 2, 2]]), true);
  assert.equal(isSolved([[1, 1, 1], [1]]), false);
});

test('levels are repeatable, always solvable, and par is achievable (first 500 + daily)', () => {
  const start = Date.now();
  for (let level = 1; level <= 500; level++) {
    const info = levelInfo(level);
    const b = info.board;
    assert.deepEqual(b, levelBoard(level), `level ${level} is repeatable`);
    const { flavours, empty } = levelSpec(level);
    assert.equal(b.length, flavours + empty);
    assert.equal(b.flat().length, flavours * CAPACITY, 'every flavour fills exactly one glass');
    assert.equal(isSolved(b), false, `level ${level} does not start solved`);
    assert.ok(info.par > 0, `level ${level} has a par`);
    // play the solver's answer with the level's own rules (locks, ice): every pour must be allowed
    let board = b;
    const path = solve(b, 200000, info.rules);
    assert.ok(path, `level ${level} can be solved with its rules`);
    path.forEach(([from, to], k) => {
      const r = pour(board, from, to, info.rules, k);
      assert.ok(r.amount > 0, `level ${level}: pour ${k + 1} is allowed`);
      board = r.board;
    });
    assert.equal(isSolved(board), true, `level ${level} solution works`);
    assert.ok(info.par <= path.length, `level ${level}: par is reachable`);
    const spec = levelSpec(level);
    assert.equal(info.rules.locks.length, spec.locks, `level ${level} has its locks`);
    assert.equal(info.rules.frozen.length, spec.frozen, `level ${level} has its ice`);
    for (const l of info.rules.locks) assert.ok(!b[l.glass].includes(l.flavour), `level ${level}: a lock's key flavour is not inside it`);
    if (spec.limit) assert.ok(info.rules.moveLimit >= info.par + 3, `level ${level}: the move limit leaves room`);
  }
  const daily = dailyBoard('2026-12-18');
  assert.deepEqual(daily, dailyBoard('2026-12-18'), 'daily puzzle is the same for everyone');
  assert.notDeepEqual(daily, dailyBoard('2026-12-19'), 'and different tomorrow');
  assert.ok(dailyInfo('2026-12-18').par >= 25, 'the daily puzzle is a real challenge');
  const ms = Date.now() - start;
  console.log(`  500 levels + daily built and verified in ${ms} ms`);
});

test('difficulty keeps rising', () => {
  const avgPar = (from, to) => {
    let sum = 0;
    for (let l = from; l <= to; l++) sum += levelInfo(l).par;
    return sum / (to - from + 1);
  };
  const early = avgPar(3, 8);
  const mid = avgPar(15, 25);
  const late = avgPar(45, 60);
  console.log(`  average par: levels 3–8 ${early.toFixed(1)}, 15–25 ${mid.toFixed(1)}, 45–60 ${late.toFixed(1)}`);
  assert.ok(mid > early * 1.4, 'mid-game levels need many more moves than early ones');
  assert.ok(late > mid, 'late levels are harder still');
  assert.ok(levelSpec(12).flavours >= 7, 'level 12 already has 7+ flavours');
  assert.equal(levelSpec(5000).flavours, 12);
});

test('hard and timed levels appear on schedule', () => {
  assert.equal(levelSpec(10).hard, true);
  assert.equal(levelSpec(9).timed, true);
  assert.equal(levelSpec(15).timed, false, 'a hard level is never also timed');
  assert.equal(levelSpec(2).timed, false, 'no timer in the tutorial');
  assert.equal(levelSpec(4).hard, false);
});

test('every time limit is fair: an ordinary player can make it, but the clock still matters', () => {
  const rows = [];
  for (let level = 6; level <= 500; level++) {
    const info = levelInfo(level);
    if (!info.timed) continue;
    if (info.spec.speed) {
      // a speed round: a shorter clock, but still at least 1.4 × par moves at 1.35 s each
      assert.equal(info.limit, speedLimit(info.par, level));
      assert.ok(info.limit >= info.par * 1.4 * 1.35 + 12, `speed level ${level}: ${info.limit}s for par ${info.par} is too tight`);
      continue;
    }
    // Not too tight: room for 1.4 × par moves at 2 s each (slower than par, with thinking time), plus time to read the board
    assert.ok(info.limit >= info.par * 1.4 * 2.0 + 20, `level ${level}: ${info.limit}s for par ${info.par} is too tight`);
    // Not too loose: never more than 1.4 × par moves at 2.6 s each plus the reading buffer
    assert.ok(info.limit <= info.par * 1.4 * 2.6 + 21, `level ${level}: ${info.limit}s for par ${info.par} is too generous`);
    if ([6, 12, 21, 36, 51, 99, 201, 300].includes(level)) rows.push(`level ${level}: par ${info.par} → ${info.limit}s (${(info.limit / info.par).toFixed(1)} s per par move)`);
  }
  console.log('  ' + rows.join('\n  '));
  assert.ok(timeLimit(40, 1000) >= 40 * 1.4 * 2.0 + 20, 'the allowance never drops below 2 s per move');
});

test('running out of time gives more time on the next try, up to double', () => {
  assert.equal(extendedLimit(100, 0), 100);
  assert.equal(extendedLimit(100, 1), 125);
  assert.equal(extendedLimit(100, 2), 150);
  assert.equal(extendedLimit(100, 10), 200, 'capped at double');
});

test('a remembered level cannot be changed by playing it', () => {
  const first = levelBoard(12);
  first[0].push(99);
  assert.notDeepEqual(levelBoard(12), first, 'each call returns a fresh copy');
});

test('generator gives up cleanly instead of hanging', () => {
  assert.ok(generate(1, 4, 2).length === 6);
});

test('stars reward finishing within par', () => {
  const base = { usedHint: false, usedExtra: false };
  assert.equal(starsFor({ moves: 20, par: 20, ...base }), 3);
  assert.equal(starsFor({ moves: 21, par: 20, ...base }), 2);
  assert.equal(starsFor({ moves: 30, par: 20, ...base }), 2);
  assert.equal(starsFor({ moves: 31, par: 20, ...base }), 1);
  assert.equal(starsFor({ moves: 18, par: 20, usedHint: true, usedExtra: false }), 2, 'a hint caps you at 2 stars');
  assert.equal(starsFor({ moves: 18, par: 20, usedHint: false, usedExtra: true }), 1, 'the extra glass means 1 star');
});

test('locked and frozen glasses', () => {
  const b = [[0, 0, 0, 0], [1, 2], [2, 1], []];
  const rules = { locks: [{ glass: 1, flavour: 2 }], frozen: [{ glass: 3, moves: 2 }], mystery: false, moveLimit: null };
  assert.equal(blocked(b, 1, rules, 0), true, 'locked until a glass of flavour 2 is served');
  assert.equal(canPour(b, 2, 1, rules, 0), false, 'nothing goes into a locked glass');
  assert.equal(canPour(b, 2, 3, rules, 0), false, 'nothing goes into frozen glass');
  assert.equal(canPour(b, 2, 3, rules, 2), true, 'the ice melts after 2 moves');
  assert.equal(blocked([[2, 2, 2, 2], [1, 2], [1], []], 1, rules, 0), false, 'a served flavour-2 glass opens the lock');
  assert.equal(moveLimitFor(8), 11, 'at least 3 spare moves');
  assert.equal(moveLimitFor(40), 50, 'a quarter spare on long levels');
});

test('something new on every early level, and a twist on every later one', () => {
  const look = (n) => {
    const s = levelSpec(n);
    return JSON.stringify([s.mystery, s.locks, s.frozen, s.limit, s.timed, s.boss, s.speed, s.hard, s.flavours]);
  };
  const rows = [];
  for (let n = 2; n <= 20; n++) {
    const s = levelSpec(n);
    assert.notEqual(look(n), look(n - 1), `level ${n} plays differently from level ${n - 1}`);
    rows.push(`${n}:${s.news ?? ''}${s.boss ? '👑' : ''}${s.speed ? '⚡' : ''}${s.hard ? 'H' : ''}${s.timed ? '⏱' : ''}${s.mystery ? '❓' : ''}${'⛓'.repeat(s.locks)}${'❄'.repeat(s.frozen)}${s.limit ? '🎯' : ''}`);
  }
  console.log('  ' + rows.join(' '));
  // each new idea has its own first level
  const firsts = {};
  for (let n = 1; n <= 30; n++) if (levelSpec(n).news) firsts[levelSpec(n).news] = n;
  assert.deepEqual(firsts, { mystery: 3, lock: 4, frozen: 5, timed: 6, limit: 7, boss: 10, locks2: 13, frozen2: 15, speed: 17 });
  for (const [news, n] of Object.entries(firsts)) for (let k = 1; k < n; k++) assert.notEqual(levelSpec(k).news, news, `${news} is only new once`);
  // after the tutorial, every level has at least one rule beyond plain pouring
  for (let n = 3; n <= 600; n++) {
    const s = levelSpec(n);
    assert.ok(s.mystery || s.locks || s.frozen || s.limit || s.timed || s.hard, `level ${n} has a twist`);
  }
  // bosses every 10 levels, speed rounds every 7
  for (let n = 10; n <= 600; n += 10) assert.ok(levelSpec(n).boss && levelSpec(n).mystery && levelSpec(n).locks && levelSpec(n).frozen, `level ${n} is a royal feast`);
  let speeds = 0;
  for (let n = 1; n <= 100; n++) if (levelSpec(n).speed) speeds++;
  assert.ok(speeds >= 10, 'plenty of speed rounds');
  // later levels stack more rules
  const count = (s) => (s.mystery ? 1 : 0) + s.locks + s.frozen + (s.limit ? 1 : 0) + (s.timed ? 1 : 0);
  const avg = (a, b) => {
    let t = 0;
    for (let n = a; n <= b; n++) t += count(levelSpec(n));
    return t / (b - a + 1);
  };
  console.log(`  rules per level: 21–40 ${avg(21, 40).toFixed(2)}, 61–120 ${avg(61, 120).toFixed(2)}, 200–400 ${avg(200, 400).toFixed(2)}`);
  assert.ok(avg(200, 400) > avg(21, 40), 'more rules stack up later');
});

test('the daily puzzle always has a twist', () => {
  const d = dailyInfo('2026-12-18');
  assert.equal(d.rules.mystery, true);
  assert.equal(d.rules.locks.length, 1);
});

test('following hint after hint always finishes the level (and fits a move limit)', () => {
  for (let level = 1; level <= 120; level++) {
    const info = levelInfo(level);
    let b = info.board;
    let moves = 0;
    while (!isSolved(b)) {
      const m = hintFor(b, info.rules, moves);
      assert.ok(m, `level ${level}: a hint at move ${moves}`);
      const r = pour(b, m[0], m[1], info.rules, moves);
      assert.ok(r.amount > 0, `level ${level}: the hint is a legal pour`);
      b = r.board;
      moves++;
      assert.ok(moves <= info.par * 2, `level ${level}: hints never go round in circles`);
    }
    if (info.rules.moveLimit) assert.ok(moves <= info.rules.moveLimit, `level ${level}: hints fit the move limit (${moves} / ${info.rules.moveLimit})`);
  }
});
