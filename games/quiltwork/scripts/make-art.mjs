// Paints every picture of the game with real light: 6 sets of 8 fabrics with their own print, linen, wooden hoops,
// buttons, pin, scissors, the sewing shelf, the icons and the store banner.
// Run with: npm run art   (add a word to paint only files with it in their name)
import path from 'node:path';
import { CK, L, R, RR, Skia, at, hash, inside, makeSaver, saveIcons } from '../../scripts/art-kit.mjs';
import { curve, grain, oval, poly, ring, sparkle } from '../../scripts/art-things.mjs';
import { FABRIC, FABRIC_SETS, HOOPS } from '../src/theme.ts';

const all = makeSaver(path.resolve(import.meta.dirname, '..')), only = process.argv[2];
const save = (file, ...rest) => (!only || file.includes(only) ? all(file, ...rest) : null);
const { lighter, darker, mix } = L;
const S = 128;

// ---------- fabric ----------
/** Crossing threads: makes any colour look like woven cloth. */
function weave(c, x, y, w, h, hex, step = 4, a = 0.16) {
  for (let i = 0; i * step < w; i++) c.drawLine(x + i * step, y, x + i * step, y + h, L.stroke(i % 2 ? '#FFFFFF' : darker(hex, 0.5), 1.4, a));
  for (let i = 0; i * step < h; i++) c.drawLine(x, y + i * step, x + w, y + i * step, L.stroke(i % 2 ? '#FFFFFF' : darker(hex, 0.5), 1.4, a));
}
const flower = (c, x, y, r, hex, middle) => { for (let k = 0; k < 5; k++) oval(c, x + Math.cos(k * 1.257 - 1.57) * r * 0.62, y + Math.sin(k * 1.257 - 1.57) * r * 0.62, r * 0.46, r * 0.46, L.fill(hex)); oval(c, x, y, r * 0.34, r * 0.34, L.fill(middle)); };
const leaf = (c, x, y, r, turn, hex) => at(c, x, y, () => { c.drawPath(L.outline([0, -r, r * 0.55, -r * 0.2, r * 0.4, r * 0.6, 0, r, -r * 0.4, r * 0.6, -r * 0.55, -r * 0.2]), L.fill(hex)); }, { turn });
/** Every fabric number has its own print, so the patches differ by pattern and not only by colour. */
const PRINTS = [
  null,
  (c, f) => { for (const [x, y, r] of [[32, 34, 17], [96, 40, 14], [58, 92, 17], [108, 100, 12], [14, 104, 10], [66, 14, 9]]) flower(c, x, y, r, f.dot, darker(f.main, 0.25)); }, // roses
  (c, f) => { for (let k = 0; k < 4; k++) { c.drawRect(R(k * 34 - 4, 0, 17, S), L.fill(f.dot, 0.42)); c.drawRect(R(0, k * 34 - 4, S, 17), L.fill(f.dot, 0.42)); } }, // gingham
  (c, f) => { for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) c.drawCircle(x * 28 + (y % 2 ? 22 : 8), y * 27 + 10, 6, L.fill(f.dot, 0.95)); }, // polka dots
  (c, f) => { for (const [x, y, t] of [[30, 30, 35], [80, 26, -30], [108, 62, 20], [54, 66, 70], [24, 92, -25], [78, 100, 40], [114, 112, -40], [6, 60, 10]]) { leaf(c, x, y, 14, t, f.dot); at(c, x, y, () => c.drawLine(0, -11, 0, 15, L.stroke(darker(f.main, 0.2), 1.6)), { turn: t }); } }, // leaves
  (c, f) => { for (let y = 0; y < 6; y++) { const b = Skia.PathBuilder.Make(); b.moveTo(-8, y * 24 + 6); for (let x = 0; x < 5; x++) b.quadTo(x * 32 + 8, y * 24 - 10, x * 32 + 24, y * 24 + 6); c.drawPath(b.build(), L.stroke(f.dot, 4.4, 0.9)); } }, // waves
  (c, f) => { for (let k = -8; k < 18; k++) c.drawLine(k * 9, 0, k * 9 + 60, S, L.stroke(k % 2 ? f.dot : darker(f.main, 0.35), 2.6, 0.42)); }, // denim twill
  (c, f) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) at(c, x * 36 + (y % 2 ? 28 : 10), y * 34 + 14, () => c.drawPath(poly([0, -11, 2.6, -2.6, 11, 0, 2.6, 2.6, 0, 11, -2.6, 2.6, -11, 0, -2.6, -2.6]), L.fill(f.dot, 0.95)), { turn: 0 }); }, // little stars
  (c, f) => { for (let k = 0; k < 11; k++) c.drawRect(R(k * 12, 0, 12, S), L.linePaint(k * 12, 0, k * 12 + 12, 0, [darker(f.main, 0.35), lighter(f.main, 0.3), f.main, darker(f.main, 0.35)])); }, // corduroy ribs
];
/** One padded square of fabric with a sewn edge, 128 × 128. */
function patch(c, f, kind) {
  c.drawRRect(RR(5, 8, 119, 119, 20), L.fill('#2A160A', 0.34));
  inside(c, 4, 4, 120, 118, 19, () => {
    c.drawRect(R(0, 0, S, S), L.fill(f.main)); PRINTS[kind](c, f); weave(c, 0, 0, S, S, f.main);
    // padded: light on the upper left, soft shade to the lower right and along the seam
    L.glow(c, 44, 38, 74, '#FFFFFF', 0.42); c.drawRect(R(0, 0, S, S), L.linePaint(20, 14, 118, 122, ['#FFFFFF22', '#00000000', '#1E081848'], 1, [0, 0.5, 1]));
    for (let k = 0; k < 9; k++) c.drawRRect(RR(4 + k * 1.5, 4 + k * 1.5, 120 - k * 3, 118 - k * 3, 19 - k), L.stroke('#1E0818', 2, 0.15 * (1 - k / 9)));
    // small folds pulled in by the thread
    for (let k = 0; k < 14; k++) { const q = hash(k * 7 + kind), t = 20 + q * 88, e = k % 4, n = 9 + hash(k * 3) * 9, p = e === 0 ? [t, 15, t + 2, 15 + n] : e === 1 ? [t, 111, t - 2, 111 - n] : e === 2 ? [15, t, 15 + n, t + 2] : [113, t, 113 - n, t - 2]; c.drawLine(...p, L.stroke('#1E0818', 3, 0.16)); c.drawLine(p[0] + 2, p[1] + 1, p[2] + 2, p[3] + 1, L.stroke('#FFFFFF', 2, 0.2)); }
  });
  // thread: short round stitches with their own shadow
  const st = lighter(f.dot, 0.35), one = (x, y, turn) => at(c, x, y, () => { c.drawRRect(RR(-5.5, -0.4, 11, 4.4, 2.2), L.fill('#1E0818', 0.45)); c.drawRRect(RR(-5.5, -2.4, 11, 4.4, 2.2), L.linePaint(0, -2.4, 0, 2, [lighter(st, 0.6), st, darker(st, 0.22)])); }, { turn });
  for (let k = 0; k < 6; k++) { const t = 24 + k * 16; one(t, 15, 0); one(t, 111, 0); one(15, t - 1, 90); one(113, t - 1, 90); }
}
FABRIC_SETS.forEach((set, i) => set.fabrics.forEach((f, k) => k && save(`assets/fabric/${i}-${k}.webp`, S, S, (c) => patch(c, f, k), 86)));
/** The linen in the hoop, and a cut-out square of a shaped hoop. */
HOOPS.forEach((h, i) => {
  save(`assets/hoop/cloth${i}.webp`, S, S, (c) => { inside(c, 3, 3, 122, 122, 14, () => { c.drawRect(R(0, 0, S, S), L.fill(mix(h.cloth, h.clothLine, 0.3))); weave(c, 0, 0, S, S, h.clothLine, 5, 0.4); L.glow(c, 50, 44, 80, '#FFFFFF', 0.4); }); c.drawRRect(RR(3, 3, 122, 122, 14), L.stroke(darker(h.clothLine, 0.22), 2.4, 0.75)); c.drawRRect(RR(5.5, 5.5, 118, 118, 12), L.stroke('#FFFFFF', 2, 0.6)); }, 84);
  save(`assets/hoop/wood${i}.webp`, 720, 720, (c) => { c.drawRect(R(0, 0, 720, 720), L.linePaint(0, 0, 500, 720, [lighter(h.wood, 0.3), h.wood, darker(h.wood, 0.28)])); for (let k = 0; k < 12; k++) grain(c, 0, k * 60, 720, 60, k % 3 ? h.woodDark : lighter(h.wood, 0.4), k * 5, 0.5); }, 82);
});
save('assets/hoop/hole.webp', S, S, (c) => { inside(c, 3, 3, 122, 122, 18, () => { c.drawRect(R(0, 0, S, S), L.linePaint(0, 0, 0, S, ['#2E1A0E', '#4E301C', '#6A4428'])); for (let k = 0; k < 10; k++) c.drawRRect(RR(3 + k * 2, 3 + k * 2, 122 - k * 4, 124, 18), L.stroke('#140802', 3, 0.35 * (1 - k / 10))); grain(c, 0, 20, S, 100, '#1E0E04', 3, 0.4); }); c.drawRRect(RR(3, 3, 122, 122, 18), L.stroke('#FFE8C8', 2, 0.35)); });
const screw = (c) => { L.glow(c, 34, 36, 28, '#000000', 0.55); L.ball(c, 32, 32, 21, '#D9A43A'); c.drawCircle(32, 32, 14, L.linePaint(20, 20, 44, 44, ['#8A5A10', '#F2C860'])); at(c, 32, 32, () => c.drawRRect(RR(-13, -2.6, 26, 5.2, 2.6), L.fill('#4A2E06')), { turn: 35 }); };
save('assets/hoop/screw.webp', 64, 64, screw);

// ---------- buttons, pin, scissors ----------
/** A round sewing button with four holes and a cross of thread. */
function button(c, hex, r = 50) {
  L.glow(c, 5, 9, r * 1.16, '#1E0818', 0.5); c.drawCircle(0, 0, r, L.linePaint(-r, -r, r * 0.7, r, [lighter(hex, 0.75), hex, darker(hex, 0.45)])); c.drawCircle(0, 0, r * 0.8, L.linePaint(-r, -r, r * 0.7, r * 0.8, [darker(hex, 0.32), hex, lighter(hex, 0.6)])); c.drawCircle(0, 0, r * 0.72, L.linePaint(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6, [lighter(hex, 0.35), hex, darker(hex, 0.14)]));
  const h = r * 0.24; for (const x of [-h, h]) for (const y of [-h, h]) { c.drawCircle(x, y, r * 0.13, L.fill('#2A1408')); c.drawCircle(x + 1, y + 1.6, r * 0.13, L.stroke('#FFFFFF', 1.6, 0.6)); }
  for (const s of [-1, 1]) { c.drawLine(-h, -h * s, h, h * s, L.stroke('#5E1020', r * 0.13)); c.drawLine(-h, -h * s - 1.4, h, h * s - 1.4, L.stroke('#F07A8A', r * 0.055)); }
  L.glow(c, -r * 0.4, -r * 0.52, r * 0.42, '#FFFFFF', 0.85, r * 0.2);
}
save('assets/things/button.webp', S, S, (c) => at(c, 64, 62, () => button(c, '#F6DFA4', 47)));
['#F7B3BC', '#8AD0DA', '#C8A8EA'].forEach((hex, i) => save(`assets/things/loose${i}.webp`, 80, 80, (c) => at(c, 40, 39, () => button(c, hex, 32))));
save('assets/things/pin.webp', 100, 120, (c) => { c.drawLine(62, 38, 26, 108, L.stroke('#1E0818', 6, 0.35)); { const p = L.linePaint(40, 60, 52, 66, ['#FFFFFF', '#AEB6C4', '#5E6678']); p.setStyle(1); p.setStrokeWidth(5.4); c.drawLine(60, 34, 24, 104, p); p.setStyle(0); } L.glow(c, 66, 36, 32, '#1E0818', 0.45); L.ball(c, 62, 30, 23, '#D62F4B'); L.glow(c, 53, 20, 12, '#FFFFFF', 0.95); });
/** Real scissors: two steel blades and red handles. */
function scissors(c) {
  for (const s of [-1, 1]) at(c, 0, 0, () => {
    c.drawPath(poly([-6, 6, -8, -62, 1, -78, 7, 4]), L.linePaint(-9, 0, 8, 0, ['#FFFFFF', '#C2CAD8', '#6E7688'])); c.drawLine(-1, -70, 2, 0, L.stroke('#FFFFFF', 1.6, 0.8));
    L.tube(c, 0, 0, -3, 28, 6, 6, '#D62F4B'); ring(c, -8, 48, 19, 10, ['#FF9AA8', '#D62F4B', '#7A1226']);
  }, { turn: s * 20, sx: s, sy: 1 });
  L.ball(c, 0, 0, 6, '#E8C05A');
}
const badge = (c) => { L.glow(c, 4, 8, 66, '#1E0818', 0.4); c.drawCircle(0, 0, 60, L.linePaint(-44, -46, 40, 52, ['#FFF2B0', '#F2B52E', '#9A5E06'])); c.drawCircle(0, 0, 51, L.linePaint(-40, -40, 36, 44, ['#D88E14', '#FFD868'])); c.drawCircle(0, 0, 58.5, L.stroke('#FFF8D8', 2, 0.8)); at(c, 0, 8, () => scissors(c), { s: 0.58, turn: 24 }); };
save('assets/things/scissors.webp', 160, 160, (c) => at(c, 78, 76, () => badge(c), { s: 1.18 }));

// ---------- the sewing room: a shelf, 1800 × 300 ----------
const W = 1800, H = 300, F = FABRIC;
const bolt = (c, x, w, h, kind, set = 0) => { const f = FABRIC_SETS[set].fabrics[kind], y = 262 - h; L.glow(c, x + w / 2 + 6, 262, w * 0.6, '#2A1004', 0.4, 9); inside(c, x, y, w, h, 13, () => { at(c, x, y, () => { for (let a = 0; a * S < w; a++) for (let b = 0; b * S < h; b++) at(c, a * S, b * S, () => { c.drawRect(R(0, 0, S + 1, S + 1), L.fill(f.main)); PRINTS[kind](c, f); }); }); weave(c, x, y, w, h, f.main, 4, 0.12); c.drawRect(R(x, y, w, h), L.linePaint(x, 0, x + w, 0, ['#1E081840', '#FFFFFF48', '#00000000', '#1E08188C'], 1, [0, 0.28, 0.6, 1])); for (const q of [0.26, 0.5, 0.74]) { c.drawLine(x, y + h * q, x + w, y + h * q + 3, L.stroke('#1E0818', 3, 0.22)); c.drawLine(x, y + h * q + 3, x + w, y + h * q + 6, L.stroke('#FFFFFF', 2, 0.25)); } }); oval(c, x + w / 2, y + 9, w * 0.4, 7, L.linePaint(x, y, x + w, y, [lighter(f.main, 0.45), darker(f.main, 0.3)])); oval(c, x + w / 2, y + 9, w * 0.13, 3, L.fill('#5E3A1C')); };
const spool = (c, x, y, hex, s = 1) => at(c, x, y, () => { L.glow(c, 6, 0, 34, '#2A1004', 0.4, 7); for (const q of [-8, -74]) { c.drawRRect(RR(-27, q, 54, 9, 4), L.linePaint(-27, 0, 27, 0, ['#F2CC94', '#C08A50', '#6E4420'])); } c.drawRect(R(-21, -65, 42, 57), L.linePaint(-21, 0, 21, 0, [darker(hex, 0.25), lighter(hex, 0.5), hex, darker(hex, 0.5)])); for (let k = 0; k < 11; k++) { c.drawLine(-21, -62 + k * 5.2, 21, -60 + k * 5.2, L.stroke(darker(hex, 0.45), 1.4, 0.5)); } curve(c, [20, -20, 40, -10, 34, 2, 28, 8, 46, 4], hex, 2.2); oval(c, 0, -74, 27, 5, L.linePaint(-27, 0, 27, 0, ['#FFE2B4', '#C08A50'])); oval(c, 0, -74, 6, 1.8, L.fill('#4A2810')); }, { s });
const jar = (c, x) => at(c, x, 262, () => { L.glow(c, 8, 0, 56, '#2A1004', 0.4, 8); inside(c, -42, -112, 84, 112, 16, () => { c.drawRect(R(-42, -112, 84, 112), L.fill('#E8F4F8', 0.55)); for (let k = 0; k < 34; k++) at(c, -34 + hash(k) * 68, -8 - hash(k * 3) * 66, () => button(c, F[1 + (k % 8)].main, 32), { s: 0.27, sy: 0.2 }); c.drawRect(R(-42, -112, 84, 112), L.linePaint(-42, 0, 42, 0, ['#FFFFFFD0', '#FFFFFF20', '#FFFFFF08', '#3A607080'], 1, [0, 0.2, 0.7, 1])); c.drawRRect(RR(-31, -92, 9, 70, 5), L.fill('#FFFFFF', 0.7)); }); c.drawRRect(RR(-42, -112, 84, 112, 16), L.stroke('#5A7A8A', 2.4, 0.5)); c.drawRRect(RR(-46, -130, 92, 24, 8), L.linePaint(-46, 0, 46, 0, ['#FFD0D8', '#C2475E', '#6E1A2C'])); });
const cushion = (c, x) => at(c, x, 262, () => { L.glow(c, 6, 0, 58, '#2A1004', 0.4, 8); for (const [a, b, h2] of [[-26, -58, '#3FA7B5'], [-6, -70, '#F2C94C'], [16, -64, '#6FBF73'], [34, -50, '#5B7FD6']]) { c.drawLine(a * 0.5, -30, a, b, L.stroke('#C8D0DC', 2.6)); L.ball(c, a, b, 7, h2); } L.ball(c, 0, -26, 46, '#D8334A', 27); for (const t of [-0.5, -0.17, 0.17, 0.5]) curve(c, [0, -50, t * 76, -40, t * 56, -5], '#7A1226', 2.4, 0.55); c.drawPath(L.outline([-16, -52, 0, -60, 16, -52, 6, -46, -6, -46]), L.fill('#3E8644')); });
/** An old black sewing machine with gold lines. */
const machine = (c, x) => at(c, x, 262, () => {
  L.glow(c, 10, 0, 168, '#2A1004', 0.45, 12); c.drawRRect(RR(-150, -26, 300, 26, 8), L.linePaint(0, -26, 0, 0, ['#E0A868', '#7A4420'])); c.drawRRect(RR(-138, -42, 276, 18, 6), L.linePaint(0, -42, 0, -24, ['#5E6270', '#1A1C26']));
  const b = Skia.PathBuilder.Make(); b.moveTo(124, -40); b.lineTo(70, -40); b.cubicTo(74, -84, 70, -104, 40, -106); b.lineTo(-70, -106); b.lineTo(-70, -70); b.lineTo(-118, -70); b.lineTo(-118, -150); b.cubicTo(-110, -172, -60, -170, -30, -166); b.cubicTo(30, -168, 100, -176, 122, -150); b.close(); c.drawPath(b.build(), L.linePaint(0, -172, 30, -40, ['#6A7084', '#23262F', '#0C0D14'])); c.drawPath(b.build(), L.stroke('#0A0A10', 2.4, 0.6));
  curve(c, [-104, -140, -40, -156, 20, -148, 80, -158, 106, -134], '#FFFFFF', 5, 0.35); curve(c, [-60, -122, -20, -140, 14, -122, 44, -106, 66, -128], '#F2C14A', 3.4); curve(c, [-60, -128, -30, -112, 0, -130], '#F2C14A', 2.4); flower(c, 92, -94, 13, '#F2C14A', '#C2475E');
  L.tube(c, -94, -72, -94, -46, 5, 4, '#C8D0DC'); c.drawLine(-94, -46, -94, -34, L.stroke('#E8EEF4', 2.6)); c.drawRRect(RR(-108, -38, 28, 5, 2), L.fill('#C8D0DC')); ring(c, 140, -118, 30, 9, ['#FFFFFF', '#AEB6C4', '#4E5464']); L.ball(c, 140, -118, 9, '#D8A43A'); for (let k = 0; k < 5; k++) at(c, 140, -118, () => c.drawLine(0, -8, 0, -27, L.stroke('#8A92A4', 4)), { turn: k * 72 }); at(c, 30, -166, () => spool(c, 0, 0, '#E45D6E', 0.5)); curve(c, [22, -188, -40, -204, -84, -168, -96, -120, -94, -46], '#E45D6E', 2);
});
function shelf(c) {
  let k = 0;
  for (let x = 14; x < W - 60; ) { const near = [900, 300, 1500].some((m) => x > m - 262 && x < m + 172); if (near) { x += 12; continue; } const h = hash(k * 3 + 1), kind = 1 + ((k * 3) % 8); if (k % 5 === 2) { spool(c, x + 32, 262, F[kind].main, 1.25); x += 74; } else { const w = 66 + h * 26; bolt(c, x, w, 128 + hash(k * 7) * 86, kind, k % 3 === 1 ? 4 : 0); x += w + 7; } k++; }
  machine(c, 900); for (const m of [300, 1500]) { jar(c, m - 118); cushion(c, m - 4); jar(c, m + 112); }
  c.drawRect(R(0, 260, W, 40), L.linePaint(0, 260, 0, 300, ['#F2C890', '#C08A50', '#6E4420'])); grain(c, 0, 268, 900, 32, '#5E3414', 3, 0.5); grain(c, 900, 268, 900, 32, '#5E3414', 9, 0.5); c.drawLine(0, 268, W, 268, L.stroke('#5E3414', 2.4, 0.5));
}
save('assets/room/shelf.webp', W, H, shelf, 86);
save('assets/room/flags.webp', 1100, 84, (c) => { const y = (x) => 8 + Math.abs(Math.sin((x / 1100) * Math.PI * 3)) * 20; for (let x = 0; x < 1100; x += 10) c.drawLine(x, y(x), x + 10, y(x + 10), L.stroke('#B07A4A', 3.4)); for (let k = 0; k < 20; k++) { const x = 8 + k * 55, f = F[1 + (k % 8)], b = Skia.PathBuilder.Make(); b.moveTo(x, y(x)); b.lineTo(x + 44, y(x + 44)); b.lineTo(x + 22, y(x + 22) + 48); b.close(); const p = b.build(); c.save(); c.clipPath(p, 1, true); at(c, x - 10, 0, () => { c.drawRect(R(0, 0, S, S), L.fill(f.main)); PRINTS[1 + (k % 8)](c, f); }, { s: 0.62 }); c.drawRect(R(x, 0, 44, 84), L.linePaint(x, 0, x + 44, 0, ['#FFFFFF50', '#00000000', '#1E081850'])); c.restore(); c.drawPath(p, L.stroke('#FFFFFF', 2, 0.7)); } });

// ---------- icons and the store banner ----------
/** A small hoop with patches; `rows` holds fabric numbers, 0 = empty linen, 9 = a patch with a button. */
function hoop(c, rows, h, extra) {
  const n = rows[0].length, m = rows.length, f = 46, w = n * S + 2 * f, hh = m * S + 2 * f;
  c.drawRRect(RR(-f + 10, -f + 22, w, hh, 74), L.fill('#1E0818', 0.4));
  inside(c, -f, -f, w, hh, 74, () => { c.drawRect(R(-f, -f, w, hh), L.linePaint(-f, -f, w * 0.7, hh, [lighter(h.wood, 0.35), h.wood, darker(h.wood, 0.35)])); for (let k = 0; k * 60 < hh; k++) grain(c, -f, -f + k * 60, w, 60, h.woodDark, k * 5, 0.5); });
  c.drawRRect(RR(-f + 4, -f + 4, w - 8, hh - 8, 70), L.stroke('#FFFFFF', 5, 0.4)); c.drawRRect(RR(-6, -6, n * S + 12, m * S + 12, 22), L.stroke('#2A1004', 8, 0.35)); c.drawRRect(RR(-3, -3, n * S + 6, m * S + 6, 18), L.fill(darker(h.clothLine, 0.1)));
  rows.forEach((row, r) => row.forEach((v, q) => at(c, q * S, r * S, () => { if (!v) { inside(c, 3, 3, 122, 122, 14, () => { c.drawRect(R(0, 0, S, S), L.fill(h.cloth)); weave(c, 0, 0, S, S, h.clothLine, 5, 0.4); }); return; } const kind = v > 9 ? v - 10 : v; patch(c, F[kind], kind); if (v > 9) at(c, 64, 62, () => button(c, '#F6DFA4', 40)); })));
  extra?.();
}
const back = (c, s) => at(c, 0, 0, () => { c.drawRect(R(0, 0, 512, 512), L.linePaint(0, 0, 360, 512, ['#FFD8B0', '#F08A7A', '#A8324E'])); weave(c, 0, 0, 512, 512, '#A8324E', 8, 0.1); L.glow(c, 220, 190, 300, '#FFF6E0', 0.6); }, { s: s / 512 });
const front = (c, s, size) => at(c, s / 2, s / 2, () => at(c, 0, 0, () => { at(c, -147, -150, () => hoop(c, [[1, 13, 6], [5, 0, 7], [3, 4, 12]], HOOPS[0]), { s: 0.76 }); at(c, 6, -6, () => { at(c, 0, 0, () => { at(c, -64, -64, () => patch(c, F[2], 2)); at(c, 0, 0, () => button(c, '#F6DFA4', 40)); }, { s: 0.92, turn: -14 }); }); sparkle(c, 70, -64, 20); }, { turn: 7 }), { s: (s / 512) * size });
saveIcons(save, back, front, (c) => { const w = L.fill('#FFFFFF'), cut = Skia.Paint(); cut.setAntiAlias(true); cut.setBlendMode(CK.BlendMode.Clear.value ?? 0); at(c, 216, 216, () => { c.drawRRect(RR(-78, -78, 156, 156, 36), w); c.drawRRect(RR(-60, -60, 120, 120, 20), cut); for (const x of [-52, 4]) for (const y of [-52, 4]) if (x < 0 || y > 0) c.drawRRect(RR(x, y, 48, 48, 11), w); c.drawCircle(28, -28, 24, w); for (const x of [21, 35]) for (const y of [-35, -21]) c.drawCircle(x, y, 4.4, cut); }, { turn: 7 }); });
save('store-assets/feature-base.png', 1024, 500, (c) => {
  c.drawRect(R(0, 0, 1024, 500), L.linePaint(0, 0, 0, 500, ['#F7E2C6', '#FFF6EA', '#F2D8BC'])); L.glow(c, 720, 180, 440, '#FFFDF4', 0.95); at(c, -330, 270, () => shelf(c), { s: 0.77 });
  at(c, 632, 78, () => hoop(c, [[1, 13, 6, 2], [5, 0, 7, 0], [3, 4, 12, 8]], HOOPS[0], () => at(c, 470, 250, () => at(c, 0, 0, () => badge(c), { s: 1.05 }))), { s: 0.62, turn: 4 });
  at(c, 560, 420, () => button(c, '#F7B3BC', 38)); at(c, 1000, 90, () => button(c, '#8AD0DA', 30));
});
