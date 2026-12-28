import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, TRAINING, accuse, applyMark, caseFor, clearCache, dailyCase, emptyMarks, intro, isSolved, nextHint, nextMark, reveal, shapeOf, solve, twistsOf, starsFor, trainingCase, truth } from '../src/engine/alibi.ts';

/** Is this clue true for a given answer? */
function holds(cl, room, item, thief) {
  const itemIn = (r) => item[room.indexOf(r)];
  switch (cl.k) {
    case 'sr': return (room[cl.s] === cl.r) === cl.yes;
    case 'st': return (item[cl.s] === cl.t) === cl.yes;
    case 'rt': return (itemIn(cl.r) === cl.t) === cl.yes;
    case 'sr2': return room[cl.s] === cl.a || room[cl.s] === cl.b;
    case 'st2': return item[cl.s] === cl.a || item[cl.s] === cl.b;
    case 'cr': return (room[thief] === cl.r) === cl.yes;
    case 'ct': return (item[thief] === cl.t) === cl.yes;
    case 'cs': return thief !== cl.s;
  }
}
const perms = (n) => {
  if (n === 1) return [[0]];
  const out = [];
  for (const p of perms(n - 1)) for (let i = 0; i < n; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)]);
  return out;
};
/** Count every possible answer that fits all the clues (brute force, no cleverness). */
function countAnswers(c) {
  const P = perms(c.n);
  let count = 0;
  for (const room of P) {
    // rooms-only clues first, to skip early
    if (!c.clues.every((cl) => (cl.k === 'sr' || cl.k === 'sr2' ? holds(cl, room, null, 0) : true))) continue;
    for (const item of P) for (let thief = 0; thief < c.n; thief++) if (c.clues.every((cl) => holds(cl, room, item, thief))) count++;
  }
  return count;
}

test('all 600 cases build, every clue is true, and logic alone fills the whole grid', () => {
  for (let i = 1; i <= CASES; i++) {
    const c = caseFor(i);
    for (const cl of c.clues) assert.ok(holds(cl, c.room, c.item, c.thief), `case ${i}: a false clue`);
    assert.ok(isSolved(solve(c.n, c.clues).grid), `case ${i}: not solvable by logic`);
    assert.equal(new Set(c.suspects.map((s) => s.initial)).size, c.n, `case ${i}: two suspects share an initial`);
    for (const t of [...c.texts, intro(c), reveal(c)]) assert.ok(!/undefined|NaN|null/.test(t), `case ${i}: bad text "${t}"`);
  }
});

test('exactly one answer (brute force): every case with 3-4 suspects and every 6th with 5', () => {
  for (let i = 1; i <= CASES; i++) {
    const c = caseFor(i);
    if (c.n === 5 && i % 6) continue;
    assert.equal(countAnswers(c), 1, `case ${i} has ${countAnswers(c)} answers`);
  }
});

test('every clue is needed (no filler)', () => {
  for (let i = 1; i <= CASES; i += 3) {
    const c = caseFor(i);
    c.clues.forEach((_, k) => assert.ok(!isSolved(solve(c.n, c.clues.filter((__, j) => j !== k)).grid), `case ${i}: clue ${k + 1} is not needed`));
  }
});

test('cases get harder: more suspects, then deeper reasoning; every 5th is Hard', () => {
  let lastN = 0;
  for (let i = 1; i <= CASES; i++) {
    const { n } = shapeOf(i);
    if (i % 5) {
      assert.ok(n >= lastN, `case ${i} has fewer suspects than before`);
      lastN = n;
    }
  }
  const score = (a, b) => {
    let s = 0;
    for (let i = a; i <= b; i++) {
      const c = caseFor(i);
      s += c.n * 10 + solve(c.n, c.clues).depth * 4 + c.clues.length * 0.5;
    }
    return s / (b - a + 1);
  };
  const blocks = [[1, 25], [26, 80], [81, 200], [201, 400], [401, 600]].map(([a, b]) => score(a, b));
  for (let k = 1; k < blocks.length; k++) assert.ok(blocks[k] > blocks[k - 1], `difficulty fell: ${blocks.map((x) => x.toFixed(1)).join(' → ')}`);
  assert.equal(shapeOf(40).mode, 'hard');
  assert.equal(shapeOf(600).mode, 'hard');
});

test('the same case number always gives the same case', () => {
  const a = caseFor(123).texts.join('|');
  clearCache();
  assert.equal(caseFor(123).texts.join('|'), a);
});

test('following the hints alone solves every case, and a wrong mark is pointed out first', () => {
  for (const i of [1, 9, 30, 77, 150, 260, 444, 600]) {
    const c = caseFor(i);
    const marks = emptyMarks(c.n);
    let guard = 0;
    for (let h = nextHint(c, marks); h; h = nextHint(c, marks)) {
      assert.ok(!h.wrong);
      assert.ok(h.text.length > 10);
      marks[h.g][h.a * c.n + h.b] = h.v;
      assert.ok(guard++ < 200);
    }
    for (const g of ['sr', 'st', 'rt']) marks[g].forEach((v, k) => assert.equal(v, truth(c, g, Math.floor(k / c.n), k % c.n)));
    // a wrong mark comes first
    const m2 = emptyMarks(c.n);
    m2.sr[c.room[0] === 0 ? 1 : 0] = 1; // suspect 0 placed in the wrong room
    assert.ok(nextHint(c, m2).wrong);
  }
});

test('accusing and stars', () => {
  const c = caseFor(12);
  assert.ok(accuse(c, c.thief, c.room[c.thief], c.item[c.thief]).solved);
  const wrong = accuse(c, (c.thief + 1) % c.n, c.room[c.thief], c.item[c.thief]);
  assert.equal(wrong.solved, false);
  assert.equal(wrong.right, 2);
  assert.equal(starsFor(0, 0), 3);
  assert.equal(starsFor(1, 0), 2);
  assert.equal(starsFor(5, 5), 1);
});

test('a daily case for every day of a year, the same for everyone, harder on Sundays', () => {
  const d = new Date(2027, 0, 1);
  const seen = new Set();
  for (let k = 0; k < 366; k++) {
    const key = d.toISOString().slice(0, 10);
    const c = dailyCase(key, d.getDay());
    assert.ok(isSolved(solve(c.n, c.clues).grid), key);
    assert.equal(c.n, d.getDay() === 0 ? 5 : 4);
    seen.add(c.texts.join('|'));
    d.setDate(d.getDate() + 1);
  }
  assert.ok(seen.size > 360, 'daily cases repeat');
  clearCache();
  assert.equal(dailyCase('2027-03-04', 4).texts.join('|'), dailyCase('2027-03-04', 4).texts.join('|'));
});

test('the training case: clues are true, logic solves it, and the coach steps fill the grid correctly', () => {
  const c = trainingCase();
  for (const cl of c.clues) assert.ok(holds(cl, c.room, c.item, c.thief), JSON.stringify(cl));
  assert.ok(isSolved(solve(c.n, c.clues).grid), 'logic alone solves the training case');
  assert.equal(c.texts.length, c.clues.length);
  let marks = emptyMarks(c.n);
  for (const [i, step] of TRAINING.entries()) {
    assert.ok(step.text.length > 20, `step ${i} has words`);
    if (step.clue !== undefined) assert.ok(step.clue >= 0 && step.clue < c.clues.length, `step ${i} clue`);
    if (!step.cell) continue;
    const { g, a, b } = step.cell;
    assert.equal(step.want, truth(c, g, a, b), `step ${i} asks for the true mark`);
    // the player taps the glowing square until it shows the wanted mark (auto-cross is on in training)
    let taps = 0;
    while (marks[g][a * c.n + b] !== step.want) {
      assert.ok(++taps <= 2, `step ${i} reachable in at most two taps`);
      marks = applyMark(marks, c.n, g, a, b, nextMark(marks[g][a * c.n + b]), true);
    }
    // nothing on the grid may be wrong at any point
    for (const k of ['sr', 'st', 'rt']) for (let x = 0; x < c.n; x++) for (let y = 0; y < c.n; y++) {
      const m = marks[k][x * c.n + y];
      if (m !== 0) assert.equal(m, truth(c, k, x, y), `after step ${i}: ${k} ${x},${y}`);
    }
  }
  for (const k of ['sr', 'st', 'rt']) assert.ok(marks[k].every((v) => v !== 0), `grid ${k} complete`);
  assert.ok(TRAINING[TRAINING.length - 1].accuse);
  assert.ok(accuse(c, 2, 2, 0).solved, 'Cora, Ballroom, umbrella');
});

test('twists: something new on cases 3-19, a boss every 10th, and every liar clue is really false', () => {
  for (let i = 3; i <= 19; i++) assert.ok(twistsOf(i).length > 0, `case ${i} has no twist`);
  assert.deepEqual(twistsOf(1), []);
  for (let i = 10; i <= 600; i += 10) assert.ok(twistsOf(i).includes('boss'), `case ${i} is not a boss`);
  let liars = 0;
  for (let i = 1; i <= 600; i++) {
    const c = caseFor(i);
    const want = c.tw.includes('liar2') ? 2 : c.tw.includes('liar') ? 1 : 0;
    assert.equal(c.lies.length, want, `case ${i}: wrong number of lies`);
    for (const k of c.lies) {
      const lie = { ...c.clues[k], yes: !c.clues[k].yes };
      assert.ok(!holds(lie, c.room, c.item, c.thief), `case ${i}: the liar's clue ${k + 1} is true`);
      assert.ok(c.texts[k].startsWith('🤥'), `case ${i}: lie not marked`);
      liars++;
    }
    if (c.tw.includes('clock')) assert.ok(c.limit >= 90 && c.limit % 15 === 0, `case ${i}: odd clock ${c.limit}`);
    if (c.tw.includes('boss')) assert.ok(c.n >= Math.min(5, shapeOf(i).n + 1) && c.mode !== 'easy', `case ${i}: boss too easy`);
  }
  assert.ok(liars > 100);
});
