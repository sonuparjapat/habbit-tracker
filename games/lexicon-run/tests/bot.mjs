// Difficulty check: plays many runs with two bots and prints how far they climb.
//  - expert: knows every word and always plays the best one (far stronger than a person)
//  - casual: only finds words of up to 5 letters (closer to a real player)
// Both buy relics when they can afford them. Run: node tests/bot.mjs [runs]
import { bestWord, buy, createRun, keepClimbing, nextFloor, play, RELICS, swap, VALUE } from '../src/engine/lexicon.ts';

const N = Number(process.argv[2] ?? 40);
const RANK = ['extra_turn', 'long_haul', 'first_strike', 'vowel_echo', 'steady', 'last_word', 'double_up', 'lone_vowel', 'piggy', 'short_sweet', 'plural_pal', 'spare_swaps', 'lucky_seven', 'bookends', 'rare_gems', 'deep_pockets', 'quill'];

function runBot(seed, kind, maxFloor = 15, perks) {
  const run = createRun({ seed, perks });
  const filter = kind === 'casual' ? (w) => w.length <= 5 : kind === 'good' ? (w) => w.length <= 7 : undefined;
  while (run.floor <= maxFloor) {
    if (run.phase === 'play') {
      const b = bestWord(run, filter);
      const perPlay = (targetOf(run) - run.score) / Math.max(1, run.playsLeft);
      // swap away awkward tiles when the best word won't keep pace and swaps remain
      if ((!b || b.points < perPlay * 0.7) && run.swapsLeft > 0) {
        const bad = [...run.hand].sort((a, c) => VALUE[c.ch] - VALUE[a.ch]).slice(0, 3).map((t) => t.id);
        swap(run, bad);
        continue;
      }
      if (!b) return run.floor - 1;
      play(run, b.ids);
      if (run.phase === 'lost') return run.floor - 1;
    } else if (run.phase === 'shop' || run.phase === 'won') {
      if (run.phase === 'won') keepClimbing(run);
      // buy the best relics it can afford, then a boost
      let bought = true;
      while (bought) {
        bought = false;
        const order = run.offers.map((o, i) => ({ o, i })).sort((a, c) => (a.o.kind === 'relic' ? RANK.indexOf(a.o.relic) : 50) - (c.o.kind === 'relic' ? RANK.indexOf(c.o.relic) : 50));
        for (const { o, i } of order) if (run.coins >= o.price && buy(run, i) === null) { bought = true; void o; break; }
      }
      nextFloor(run);
    }
  }
  return maxFloor;
}
const targetOf = (run) => {
  const t = 32 * Math.pow(1.28, run.floor - 1) * (run.floor % 3 === 0 ? 1.1 : 1);
  return t;
};

const ALL = { headStart: 3, spare: 1, sharpEye: 1, hints: 2 };
for (const [kind, perks] of [['casual', undefined], ['casual+perks', ALL], ['good', undefined], ['good+perks', ALL], ['expert', undefined]]) {
  const reached = [];
  const t0 = Date.now();
  for (let s = 1; s <= N; s++) reached.push(runBot(s * 7919, kind.split('+')[0], 15, perks));
  const at = (f) => Math.round((100 * reached.filter((r) => r >= f).length) / N);
  console.log(`${kind}: cleared floor 1 ${at(1)}% · 3 ${at(3)}% · 6 ${at(6)}% · 9 ${at(9)}% · 12 ${at(12)}% · 15 ${at(15)}%  (avg ${(reached.reduce((a, b) => a + b, 0) / N).toFixed(1)}, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
void RELICS;
