// Paints every picture of the game with real light: the players with their four faces, the chits, the carpets,
// the village, the icons and the store banner. Run with: npm run art   (add a word to paint only files with it in their name)
import path from 'node:path';
import { CK, L, R, RR, Skia, at, hash, inside, makeSaver, saveIcons } from '../../scripts/art-kit.mjs';
import { CHIT_DESIGNS, CLOTHS } from '../src/theme.ts';

const all = makeSaver(path.resolve(import.meta.dirname, '..')), only = process.argv[2];
const save = (file, ...rest) => (!only || file.includes(only) ? all(file, ...rest) : null);
const { lighter, darker } = L;
/** A curve through points: x, y, x, y … (each pair of points after the first is a control point and an end point). */
function curve(c, p, hex, width, a = 1, filled = false) {
  const b = Skia.PathBuilder.Make();
  b.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 4) b.quadTo(p[i], p[i + 1], p[i + 2], p[i + 3]);
  c.drawPath(b.build(), filled ? L.fill(hex, a) : L.stroke(hex, width, a));
}
const oval = (c, x, y, rx, ry, paint) => c.drawOval(R(x - rx, y - ry, rx * 2, ry * 2), paint);
const INK = '#2A1410';

// ---------- the players: a head in a 200 × 200 picture, its middle at (100, 116) ----------
/** The eyes, brows and mouth. face: 0 calm, 1 nervous, 2 smug, 3 innocent. `m` is where the mouth sits. */
function features(c, face, { m = 146, eye = 92, gap = 25, iris = '#5A3418', brow = '#3A2018', skin = '#FFFFFF', big = 1 }) {
  for (const s of [-1, 1]) {
    const x = 100 + s * gap, r = (face === 1 ? 15.5 : face === 3 ? 17 : 14) * big;
    L.glow(c, x, eye + 3, r + 9, '#000000', 0.28);
    oval(c, x, eye, r, r * 1.08, L.linePaint(0, eye - r, 0, eye + r, ['#E3DEE8', '#FFFFFF', '#FFFFFF']));
    const px = x + (face === 1 ? 5 : face === 2 ? 6 : 0), py = eye + (face === 3 ? -4 : face === 2 ? 3 : 1), pr = r * (face === 1 ? 0.42 : face === 3 ? 0.74 : 0.62);
    c.drawCircle(px, py, pr, L.linePaint(0, py - pr, 0, py + pr, [darker(iris, 0.45), lighter(iris, 0.35)]));
    c.drawCircle(px, py, pr * 0.6, L.fill('#0B0608'));
    c.drawCircle(px - pr * 0.35, py - pr * 0.4, pr * 0.36, L.fill('#FFFFFF'));
    if (face === 3) c.drawCircle(px + pr * 0.36, py + pr * 0.36, pr * 0.2, L.fill('#FFFFFF', 0.9));
    if (face === 2) {
      // heavy lids
      c.save();
      c.clipRect(R(x - r - 3, eye - r - 4, r * 2 + 6, r * 1.05 + 3), 1, true);
      oval(c, x, eye, r + 1.5, r * 1.08 + 1.5, L.linePaint(0, eye - r, 0, eye + 4, [lighter(skin, 0.12), darker(skin, 0.25)]));
      c.restore();
      c.drawLine(x - r - 1, eye + 0.5, x + r + 1, eye + 0.5, L.stroke(INK, 3.6));
    } else curve(c, [x - r, eye - r * 0.5, x, eye - r * 1.45, x + r, eye - r * 0.5], INK, 3.2);
    const by = eye - r - 9;
    if (face === 0) curve(c, [x - 12, by + 1, x, by - 4, x + 12, by + 1], brow, 6);
    if (face === 1) curve(c, [x - s * 13, by - 9, x, by - 5, x + s * 12, by + 4], brow, 6);
    if (face === 2) curve(c, s < 0 ? [x - 13, by + 1, x, by + 2, x + 13, by + 8] : [x - 13, by - 5, x + 2, by - 14, x + 14, by - 4], brow, 6.5);
    if (face === 3) curve(c, [x - 11, by - 3, x, by - 11, x + 11, by - 3], brow, 5);
  }
  if (face === 0) curve(c, [84, m, 100, m + 8, 116, m], INK, 4.6);
  if (face === 1) {
    // a stiff grin with teeth
    c.drawRRect(RR(76, m - 7, 48, 17, 8), L.fill(INK));
    c.drawRRect(RR(79.5, m - 3.6, 41, 10.4, 5), L.linePaint(0, m - 4, 0, m + 8, ['#FFFFFF', '#D8D2DC']));
    for (let i = 1; i < 5; i++) c.drawLine(79.5 + i * 8.2, m - 3, 79.5 + i * 8.2, m + 6, L.stroke(INK, 1.6, 0.6));
    // sweat
    for (const [x, y, k] of [[160, 74, 1.2], [44, 96, 0.85], [168, 112, 0.7]]) at(c, x, y, () => {
      const drop = L.outline([0, -13, 8, 3, 0, 11, -8, 3]);
      L.glow(c, 0, 2, 14, '#0B4C8C', 0.35);
      c.drawPath(drop, L.linePaint(-6, -10, 6, 10, ['#E8FAFF', '#6CCBF6', '#2C8FD6']));
      oval(c, -2.6, 2, 1.8, 3.6, L.fill('#FFFFFF', 0.95));
    }, { s: k });
  }
  if (face === 2) {
    curve(c, [80, m + 2, 104, m + 10, 124, m - 9], INK, 5);
    curve(c, [121, m - 13, 127, m - 10, 127, m - 5], INK, 3.6);
  }
  if (face === 3) {
    curve(c, [88, m - 3, 100, m + 15, 112, m - 3, 100, m - 1, 88, m - 3], '#7A1C20', 0, 1, true);
    curve(c, [88, m - 3, 100, m + 15, 112, m - 3], INK, 3.4);
    for (const s of [-1, 1]) L.glow(c, 100 + s * 43, m - 22, 17, '#FF5C7A', 0.62);
  }
}
/** A halo for the innocent face, above everything. */
const halo = (c, y = 15) => {
  L.glow(c, 100, y, 52, '#FFE27A', 0.7, 24);
  oval(c, 100, y, 36, 8.5, L.stroke('#B57B00', 8));
  oval(c, 100, y - 1, 36, 8.5, L.stroke('#FFD84D', 5.5));
  oval(c, 97, y - 2.4, 33, 7, L.stroke('#FFF9DC', 1.8, 0.85));
};
/** Fur: many short strokes that follow the round head. */
function fur(c, hex, r = 62, cy = 116, seed = 0) {
  for (let i = 0; i < 150; i++) {
    const an = hash(i + seed) * Math.PI * 2, d = Math.sqrt(hash(i * 3.1 + seed)) * r * 0.93, x = 100 + Math.cos(an) * d, y = cy + Math.sin(an) * d * 0.95;
    const len = 5 + hash(i * 7) * 5, t = Math.atan2(y - cy + 26, x - 100);
    c.drawLine(x, y, x + Math.cos(t) * len, y + Math.sin(t) * len, L.stroke(i % 2 ? lighter(hex, 0.4) : darker(hex, 0.4), 1.4, 0.3));
  }
}
function head(c, hex, rx = 63, ry = 59, cy = 116) {
  L.ball(c, 100, cy, rx, hex, ry);
  c.save();
  const p = Skia.PathBuilder.Make(); p.addOval(R(100 - rx, cy - ry, rx * 2, ry * 2)); c.clipPath(p.build(), 1, true);
  fur(c, hex, Math.max(rx, ry), cy, rx);
  c.restore();
}
/** Shoulders in a kurta with a collar. */
function kurta(c, hex, trim = '#F2C14A') {
  const b = L.outline([36, 200, 44, 176, 78, 164, 122, 164, 156, 176, 164, 200]);
  c.drawPath(b, L.linePaint(40, 160, 150, 206, [lighter(hex, 0.3), hex, darker(hex, 0.45)]));
  L.glow(c, 100, 170, 46, '#000000', 0.4, 12);
  curve(c, [76, 170, 100, 192, 124, 170], trim, 5);
  c.drawLine(100, 181, 100, 200, L.stroke(trim, 3));
}
/** A wound turban with a jewel (and a feather for the proud ones). */
function pagri(c, hex, feather) {
  const y = 50;
  L.glow(c, 100, 64, 62, "#000000", 0.42, 13);
  if (feather) at(c, 108, 26, () => {
    c.drawPath(L.outline([0, 8, -9, -12, 2, -34, 12, -12]), L.linePaint(-8, -30, 10, 8, [lighter(feather, 0.5), feather, darker(feather, 0.4)]));
    curve(c, [0, 8, 3, -12, 3, -28], '#FFFFFF', 1.8, 0.7);
  }, { turn: 16 });
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    at(c, 100, y + 12 - k * 30, () => {
      const w = 61 - k * k * 28, h = 15;
      oval(c, 0, 0, w, h, L.linePaint(-w, -h, w * 0.5, h, [lighter(hex, 0.45), hex, darker(hex, 0.5)]));
      curve(c, [-w * 0.86, 4, 0, 14, w * 0.86, 3], darker(hex, 0.6), 1.6, 0.6);
      curve(c, [-w * 0.8, -3, 0, 7, w * 0.8, -4], lighter(hex, 0.5), 1.4, 0.55);
    }, { turn: i % 2 ? 7 : -7 });
  }
  L.glow(c, 100, 47, 20, '#FFE27A', 0.55);
  L.ball(c, 100, 47, 10.5, '#E0A21A');
  L.ball(c, 100, 47, 7, '#D8203A');
  c.drawCircle(97.6, 44.4, 2.2, L.fill('#FFFFFF', 0.95));
}
const ears = (c, x, y, r, hex, inner, ry = r) => { for (const s of [-1, 1]) { L.ball(c, 100 + s * x, y, r, hex, ry); L.ball(c, 100 + s * x, y + 2, r * 0.6, inner, ry * 0.6); } };
const pointy = (c, x, y, w, h, hex, inner) => { for (const s of [-1, 1]) at(c, 100 + s * x, y, () => { c.drawPath(L.outline([-w, h * 0.55, -w * 0.5, -h * 0.2, 3, -h, w * 0.8, -h * 0.1, w, h * 0.55]), L.linePaint(-w, -h, w, h, [lighter(hex, 0.3), hex, darker(hex, 0.4)])); c.drawPath(L.outline([-w * 0.5, h * 0.4, 1, -h * 0.62, w * 0.55, h * 0.4]), L.fill(inner)); }, { sx: s, turn: s * 12 }); };
const muzzle = (c, hex, rx = 30, ry = 22, y = 140) => { L.glow(c, 100, y + 5, rx + 7, '#000000', 0.22, ry + 5); L.ball(c, 100, y, rx, hex, ry); };
const nose = (c, y, hex = '#2A1712', w = 10, h = 7) => { L.ball(c, 100, y, w, hex, h); oval(c, 97, y - h * 0.35, w * 0.35, h * 0.25, L.fill('#FFFFFF', 0.75)); };

const PLAYERS = {
  bear: { back: (c) => ears(c, 50, 70, 19, '#8A5A34', '#D9A877'), body: (c) => { head(c, '#8A5A34'); muzzle(c, '#E3BC8D'); nose(c, 128); }, hat: ['#1F8F6B'], kurta: '#F0E2C4', skin: '#8A5A34' },
  tiger: { back: (c) => ears(c, 50, 70, 19, '#F08A24', '#FFE4C4'), body: (c) => {
    head(c, '#F08A24');
    for (const s of [-1, 1]) { for (const y of [100, 116, 131]) curve(c, [100 + s * 62, y, 100 + s * 50, y + 1, 100 + s * 42, y + 6], '#2A1510', 6); oval(c, 100 + s * 26, 92, 21, 19, L.fill('#FFF1DE', 0.75)); }
    muzzle(c, '#FFF4E6', 32, 21); nose(c, 128, '#C2525E');
  }, hat: ['#B8262E', '#2E8B57'], kurta: '#3A5FC0', skin: '#FFE0BC' },
  fox: { back: (c) => pointy(c, 48, 72, 22, 34, '#E2622A', '#3A1A14'), body: (c) => {
    head(c, '#E2622A', 64, 56);
    for (const s of [-1, 1]) L.ball(c, 100 + s * 36, 140, 28, '#FFF3E4', 24);
    muzzle(c, '#FFF6EC', 24, 19, 142); nose(c, 131);
  }, hat: ['#6B3FA0'], kurta: '#E8B02C', skin: '#E2622A' },
  panda: { back: (c) => ears(c, 52, 68, 19, '#26232C', '#4A4552'), body: (c) => {
    head(c, '#F4F1EE');
    for (const s of [-1, 1]) at(c, 100 + s * 27, 95, () => L.ball(c, 0, 0, 20, '#2B2731', 24), { turn: s * 24 });
    muzzle(c, '#FFFFFF', 27, 19); nose(c, 130);
  }, hat: ['#E0552E'], kurta: '#2E8B57', skin: '#3A3542', brow: '#17131C' },
  monkey: { back: (c) => ears(c, 64, 108, 19, '#7A4A2A', '#F0C09A'), body: (c) => {
    head(c, '#7A4A2A', 60, 58);
    for (const s of [-1, 1]) L.ball(c, 100 + s * 21, 98, 26, '#F2C6A0', 27);
    L.ball(c, 100, 141, 39, '#F2C6A0', 25); for (const s of [-1, 1]) oval(c, 100 + s * 6, 127, 2.8, 2, L.fill('#7A3E2A'));
  }, hat: ['#D98A12', '#D8203A'], kurta: '#B8321E', skin: '#F2C6A0' },
  lion: { back: (c) => { for (let k = 0; k < 2; k++) for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + k * 0.17; at(c, 100 + Math.cos(a) * (66 - k * 10), 114 + Math.sin(a) * (62 - k * 10), () => L.ball(c, 0, 0, 20, k ? '#A8551C' : '#7E3A12', 15), { turn: (a * 180) / Math.PI }); } }, body: (c) => {
    head(c, '#EDB04A', 56, 53); muzzle(c, '#FFF0D2', 30, 20, 142); nose(c, 130, '#6A2A20');
  }, hat: ['#1F6FD1', '#F2A900'], kurta: '#7A1F2C', skin: '#EDB04A', brow: '#7A3E12' },
  frog: { back: () => {}, body: (c) => {
    for (const s of [-1, 1]) L.ball(c, 100 + s * 30, 88, 25, '#5FB53A', 24);
    head(c, '#5FB53A', 68, 48, 128); L.ball(c, 100, 154, 46, '#DDF0A8', 20);
    for (const s of [-1, 1]) oval(c, 100 + s * 7, 122, 2.6, 2, L.fill('#1F4A12')); for (let i = 0; i < 8; i++) oval(c, 48 + hash(i) * 104, 112 + hash(i * 5) * 26, 4, 3, L.fill('#2E7A1C', 0.4));
  }, eye: { gap: 30, eye: 90, m: 142, iris: '#B07A10' }, hat: ['#E8A81C'], kurta: '#8E3FB0', skin: '#5FB53A', brow: '#1F4A12' },
  rabbit: { back: (c) => { for (const s of [-1, 1]) at(c, 100 + s * 64, 104, () => { L.ball(c, 0, 0, 17, '#D8D0DA', 46); L.ball(c, 0, 3, 9, '#F7A8B8', 35); }, { turn: s * -28 }); }, body: (c) => {
    head(c, '#ECE6EE', 58, 57); muzzle(c, '#FFFFFF', 27, 19); nose(c, 130, '#E8748C', 8, 6);
  }, hat: ['#E0447A'], kurta: '#2E9CA8', skin: '#ECE6EE', brow: '#6A5A66' },
  owl: { back: (c) => pointy(c, 44, 66, 17, 30, '#7A5636', '#B98C5A'), body: (c) => {
    head(c, '#8A6442', 64, 60);
    for (const s of [-1, 1]) { L.ball(c, 100 + s * 26, 96, 32, '#EBD3A6', 32); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; c.drawLine(100 + s * 26 + Math.cos(a) * 18, 96 + Math.sin(a) * 18, 100 + s * 26 + Math.cos(a) * 29, 96 + Math.sin(a) * 29, L.stroke('#A87844', 1.6, 0.55)); } }
    c.drawPath(L.outline([89, 112, 100, 108, 111, 112, 100, 134]), L.linePaint(89, 108, 111, 132, ['#FFD36B', '#E8931C', '#9A5206']));
  }, eye: { gap: 26, eye: 95, m: 152, iris: '#E08A10' }, hat: ['#34508F'], kurta: '#C86A1C', skin: '#EBD3A6' },
  penguin: { back: () => {}, body: (c) => {
    head(c, '#27324C', 63, 60); for (const s of [-1, 1]) L.ball(c, 100 + s * 23, 108, 31, '#FFFFFF', 34); L.ball(c, 100, 146, 38, '#FFFFFF', 26);
    c.drawPath(L.outline([84, 118, 100, 111, 116, 118, 100, 132]), L.linePaint(84, 112, 112, 132, ['#FFC65A', '#F08A1C', '#A8500A']));
  }, eye: { gap: 23, eye: 98, m: 149 }, hat: ['#C8323C'], kurta: '#4AA0D8', skin: '#FFFFFF', brow: '#1A2236' },
};
/** People: skin, hair and clothes. Used for you, the family and two bosses. */
const person = ({ skin, hair, kurta: k, style, hat, brow = hair, iris = '#4A2A14' }) => ({
  back: (c) => { for (const s of [-1, 1]) L.ball(c, 100 + s * 56, 116, 11, darker(skin, 0.12), 14); if (style === 'long') { L.ball(c, 100, 116, 72, hair, 68); c.drawRRect(RR(31, 116, 138, 74, 26), L.linePaint(31, 0, 169, 0, [lighter(hair, 0.25), hair, darker(hair, 0.4)])); } if (style === 'plaits') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { L.ball(c, 100 + s * (64 + i * 1.5), 126 + i * 18, 12 - i, hair, 11); if (i === 3) L.ball(c, 100 + s * 69, 184, 7, '#E8323C'); } },
  body: (c) => {
    L.ball(c, 100, 118, 55, skin, 58);
    L.ball(c, 100, 126, 7, lighter(skin, 0.12), 8); curve(c, [94, 130, 100, 135, 106, 130], darker(skin, 0.45), 2.6);
    for (const s of [-1, 1]) L.glow(c, 100 + s * 34, 130, 14, '#E8505A', 0.28);
    if (!hat) {
      // the hair: a cap of locks over the forehead
      const b = Skia.PathBuilder.Make();
      b.moveTo(42, 112); b.quadTo(34, 50, 100, 48); b.quadTo(166, 50, 158, 112); b.quadTo(150, 88, 132, 78); b.quadTo(112, 84, 96, 72); b.quadTo(84, 86, 62, 82); b.quadTo(48, 92, 42, 112);
      c.drawPath(b.build(), L.linePaint(50, 46, 140, 110, [lighter(hair, 0.38), hair, darker(hair, 0.4)]));
      for (let i = 0; i < 9; i++) curve(c, [100, 50, 60 + i * 10, 58, 50 + i * 12.5, 84 - (i % 3) * 3], lighter(hair, 0.5), 1.4, 0.32);
    }
  }, hat, kurta: k, skin, brow, person: true, iris,
});
PLAYERS.you = { ...person({ skin: '#D99A68', hair: '#2A1A16', kurta: '#D8382A' }) };
PLAYERS.maa = { ...person({ skin: '#C98A5A', hair: '#1E1416', kurta: '#1E8F78', style: 'long' }), extra: (c) => { L.ball(c, 100, 76, 4.6, '#D8203A'); for (const s of [-1, 1]) { L.ball(c, 100 + s * 55, 134, 5.5, '#F2C14A'); L.ball(c, 100 + s * 55, 143, 4, '#F2C14A'); } } };
PLAYERS.dada = { ...person({ skin: '#D2966A', hair: '#E8E4E0', kurta: '#F0E8D8', hat: ['#E8862A'] }), extra: (c) => {
  for (const s of [-1, 1]) { curve(c, [100, 137, 100 + s * 18, 130, 100 + s * 36, 141, 100 + s * 18, 146, 100, 141], '#F4F0EC', 0, 1, true); curve(c, [100, 137, 100 + s * 18, 130, 100 + s * 36, 141], '#B8B0AA', 1.6, 0.7); c.drawCircle(100 + s * 25, 93, 20, L.stroke('#3A2A20', 3.4)); }
  c.drawLine(95, 92, 105, 92, L.stroke('#3A2A20', 3.4));
}, eye: { m: 153 } };
PLAYERS.didi = { ...person({ skin: '#DDA678', hair: '#3A1E16', kurta: '#E0A020', style: 'plaits' }) };
// ---------- the bosses ----------
const mask = (c, hex = '#8E2CC8') => {
  const b = Skia.PathBuilder.Make();
  b.moveTo(40, 84); b.quadTo(66, 66, 100, 82); b.quadTo(134, 66, 160, 84); b.quadTo(162, 118, 128, 118); b.quadTo(110, 116, 100, 104); b.quadTo(90, 116, 72, 118); b.quadTo(38, 118, 40, 84);
  L.glow(c, 100, 108, 62, '#000000', 0.4, 24);
  c.drawPath(b.build(), L.linePaint(40, 70, 150, 120, [lighter(hex, 0.45), hex, darker(hex, 0.45)]));
  c.drawPath(b.build(), L.stroke('#F2C14A', 4));
  for (let i = 0; i < 7; i++) L.ball(c, 52 + i * 16, 80 - Math.sin((i % 3.5) * 0.9) * 5 + 3, 2.4, '#FFE9A8');
};
PLAYERS.queen = { ...person({ skin: '#E0AE84', hair: '#2A1830', kurta: '#7A2CB0', style: 'long' }), under: (c) => mask(c), extra: (c) => {

  const p = Skia.PathBuilder.Make(); p.moveTo(52, 62); p.lineTo(44, 24); p.lineTo(72, 42); p.lineTo(100, 12); p.lineTo(128, 42); p.lineTo(156, 24); p.lineTo(148, 62); p.quadTo(100, 48, 52, 62); p.close();
  L.glow(c, 100, 40, 70, '#FFD84D', 0.45, 34);
  c.drawPath(p.build(), L.linePaint(50, 16, 140, 66, ['#FFF2B8', '#F2B61C', '#A86A00']));
  for (const [x, y, h] of [[44, 24, '#E8323C'], [100, 12, '#2FA8E0'], [156, 24, '#E8323C'], [100, 44, '#E8323C']]) L.ball(c, x, y, 5.4, h);
} };
PLAYERS.stone = { back: (c) => { for (const s of [-1, 1]) c.drawRRect(RR(100 + s * 60 - 9, 88, 18, 48, 7), L.linePaint(0, 88, 0, 136, ['#A8A49E', '#5A5752'])); }, body: (c) => {
  c.drawRRect(RR(38, 48, 124, 136, 30), L.linePaint(40, 48, 150, 184, ['#D2CEC6', '#96928A', '#56524C']));
  c.drawRRect(RR(46, 62, 108, 20, 9), L.linePaint(0, 62, 0, 84, ['#C6C2BA', '#7A766E']));
  c.drawRRect(RR(89, 88, 22, 42, 9), L.linePaint(88, 0, 113, 0, ['#D8D4CC', '#7A766E']));
  for (let i = 0; i < 90; i++) oval(c, 42 + hash(i) * 116, 54 + hash(i * 3) * 124, 1 + hash(i * 9) * 2, 1, L.fill(i % 2 ? '#3A3834' : '#FFFFFF', 0.25));
  for (const p of [[60, 52, 66, 66, 58, 78], [150, 140, 140, 152, 146, 170]]) curve(c, p, '#3A3834', 2.4, 0.7);
  for (const [x, y] of [[50, 172], [66, 180], [144, 58]]) L.ball(c, x, y, 9, '#6FA03C', 5);
}, skin: '#96928A', brow: '#4A4640', eye: { gap: 28, eye: 97, iris: '#2F8FA8', m: 154 }, kurta: '#6A665E' };
PLAYERS.bat = { back: (c) => { pointy(c, 52, 62, 26, 48, '#4A3A6A', '#C07A9A'); }, body: (c) => {
  head(c, '#5E4A84', 61, 57); muzzle(c, '#8E78B4', 26, 18); nose(c, 130, '#2A1838', 9, 6);
}, late: (c) => { for (const s of [-1, 1]) c.drawPath(L.outline([100 + s * 12, 149, 100 + s * 16, 149, 100 + s * 14, 159]), L.fill('#FFFFFF')); at(c, 100, 44, () => { L.glow(c, 0, -24, 34, '#FFB43A', 0.9); c.drawRRect(RR(-8, -14, 16, 32, 5), L.linePaint(-8, 0, 8, 0, ['#FFF6E0', '#E2CFA8', '#A8906A'])); c.drawPath(L.outline([0, -38, 6, -22, 0, -15, -6, -22]), L.linePaint(0, -38, 0, -14, ['#FFF6C0', '#FF9A1C'])); oval(c, 0, 18, 20, 5, L.linePaint(-20, 0, 20, 0, ['#FFE08A', '#B87A10'])); }); }, skin: '#5E4A84', brow: '#241638', kurta: '#1E1830', eye: { iris: '#E8A010' } };
PLAYERS.baron = { ...person({ skin: '#E8C8AA', hair: '#1C1822', kurta: '#1E2A4A' }), extra: (c) => {
  for (const s of [-1, 1]) curve(c, [100, 140, 100 + s * 20, 132, 100 + s * 38, 124, 100 + s * 24, 146, 100, 145], '#1C1822', 0, 1, true);
  // a tall hat
  oval(c, 100, 64, 62, 11, L.linePaint(40, 54, 160, 74, ['#5A4A78', '#2A2040', '#120C20']));
  c.drawRRect(RR(62, 6, 76, 58, 8), L.linePaint(62, 0, 138, 0, ['#6A5A8C', '#2E2446', '#120C20'])); c.drawRRect(RR(62, 46, 76, 13, 2), L.linePaint(62, 0, 138, 0, ['#FF7A7A', '#C2262E', '#6A0E14']));
  parrot(c, 166, 158, 0.62);
}, eye: { m: 154 } };
function parrot(c, x, y, s) {
  at(c, x, y, () => {
    c.drawPath(L.outline([-6, 30, 8, 30, 14, 70, 0, 62]), L.linePaint(0, 30, 0, 70, ['#1C8A3A', '#C2262E']));
    L.ball(c, 0, 8, 25, '#2FB04A', 32); at(c, 12, 14, () => L.ball(c, 0, 0, 13, '#1C7A8E', 25), { turn: -12 });
    L.ball(c, -4, -26, 20, '#3CC258', 19); L.ball(c, -10, -28, 9, '#F4F8E8', 9); c.drawCircle(-11, -28, 4, L.fill('#0B0608')); c.drawCircle(-12.4, -29.6, 1.4, L.fill('#FFFFFF'));
    c.drawPath(L.outline([-20, -34, -34, -26, -29, -10, -19, -18]), L.linePaint(-34, -34, -18, -12, ['#FF9A7A', '#D8302A', '#7A1210']));
  }, { s });
}

/** One whole player. */
function player(c, name, face, noHalo) {
  const p = PLAYERS[name], opt = { iris: p.iris ?? '#5A3418', brow: p.brow ?? '#3A2018', skin: p.skin, ...(p.person ? { m: 146, eye: 98, gap: 23, big: 0.92 } : {}), ...p.eye };
  if (name !== 'stone') L.glow(c, 100, 190, 74, '#000000', 0.25, 14);
  p.back(c);
  kurta(c, p.kurta);
  p.body(c);
  p.under?.(c);
  features(c, face, opt);
  if (p.hat) pagri(c, ...p.hat);
  p.extra?.(c);
  p.late?.(c);
  if (face === 3 && !noHalo) halo(c, 10);
}
for (const name of Object.keys(PLAYERS)) for (let f = 0; f < 4; f++) if (!['maa', 'dada', 'didi'].includes(name) || f === 0) save(`assets/players/${name}-${f}.webp`, 200, 200, (c) => player(c, name, f), 86);
// the mask of the "mask" round lies over any face and hides it completely
save('assets/players/mask.webp', 200, 200, (c) => {
  L.glow(c, 104, 124, 78, '#000000', 0.45);
  const b = Skia.PathBuilder.Make(); b.moveTo(38, 74); b.quadTo(100, 52, 162, 74); b.quadTo(166, 140, 100, 180); b.quadTo(34, 140, 38, 74);
  c.drawPath(b.build(), L.linePaint(40, 60, 150, 176, ['#FFFFFF', '#F2E8DC', '#B8A48E']));
  c.save(); c.clipPath(b.build(), 1, true);
  c.drawPath(L.outline([100, 40, 170, 60, 172, 130, 100, 186]), L.linePaint(100, 60, 170, 160, ['#B25CF0', '#7A2CC0', '#3E0E74']));
  c.restore();
  for (const s of [-1, 1]) { curve(c, [100 + s * 44, 100, 100 + s * 27, 82, 100 + s * 11, 102, 100 + s * 27, 108, 100 + s * 44, 100], '#120814', 0, 1, true); curve(c, [100 + s * 47, 86, 100 + s * 28, 66, 100 + s * 8, 86], '#D89A14', 4.6); }
  curve(c, [74, 138, 100, 164, 126, 138, 100, 150, 74, 138], '#9A1A30', 0, 1, true);
  c.drawPath(b.build(), L.stroke('#E8B02C', 5));
  L.ball(c, 100, 72, 8, '#D8203A'); c.drawCircle(98, 69.6, 2, L.fill('#FFFFFF', 0.9));
  at(c, 70, 78, () => oval(c, 0, 0, 17, 5, L.fill('#FFFFFF', 0.8)), { turn: -14 });
}, 86);

// ---------- the emblems of the four roles, 160 × 160 ----------
const EMBLEM = [
  (c) => { // crown
    const p = Skia.PathBuilder.Make(); p.moveTo(26, 116); p.lineTo(16, 50); p.lineTo(52, 80); p.lineTo(80, 28); p.lineTo(108, 80); p.lineTo(144, 50); p.lineTo(134, 116); p.quadTo(80, 132, 26, 116); p.close();
    L.glow(c, 84, 126, 66, '#5A2A00', 0.6, 14); L.ball(c, 80, 88, 40, '#A8182A', 38);
    c.drawPath(p.build(), L.linePaint(24, 40, 130, 130, ['#FFF6C8', '#FFC928', '#A86400'])); c.drawPath(p.build(), L.stroke('#8A5200', 2.4, 0.6));
    curve(c, [27, 110, 80, 126, 133, 110], '#FFF3B0', 4, 0.9); curve(c, [25, 100, 80, 115, 135, 100], '#A86400', 2.4, 0.8);
    for (const [x, y, h, r] of [[16, 50, '#FF5A6A', 7], [80, 28, '#4AC8FF', 8.5], [144, 50, '#FF5A6A', 7], [80, 96, '#E8203A', 10], [50, 94, '#2FB86A', 7], [110, 94, '#2FB86A', 7]]) { L.ball(c, x, y, r, h); c.drawCircle(x - r * 0.3, y - r * 0.35, r * 0.25, L.fill('#FFFFFF', 0.95)); }
  },
  (c) => { // scroll and quill
    L.glow(c, 84, 138, 60, '#1A0830', 0.55, 12);
    c.drawRRect(RR(40, 28, 76, 104, 4), L.linePaint(40, 0, 116, 0, ['#E8CE98', '#FFF6DC', '#E2C68C']));
    for (let i = 0; i < 6; i++) c.drawLine(52, 50 + i * 12, 104 - (i % 3) * 8, 50 + i * 12, L.stroke('#7A5230', 3, 0.7));
    for (const y of [26, 134]) { c.drawRRect(RR(30, y - 10, 96, 20, 10), L.linePaint(0, y - 10, 0, y + 10, ['#FFF8E4', '#EBD09A', '#A07840'])); for (const x of [26, 130]) L.ball(c, x, y, 8, '#C8323C'); }
    L.ball(c, 98, 120, 13, '#C2262E');
    at(c, 118, 72, () => { c.drawPath(L.outline([0, 56, -14, 6, 0, -48, 14, 6]), L.linePaint(-12, -40, 12, 40, ['#FFFFFF', '#B48CF0', '#5A2CA0'])); c.drawLine(0, 62, 0, -36, L.stroke('#FFFFFF', 2.4, 0.9)); c.drawPath(L.outline([-3, 54, 3, 54, 0, 70]), L.fill('#2A1410')); }, { turn: 24 });
  },
  (c) => { // shield and two swords
    L.glow(c, 84, 138, 56, '#04163A', 0.55, 12);
    for (const s of [-1, 1]) at(c, 80, 78, () => { c.drawPath(L.outline([-5, 34, -5, -60, 0, -74, 5, -60, 5, 34]), L.linePaint(-5, 0, 5, 0, ['#FFFFFF', '#AEB8C8', '#5E6A7E'])); c.drawRRect(RR(-17, 34, 34, 8, 4), L.linePaint(0, 34, 0, 42, ['#FFE08A', '#B87A10'])); c.drawRRect(RR(-4.5, 42, 9, 22, 4), L.fill('#6A3416')); L.ball(c, 0, 67, 6, '#F2B61C'); }, { turn: s * 44 });
    const p = Skia.PathBuilder.Make(); p.moveTo(80, 30); p.quadTo(98, 44, 122, 42); p.quadTo(126, 104, 80, 130); p.quadTo(34, 104, 38, 42); p.quadTo(62, 44, 80, 30);
    c.drawPath(p.build(), L.linePaint(40, 36, 116, 120, ['#FFF0B0', '#E8A81C', '#8A5200']));
    at(c, 80, 79, () => at(c, -80, -79, () => c.drawPath(p.build(), L.linePaint(40, 36, 116, 124, ['#7AB8FF', '#1F6FD1', '#0A2E6A']))), { s: 0.84 });
    c.drawPath(L.outline([80, 56, 86, 72, 102, 74, 90, 84, 94, 100, 80, 91, 66, 100, 70, 84, 58, 74, 74, 72]), L.linePaint(60, 56, 100, 100, ['#FFF9D8', '#FFC928', '#B87A10']));
  },
  (c) => { // the thief's mask, hat and loot
    L.glow(c, 84, 138, 62, '#000000', 0.6, 12);
    L.ball(c, 100, 104, 38, '#B08450', 34); c.drawRRect(RR(84, 62, 32, 16, 7), L.linePaint(84, 0, 116, 0, ['#D8B07A', '#7A5228'])); c.drawRRect(RR(82, 74, 36, 7, 3), L.fill('#6A3416'));
    for (const [x, y] of [[126, 132], [142, 128], [135, 118]]) { L.ball(c, x, y, 9.5, '#F2B61C', 8); oval(c, x, y, 5.5, 4.4, L.stroke('#8A5200', 1.6)); }
    const b = Skia.PathBuilder.Make(); b.moveTo(10, 56); b.quadTo(34, 40, 62, 54); b.quadTo(90, 40, 114, 56); b.quadTo(116, 88, 88, 86); b.quadTo(70, 84, 62, 72); b.quadTo(54, 84, 36, 86); b.quadTo(8, 88, 10, 56);
    c.drawPath(b.build(), L.linePaint(12, 44, 110, 90, ['#6E667C', '#2B2434', '#0C0812'])); c.drawPath(b.build(), L.stroke('#8E86A0', 1.8, 0.7));
    for (const x of [38, 86]) { oval(c, x, 65, 14, 9, L.fill('#FFFFFF')); c.drawCircle(x + 5, 66, 6, L.fill('#1A0E12')); c.drawCircle(x + 3, 63.6, 2, L.fill('#FFFFFF')); }
    c.drawPath(L.outline([18, 40, 34, 14, 62, 6, 92, 14, 106, 40]), L.linePaint(20, 6, 100, 44, ['#5A5068', '#2E2638', '#120C18'])); c.drawRRect(RR(4, 34, 116, 12, 6), L.linePaint(0, 34, 0, 46, ['#4A4258', '#120C18'])); c.drawRRect(RR(19, 27, 86, 8, 2), L.fill('#C2262E'));
  },
];
EMBLEM.forEach((draw, i) => save(`assets/chits/emblem${i}.webp`, 160, 160, (c) => draw(c)));

// ---------- the chits: 260 × 338, painted paper with a gold frame ----------
const ROLE = ['#F2A900', '#6B3FA0', '#1F6FD1', '#3A3242'];
function paper(c, W, H, a, b) {
  c.drawRect(R(0, 0, W, H), L.linePaint(0, 0, W * 0.7, H, [lighter(a, 0.18), a, b]));
  for (let i = 0; i < 320; i++) { const x = hash(i) * W, y = hash(i * 3.3) * H, t = hash(i * 7) * 6.28; c.drawLine(x, y, x + Math.cos(t) * 12, y + Math.sin(t) * 12, L.stroke(i % 2 ? '#FFFFFF' : '#000000', 1, 0.06)); }
}
function frame(c, W, H, hex) {
  c.drawRRect(RR(14, 14, W - 28, H - 28, 22), L.stroke(darker(hex, 0.55), 6, 0.6));
  c.drawRRect(RR(13, 12.5, W - 28, H - 28, 22), L.stroke(hex, 4.5)); c.drawRRect(RR(12.4, 11.6, W - 28, H - 28, 22), L.stroke(lighter(hex, 0.6), 1.4, 0.8));
}
ROLE.forEach((hex, i) => save(`assets/chits/front${i}.webp`, 260, 338, (c) => {
  paper(c, 260, 338, lighter(hex, 0.1), darker(hex, 0.3));
  L.glow(c, 130, 136, 130, '#FFFFFF', 0.38);
  for (let k = 0; k < 24; k++) at(c, 130, 138, () => c.drawPath(L.outline([-5, -60, 0, -150, 5, -60]), L.fill('#FFFFFF', 0.09)), { turn: k * 15 });
  frame(c, 260, 338, i === 0 ? '#8A4A00' : '#F2C14A');
  L.glow(c, 134, 144, 84, '#000000', 0.45);
  c.drawCircle(130, 138, 78, L.linePaint(70, 70, 190, 210, ['#FFF6D0', '#E8A81C', '#8A5200']));
  c.drawCircle(130, 138, 70, L.linePaint(80, 70, 180, 210, [lighter(hex, 0.55), lighter(hex, 0.12), darker(hex, 0.35)]));
  at(c, 130 - 62, 138 - 62, () => EMBLEM[i](c), { s: 0.775 });
}));
CHIT_DESIGNS.forEach((d, i) => save(`assets/chits/back${i}.webp`, 260, 338, (c) => {
  paper(c, 260, 338, d.top, d.bottom);
  // a flower made of rings of petals
  at(c, 130, 169, () => {
    for (const [n, r, s, a] of [[16, 104, 1.25, 0.22], [12, 78, 1.1, 0.4], [8, 50, 1, 0.65]]) for (let k = 0; k < n; k++) at(c, 0, 0, () => at(c, 0, -r, () => { const p = L.outline([0, -20, 11, 0, 0, 18, -11, 0]); c.drawPath(p, L.fill(d.pattern, a * 0.35)); c.drawPath(p, L.stroke(d.pattern, 2, a)); }, { s }), { turn: (k * 360) / n });
    L.glow(c, 4, 8, 58, '#000000', 0.5);
    c.drawCircle(0, 0, 44, L.linePaint(-36, -40, 30, 44, [lighter(d.pattern, 0.6), d.pattern, darker(d.pattern, 0.5)]));
    c.drawCircle(0, 0, 36, L.linePaint(-30, -34, 26, 36, [lighter(d.bottom, 0.25), d.bottom, darker(d.bottom, 0.3)]));
  });
  for (const [x, y] of [[44, 44], [216, 44], [44, 294], [216, 294]]) { for (let k = 0; k < 6; k++) at(c, x, y, () => oval(c, 0, -10, 4.6, 9, L.fill(d.pattern, 0.7)), { turn: k * 60 }); L.ball(c, x, y, 5, d.pattern); }
  frame(c, 260, 338, d.pattern);
}));

// ---------- the carpets: 720 × 960, soft enough to read words on ----------
CLOTHS.forEach((t, i) => save(`assets/carpets/${i}.webp`, 720, 960, (c) => {
  c.drawRect(R(0, 0, 720, 960), L.linePaint(0, 0, 500, 960, [lighter(t.inner, 0.2), t.inner, t.outer]));
  at(c, 360, 480, () => {
    for (const [n, r, s, a] of [[28, 330, 2.6, 0.2], [22, 250, 2.2, 0.24], [16, 170, 1.9, 0.28], [10, 90, 1.7, 0.3]]) for (let k = 0; k < n; k++) at(c, 0, 0, () => at(c, 0, -r, () => { const p = L.outline([0, -20, 11, 0, 0, 18, -11, 0]); c.drawPath(p, L.fill(k % 2 ? t.border : t.dots, a * 0.5)); c.drawPath(p, L.stroke(t.border, 1.4, a)); }, { s }), { turn: (k * 360) / n });
    for (const r of [60, 130, 210, 292, 384]) c.drawCircle(0, 0, r, L.stroke(t.border, 3, 0.2));
  });
  for (let y = 0; y < 960; y += 4) c.drawLine(0, y, 720, y, L.stroke(y % 8 ? '#FFFFFF' : t.border, 1.6, 0.08));
  for (let x = 0; x < 720; x += 5) c.drawLine(x, 0, x, 960, L.stroke('#000000', 1, 0.022));
  L.glow(c, 360, 330, 520, '#FFFFFF', 0.4);
}, 82));

// ---------- the village at the bottom, 1800 × 420, and the marigold garland ----------
function village(c, W = 1800, H = 420) {
  const hill = (y, amp, seed, hexes, top) => { const p = Skia.PathBuilder.Make(); p.moveTo(0, H); p.lineTo(0, y); for (let x = 0; x <= W; x += 60) p.quadTo(x + 30, y + Math.sin(x * 0.011 + seed) * amp + hash(x + seed) * 9, x + 60, y + Math.sin((x + 60) * 0.011 + seed) * amp); p.lineTo(W, H); p.close(); c.drawPath(p.build(), L.linePaint(0, top, 0, H, hexes)); };
  L.glow(c, W * 0.5, 190, 560, '#FFB04A', 0.45, 190);
  hill(200, 34, 1, ['#F0B486', '#D98A5E'], 170);
  hill(250, 24, 4, ['#D08E54', '#A8643A'], 226);
  const tree = (x, y, s) => at(c, x, y, () => { L.glow(c, 6, 0, 52, '#2A1204', 0.4, 9); L.tube(c, 0, 0, 3, -56, 8, 5, '#7A4A26'); for (const [a, b, r, g] of [[-26, -66, 28, '#3F7A2E'], [26, -70, 27, '#3A7230'], [0, -92, 33, '#5A9A38'], [-12, -70, 22, '#6AA842']]) L.ball(c, a, b, r, g, r * 0.86); for (let i = 0; i < 26; i++) oval(c, -46 + hash(i + x) * 94, -110 + hash(i * 3 + x) * 60, 4, 2.6, L.fill(i % 2 ? '#A8D060' : '#1E4A18', 0.45)); }, { s });
  const hut = (x, y, s, flip = 1) => at(c, x, y, () => { L.glow(c, 0, 2, 74, '#2A1204', 0.45, 12); c.drawRRect(RR(-46, -56, 92, 58, 3), L.linePaint(-46, 0, 46, 0, ['#F2C68E', '#D89A5E', '#A8683A'])); c.drawRRect(RR(-14, -38, 26, 40, 11), L.fill('#4A2210')); L.glow(c, 28, -30, 24, '#FFC04A', 0.8); c.drawRRect(RR(20, -38, 16, 16, 3), L.fill('#FFE9A0')); c.drawPath(L.outline([-62, -52, -34, -88, 0, -96, 34, -88, 62, -52, 0, -58]), L.linePaint(-50, -92, 40, -50, ['#E0B060', '#B07A34', '#6A421A'])); for (let i = 0; i < 16; i++) c.drawLine(-44 + i * 6, -86 + Math.abs(i - 7.5) * 1.6, -56 + i * 7.6, -56, L.stroke(i % 2 ? '#FFE0A0' : '#5A3410', 1.6, 0.4)); }, { sx: s * flip, sy: s });
  // a royal fort: strong round corner towers with battlements, little open pavilions on top, and flags
  const palace = (x, y, s) => at(c, x, y, () => {
    const wall = ['#FFE2BE', '#EDB98A', '#B0704A'];
    const teeth = (x0, x1, yy) => { for (let k = x0; k < x1 - 6; k += 19) c.drawRRect(RR(k, yy - 13, 12, 16, 4), L.linePaint(k, yy - 13, k + 12, yy, wall)); };
    const flag = (dx, dy, hex) => { c.drawLine(dx, dy, dx, dy - 42, L.stroke('#6A3A1C', 3)); c.drawPath(L.outline([dx, dy - 42, dx + 32, dy - 35, dx, dy - 24]), L.linePaint(dx, dy - 42, dx + 30, dy - 26, [lighter(hex, 0.3), hex, darker(hex, 0.3)])); };
    const pavilion = (dx, dy, k) => at(c, dx, dy, () => { c.drawRect(R(-30, -42, 60, 42), L.fill('#7A3E22', 0.75)); L.glow(c, 0, -16, 26, '#FFC04A', 0.8); for (const q of [-28, -10, 8, 23]) c.drawRect(R(q, -42, 6, 42), L.linePaint(q, 0, q + 6, 0, wall)); c.drawPath(L.outline([-42, -40, -24, -54, 0, -76, 24, -54, 42, -40, 0, -44]), L.linePaint(-34, -70, 34, -40, ['#F29A6A', '#D0563A', '#7A2616'])); L.ball(c, 0, -78, 4.6, '#F2C14A'); }, { s: k });
    L.glow(c, 0, 4, 330, '#2A1204', 0.5, 20);
    pavilion(0, -196, 1.15); for (const k of [-1, 1]) pavilion(k * 92, -146, 0.82);
    teeth(-62, 62, -194); c.drawRect(R(-62, -194, 124, 60), L.linePaint(-62, 0, 62, 0, wall));
    teeth(-150, 150, -138); c.drawRect(R(-150, -138, 300, 140), L.linePaint(-150, 0, 150, 0, wall));
    for (const k of [-1, 1]) {
      const m = k * 182;
      teeth(m - 42, m + 48, -158);
      c.drawPath(L.outline([m - 40, -158, m, -159, m + 40, -158, m + 47, 2, m, 6, m - 47, 2]), L.linePaint(m - 44, 0, m + 44, 0, wall));
      for (const yy of [-150, -92]) c.drawRect(R(m - 43, yy, 86, 6), L.linePaint(0, yy, 0, yy + 6, ['#FFF0D4', '#C8885A']));
      for (const [dx, yy] of [[-18, -122], [18, -122], [0, -58]]) { L.glow(c, m + dx, yy, 18, '#FFC04A', 0.7); c.drawRRect(RR(m + dx - 7, yy - 12, 14, 24, 7), L.fill('#FFE9A0')); }
      flag(m, -170, k < 0 ? '#C2262E' : '#F2A900');
    }
    flag(0, -286, '#C2262E');
    for (let i = -3; i <= 3; i++) if (i) { L.glow(c, i * 38, -78, 26, '#FFB43A', 0.65); c.drawRRect(RR(i * 38 - 12, -108, 24, 52, 12), L.linePaint(0, -108, 0, -56, ['#FFF2B8', '#FFB43A'])); c.drawRRect(RR(i * 38 - 12, -108, 24, 52, 12), L.stroke('#A8603A', 3, 0.8)); }
    c.drawRRect(RR(-26, -104, 52, 108, 26), L.fill('#4A1E10')); L.glow(c, 0, -20, 34, '#FF9A2C', 0.8); c.drawRRect(RR(-26, -104, 52, 108, 26), L.stroke('#F2C14A', 4));
    c.drawRect(R(-154, -140, 308, 9), L.linePaint(0, -140, 0, -131, ['#FFF0D4', '#C8885A']));
  }, { s });
  for (const [x, y, s] of [[90, 296, 0.7], [470, 290, 0.75], [1330, 292, 0.78], [1700, 290, 0.7]]) tree(x, y, s);
  palace(W / 2, 322, 0.96);
  hill(326, 16, 2, ['#8E9A3E', '#5E6E2A'], 306);
  for (const [x, y, s, f] of [[210, 352, 1, 1], [380, 366, 0.9, -1], [1440, 364, 0.95, 1], [1610, 350, 1, -1]]) hut(x, y, s, f);
  for (const [x, y, s] of [[60, 378, 1], [560, 372, 0.95], [1240, 374, 1], [1750, 380, 1.05]]) tree(x, y, s);
  for (let i = 0; i < 260; i++) { const x = hash(i) * W, y = 350 + hash(i * 5) * 66; c.drawLine(x, y, x + 3, y - 8 - hash(i * 3) * 7, L.stroke(i % 3 ? '#B8C85A' : '#3A4A18', 2, 0.6)); }
}
save('assets/scene/village.webp', 1800, 420, (c) => village(c), 86);
const flower = (c, x, y, r, hex) => { L.ball(c, x, y, r, darker(hex, 0.12)); for (let k = 0; k < 9; k++) at(c, x, y, () => oval(c, 0, -r * 0.6, r * 0.3, r * 0.42, L.fill(k % 2 ? lighter(hex, 0.35) : hex, 0.9)), { turn: k * 40 }); L.ball(c, x, y, r * 0.42, lighter(hex, 0.12)); };
save('assets/scene/garland.webp', 900, 130, (c) => {
  for (let s = 0; s < 5; s++) for (let i = 0; i <= 14; i++) { const k = i / 14, x = s * 180 + k * 180, y = 14 + Math.sin(k * Math.PI) * 52; flower(c, x, y, 9.5, i % 2 ? '#FF9A1C' : '#FFC928'); }
  for (let s = 0; s <= 5; s++) { for (let i = 0; i < 6; i++) flower(c, s * 180, 16 + i * 15, 9, i % 2 ? '#E8542A' : '#FFB01C'); c.drawPath(L.outline([s * 180 - 9, 100, s * 180, 96, s * 180 + 9, 100, s * 180, 126]), L.linePaint(0, 98, 0, 126, ['#7AC04A', '#2E6A1C'])); }
});
['#E8542F', '#7A4AC8', '#2E8B57'].forEach((hex, i) => save(`assets/scene/kite${i}.webp`, 120, 220, (c) => {
  curve(c, [60, 96, 46, 150, 66, 214], '#6E4A3C', 2, 0.6);

  const q = Skia.PathBuilder.Make(); q.moveTo(60, 6); q.lineTo(108, 52); q.lineTo(60, 104); q.lineTo(12, 52); q.close();
  c.drawPath(q.build(), L.linePaint(14, 10, 100, 100, [lighter(hex, 0.45), hex, darker(hex, 0.35)]));
  c.drawCircle(60, 52, 17, L.linePaint(44, 36, 76, 70, ['#FFF2B8', '#F2B61C']));
  c.drawLine(60, 6, 60, 104, L.stroke('#4A2210', 2.4, 0.7)); curve(c, [12, 52, 60, 24, 108, 52], '#4A2210', 2.4, 0.7);
  c.drawPath(L.outline([60, 100, 74, 122, 60, 116, 46, 122]), L.fill(lighter(hex, 0.2)));
}));

// ---------- icons and the store banner ----------
const CHIT = (c, i, x, y, s, turn) => at(c, x, y, () => { L.glow(c, 6, 14, 190, '#2A0E04', 0.5, 210); inside(c, -130, -169, 260, 338, 40, () => { paperFront(c, i); }); }, { s, turn });
function paperFront(c, i) { at(c, -130, -169, () => { const hex = ROLE[i]; paper(c, 260, 338, lighter(hex, 0.1), darker(hex, 0.3)); L.glow(c, 130, 169, 140, '#FFFFFF', 0.4); frame(c, 260, 338, i === 0 ? '#8A4A00' : '#F2C14A'); at(c, 30, 69, () => EMBLEM[i](c), { s: 1.25 }); }); }
/** The fox with the thief's mask: the face of the game. */
function chor(c) {
  player(c, 'fox', 2, true);
}
const sun = (c, s) => at(c, 0, 0, () => {
  c.drawRect(R(0, 0, 512, 512), L.linePaint(0, 0, 420, 512, ['#FFC23A', '#EE6A24', '#9A1E14']));
  for (let k = 0; k < 20; k++) at(c, 256, 270, () => c.drawPath(L.outline([-24, -40, 0, -420, 24, -40]), L.fill('#FFF2B8', 0.13)), { turn: k * 18 });
  L.glow(c, 256, 250, 260, '#FFE88A', 0.75);
}, { s: s / 512 });
saveIcons(save, sun, (c, s, size) => at(c, s / 2, s / 2, () => { CHIT(c, 0, -128, 78, 0.72, -16); CHIT(c, 3, 128, 78, 0.72, 16); at(c, -216, -226, () => chor(c), { s: 2.16 }); }, { s: (s / 512) * size }), (c) => {
  const w = L.fill('#FFFFFF'), hole = Skia.Paint(); hole.setAntiAlias(true); hole.setBlendMode(CK.BlendMode.Clear.value ?? 0);
  at(c, 216, 220, () => { for (const s of [-1, 1]) c.drawPath(L.outline([s * 70, -20, s * 66, -92, s * 14, -48]), w); oval(c, 0, 8, 84, 72, w); oval(c, 0, -44, 72, 22, w); c.drawRRect(RR(-88, -14, 176, 44, 22), hole); for (const s of [-1, 1]) oval(c, s * 34, 8, 17, 12, w); curve(c, [-22, 52, 4, 66, 30, 46], '#FFFFFF', 0); });
});
save('store-assets/feature-base.png', 1024, 500, (c) => {
  c.drawRect(R(0, 0, 1024, 500), L.linePaint(0, 0, 0, 500, ['#FFC86A', '#FFE3A8', '#F2A25E']));
  L.glow(c, 730, 200, 420, '#FFF6D0', 0.85);
  at(c, -170, 176, () => village(c), { s: 0.78 });
  L.glow(c, 740, 500, 420, '#4A1E08', 0.55, 90);
  CHIT(c, 1, 500, 178, 0.36, -14); CHIT(c, 2, 962, 178, 0.36, 14);
  at(c, 420, 236, () => player(c, 'bear', 0), { s: 1.25 }); at(c, 806, 236, () => player(c, 'owl', 1), { s: 1.25 });
  at(c, 706, 120, () => player(c, 'tiger', 3), { s: 1.05 }); at(c, 560, 178, () => chor(c), { s: 1.66 });
});
