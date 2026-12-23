// The test robots. `replay` presses exactly as the track builder planned (on the 1/60 s grid).
// `markBot` acts like a player: it presses when the runner reaches each planned spot, `shift` steps early or late.
import { ACTS, DT, feed, newRun, step, extendEndless } from '../src/engine/run.ts';

export function replay(lv, hearts = 3, shift = 0) {
  const script = shift ? lv.script.map((v, i) => (i % 2 === 0 ? v + shift : v)) : lv.script;
  const r = newRun(lv, hearts);
  const at = { i: 0 };
  for (let n = 0; n < 60 * 240 && !r.done && !r.over; n++) {
    feed(r, script, at);
    step(r);
  }
  return r;
}

export function markBot(lv, { hearts = 3, shift = 0, maxX = Infinity, maxSteps = 60 * 600 } = {}) {
  const r = newRun(lv, hearts);
  let m = 0;
  const queue = []; // [tick, code]
  for (let n = 0; n < maxSteps && !r.done && !r.over && r.x < maxX; n++) {
    const marks = lv.marks;
    while (m < marks.length && r.x >= marks[m].x - (r.vBase * DT) / 2) {
      const s = ACTS[marks[m].act];
      for (let j = 0; j < s.length; j += 2) queue.push([r.tick + 1 + s[j] + shift, s[j + 1]]);
      m++;
    }
    for (let j = queue.length - 1; j >= 0; j--) if (queue[j][0] === r.tick + 1) { r.q.push(queue[j][1]); queue.splice(j, 1); }
    step(r);
    extendEndless(r);
  }
  return r;
}
