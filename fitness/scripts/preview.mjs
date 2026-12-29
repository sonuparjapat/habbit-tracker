// Look at the trainer without the app: node scripts/preview.mjs out.html [turn]
import { writeFileSync } from 'node:fs';
import { MOVES, poseAt } from '../src/trainer/moves.ts';
import { drawTrainer, frameFor, project } from '../src/trainer/shape.ts';
import { skeleton } from '../src/trainer/body.ts';
const W = 250, H = 250, extra = Number(process.argv[3] ?? 0);
let html = '<body style="margin:0;background:#151B33;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(6,250px);gap:6px">';
for (const m of MOVES) {
  const cam = frameFor(m.keys.map((k) => k.p), m.view + extra, W, H);
  const mat = [[-0.45, -1.05], [0.45, -1.05], [0.45, 1.05], [-0.45, 1.05]].map(([x, z]) => project(cam, [x, 0, z]).slice(0, 2).join(',')).join(' ');
  let t = 0, far = 0;
  const times = m.keys.length > 1 ? [0, m.keys[0].s + 0.0001] : [0];
  for (const at of (m.hold ? [0] : [m.keys[0].s - 0.001, m.keys[0].s + m.keys[1].s - 0.001])) {
    const p = poseAt(m, at);
    far = Math.max(far, skeleton(p).far);
    html += `<div><svg width="${W}" height="${H}" style="background:#243056"><polygon points="${mat}" fill="#3D4E8F"/>${drawTrainer(p, cam, undefined, m.muscles, m.gear).map((s) => `<polygon points="${s.pts.map((v) => v.toFixed(1)).join(' ')}" fill="${s.color}" opacity="${s.alpha}"/>`).join('')}</svg><br>${m.name} ${far > 0.005 ? 'FAR ' + far.toFixed(3) : ''}</div>`;
  }
}
writeFileSync(process.argv[2], html);
