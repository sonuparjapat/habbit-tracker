// Quiltwork engine tests: the 600 stored levels, difficulty, endless scoring and saves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as q from '../src/engine/quilt.ts';
import { LEVEL_DATA } from '../src/engine/levels.ts';

q.setLevelTable(LEVEL_DATA);
const levels = Array.from({ length: q.LEVELS }, (_, i) => q.levelFor(i + 1));

const fullLine = (cells) => q.LINES.some((line) => {
  const real = line.filter((i) => cells[i] !== -1);
  return real.length > 0 && real.every((i) => cells[i] > 0);
});

/** Plays a level's stored answer and reports whether the goal is reached. */
function playAnswer(l) {
  let cells = l.cells;
  let gems = l.gems;
  const used = new Set();
  for (const m of l.answer) {
    const id = l.pieces[m.piece];
    if (used.has(m.piece) || !q.canPlace(cells, id, m.r, m.c)) return false;
    used.add(m.piece);
    const res = q.placePiece(cells, gems, id, m.r, m.c, 1);
    cells = res.cells;
    gems = res.gems;
  }
  return l.goal === 'gems' ? q.gemsLeft(gems) === 0 : q.isEmptyBoard(cells);
}

test('all 600 levels are stored and unpack cleanly', () => {
  assert.equal(LEVEL_DATA.length, q.LEVELS);
  for (const l of levels) {
    assert.equal(l.cells.length, q.CELLS);
    assert.ok(l.pieces.every((p) => q.SHAPE[p]), `level ${l.num} pieces`);
    assert.equal(l.fabrics.length, l.pieces.length);
    assert.ok(l.fabrics.every((f) => f >= 1 && f <= q.FABRICS));
  }
});

test('packing a level and unpacking it gives the same level', () => {
  for (const n of [1, 77, 333, 600]) assert.deepEqual(q.unpackLevel(q.packLevel(levels[n - 1]), n), levels[n - 1]);
});

test('every level is solvable: its stored answer reaches the goal', () => {
  for (const l of levels) assert.ok(playAnswer(l), `level ${l.num}`);
});

test('no level starts finished or with a full line', () => {
  for (const l of levels) {
    assert.ok(!fullLine(l.cells), `level ${l.num} has a full line`);
    if (l.goal === 'gems') assert.ok(q.gemsLeft(l.gems) > 0, `level ${l.num} has buttons`);
    else assert.ok(!q.isEmptyBoard(l.cells), `level ${l.num} has patches`);
    l.gems.forEach((g, i) => g && assert.ok(l.cells[i] > 0, `level ${l.num}: button on a patch`));
  }
});

test('the solver agrees for a sample of levels (fresh search, not just the stored answer)', () => {
  for (const n of [1, 2, 9, 31, 64, 128, 257, 512]) {
    const l = levels[n - 1];
    const way = q.solveFrom(l.cells, l.gems, l.pieces, l.goal, 2_000_000);
    assert.ok(way, `level ${n}`);
  }
});

test('difficulty rises: more pieces and trickier starts in later levels', () => {
  const avg = (from, to, f) => {
    const list = levels.slice(from - 1, to);
    return list.reduce((a, l) => a + f(l), 0) / list.length;
  };
  // pieces to place, how few first moves work (bits), and decoy pieces that tempt you (more choices every move)
  const effort = (l) => l.par + Math.min(l.bits, 6) * 0.5 + (l.pieces.length - l.par) * 0.5;
  const blocks = [[1, 10], [11, 40], [41, 120], [121, 300], [301, 450], [451, 600]].map(([a, b]) => avg(a, b, effort));
  for (let i = 1; i < blocks.length; i++) assert.ok(blocks[i] >= blocks[i - 1] - 0.05, `block ${i} (${blocks.map((b) => b.toFixed(2))})`);
  assert.equal(levels[0].pieces.length, 1, 'level 1 is a single piece');
  // hard levels are harder than the levels around them
  let harder = 0;
  let hard = 0;
  for (const l of levels) {
    if (!l.hard || l.num + 2 > q.LEVELS) continue;
    hard++;
    const around = [levels[l.num - 2], levels[l.num]].filter((x) => !x.hard);
    if (around.length && effort(l) >= around.reduce((a, x) => a + effort(x), 0) / around.length) harder++;
  }
  assert.ok(harder / hard >= 0.8, `hard levels harder: ${harder}/${hard}`);
});

test('timed levels have a fair clock, and each new idea is introduced once', () => {
  for (const l of levels) {
    if (q.isTimed(l.num)) assert.equal(l.seconds, q.timeFor(l.par));
    else assert.equal(l.seconds, 0);
  }
  const news = levels.filter((l) => l.news).map((l) => l.news);
  assert.deepEqual([...new Set(news)].sort(), ['buttons', 'clear', 'holes', 'spare', 'timed']);
  assert.equal(news.length, 5);
  for (const l of levels) if (l.news === 'timed') assert.ok(l.seconds > 0, 'the timed intro is on a timed level');
  assert.ok(levels.some((l) => l.pieces.length > l.par), 'some levels have a spare piece');
  assert.ok(levels.some((l) => l.cells.includes(-1)), 'some hoops have holes');
});

test('stars: no hints and few undos give 3', () => {
  assert.equal(q.starsFor(0, 0), 3);
  assert.equal(q.starsFor(0, 2), 3);
  assert.equal(q.starsFor(1, 0), 2);
  assert.equal(q.starsFor(2, 0), 1);
});

test('endless: same seed gives the same game, pieces land, lines score', () => {
  const a = q.newEndless(1234);
  const b = q.newEndless(1234);
  assert.deepEqual(a, b);
  assert.ok(q.validEndless(a));
  // fill row 0 by hand and check the clear
  const cells = Array(q.CELLS).fill(0);
  for (let c = 0; c < 7; c++) cells[c] = 2;
  const g = { ...a, cells, tray: ['o1', 'o1', 'o1'], fabrics: [1, 1, 1] };
  const st = q.endlessPlace(g, 0, 0, 7);
  assert.ok(st);
  assert.deepEqual(st.result.lines, [0]);
  assert.ok(st.allClear);
  assert.equal(st.points, 1 + q.clearPoints(1, 0) + q.ALL_CLEAR_BONUS);
  assert.equal(q.endlessPlace(st.game, 0, 0, 0), null, 'a used tray slot cannot be placed again');
});

test('endless: a whole bot game never crashes and ends with a valid save', () => {
  for (const seed of [1, 2, 3]) {
    let g = q.newEndless(seed);
    let guard = 0;
    while (!g.over && guard++ < 400) {
      let moved = false;
      for (let k = 0; k < 3 && !moved; k++) {
        const id = g.tray[k];
        if (!id) continue;
        for (let i = 0; i < q.CELLS && !moved; i++) {
          const st = q.endlessPlace(g, k, Math.floor(i / 8), i % 8);
          if (st) {
            g = st.game;
            moved = true;
          }
        }
      }
      assert.ok(moved || g.over);
    }
    assert.ok(q.validEndless(g));
    assert.ok(g.score > 0);
    const r = q.rescue({ ...g, over: true });
    assert.ok(r && r.rescueUsed);
    assert.equal(q.rescue(r), null, 'rescue only once');
  }
});

test('daily: everyone gets the same start for a date', () => {
  const s = q.dailySeed('2026-12-20');
  assert.deepEqual(q.newEndless(s, '2026-12-20'), q.newEndless(s, '2026-12-20'));
  assert.notEqual(q.dailySeed('2026-12-21'), s);
  assert.equal(q.rescue(q.newEndless(s, '2026-12-20')), null, 'no rescue in the daily');
});

test('broken saves are rejected', () => {
  assert.ok(!q.validEndless(null));
  assert.ok(!q.validEndless({ cells: [1, 2] }));
  assert.ok(!q.validEndless({ ...q.newEndless(5), tray: ['nope', null, null] }));
});
