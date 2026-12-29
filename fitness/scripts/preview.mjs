// Look at the trainer without the app: node scripts/preview.mjs out.html [turn] [sections or exercise ids]
import { writeFileSync } from 'node:fs';
import { poseAt } from '../src/trainer/moves.ts';
import { MOVES as ALL } from '../src/trainer/library.ts';
import { drawTrainer, frameFor, project, STOPS, TRAINERS } from '../src/trainer/shape.ts';
import { skeleton } from '../src/trainer/body.ts';
const MOVES = ALL.filter((m) => !process.argv[4] || process.argv[4].split(',').some((x) => x === m.section || x === m.id));
const W = 250, H = Number(process.argv[5] ?? 250), extra = Number(process.argv[3] ?? 0);
let ids = 0, html = '<body style="margin:0;background:#151B33;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(8,250px);gap:6px">';
for (const m of MOVES) {
  const cam = frameFor(m.keys.map((k) => k.p), m.view + extra, W, H);
  const mat = [[-0.45, -1.05], [0.45, -1.05], [0.45, 1.05], [-0.45, 1.05]].map(([x, z]) => project(cam, [x, 0, z]).slice(0, 2).join(',')).join(' ');
  let far = 0;
  for (const at of (m.hold ? [0] : [m.keys[0].s - 0.001, m.keys[0].s + m.keys[1].s - 0.001])) {
    const p = poseAt(m, at);
    far = Math.max(far, skeleton(p).far);
    html += `<div><svg width="${W}" height="${H}" style="background:#243056"><polygon points="${mat}" fill="#3D4E8F"/>${drawTrainer(p, cam, TRAINERS[MOVES.indexOf(m) % 2].look, m.muscles, m.gear).map((s) => `${s.shade ? `<linearGradient id="g${++ids}" gradientUnits="userSpaceOnUse" x1="${s.shade.a[0]}" y1="${s.shade.a[1]}" x2="${s.shade.b[0]}" y2="${s.shade.b[1]}">${s.shade.colors.map((c, i) => `<stop offset="${STOPS[i]}" stop-color="${c}"/>`).join('')}</linearGradient>` : ''}<polygon points="${s.pts.map((v) => v.toFixed(1)).join(' ')}" fill="${s.shade ? `url(#g${ids})` : s.color}" opacity="${s.alpha}"/>`).join('')}</svg><br>${m.name} ${far > 0.015 ? 'FAR ' + far.toFixed(3) : ''}</div>`;
  }
}
writeFileSync(process.argv[2], html);
