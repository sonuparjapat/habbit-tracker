// Tests for Gravity Room's rules, solver, level generator and difficulty curve.  Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyInfo, extendedLimit, GOAL, levelInfo, levelSpec, settle, SPIKE, solve, starsFor, timeLimit, turnRoom, WALL } from '../src/engine/room.ts';

// Build a room from a picture: # wall, . empty, ^ spike, O hole, B marble, C crate
function roomFrom(rows) {
  const size = rows.length;
  const cells = [];
  let ball = -1;
  const crates = [];
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const i = y * size + x;
      cells.push(ch === '#' ? WALL : ch === '^' ? SPIKE : ch === 'O' ? GOAL : 0);
      if (ch === 'B') ball = i;
      if (ch === 'C') crates.push(i);
    }),
  );
  return { room: { size, cells }, start: { rot: 0, ball, crates } };
}

test('gravity pulls the marble until something stops it', () => {
  const { room, start } = roomFrom(['#####', '#B..#', '#...#', '#...#', '#####']);
  const fell = settle(room, 0, start.ball, []);
  assert.equal(fell.ball, 3 * 5 + 1, 'falls to the floor');
  // Turn clockwise: the room's right wall becomes the floor, so the marble rolls right
  const step = turnRoom(room, { ...start, ball: fell.ball }, 1);
  assert.equal(step.state.rot, 1);
  assert.equal(step.state.ball, 3 * 5 + 3);
  assert.deepEqual(step.ballPath, [16, 17, 18]);
});

test('the hole wins, spikes break the marble', () => {
  const win = roomFrom(['#####', '#B..#', '#...#', '#.O.#', '#####']);
  assert.equal(turnRoom(win.room, win.start, 1).outcome, 'ok');
  assert.equal(settle(win.room, 0, win.start.ball, []).outcome, 'ok', 'misses the hole when it is not below');
  const hit = roomFrom(['#####', '#..B#', '#...#', '#..O#', '#####']);
  assert.equal(settle(hit.room, 0, hit.start.ball, []).outcome, 'win');
  const spike = roomFrom(['#####', '#B..#', '#...#', '#^..#', '#####']);
  assert.equal(settle(spike.room, 0, spike.start.ball, []).outcome, 'dead');
});

test('crates fall too and stop the marble; nearest-to-floor things settle first', () => {
  const { room, start } = roomFrom(['#####', '#B..#', '#C..#', '#...#', '#####']);
  const r = settle(room, 0, start.ball, start.crates);
  assert.deepEqual(r.crates, [3 * 5 + 1], 'crate lands on the floor');
  assert.equal(r.ball, 2 * 5 + 1, 'marble lands on top of the crate');
});

test('the solver finds the fewest turns', () => {
  // Marble in the top-left corner pocket; the hole needs two turns to reach
  const { room, start } = roomFrom(['######', '#B...#', '####.#', '#O...#', '######', '######']);
  const rest = settle(room, 0, start.ball, []);
  const s = { rot: 0, ball: rest.ball, crates: [] };
  const path = solve(room, s);
  assert.ok(path, 'solvable');
  let state = s;
  let outcome = 'ok';
  for (const t of path) ({ state, outcome } = turnRoom(room, state, t));
  assert.equal(outcome, 'win', 'the path really wins');
  // No shorter path exists: try every sequence shorter than the solution
  const tryAll = (st, depth) => {
    if (depth === 0) return false;
    for (const t of [1, -1]) {
      const step = turnRoom(room, st, t);
      if (step.outcome === 'win') return true;
      if (step.outcome === 'ok' && tryAll(step.state, depth - 1)) return true;
    }
    return false;
  };
  assert.equal(tryAll(s, path.length - 1), false, 'no shorter solution exists');
});

test('levels are repeatable, solvable, and par is the true minimum (first 500 + daily)', () => {
  const start = Date.now();
  for (let level = 1; level <= 500; level++) {
    const info = levelInfo(level);
    assert.deepEqual(info, levelInfo(level), `level ${level} is repeatable`);
    const path = solve(info.room, info.start);
    assert.ok(path, `level ${level} is solvable`);
    assert.equal(path.length, info.par, `level ${level}: par is the fewest turns`);
    let state = info.start;
    let outcome = 'ok';
    for (const t of path) ({ state, outcome } = turnRoom(info.room, state, t));
    assert.equal(outcome, 'win', `level ${level}: the solution wins`);
    assert.equal(info.room.cells.filter((c) => c === GOAL).length, 1, 'exactly one hole');
  }
  const d = dailyInfo('2026-12-18');
  assert.deepEqual(d, dailyInfo('2026-12-18'), 'daily room is the same for everyone');
  assert.notDeepEqual(d.room.cells, dailyInfo('2026-12-19').room.cells, 'and different tomorrow');
  console.log(`  500 levels + daily built and verified in ${Date.now() - start} ms`);
});

test('difficulty keeps rising', () => {
  const avg = (a, b) => {
    let s = 0;
    for (let l = a; l <= b; l++) s += levelInfo(l).par;
    return s / (b - a + 1);
  };
  const early = avg(3, 8);
  const mid = avg(15, 25);
  const late = avg(45, 60);
  console.log(`  average fewest turns: levels 3–8 ${early.toFixed(1)}, 15–25 ${mid.toFixed(1)}, 45–60 ${late.toFixed(1)}`);
  assert.ok(early >= 5, 'a real puzzle from level 3');
  assert.ok(mid > early * 1.5);
  assert.ok(late > mid);
  assert.equal(levelSpec(1).spikes, 0, 'no spikes in the tutorial');
  assert.ok(levelSpec(16).crates >= 1, 'crates arrive by level 16');
});

test('hard and timed levels appear on schedule', () => {
  assert.equal(levelSpec(10).hard, true);
  assert.equal(levelSpec(9).timed, true);
  assert.equal(levelSpec(15).timed, false, 'a hard level is never also timed');
  assert.equal(levelSpec(3).timed, false);
});

test('every time limit is fair: an ordinary player can make it, but the clock still matters', () => {
  const rows = [];
  for (let level = 6; level <= 500; level++) {
    const info = levelInfo(level);
    if (!info.timed) continue;
    assert.ok(info.limit >= info.par * 1.4 * 4 + 20, `level ${level}: ${info.limit}s for par ${info.par} is too tight`);
    assert.ok(info.limit <= info.par * 1.4 * 5 + 21, `level ${level}: ${info.limit}s for par ${info.par} is too generous`);
    if ([6, 12, 21, 51, 99, 198].includes(level)) rows.push(`level ${level}: par ${info.par} turns → ${info.limit}s`);
  }
  console.log('  ' + rows.join('\n  '));
  assert.ok(timeLimit(20, 1000) >= 20 * 1.4 * 4 + 20);
  assert.equal(extendedLimit(100, 1), 125);
  assert.equal(extendedLimit(100, 9), 200, 'extra time is capped at double');
});

test('stars reward the fewest turns', () => {
  assert.equal(starsFor({ moves: 8, par: 8, usedHint: false }), 3);
  assert.equal(starsFor({ moves: 9, par: 8, usedHint: false }), 2);
  assert.equal(starsFor({ moves: 12, par: 8, usedHint: false }), 2);
  assert.equal(starsFor({ moves: 13, par: 8, usedHint: false }), 1);
  assert.equal(starsFor({ moves: 8, par: 8, usedHint: true }), 2, 'a hint caps you at 2 stars');
});
