// Paints every picture of the game with real light: five kinds of glass, ice, lemon, straws, locks, frost, the awnings,
// the counter, a street scene for each stall theme, the icons and the store banner.
// Run with: npm run art   (add a word to paint only files with it in their name)
import path from 'node:path';
import { CK, L, R, RR, Skia, at, hash, inside, makeSaver, saveIcons } from '../../scripts/art-kit.mjs';
import { curve, grain, hills, oval, poly, ring, roundTree, sparkle } from '../../scripts/art-things.mjs';
import { FLAVOURS, GLASSES, THEMES } from '../src/theme.ts';

const all = makeSaver(path.resolve(import.meta.dirname, '..')), only = process.argv[2];
const save = (file, ...rest) => (!only || file.includes(only) ? all(file, ...rest) : null);
const { lighter, darker } = L;

// ---------- the glass: 200 × 470 inside a 240 × 530 picture, starting at (20, 40) ----------
const GW = 200, GH = 470;
/** The outline of a glass: nearly square on top, round at the bottom. */
function shape(round, grow = 0) {
  const b = Skia.PathBuilder.Make(), r = GW * round + grow, x0 = -grow, x1 = GW + grow, y1 = GH + grow, k = 0.55;
  b.moveTo(x0, 0); b.lineTo(x0, y1 - r); b.cubicTo(x0, y1 - r * (1 - k), x0 + r * (1 - k), y1, x0 + r, y1); b.lineTo(x1 - r, y1); b.cubicTo(x1 - r * (1 - k), y1, x1, y1 - r * (1 - k), x1, y1 - r); b.lineTo(x1, 0); b.close();
  return b.build();
}
const RIM = ['#FFFFFF', '#E0B050', '#FFFFFF', '#BFE9FF', '#FFC83D'];
/** Everything of the glass that lies in front of the sharbat. */
function glassFront(c, i) {
  const g = GLASSES[i], base = 12 + g.base * 3.1;
  c.save(); c.clipPath(shape(g.round), 1, true);
  // the thick wall bends the light: bright edge, dark line, clear middle
  c.drawRect(R(0, 0, GW, GH), L.linePaint(0, 0, GW, 0, ['#FFFFFFE0', '#50708AA0', '#FFFFFF50', '#FFFFFF00', '#FFFFFF00', '#30485A30', '#30485A80', '#FFFFFFC0'], 1, [0, 0.035, 0.075, 0.17, 0.72, 0.88, 0.965, 1]));
  // the base
  const y = GH - base;
  c.drawRect(R(0, y, GW, base), L.linePaint(0, y, 0, GH, i === 4 ? ['#FFF0B0', '#F2B52E', '#9A6206'] : ['#FFFFFFD8', '#BCD8E8C0', '#6A8CA2D8']));
  oval(c, GW / 2, y, GW * 0.47, 7, L.fill('#FFFFFF', 0.55)); oval(c, GW * 0.36, GH - base * 0.42, GW * 0.2, base * 0.14, L.fill('#FFFFFF', 0.85));
  L.glow(c, GW * 0.7, GH - base * 0.4, GW * 0.2, '#FFFFFF', 0.6, base * 0.4);
  // decoration of each kind
  if (i === 1) for (const yy of [34, 52, 70]) { c.drawLine(0, yy, GW, yy + 5, L.stroke('#30485A', 3, 0.3)); c.drawLine(0, yy + 4, GW, yy + 9, L.stroke('#FFFFFF', 3, 0.75)); }
  if (i === 2) for (let k = 0; k < 8; k++) { const x = (k + 0.5) * 25; c.drawRRect(RR(x - 9, GH - 170, 18, 150, 9), L.linePaint(x - 9, 0, x + 9, 0, ['#FFFFFF90', '#FFFFFF10', '#24384830'])); }
  if (i === 3) for (let r = 0; r < 4; r++) for (let k = -1; k < 5; k++) { const x = k * 50 + (r % 2 ? 25 : 0) + 12, yy = 236 + r * 50; c.drawPath(poly([x, yy, x + 25, yy - 25, x + 25, yy]), L.fill('#FFFFFF', 0.42)); c.drawPath(poly([x + 25, yy - 25, x + 50, yy, x + 25, yy]), L.fill('#FFFFFF', 0.1)); c.drawPath(poly([x, yy, x + 25, yy, x + 25, yy + 25]), L.fill('#20364A', 0.1)); c.drawPath(poly([x + 25, yy, x + 50, yy, x + 25, yy + 25]), L.fill('#20364A', 0.24)); c.drawPath(poly([x, yy, x + 25, yy - 25, x + 50, yy, x + 25, yy + 25]), L.stroke('#FFFFFF', 1.6, 0.6)); }
  if (i === 4) { const m = ['#FFF6C8', '#F2B52E', '#A86A08']; for (const yy of [300, 372]) c.drawRect(R(0, yy, GW, 7), L.linePaint(0, 0, GW, 0, ['#A86A08', '#FFF0A8', '#F2B52E', '#8A5600'])); for (let k = 0; k < 5; k++) at(c, 20 + k * 40, 340, () => { ring(c, 0, 0, 13, 4, m); for (let q = 0; q < 6; q++) at(c, 0, 0, () => oval(c, 0, -20, 3.4, 7, L.linePaint(-3, -26, 3, -12, m)), { turn: q * 60 }); }); }
  // long soft window light on the left, a thin one on the right
  c.drawRRect(RR(24, 62, 20, 270, 10), L.linePaint(0, 62, 0, 332, ['#FFFFFFE8', '#FFFFFF90', '#FFFFFF10'])); c.drawRRect(RR(50, 76, 6, 170, 3), L.linePaint(0, 76, 0, 246, ['#FFFFFF90', '#FFFFFF08']));
  c.drawRRect(RR(172, 120, 7, 230, 4), L.linePaint(0, 120, 0, 350, ['#FFFFFF20', '#FFFFFFA0', '#FFFFFF10']));
  c.restore();
  c.drawPath(shape(g.round, 1), L.stroke('#4A6478', 2.4, 0.55));
  // the rim: far side thin, near side bright
  const rim = RIM[i], w = i === 1 ? 13 : i === 4 ? 11 : 8;
  c.drawOval(R(-1, -17, GW + 2, 34), L.stroke('#30485A', w + 2.5, 0.35));
  { const p = L.linePaint(0, -17, GW, 17, [lighter(rim, 0.6), rim, darker(rim, i === 1 || i === 4 ? 0.4 : 0.16), lighter(rim, 0.6)]); p.setStyle(1); p.setStrokeWidth(w); c.drawOval(R(-1, -17, GW + 2, 34), p); p.setStyle(0); }
  c.save(); c.clipRect(R(10, 4, 90, 24), 1, true); c.drawOval(R(-1, -17, GW + 2, 34), L.stroke('#FFFFFF', w * 0.45)); c.restore();
}
GLASSES.forEach((_, i) => save(`assets/glass/front${i}.webp`, 240, 530, (c) => at(c, 20, 40, () => glassFront(c, i)), 92));
/** The inside of the empty glass: the far wall seen through it. */
function glassBack(c, i) { c.save(); c.clipPath(shape(GLASSES[i].round), 1, true); c.drawRect(R(0, 0, GW, GH), L.linePaint(0, 0, GW, 0, ['#A8C4D670', '#FFFFFF70', '#FFFFFF90', '#B8D0E060'])); c.drawRect(R(0, 0, GW, 60), L.linePaint(0, 0, 0, 60, ['#FFFFFF80', '#FFFFFF00'])); c.restore(); oval(c, GW / 2, 0, GW / 2, 16, L.linePaint(0, -16, 0, 16, ['#8AA6B870', '#FFFFFF80'])); }
GLASSES.forEach((_, i) => save(`assets/glass/back${i}.webp`, 240, 530, (c) => at(c, 20, 40, () => glassBack(c, i)), 90));
/** Light over the sharbat, so flat colour looks round: 200 × 400, stretched over all layers. */
const sheen = (c, w, h) => { c.drawRect(R(0, 0, w, h), L.linePaint(0, 0, w, 0, ['#3A082060', '#FFFFFF38', '#FFFFFF70', '#FFFFFF18', '#FFFFFF00', '#30061C28', '#30061C78'], 1, [0, 0.09, 0.2, 0.38, 0.6, 0.84, 1])); };
save('assets/glass/sheen.webp', 200, 200, (c) => sheen(c, 200, 200), 92);
/** White shapes that the game tints with the flavour: the round top of the sharbat, and the light on it. */
save('assets/glass/oval.webp', 200, 40, (c) => oval(c, 100, 20, 100, 20, L.fill('#FFFFFF')), 92);
const ovalLight = (c) => { oval(c, 100, 20, 100, 20, L.linePaint(0, 0, 200, 0, ['#FFFFFF90', '#FFFFFF20', '#40102028'])); c.drawOval(R(2, 2, 196, 36), L.stroke('#FFFFFF', 3, 0.7)); oval(c, 62, 15, 34, 5, L.fill('#FFFFFF', 0.6)); };
save('assets/glass/ovallight.webp', 200, 40, ovalLight, 92);

// ---------- what a finished glass gets ----------
const cube = (c) => {
  L.glow(c, 50, 56, 46, '#FFFFFF', 0.35);
  c.drawPath(poly([14, 34, 50, 16, 88, 32, 52, 52]), L.linePaint(14, 16, 88, 52, ['#FFFFFFF8', '#D8F0FCE0'])); c.drawPath(poly([14, 34, 52, 52, 52, 92, 16, 72]), L.linePaint(14, 34, 52, 92, ['#F4FCFFC8', '#A8D4ECA8'])); c.drawPath(poly([52, 52, 88, 32, 86, 72, 52, 92]), L.linePaint(52, 40, 88, 84, ['#C0E4F4B8', '#78B0D0A8']));
  for (const p of [[14, 34, 52, 52], [52, 52, 88, 32], [52, 52, 52, 92]]) c.drawLine(...p, L.stroke('#FFFFFF', 3.4, 0.95)); c.drawPath(poly([14, 34, 50, 16, 88, 32, 86, 72, 52, 92, 16, 72]), L.stroke('#FFFFFF', 2.4, 0.75));
  c.drawLine(24, 46, 24, 62, L.stroke('#FFFFFF', 5, 0.9)); c.drawLine(62, 60, 74, 53, L.stroke('#FFFFFF', 3, 0.7));
};
save('assets/glass/ice.webp', 100, 100, cube);
const lemon = (c) => {
  c.drawCircle(66, 68, 56, L.fill('#4A3000', 0.25)); c.drawCircle(64, 64, 56, L.linePaint(20, 16, 108, 112, ['#FFF08A', '#F8D22A', '#D09A0A'])); c.drawCircle(64, 64, 49, L.fill('#FFFBE0'));
  for (let k = 0; k < 9; k++) at(c, 64, 64, () => { const p = L.outline([0, -5, 7, -20, 13, -36, 8, -44, 0, -45, -8, -44, -13, -36, -7, -20]); c.drawPath(p, L.linePaint(-10, -45, 10, -5, ['#FFEC70', '#FFD93A', '#F0B818'])); c.drawLine(-3, -38, -1.5, -16, L.stroke('#FFFFFF', 2.4, 0.75)); }, { turn: k * 40 });
  c.drawCircle(64, 64, 4.5, L.fill('#FFFBE0')); L.glow(c, 46, 42, 28, '#FFFFFF', 0.5);
};
save('assets/glass/lemon.webp', 128, 128, lemon);
const straw = (c, [a, b]) => { inside(c, 6, 4, 28, 212, 9, () => { c.drawRect(R(0, 0, 40, 220), L.fill(b)); for (let k = -1; k < 9; k++) c.drawPath(poly([0, k * 30 + 14, 40, k * 30 - 6, 40, k * 30 + 9, 0, k * 30 + 29]), L.fill(a)); c.drawRect(R(0, 0, 40, 220), L.linePaint(6, 0, 34, 0, ['#00000030', '#FFFFFF90', '#FFFFFF10', '#00000070'], 1, [0, 0.28, 0.55, 1])); }); oval(c, 20, 9, 13, 5, L.fill(darker(a, 0.55))); c.drawOval(R(7, 4, 26, 10), L.stroke('#FFFFFF', 2, 0.8)); };
GLASSES.forEach((g, i) => save(`assets/glass/straw${i}.webp`, 40, 220, (c) => straw(c, g.straw)));
save('assets/glass/mint.webp', 128, 96, (c) => { for (const [x, y, t, s] of [[42, 56, -62, 1], [86, 58, 58, 0.95], [64, 40, 0, 1.1]]) at(c, x, y, () => { c.drawPath(L.outline([0, -34, 15, -18, 19, 2, 10, 20, 0, 28, -10, 20, -19, 2, -15, -18]), L.linePaint(-18, -30, 16, 26, ['#A8F0A0', '#3AB25A', '#0E6A34'])); c.drawLine(0, -30, 0, 26, L.stroke('#D8FFC8', 2, 0.8)); for (const q of [-16, -4, 8]) for (const k of [-1, 1]) c.drawLine(0, q + 7, k * 13, q - 3, L.stroke('#0E6A34', 1.6, 0.6)); }, { turn: t, s }); });

// ---------- locks and frost ----------
FLAVOURS.forEach((f, i) => save(`assets/glass/lock${i}.webp`, 128, 150, (c) => {
  L.glow(c, 68, 100, 62, '#000000', 0.45, 50);
  { const p = L.linePaint(30, 10, 98, 70, ['#FFFFFF', '#B8BECB', '#666C7C']); p.setStyle(1); p.setStrokeWidth(15); const b = Skia.PathBuilder.Make(); b.moveTo(36, 78); b.lineTo(36, 46); b.cubicTo(36, 4, 92, 4, 92, 46); b.lineTo(92, 78); c.drawPath(b.build(), p); p.setStyle(0); }
  c.drawRRect(RR(12, 66, 104, 78, 18), L.linePaint(12, 66, 112, 144, [lighter(f.color, 0.6), f.color, darker(f.color, 0.45)])); c.drawRRect(RR(15, 69, 98, 72, 15), L.stroke('#FFFFFF', 3, 0.45)); c.drawRRect(RR(13, 67, 102, 76, 17), L.stroke(darker(f.color, 0.6), 2.4, 0.7));
  c.drawCircle(64, 98, 11, L.fill('#1A1018')); c.drawPath(poly([58, 100, 70, 100, 74, 126, 54, 126]), L.fill('#1A1018')); c.drawCircle(64, 99, 13, L.stroke('#FFFFFF', 1.8, 0.4)); L.glow(c, 34, 82, 26, '#FFFFFF', 0.6, 12);
}));
save('assets/glass/chain.webp', 420, 40, (c) => { for (let k = 0; k < 14; k++) { const x = 4 + k * 30, flat = k % 2; const p = L.linePaint(x, 4, x + 30, 36, ['#FFFFFF', '#A8AEBC', '#4E5464']); if (flat) { c.drawRRect(RR(x - 3, 15, 36, 10, 5), p); c.drawLine(x + 2, 17, x + 26, 17, L.stroke('#FFFFFF', 2, 0.8)); } else { p.setStyle(1); p.setStrokeWidth(8); c.drawRRect(RR(x - 2, 8, 34, 24, 12), p); p.setStyle(0); } } });
save('assets/glass/frost.webp', 200, 470, (c) => {
  c.drawRect(R(0, 0, 200, 470), L.linePaint(0, 0, 200, 470, ['#F4FCFFE0', '#B8E0F4B0', '#E8F8FFD0', '#90C8E8C0']));
  const arm = (x, y, len, turn, deep) => at(c, x, y, () => { c.drawLine(0, 0, 0, -len, L.stroke('#FFFFFF', deep ? 2 : 3.4, 0.85)); if (deep < 2) for (const k of [0.35, 0.6, 0.85]) for (const s of [-1, 1]) arm(0, -len * k, len * 0.34 * (1.2 - k), s * 52, deep + 1); }, { turn });
  for (const [x, y, len] of [[36, 60, 60], [160, 180, 70], [50, 300, 74], [150, 410, 62]]) for (let k = 0; k < 6; k++) arm(x, y, len, k * 60 + x, 0);
  for (let i = 0; i < 70; i++) c.drawCircle(hash(i) * 200, hash(i * 3) * 470, 1 + hash(i * 7) * 3.4, L.fill('#FFFFFF', 0.75));
  for (const p of [[20, 130, 80, 160, 120, 110], [90, 250, 130, 300, 190, 270]]) { curve(c, p, '#4A90B8', 3, 0.5); curve(c, p.map((v) => v - 2), '#FFFFFF', 3, 0.95); }
}, 88);

// ---------- the stall ----------
/** A cloth awning with bulbs, one picture 1800 × 72. */
const awning = (c, w, h, hex, lights) => {
  const n = Math.round(w / 40), s = w / n;
  for (let k = 0; k < n; k++) { const a = k % 2 ? '#FFF8EC' : hex, x = k * s; const b = Skia.PathBuilder.Make(); b.moveTo(x, 0); b.lineTo(x + s, 0); b.lineTo(x + s, h * 0.56); b.cubicTo(x + s, h * 0.84, x, h * 0.84, x, h * 0.56); b.close(); at(c, 0, 4, () => c.drawPath(b.build(), L.fill('#3A1A08', 0.25))); c.drawPath(b.build(), L.linePaint(x, 0, x + s, 0, [darker(a, 0.12), lighter(a, 0.25), a, darker(a, 0.2)])); }
  c.drawRect(R(0, 0, w, h * 0.3), L.linePaint(0, 0, 0, h * 0.3, ['#2A100460', '#2A100400']));
  for (let k = 0; k < n; k += 2) { const x = (k + 1) * s, hex2 = lights[(k / 2) % lights.length]; c.drawLine(x, h * 0.6, x, h * 0.72, L.stroke('#4A2A14', 2.4)); L.glow(c, x, h * 0.82, h * 0.26, hex2, 0.75); L.ball(c, x, h * 0.82, h * 0.1, hex2); L.ball(c, x - 1.5, h * 0.8, h * 0.04, '#FFFFFF'); }
};
THEMES.forEach((t, i) => save(`assets/stall/awning${i}.webp`, 1800, 72, (c) => awning(c, 1800, 72, t.awning, t.lights), 86));
const wood = (c, w, h) => { c.drawRect(R(0, 0, w, h), L.linePaint(0, 0, 0, h, ['#E0A56A', '#B87440', '#7A4420'])); for (let k = 0; k < 3; k++) { const y = h * (0.24 + k * 0.26); grain(c, 0, y, w, h * 0.26, '#4A240A', k * 9, 0.5); c.drawLine(0, y, w, y, L.stroke('#4A240A', 2.4, 0.55)); c.drawLine(0, y + 2.5, w, y + 2.5, L.stroke('#FFE0B0', 1.6, 0.5)); } c.drawRect(R(0, 0, w, h * 0.22), L.linePaint(0, 0, 0, h * 0.22, ['#FFE0B0', '#D89858'])); for (let k = 0; k < 7; k++) { L.ball(c, w * (0.06 + k * 0.147), h * 0.37, 4.6, '#D8A040'); } };
save('assets/stall/counter.webp', 720, 80, (c) => wood(c, 720, 80), 86);
save('assets/stall/sign.webp', 300, 80, (c) => { c.drawRRect(RR(8, 12, 286, 64, 16), L.fill('#2A1004', 0.35)); c.drawRRect(RR(6, 6, 286, 64, 16), L.linePaint(0, 6, 0, 70, ['#E0A868', '#8A5228'])); inside(c, 14, 14, 270, 48, 10, () => { c.drawRect(R(14, 14, 270, 48), L.linePaint(0, 14, 0, 62, ['#6A3A1C', '#8A4E28'])); grain(c, 14, 14, 270, 48, '#2A1004', 4, 0.5); }); for (const x of [18, 280]) L.ball(c, x, 38, 4, '#FFD070'); });
save('assets/stall/sun.webp', 200, 200, (c) => { L.glow(c, 100, 100, 100, '#FFC44D', 0.75); L.glow(c, 100, 100, 66, '#FFF2B0', 0.8); c.drawCircle(100, 100, 38, L.linePaint(70, 66, 130, 134, ['#FFF8C8', '#FFE070', '#FFC02E'])); });
save('assets/stall/flags.webp', 1100, 76, (c) => { const F = ['#E8542F', '#FFB627', '#2BB673', '#3FA7F5', '#C04ACD'], y = (x) => 10 + Math.abs(Math.sin((x / 1100) * Math.PI * 3)) * 22; for (let x = 0; x < 1100; x += 10) c.drawLine(x, y(x), x + 10, y(x + 10), L.stroke('#7A4A26', 3)); for (let k = 0; k < 24; k++) { const x = 8 + k * 46, h2 = F[k % 5]; c.drawPath(poly([x, y(x), x + 32, y(x + 32), x + 16, y(x + 16) + 36]), L.linePaint(x, 0, x + 32, 0, [lighter(h2, 0.35), h2, darker(h2, 0.3)])); } });

// ---------- the street behind the stall, 1800 × 420, one for each theme ----------
const W = 1800, H = 420, times = (n, fn) => { for (let i = 0; i < n; i++) fn(i, hash(i * 3 + 1), hash(i * 7 + 2)); };
const box = (c, x, y, w, h, hex) => c.drawRect(R(x, y, w, h), L.linePaint(x, 0, x + w, 0, [lighter(hex, 0.25), hex, darker(hex, 0.22)]));
const window_ = (c, x, y, w, h, frame, lit = '#FFD27A') => { const b = Skia.PathBuilder.Make(); b.moveTo(x, y + h); b.lineTo(x, y + w / 2); b.cubicTo(x, y - w * 0.12, x + w, y - w * 0.12, x + w, y + w / 2); b.lineTo(x + w, y + h); b.close(); const p = b.build(); c.drawPath(p, L.linePaint(x, y, x + w, y + h, [darker(lit, 0.1), darker(lit, 0.45)])); c.drawPath(p, L.stroke(frame, 4)); c.drawLine(x + w / 2, y, x + w / 2, y + h, L.stroke(frame, 2.4)); };
const palm = (c, x, y, s) => at(c, x, y, () => { for (let k = 0; k < 9; k++) L.tube(c, k * k * 0.5, -k * 20, (k + 1) * (k + 1) * 0.5, -(k + 1) * 20, 9 - k * 0.4, 8 - k * 0.4, k % 2 ? '#A87848' : '#96683C'); at(c, 41, -182, () => { for (const [t, side] of [[-62, -1], [-62, 1], [-28, -1], [-28, 1], [8, -1], [8, 1]]) at(c, 0, 0, () => { c.drawPath(L.outline([0, -6, 40, -22, 84, -8, 104, 22, 76, 6, 40, -4, 0, 6]), L.linePaint(0, -20, 100, 20, ['#8ACB4A', '#3E9A3A', '#1E6A2E'])); for (let k = 1; k < 6; k++) c.drawLine(k * 16, -13 + k, k * 16 + 8, 2 + k * 2, L.stroke('#1E6A2E', 1.8, 0.5)); }, { turn: t * side, sx: side, sy: 1 }); for (const [a, b] of [[-8, 6], [8, 9], [0, 14]]) L.ball(c, a, b, 8, '#8A5A2E'); }); }, { s });
/** A market stand with a striped roof and heaps of fruit. */
const stand = (c, x, y, s, hex, fruit) => at(c, x, y, () => { L.glow(c, 0, 0, 100, '#2A1004', 0.4, 12); for (const p of [-72, 72]) L.tube(c, p, 0, p, -118, 4.5, 4.5, '#8A5A30'); c.drawRect(R(-70, -112, 140, 60), L.linePaint(0, -112, 0, -52, ['#3A1A08B0', '#3A1A0850'])); box(c, -78, -46, 156, 46, '#B87840'); for (const q of [-30, -16]) c.drawLine(-78, q, 78, q, L.stroke('#5A3010', 2, 0.6)); times(3, (k) => { for (let r = 0; r < 3; r++) for (let q = 0; q < 4 - r; q++) L.ball(c, -62 + k * 46 + q * 11 + r * 5.5, -51 - r * 9, 7, fruit[k % fruit.length]); }); for (let k = 0; k < 8; k++) { const a = k % 2 ? '#FFF6E6' : hex, x0 = -88 + k * 22; const b = Skia.PathBuilder.Make(); b.moveTo(-66 + k * 16.5, -146); b.lineTo(-66 + (k + 1) * 16.5, -146); b.lineTo(x0 + 22, -110); b.cubicTo(x0 + 22, -96, x0, -96, x0, -110); b.close(); c.drawPath(b.build(), L.linePaint(0, -146, 0, -98, [lighter(a, 0.25), a, darker(a, 0.2)])); } }, { s });
const ground = (c, y, hexes) => c.drawRect(R(0, y, W, H - y), L.linePaint(0, y, 0, H, hexes));
const FRUIT = [['#FF9A2A', '#E03A3A', '#8ACB3A'], ['#FFD23A', '#FF7328', '#7A3E9D'], ['#E8486A', '#9BCB2D', '#FFB020']];
const SCENES = [
  (c) => { // Sunny bazaar: old town houses and fruit stands
    hills(c, W, H, 240, 26, 1, ['#F2C898', '#E0A870'], 200);
    times(16, (i, a, b) => { const x = i * 116 - 20, h = 130 + a * 120, hex = ['#E0A06A', '#D88A5A', '#E8B880', '#C87A52'][i % 4]; box(c, x, 380 - h, 112, h, hex); c.drawRect(R(x - 4, 376 - h, 120, 12), L.linePaint(0, 376 - h, 0, 388 - h, [lighter(hex, 0.5), darker(hex, 0.2)])); if (b > 0.5) for (let k = 0; k < 6; k++) c.drawRect(R(x + k * 20, 364 - h, 12, 13), L.fill(hex)); for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) window_(c, x + 18 + k * 46, 398 - h + r * 58, 28, 38, darker(hex, 0.5), (i + r + k) % 3 ? '#FFD27A' : '#8A5A3A'); });
    ground(c, 372, ['#E8C088', '#B88048']); times(6, (i) => stand(c, 130 + i * 310, 396, 1.02, ['#E8542F', '#2BB673', '#3A8FD8', '#C04A9D', '#FFB020', '#E8542F'][i], FRUIT[i % 3])); times(3, (i) => palm(c, 282 + i * 620, 394, 0.95));
  },
  (c) => { // Beach shack: sea, palms and straw huts
    c.drawRect(R(0, 236, W, 130), L.linePaint(0, 236, 0, 366, ['#7AD0F0', '#2FA6D8', '#8AE0E8'])); times(60, (i, a, b) => c.drawRRect(RR(a * W, 246 + b * 96, 30 + a * 40, 3, 1.5), L.fill('#FFFFFF', 0.55)));
    for (const [x, s] of [[420, 1], [1330, 0.8]]) at(c, x, 268, () => { c.drawPath(L.outline([-44, 0, 44, 0, 32, 18, -32, 18]), L.linePaint(-44, 0, 40, 18, ['#E8704A', '#8A3018'])); c.drawPath(poly([-2, -4, -2, -78, 40, -8]), L.linePaint(0, -70, 40, 0, ['#FFFFFF', '#E0E8F0'])); c.drawPath(poly([-8, -8, -8, -64, -34, -8]), L.linePaint(-34, 0, 0, 0, ['#FFE0A0', '#F2A84A'])); }, { s });
    hills(c, W, H, 352, 9, 3, ['#FFEAB8', '#E0B470'], 340); times(5, (i) => at(c, 200 + i * 360, 398, () => { L.glow(c, 0, 0, 96, '#4A3010', 0.35, 10); box(c, -58, -72, 116, 72, '#C8925A'); for (let k = 0; k < 9; k++) c.drawLine(-58 + k * 14.5, -72, -58 + k * 14.5, 0, L.stroke('#7A4A22', 2, 0.5)); window_(c, -40, -54, 28, 32, '#6A3E1A'); box(c, 6, -56, 30, 56, '#7A4A26'); c.drawPath(poly([-84, -64, -30, -124, 30, -124, 84, -64]), L.linePaint(-60, -124, 60, -64, ['#F2D88A', '#D0A24A', '#8A6420'])); times(26, (k, a, b) => { const x = (a - 0.5) * 130; c.drawLine(x * 0.6, -118 + b * 20, x, -66 + b * 6, L.stroke(k % 2 ? '#7A5410' : '#FFF0B0', 2, 0.55)); }); }));
    times(7, (i, a) => palm(c, 60 + i * 268, 402, 1 + a * 0.25)); times(8, (i, a, b) => { L.ball(c, a * W, 406 - b * 8, 5, i % 2 ? '#FFB0A0' : '#FFF4E0'); });
  },
  (c) => { // Mint garden: hedges, flower beds and a white arbour
    hills(c, W, H, 230, 30, 2, ['#C8EAB0', '#8AC87A'], 196); times(22, (i, a) => roundTree(c, i * 84 + a * 30, 330, 0.86 + a * 0.4, i % 2 ? '#6AB25A' : '#7AC06A')); hills(c, W, H, 330, 10, 5, ['#8ACB5A', '#4A9A3E'], 316);
    for (const x of [330, 900, 1470]) at(c, x, 388, () => { L.glow(c, 0, 0, 120, '#0E3A14', 0.35, 12); for (const p of [-78, 78]) { box(c, p - 7, -150, 14, 150, '#F6F4EA'); } c.drawPath(poly([-104, -146, 0, -196, 104, -146, 104, -134, -104, -134]), L.linePaint(-90, -190, 90, -134, ['#FFFFFF', '#D8DCCC'])); for (let k = 0; k < 5; k++) c.drawLine(-70 + k * 35, -134, -70 + k * 35, -70, L.stroke('#FFFFFF', 2.6, 0.8)); times(34, (k, a, b) => L.ball(c, -92 + a * 184, -162 + b * 34 + Math.abs(a - 0.5) * 20, 6 + b * 4, k % 4 ? '#4AA84A' : ['#FF7AA8', '#FFFFFF', '#FFD23D'][k % 3])); });
    times(80, (i, a, b) => { const x = a * W, y = 396 + b * 18; c.drawLine(x, y + 12, x, y - 6, L.stroke('#2E7A32', 2.6)); for (let k = 0; k < 5; k++) L.ball(c, x + Math.cos(k * 1.257) * 5, y - 8 + Math.sin(k * 1.257) * 5, 3.8, ['#FF7AA8', '#FFFFFF', '#FFB627', '#B07AE8'][i % 4]); L.ball(c, x, y - 8, 3, '#FFD23D'); });
  },
  (c) => { // Rose palace: a long pink palace front with balconies and flags
    hills(c, W, H, 260, 24, 4, ['#F8C8D4', '#E8A0B4'], 230); box(c, 0, 210, W, 178, '#E88AA0'); times(15, (i) => { const x = i * 122, tall = i % 4 === 2; const y = tall ? 120 : 190, hex = tall ? '#F2A0B2' : '#EA90A6'; box(c, x + 2, y, 118, 200, hex); c.drawRect(R(x - 3, y - 8, 128, 12), L.linePaint(0, y - 8, 0, y + 4, ['#FFF0F0', '#D87A92'])); for (let k = 0; k < 7; k++) c.drawRRect(RR(x + 3 + k * 17.4, y - 20, 11, 14, 4), L.fill(lighter(hex, 0.15))); for (let r = 0; r < (tall ? 3 : 2); r++) for (let k = 0; k < 3; k++) window_(c, x + 12 + k * 35, y + 18 + r * 62, 24, 40, '#FFF4F2', (i + k + r) % 3 ? '#FFC06A' : '#A84A66'); for (let r = 0; r < (tall ? 3 : 2); r++) c.drawRect(R(x + 6, y + 60 + r * 62, 108, 5), L.linePaint(0, 0, 0, 1, ['#FFF4F2', '#FFF4F2'])); if (tall) { c.drawLine(x + 60, y - 20, x + 60, y - 78, L.stroke('#A06A3A', 4)); c.drawPath(L.outline([62, -76, 84, -70, 104, -74, 98, -60, 104, -46, 84, -50, 62, -46].map((v, q) => v + (q % 2 ? y : x))), L.linePaint(x + 60, 0, x + 104, 0, ['#FFD86A', '#F2A02E', '#D07A10'])); } });
    ground(c, 382, ['#F2B8C4', '#C8788E']); times(16, (i, a) => { const x = 60 + i * 114; L.ball(c, x, 384, 24, '#4E9A4A', 20); times(9, (k, p, q) => L.ball(c, x - 18 + p * 36, 372 + q * 20, 4.4, a > 0.5 ? '#FF5A8A' : '#FFFFFF')); });
  },
  (c) => { // Lavender dusk: violet hills, lavender rows and lanterns
    hills(c, W, H, 200, 44, 1, ['#C4B0F0', '#A48AE0'], 160); hills(c, W, H, 262, 30, 4, ['#A890E8', '#7A5CC8'], 236); times(9, (i, a) => at(c, 120 + i * 205, 306, () => { box(c, -32, -44, 64, 44, '#F2E0E8'); c.drawPath(poly([-42, -42, 0, -78, 42, -42]), L.linePaint(-40, -70, 40, -42, ['#D87A8A', '#8A3A5A'])); window_(c, -20, -34, 14, 20, '#7A4A6A', '#FFE07A'); window_(c, 6, -34, 14, 20, '#7A4A6A', '#FFE07A'); }, { s: 0.8 + a * 0.3 }));
    ground(c, 304, ['#8A9A5A', '#4E5E3A']); times(9, (r) => { const y = 314 + r * r * 1.5; for (let x = -10 + (r % 2) * 7; x < W; x += 13 + r * 1.6) { const h = 9 + r * 2.6; c.drawLine(x, y + h * 0.7, x, y, L.stroke('#5E7A3E', 1.6)); oval(c, x, y - h * 0.3, 2 + r * 0.42, h * 0.62, L.linePaint(x - 4, y - h, x + 4, y + 4, ['#D8B8FF', '#9A6AE8', '#5E3AA8'])); } });
    times(8, (i) => at(c, 110 + i * 226, 404, () => { L.tube(c, 0, 0, 0, -128, 5, 4, '#5A3E5E'); c.drawLine(0, -126, 26, -126, L.stroke('#5A3E5E', 5)); L.glow(c, 26, -98, 62, '#FFC84A', 0.7); c.drawRRect(RR(13, -118, 26, 36, 9), L.linePaint(13, -118, 39, -82, ['#FFF6C0', '#FFB83A', '#E07A1A'])); c.drawRect(R(11, -122, 30, 6), L.fill('#4A2E4E')); c.drawRect(R(11, -84, 30, 6), L.fill('#4A2E4E')); }));
  },
];
SCENES.forEach((s, i) => save(`assets/stall/scene${i}.webp`, W, H, s, 86));

// ---------- a whole glass for the icons and the banner, at (0, 0) = top left of the glass ----------
function drink(c, i, layers, done) {
  const g = GLASSES[i], top = 78, base = 12 + g.base * 3.1, lh = (GH - top - base) / 4;
  oval(c, GW / 2 + 10, GH + 4, GW * 0.6, 16, L.fill('#2A1004', 0.35));
  if (done) at(c, 112, -118, () => at(c, 0, 0, () => straw(c, g.straw), { s: 1.12 }), { turn: 13 });
  glassBack(c, i);
  c.save(); c.clipPath(shape(g.round), 1, true);
  layers.forEach((f, k) => { const y = GH - base - (k + 1) * lh, hex = FLAVOURS[f].color; c.drawRect(R(0, y, GW, lh + (k ? 0 : base)), L.fill(hex)); if (k) oval(c, GW / 2, y + lh, GW / 2, 13, L.fill(hex)); });
  const y = GH - base - layers.length * lh; c.save(); c.clipRect(R(0, y, GW, GH - y), 1, true); at(c, 0, y, () => sheen(c, GW, GH)); c.restore();
  oval(c, GW / 2, y, GW / 2, 15, L.fill(FLAVOURS[layers.at(-1)].light)); at(c, 0, y - 15, () => ovalLight(c), { sy: 0.75 });
  if (done) { at(c, 26, y - 42, () => cube(c), { turn: -8, s: 0.84 }); at(c, 100, y - 34, () => cube(c), { turn: 12, s: 0.78 }); times(12, (k, a, b) => { c.drawCircle(26 + a * 146, y + 50 + b * 210, 3 + a * 5, L.fill('#FFFFFF', 0.4)); c.drawCircle(25 + a * 146, y + 48 + b * 210, 1.6 + a, L.fill('#FFFFFF', 0.9)); }); }
  c.restore(); glassFront(c, i);
  if (done) at(c, -44, -72, () => lemon(c), { s: 0.92 });
}
const back = (c, s) => at(c, 0, 0, () => { c.drawRect(R(0, 0, 512, 512), L.linePaint(0, 0, 340, 512, ['#FFE08A', '#FF9A3A', '#E8486A'])); L.glow(c, 230, 220, 300, '#FFFCE0', 0.8); at(c, 0, 0, () => awning(c, 520, 130, '#E8542F', ['#FFE04A', '#FFFFFF', '#6AF0B0'])); }, { s: s / 512 });
const front = (c, s, size) => at(c, s / 2, s / 2, () => at(c, 0, 26, () => { at(c, -66, -122, () => drink(c, 0, [5, 2, 1, 0], true), { s: 0.68 }); sparkle(c, 128, -30, 22); sparkle(c, -132, 90, 16); }), { s: (s / 512) * size });
saveIcons(save, back, front, (c) => { const w = L.fill('#FFFFFF'), cut = Skia.Paint(); cut.setAntiAlias(true); cut.setBlendMode(CK.BlendMode.Clear.value ?? 0); at(c, 158, 144, () => { at(c, 74, -46, () => c.drawRRect(RR(0, 0, 13, 70, 6), w), { turn: 14 }); at(c, 0, 0, () => c.drawPath(shape(0.3), w), { s: 0.58 }); for (const y of [92, 152, 212]) c.drawRRect(RR(12, y, 92, 9, 4.5), cut); c.drawCircle(-3, 2, 24, cut); c.drawCircle(-3, 2, 19, w); c.drawCircle(-3, 2, 11, cut); }, { s: 0.86 }); });
save('store-assets/feature-base.png', 1024, 500, (c) => {
  c.drawRect(R(0, 0, 1024, 500), L.linePaint(0, 0, 0, 500, ['#FFD9A0', '#FFF4E0', '#FFE0B8'])); L.glow(c, 720, 190, 420, '#FFFDEE', 0.95); at(c, -140, 130, () => SCENES[0](c), { s: 0.76 }); c.drawRect(R(0, 0, 1024, 500), L.fill('#FFF2DC', 0.35));
  at(c, 0, 424, () => wood(c, 1024, 84)); [[0, [0, 0, 0, 0], 1], [3, [4, 2, 1, 5], 0], [4, [1, 1, 1, 1], 1], [0, [3, 0, 2, 11], 0]].forEach(([k, l, d], i) => at(c, 540 + i * 120, 206, () => drink(c, k, l, d), { s: 0.49 })); awning(c, 1024, 76, '#E8542F', THEMES[0].lights);
});
