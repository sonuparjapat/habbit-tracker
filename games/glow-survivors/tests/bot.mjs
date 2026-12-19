// A simple automatic player used by the tests and by the tuning script: it dodges, collects gems and picks upgrades.
import { createRun, step, chooseUpgrade, noMeta, resultOf } from '../src/engine/glow.ts';

/** skill 0..1: how well it dodges (0 = walks around randomly-ish, 1 = careful kiting) */
export function playBot(cfg, { skill = 0.8, maxSeconds = 400, dt = 1 / 30, onFrame = null } = {}) {
  const w = createRun(cfg);
  const wander = { a: 0 };
  let pickN = 0;
  const prefer = ['spark', 'orbit', 'pulse', 'chain', 'might', 'haste', 'vitality', 'swift', 'magnet'];
  while (w.t < maxSeconds && w.state !== 'won' && w.state !== 'lost') {
    if (w.state === 'levelup') {
      // prefer a weapon we own (levels it), then new weapons, then passives
      let best = 0;
      let bestRank = 99;
      w.options.forEach((id, i) => {
        const r = prefer.indexOf(id);
        const rank = r < 0 ? 50 : r;
        if (rank < bestRank) {
          bestRank = rank;
          best = i;
        }
      });
      chooseUpgrade(w, best);
      pickN++;
      continue;
    }
    const p = w.player;
    let mx = 0;
    let my = 0;
    // run away from close enemies (stronger when closer)
    for (const e of w.enemies) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d2 = dx * dx + dy * dy;
      const range = 90 + e.r;
      if (d2 < range * range) {
        const d = Math.sqrt(d2) || 1;
        const k = (1 - d / range) * 2.2 * skill;
        mx += (dx / d) * k;
        my += (dy / d) * k;
      }
    }
    for (const s of w.eshots) {
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 70 * 70) {
        const d = Math.sqrt(d2) || 1;
        // step sideways to the shot's direction
        mx += (-s.vy / 95) * 1.2 * skill * (1 - d / 70);
        my += (s.vx / 95) * 1.2 * skill * (1 - d / 70);
      }
    }
    // always lean towards the nearest gem (a real player collects while dodging)
    let g = null;
    let gd = 200 * 200;
    for (const q of w.gems) {
      const d2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d2 < gd) {
        gd = d2;
        g = q;
      }
    }
    if (g) {
      const d = Math.sqrt(gd) || 1;
      mx += ((g.x - p.x) / d) * 0.9;
      my += ((g.y - p.y) / d) * 0.9;
    } else if (mx === 0 && my === 0) {
      wander.a += 0.03;
      mx = Math.cos(wander.a);
      my = Math.sin(wander.a);
    }
    step(w, { mx, my }, dt);
    if (onFrame) onFrame(w);
    w.events.length = 0;
  }
  return { w, r: resultOf(w), picks: pickN };
}

export const sample = (night, seeds, opts, meta = noMeta()) => {
  const out = [];
  for (const seed of seeds) out.push(playBot({ mode: 'night', night, seed, meta }, opts).r);
  return out;
};
