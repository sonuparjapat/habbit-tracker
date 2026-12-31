// Paints every picture of the game with real light: walls, floors and frames of the five rooms, marbles, crates,
// mines, gems, portals, the hole, the views outside, the icons and the store banner.
// Run with: npm run art   (add a word to paint only files with it in their name)
//
// The room turns, so everything in it is lit from the front: it looks right whichever side is up.
import path from 'node:path';
import { CK, L, R, RR, Skia, at, hash, inside, makeSaver, saveIcons } from '../../scripts/art-kit.mjs';
import { MARBLES, RAINBOW, ROOMS } from '../src/theme.ts';

const all = makeSaver(path.resolve(import.meta.dirname, '..')), only = process.argv[2];
const save = (file, ...rest) => (!only || file.includes(only) ? all(file, ...rest) : null);
const { lighter, darker, mix } = L;
const S = 128, M = S / 2;
const oval = (c, x, y, rx, ry, paint) => c.drawOval(R(x - rx, y - ry, rx * 2, ry * 2), paint);
const ring = (c, r, w, hexes, a = 1) => { const p = L.linePaint(M - r, M - r, M + r * 0.6, M + r, hexes, a); p.setStyle(1); p.setStrokeWidth(w); c.drawCircle(M, M, r, p); p.setStyle(0); };
function curve(c, p, hex, width, a = 1) { const b = Skia.PathBuilder.Make(); b.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) b.quadTo(p[i], p[i + 1], p[i + 2], p[i + 3]); c.drawPath(b.build(), L.stroke(hex, width, a)); }

// ---------- walls: a block with all four edges rounded off ----------
function block(c, hex, r = 16) {
  c.drawRect(R(0, 0, S, S), L.fill(darker(hex, 0.62)));
  c.drawRRect(RR(1.5, 1.5, S - 3, S - 3, r), L.fill(darker(hex, 0.34)));
  for (let i = 0; i < 7; i++) c.drawRRect(RR(3 + i * 1.5, 3 + i * 1.5, S - 6 - i * 3, S - 6 - i * 3, r - i), L.fill(mix(darker(hex, 0.3), lighter(hex, 0.2), i / 6)));
  c.drawRRect(RR(13, 13, S - 26, S - 26, 8), L.fill(hex));
  L.glow(c, M, M, 70, lighter(hex, 0.6), 0.42);
}
const WALLS = [
  (c, st, v) => { // wood: boards with grain and nails
    block(c, st.wall);
    for (let k = 0; k < 3; k++) { const y = 14 + k * 34; c.drawRRect(RR(14, y, 100, 32, 4), L.linePaint(0, y, 0, y + 32, [lighter(st.wall, 0.22), mix(st.wall, st.wallLight, hash(k + v) * 0.5), darker(st.wall, 0.22)]));
      for (let i = 0; i < 6; i++) { const yy = y + 4 + i * 4.6; curve(c, [16, yy, 40 + hash(i + k) * 40, yy + (hash(i * 3 + k + v) - 0.5) * 9, 112, yy], st.wallDark, 1.3, 0.42); }
      for (const x of [21, 107]) { c.drawCircle(x, y + 16, 3.2, L.fill(st.wallDark)); c.drawCircle(x - 0.8, y + 15.2, 1.4, L.fill('#FFF0D8', 0.8)); } }
  },
  (c, st, v) => { // ice: clear block with cracks and bubbles
    block(c, st.wall, 20);
    c.drawRRect(RR(12, 12, 104, 104, 14), L.linePaint(12, 12, 116, 116, ['#F4FDFF', '#8FD4F2', '#D8F4FF', '#5FB2DA']));
    for (const p of v ? [[20, 86, 54, 70, 74, 28], [54, 66, 80, 84, 108, 78]] : [[30, 18, 48, 56, 34, 104], [42, 58, 76, 52, 100, 26]]) { curve(c, p, '#FFFFFF', 3, 0.85); curve(c, p.map((x) => x + 2), '#3F90BC', 1.4, 0.6); }
    for (let i = 0; i < 9; i++) { const x = 24 + hash(i + v * 9) * 80, y = 24 + hash(i * 5 + v) * 80, r = 2 + hash(i * 3) * 4; c.drawCircle(x, y, r, L.stroke('#FFFFFF', 1.4, 0.8)); }
    L.glow(c, 40, 34, 34, '#FFFFFF', 0.8);
  },
  (c, st, v) => { // candy: striped sweet with a sugar shine
    block(c, st.wall, 26);
    inside(c, 12, 12, 104, 104, 22, () => { for (let k = -4; k < 8; k++) c.drawPath(L.outline([k * 30, 128, k * 30 + 15, 128, k * 30 + 79, 0, k * 30 + 64, 0]), L.fill(v ? '#FFFFFF' : '#FFE6A8', 0.75)); L.glow(c, M, M, 74, '#FFFFFF', 0.35); for (const [x, y] of [[12, 12], [116, 116]]) L.glow(c, x, y, 50, st.wallDark, 0.35); });
    for (let i = 0; i < 34; i++) c.drawCircle(18 + hash(i + v * 7) * 92, 18 + hash(i * 3.3) * 92, 1.5, L.fill('#FFFFFF', 0.9));
    c.drawRRect(RR(24, 20, 58, 11, 5.5), L.fill('#FFFFFF', 0.7));
  },
  (c, st, v) => { // temple: carved sandstone
    block(c, st.wall, 9);
    for (let i = 0; i < 120; i++) c.drawCircle(14 + hash(i + v) * 100, 14 + hash(i * 3) * 100, 0.8 + hash(i * 7) * 1.3, L.fill(i % 2 ? st.wallDark : '#FFF6DC', 0.4));
    const carve = (draw) => { c.save(); c.translate(1.6, 1.8); draw(lighter(st.wall, 0.55)); c.restore(); draw(st.wallDark); };
    if (v) carve((h) => { for (let k = 0; k < 8; k++) at(c, M, M, () => c.drawPath(L.outline([0, -10, 8, -26, 0, -42, -8, -26]), L.stroke(h, 3)), { turn: k * 45 }); c.drawCircle(M, M, 8, L.stroke(h, 3)); });
    else carve((h) => { for (const r of [40, 27, 14]) c.drawRRect(RR(M - r, M - r, r * 2, r * 2, 5), L.stroke(h, 3)); });
  },
  (c, st, v) => { // station: riveted steel with a light
    block(c, st.wall, 12);
    for (let i = 0; i < 24; i++) c.drawLine(16, 17 + i * 4, 112, 17 + i * 4, L.stroke(i % 2 ? '#FFFFFF' : '#000000', 1, 0.06));
    c.drawRRect(RR(30, 30, 68, 68, 12), L.fill(st.wallDark)); c.drawRRect(RR(34, 34, 60, 60, 9), L.linePaint(34, 34, 94, 94, [lighter(st.wall, 0.1), darker(st.wall, 0.2)]));
    if (v) { L.glow(c, M, M, 44, '#4AE2FF', 0.8); c.drawRRect(RR(46, 46, 36, 36, 18), L.fill('#0B2A44')); L.ball(c, M, M, 14, '#4AE2FF'); } else for (let k = 0; k < 4; k++) { c.drawRRect(RR(42, 43 + k * 12, 44, 6, 3), L.fill('#141C30', 0.8)); c.drawLine(44, 50 + k * 12, 84, 50 + k * 12, L.stroke('#FFFFFF', 1, 0.5)); }
    for (const [x, y] of [[20, 20], [108, 20], [20, 108], [108, 108]]) L.ball(c, x, y, 4.6, lighter(st.wall, 0.4));
  },
];
const FLOORS = [
  (c, hex, st) => { for (let i = 0; i < 7; i++) curve(c, [0, 10 + i * 18, 64, 10 + i * 18 + (hash(i) - 0.5) * 16, 128, 10 + i * 18], st.wall, 1.4, 0.2); },
  (c) => { for (let i = 0; i < 5; i++) curve(c, [hash(i) * 128, 0, 64, 64 + hash(i * 3) * 30, hash(i * 7) * 128, 128], '#7CC4E8', 1.4, 0.3); },
  (c) => { for (let i = 0; i < 14; i++) at(c, hash(i) * 120, hash(i * 3) * 120, () => c.drawRRect(RR(-5, -1.7, 10, 3.4, 1.7), L.fill(['#F07FAA', '#FFC94A', '#6FD0E8'][i % 3], 0.5)), { turn: hash(i * 5) * 180 }); },
  (c, hex, st) => { for (let i = 0; i < 70; i++) c.drawCircle(hash(i) * 128, hash(i * 3) * 128, 1.1, L.fill(st.wallDark, 0.22)); },
  (c, hex, st) => { c.drawRRect(RR(14, 14, 100, 100, 10), L.stroke(st.wall, 2, 0.35)); for (const [x, y] of [[22, 22], [106, 22], [22, 106], [106, 106]]) c.drawCircle(x, y, 2.6, L.fill(st.wall, 0.5)); },
];
ROOMS.forEach((st, i) => {
  for (const v of [0, 1]) save(`assets/room/wall${i}-${v}.webp`, S, S, (c) => WALLS[i](c, st, v));
  for (const v of [0, 1]) save(`assets/room/floor${i}-${v}.webp`, S, S, (c) => {
    const hex = v ? st.floorAlt : st.floor;
    c.drawRect(R(0, 0, S, S), L.fill(darker(hex, 0.04)));
    L.glow(c, M, M, 96, '#FFFFFF', 0.75);
    FLOORS[i](c, hex, st);
    c.drawRect(R(1, 1, S - 2, S - 2), L.stroke(st.wallDark, 2, 0.16));
  });
  save(`assets/room/frame${i}.webp`, 800, 800, (c) => {
    // a thick rounded rail with corner plates, and its shadow on the floor
    const w = 24;
    for (let k = 0; k < 9; k++) c.drawRRect(RR(w + k * 2.4, w + k * 2.4, 800 - 2 * (w + k * 2.4), 800 - 2 * (w + k * 2.4), 34), L.stroke('#000000', 3, 0.13 * (1 - k / 9)));
    for (let k = 0; k < 12; k++) c.drawRRect(RR(2 + k, 2 + k, 796 - 2 * k, 796 - 2 * k, 56 - k), L.stroke(mix(darker(st.frame, 0.45), lighter(st.wall, 0.45), Math.sin(((k + 1) / 13) * Math.PI)), 3));
    for (let k = 0; k < 12; k++) c.drawRRect(RR(12 + k, 12 + k, 776 - 2 * k, 776 - 2 * k, 46 - k), L.stroke(mix(lighter(st.wall, 0.45), darker(st.frame, 0.5), k / 11), 2.4));
    for (const [x, y] of [[20, 20], [780, 20], [20, 780], [780, 780]]) { L.glow(c, x, y, 26, '#000000', 0.4); L.ball(c, x, y, 15, '#F2B63A'); L.ball(c, x, y, 8, '#FFE08A'); c.drawLine(x - 5, y - 5, x + 5, y + 5, L.stroke('#7A4E00', 2.6)); }
  });
});

// ---------- the things in the room, 128 × 128 ----------
const shadow = (c, r, a = 0.5) => L.glow(c, M, M, r, '#1A0E08', a);
function mine(c) {
  L.glow(c, M, M, 64, '#FF2A4A', 0.5); shadow(c, 56, 0.55);
  for (let k = 0; k < 8; k++) at(c, M, M, () => { const big = k % 2 ? 0.86 : 1; c.drawPath(L.outline([-12, -24, 0, -58 * big, 12, -24]), L.linePaint(-12, 0, 12, 0, ['#F4F7FC', '#A8B2C4', '#4E586C'])); c.drawLine(-1, -30, 0, -54 * big, L.stroke('#FFFFFF', 2, 0.9)); }, { turn: k * 45 });
  L.ball(c, M, M, 33, '#D8203E');
  for (let k = 0; k < 8; k++) L.ball(c, M + Math.cos(k * 0.785 + 0.39) * 23, M + Math.sin(k * 0.785 + 0.39) * 23, 3.6, '#FF8A9A');
  L.glow(c, M, M, 22, '#FFE27A', 0.95); L.ball(c, M, M, 9, '#FFC83A'); at(c, 51, 47, () => oval(c, 0, 0, 9, 5, L.fill('#FFFFFF', 0.85)), { turn: -35 });
}
save('assets/room/mine.webp', S, S, mine);
function hole(c) {
  L.glow(c, M, M, 64, '#FFC02A', 0.7); shadow(c, 58, 0.5);
  ring(c, 48, 13, ['#FFF6C8', '#F2B21C', '#8A5200']); ring(c, 54, 1.6, ['#FFFFFF', '#FFE08A', '#6A3E00'], 0.8);
  for (let k = 0; k < 12; k++) L.ball(c, M + Math.cos(k * 0.5236) * 48, M + Math.sin(k * 0.5236) * 48, 3, '#FFE9A8');
  c.drawCircle(M, M, 42, L.fill('#1A0D06')); for (let k = 0; k < 8; k++) c.drawCircle(M, M, 41 - k * 4.4, L.fill(mix('#4A2A14', '#000000', k / 7)));
  L.glow(c, M, M + 30, 24, '#FFB43A', 0.35, 8);
}
save('assets/room/hole.webp', S, S, hole);
save('assets/room/lid.webp', S, S, (c) => {
  c.drawCircle(M, M, 43, L.linePaint(30, 24, 100, 106, ['#FFFFFF', '#A8B4C8', '#4A5468'])); c.drawCircle(M, M, 38, L.linePaint(34, 28, 96, 102, ['#C8D2E2', '#8E9AB0', '#5E6A80']));
  for (let k = 0; k < 6; k++) at(c, M, M, () => { c.drawPath(L.outline([-3, -14, 14, -36, 20, -31, 3, -10]), L.fill('#3E485C', 0.5)); }, { turn: k * 60 });
  for (let k = 0; k < 8; k++) L.ball(c, M + Math.cos(k * 0.785) * 34, M + Math.sin(k * 0.785) * 34, 3, '#DCE4F0');
  at(c, M, M, () => gemShape(c, 15), {});
});
function gemShape(c, r) {
  const P = (k, q) => [Math.cos(k * 1.0472 - 0.5236) * q, Math.sin(k * 1.0472 - 0.5236) * q];
  for (let k = 0; k < 6; k++) { const a = P(k, r), b = P(k + 1, r), d = P(k + 1, r * 0.55), e = P(k, r * 0.55); const t = [0.75, 0.25, -0.35, -0.6, -0.2, 0.45][k]; c.drawPath(poly([...a, ...b, ...d, ...e]), L.fill(t > 0 ? lighter('#2FD4F2', t) : darker('#2FD4F2', -t))); }
  c.drawPath(poly([0, 1, 2, 3, 4, 5].flatMap((k) => P(k, r * 0.55))), L.linePaint(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5, ['#F2FDFF', '#7AE6FA', '#1FB4D8']));
  c.drawPath(poly([0, 1, 2, 3, 4, 5].flatMap((k) => P(k, r))), L.stroke('#EFFFFF', r * 0.06, 0.8));
}
function poly(p) { const b = Skia.PathBuilder.Make(); b.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) b.lineTo(p[i], p[i + 1]); b.close(); return b.build(); }
const sparkle = (c, x, y, r) => at(c, x, y, () => { L.glow(c, 0, 0, r, '#FFFFFF', 0.8); c.drawPath(poly([0, -r, r * 0.16, -r * 0.16, r, 0, r * 0.16, r * 0.16, 0, r, -r * 0.16, r * 0.16, -r, 0, -r * 0.16, -r * 0.16]), L.fill('#FFFFFF')); });
const gem = (c) => { L.glow(c, M, M, 62, '#2FE0FF', 0.7); shadow(c, 44, 0.45); at(c, M, M, () => gemShape(c, 38)); sparkle(c, 45, 43, 15); };
save('assets/room/gem.webp', S, S, gem);
const portalRing = (c) => { L.glow(c, M, M, 64, '#A24DFF', 0.8); shadow(c, 58, 0.5); ring(c, 48, 12, ['#F2DCFF', '#9A4DF0', '#3E127A']); for (let k = 0; k < 8; k++) L.ball(c, M + Math.cos(k * 0.785) * 48, M + Math.sin(k * 0.785) * 48, 4, '#FF9AF0'); c.drawCircle(M, M, 42, L.fill('#1A0838')); };
const swirl = (c, a, b) => { L.glow(c, M, M, 42, a, 0.7); for (let k = 0; k < 5; k++) at(c, M, M, () => { curve(c, [0, 0, 20, -4, 22, -22, 22, -36, 6, -40], b, 6, 0.4); curve(c, [0, 0, 20, -4, 22, -22, 22, -36, 6, -40], '#FFFFFF', 2, 0.75); }, { turn: k * 72 }); L.glow(c, M, M, 18, '#FFFFFF', 1); };
save('assets/room/portal.webp', S, S, portalRing);
save('assets/room/swirl.webp', S, S, (c) => swirl(c, '#B45CFF', '#E29AFF'));
save('assets/room/crumble.webp', S, S, (c) => {
  shadow(c, 66, 0.35);
  // a sandy tile that is already breaking into pieces
  const parts = [[6, 8, 58, 6, 50, 44, 8, 52], [62, 6, 122, 8, 120, 58, 74, 50, 54, 44], [8, 57, 50, 48, 66, 78, 42, 122, 8, 120], [56, 48, 72, 55, 120, 63, 121, 92, 72, 80], [70, 84, 120, 96, 120, 120, 48, 122]];
  parts.forEach((p, i) => { const b = poly(p); c.save(); c.translate(1.5, 3); c.drawPath(b, L.fill('#6A4218')); c.restore(); c.drawPath(b, L.linePaint(6, 6, 122, 122, [lighter('#E8C48A', 0.45 - i * 0.06), '#E2B878', '#B88444'])); c.drawPath(b, L.stroke('#FFF2D2', 1.6, 0.8)); });
  for (let i = 0; i < 60; i++) c.drawCircle(10 + hash(i) * 108, 10 + hash(i * 3) * 108, 0.8 + hash(i * 5) * 1.6, L.fill(i % 2 ? '#8A5A24' : '#FFF6DC', 0.6));
});
function crate(c) {
  shadow(c, 78, 0.4);
  const w = '#C8894A', d = '#6A3E18';
  c.drawRRect(RR(5, 5, 118, 118, 12), L.fill(d));
  for (let k = 0; k < 4; k++) { c.drawRRect(RR(12, 12 + k * 26.3, 104, 25, 3), L.linePaint(0, 12 + k * 26, 0, 38 + k * 26, [lighter(w, 0.22), w, darker(w, 0.3)])); for (let i = 0; i < 4; i++) { const y = 17 + k * 26.3 + i * 5; curve(c, [14, y, 60, y + (hash(k * 4 + i) - 0.5) * 8, 114, y], d, 1.2, 0.4); } }
  for (const t of [45, -45]) at(c, M, M, () => { c.drawRRect(RR(-66, -8.5, 132, 19, 3), L.fill('#000000', 0.25)); c.drawRRect(RR(-66, -10, 132, 18, 3), L.linePaint(0, -10, 0, 8, [lighter(w, 0.35), w, darker(w, 0.35)])); }, { turn: t });
  for (const [x, y, ww, h] of [[5, 5, 118, 17], [5, 106, 118, 17], [5, 22, 17, 84], [106, 22, 17, 84]]) { c.drawRRect(RR(x, y, ww, h, 5), L.linePaint(x, y, x + (ww > h ? 0 : ww), y + (ww > h ? h : 0), [lighter(w, 0.4), mix(w, '#E0A060', 0.4), darker(w, 0.35)])); }
  for (const [x, y] of [[14, 14], [114, 14], [14, 114], [114, 114]]) { L.ball(c, x, y, 4.6, '#8E98A8'); c.drawCircle(x - 1.4, y - 1.4, 1.4, L.fill('#FFFFFF', 0.9)); }
}
save('assets/room/halo.webp', 256, 256, (c) => { L.glow(c, 128, 134, 124, '#1A3A6A', 0.4); L.glow(c, 128, 128, 126, '#FFFFFF', 0.9); });
save('assets/room/crate.webp', S, S, crate);

// ---------- marbles: the coloured core turns while the glass (shade and shine) stands still ----------
const clipBall = (c, r, draw) => { const b = Skia.PathBuilder.Make(); b.addOval(R(M - r, M - r, r * 2, r * 2)); c.save(); c.clipPath(b.build(), 1, true); draw(); c.restore(); };
function core(c, m) {
  clipBall(c, 60, () => {
    if (m.rainbow) for (let k = 0; k < 36; k++) at(c, M, M, () => c.drawPath(poly([0, 0, -7, -66, 7, -66]), L.fill(mix(RAINBOW[Math.floor(k / 6)], RAINBOW[(Math.floor(k / 6) + 1) % 6], (k % 6) / 6))), { turn: k * 10 });
    else { c.drawRect(R(0, 0, S, S), L.fill(mix(m.body, m.deep, 0.4))); L.glow(c, M, M, 62, lighter(m.body, 0.3), 0.95); }
    // twisted ribbons through the glass
    for (const t of [0, 180]) at(c, M, M, () => at(c, -M, -M, () => {
      const rib = (dy, hex, w) => { const b = Skia.PathBuilder.Make(); b.moveTo(2, M + dy); b.cubicTo(30, 14 + dy, 56, 26 + dy, M, M); b.cubicTo(60, 40 + dy + w, 30, 34 + dy + w, 2, M + dy + w); b.close(); c.drawPath(b.build(), L.linePaint(4, 20, 64, 70, [lighter(hex, 0.35), hex, darker(hex, 0.3)], 0.95)); };
      rib(14, m.swirl2, 26); rib(-6, m.swirl, 17); rib(34, mix(m.swirl, m.body, 0.4), 9);
    }), { turn: t });
    if (m.sparkle) for (let i = 0; i < 16; i++) sparkle(c, 14 + hash(i) * 100, 14 + hash(i * 3) * 100, 3 + hash(i * 7) * 7);
  });
}
function glass(c) {
  clipBall(c, 60, () => {
    const dark = L.linePaint(24, 16, 104, 118, ['#00000000', '#00000010', '#00000078'], 1, [0, 0.5, 1]);
    c.drawRect(R(0, 0, S, S), dark);
    for (let k = 0; k < 14; k++) c.drawCircle(M - 3, M - 4, 64 - k * 1.7, L.stroke('#060818', 3, 0.3 * (1 - k / 14)));
    L.glow(c, 84, 96, 30, '#FFFFFF', 0.62, 17); // light gathered at the far side
    L.glow(c, 42, 36, 32, '#FFFFFF', 0.6);
    at(c, 42, 34, () => { oval(c, 0, 0, 20, 12, L.linePaint(0, -12, 0, 12, ['#FFFFFF', '#FFFFFFB0'])); }, { turn: -38 });
    c.drawCircle(26, 58, 4, L.fill('#FFFFFF', 0.85));
  });
  c.drawCircle(M, M, 59, L.stroke('#0A1024', 2, 0.35));
}
MARBLES.forEach((m, i) => save(`assets/marbles/${i}.webp`, S, S, (c) => core(c, m), 92));
save('assets/marbles/glass.webp', S, S, glass, 92);
const marble = (c, x, y, r, m, turn = -30) => at(c, x, y, () => { L.glow(c, 8, 60, 70, '#000000', 0.45, 16); at(c, 0, 0, () => at(c, -M, -M, () => core(c, m)), { turn }); at(c, -M, -M, () => glass(c)); }, { s: r / 60 });

// ---------- the view behind each room, 1800 × 420, see-through at the top ----------
const W = 1800, H = 420;
const hills = (c, y, amp, seed, hexes, top, sharp) => { const p = Skia.PathBuilder.Make(); p.moveTo(0, H); p.lineTo(0, y); for (let x = 0; x < W; x += 60) { const n = y + Math.sin((x + 60) * 0.009 + seed) * amp + hash(x + seed) * amp * 0.5; if (sharp) p.lineTo(x + 60, n - (hash(x * 3 + seed) > 0.5 ? amp : 0)); else p.quadTo(x + 30, n - amp * 0.3, x + 60, n); } p.lineTo(W, H); p.close(); c.drawPath(p.build(), L.linePaint(0, top, 0, H, hexes)); };
const VIEWS = [
  (c) => { // a toy town of building blocks
    hills(c, 250, 26, 1, ['#A8D8F0', '#7ABCE0'], 210);
    const col = ['#E8542F', '#F2B21C', '#2E9CD8', '#3FAF5A', '#8E5BC8', '#F07FAA'];
    for (let i = 0; i < 17; i++) { const x = 20 + i * 108 + hash(i) * 26, n = 1 + Math.floor(hash(i * 3) * 3); L.glow(c, x + 44, 384, 72, '#1A2A4A', 0.35, 10);
      for (let k = 0; k < n; k++) { const hex = col[(i + k * 2) % 6], y = 380 - (k + 1) * 64; c.drawRRect(RR(x, y, 88, 63, 7), L.linePaint(x, y, x + 80, y + 63, [lighter(hex, 0.45), hex, darker(hex, 0.35)])); c.drawRRect(RR(x + 7, y + 7, 74, 49, 5), L.stroke(lighter(hex, 0.4), 2, 0.6)); if (hash(i + k * 7) > 0.45) { c.drawRRect(RR(x + 29, y + 18, 30, 45, 15), L.fill(darker(hex, 0.6))); } else c.drawCircle(x + 44, y + 32, 14, L.linePaint(x + 30, y + 18, x + 58, y + 46, ['#FFFFFF', lighter(hex, 0.6)])); }
      const y = 380 - n * 64, hex = col[(i + 3) % 6]; if (hash(i * 9) > 0.35) c.drawPath(poly([x - 6, y, x + 44, y - 52, x + 94, y]), L.linePaint(x, y - 50, x + 88, y, [lighter(hex, 0.45), hex, darker(hex, 0.4)])); else for (const s of [0, 1]) L.ball(c, x + 24 + s * 40, y - 8, 14, hex); }
    hills(c, 372, 7, 3, ['#8ED06A', '#4E9A3A'], 360);
  },
  (c) => { // ice mountains and crystals
    hills(c, 190, 70, 2, ['#EAF9FF', '#8FCBE8', '#5FA8D0'], 90, true); hills(c, 270, 46, 6, ['#FFFFFF', '#A8DCF4', '#6FB8DC'], 200, true);
    for (let i = 0; i < 22; i++) { const x = hash(i) * W, h = 60 + hash(i * 3) * 110, w = 16 + hash(i * 5) * 16; at(c, x, 392, () => { L.glow(c, 0, 0, 46, '#4AC8FF', 0.45, 14); c.drawPath(poly([-w, 0, -w * 0.8, -h * 0.75, 0, -h, 0, 0]), L.linePaint(-w, -h, 0, 0, ['#FFFFFF', '#9FE2FA', '#4AA8D8'])); c.drawPath(poly([0, 0, 0, -h, w * 0.8, -h * 0.7, w, 0]), L.linePaint(0, -h, w, 0, ['#BCEBFC', '#4AA8D8', '#2A78A8'])); }, { turn: (hash(i * 7) - 0.5) * 26 }); }
    hills(c, 372, 10, 3, ['#FFFFFF', '#C8E8F6'], 350);
  },
  (c) => { // candy hills
    hills(c, 230, 34, 1, ['#FFD0E2', '#F49ABE'], 190); hills(c, 290, 26, 5, ['#FFE9B8', '#F2C06A'], 260);
    for (let i = 0; i < 15; i++) { const x = 50 + i * 122 + hash(i) * 40, h = 90 + hash(i * 3) * 100, r = 28 + hash(i * 5) * 16, hex = ['#F0447A', '#8E5BC8', '#2EB8C8', '#F28A1C'][i % 4]; L.tube(c, x, 384, x, 384 - h, 4, 4, '#FFF6FA'); at(c, x, 384 - h, () => { L.glow(c, 4, 8, r + 10, '#8A1E4A', 0.35); L.ball(c, 0, 0, r, hex); for (let k = 0; k < 6; k++) at(c, 0, 0, () => curve(c, [0, 0, r * 0.6, -r * 0.1, r * 0.66, -r * 0.7], '#FFFFFF', r * 0.15, 0.85), { turn: k * 60 }); oval(c, -r * 0.4, -r * 0.5, r * 0.26, r * 0.15, L.fill('#FFFFFF', 0.9)); }); }
    hills(c, 366, 9, 3, ['#FFF2F8', '#F4B8D2'], 344); for (let i = 0; i < 70; i++) at(c, hash(i) * W, 378 + hash(i * 3) * 38, () => c.drawRRect(RR(-6, -2, 12, 4, 2), L.fill(['#F0447A', '#2EB8C8', '#FFC21C'][i % 3])), { turn: hash(i * 7) * 180 });
  },
  (c) => { // columns and arches in warm light
    L.glow(c, 900, 250, 620, '#FFD27A', 0.5, 170); hills(c, 250, 30, 1, ['#E8CFA0', '#CFA86A'], 210);
    const col = (x, h, broken) => { L.glow(c, x, 388, 40, '#3A2408', 0.4, 8); c.drawRRect(RR(x - 15, 388 - h, 30, h, 2), L.linePaint(x - 15, 0, x + 15, 0, ['#FFF4D8', '#D8BC88', '#8A6A3E'])); for (const q of [-7, 0, 7]) c.drawLine(x + q, 392 - h, x + q, 380, L.stroke('#7A5C34', 1.8, 0.45)); c.drawRRect(RR(x - 22, 376, 44, 13, 3), L.linePaint(0, 376, 0, 389, ['#FFF4D8', '#B8965E'])); if (!broken) c.drawRRect(RR(x - 23, 380 - h, 46, 14, 3), L.linePaint(0, 380 - h, 0, 394 - h, ['#FFF9E8', '#B8965E'])); };
    for (let g = 0; g < 4; g++) { const x = 130 + g * 460; for (let k = 0; k < 4; k++) col(x + k * 74, 170, false); c.drawRRect(RR(x - 34, 196, 290, 24, 4), L.linePaint(0, 196, 0, 220, ['#FFF6DC', '#CBA768'])); c.drawPath(poly([x - 44, 197, x + 111, 134, x + 266, 197]), L.linePaint(x, 134, x + 120, 200, ['#FFF9E8', '#D8BC88', '#A8834E'])); c.drawCircle(x + 111, 174, 13, L.fill('#A8834E')); if (g < 3) col(x + 345, 70 + g * 26, true); }
    hills(c, 376, 7, 3, ['#D8C07A', '#9A7E42'], 360); for (let i = 0; i < 24; i++) L.ball(c, hash(i) * W, 396, 5 + hash(i * 3) * 8, '#C8A870', 4 + hash(i * 3) * 4);
  },
  (c) => { // a moon base with domes and dishes
    L.ball(c, 1430, 170, 86, '#C8B8F0'); L.unit(c, 1430, 172, 150, 26, () => { c.drawCircle(0, 0, 1, L.stroke('#8E7AD0', 0.13, 0.8)); });
    hills(c, 270, 30, 2, ['#C2CAE8', '#8E9AC8'], 230, true);
    for (let i = 0; i < 9; i++) { const x = 90 + i * 205 + hash(i) * 40, r = 46 + hash(i * 3) * 26; L.glow(c, x, 384, r + 34, '#0E1634', 0.4, 12);
      c.save(); c.clipRect(R(x - r - 2, 0, r * 2 + 4, 382), 1, true); L.ball(c, x, 382, r, '#8FD4F4'); for (const q of [-0.5, 0, 0.5]) curve(c, [x + q * r * 1.5, 382, x + q * r * 1.3, 382 - r * 0.9, x, 382 - r], '#F4F8FF', 3, 0.8); c.drawCircle(x, 382, r, L.stroke('#F4F8FF', 5)); c.restore();
      L.glow(c, x, 372, r * 0.7, '#FFE08A', 0.7, 14); c.drawRRect(RR(x - r - 10, 376, r * 2 + 20, 14, 5), L.linePaint(0, 376, 0, 390, ['#FFFFFF', '#6B7CA3']));
      if (i % 2) { L.tube(c, x + r + 40, 388, x + r + 40, 296, 5, 3.4, '#A8B4D0'); at(c, x + r + 40, 292, () => { c.drawPath(L.outline([-30, -10, 0, 16, 30, -10, 0, 0]), L.linePaint(-30, -10, 30, 14, ['#FFFFFF', '#8E9AC0'])); L.ball(c, 0, -14, 5, '#FF5A6A'); }, { turn: 24 }); } }
    hills(c, 378, 8, 3, ['#D8DEF2', '#98A4CC'], 362); for (let i = 0; i < 20; i++) oval(c, hash(i) * W, 398, 10 + hash(i * 3) * 18, 4, L.fill('#6A78A8', 0.45));
  },
];
VIEWS.forEach((draw, i) => save(`assets/views/${i}.webp`, W, H, draw, 86));
save('assets/views/cloud.webp', 220, 110, (c) => { for (const [x, y, r] of [[52, 72, 30], [96, 52, 42], [146, 62, 34], [180, 78, 22], [110, 78, 30]]) L.ball(c, x, y, r, '#FFFFFF', r * 0.86); L.glow(c, 112, 96, 90, '#8FB4D8', 0.4, 12); });
save('assets/views/balloon.webp', 140, 230, (c) => {
  for (const x of [-18, 18]) c.drawLine(70 + x * 1.5, 128, 70 + x, 176, L.stroke('#5A3A1C', 2.4));
  L.ball(c, 70, 70, 62, '#F0603A', 66); c.save(); const b = Skia.PathBuilder.Make(); b.addOval(R(8, 4, 124, 132)); c.clipPath(b.build(), 1, true); for (const [x, w] of [[-38, 13], [0, 20], [38, 13]]) oval(c, 70 + x, 70, w * 0.62, 66, L.fill(x ? '#FFD23D' : '#FFF4D0', 0.72)); c.restore();
  L.glow(c, 48, 40, 34, '#FFFFFF', 0.7); L.glow(c, 104, 104, 46, '#5A0E00', 0.35);
  c.drawPath(L.outline([44, 122, 96, 122, 88, 142, 52, 142]), L.linePaint(44, 0, 96, 0, ['#FF9A6A', '#A8300E']));
  c.drawRRect(RR(50, 176, 40, 32, 7), L.linePaint(50, 0, 90, 0, ['#E8B87A', '#A86E34', '#5E3812'])); for (let k = 0; k < 4; k++) c.drawLine(52, 183 + k * 7, 88, 183 + k * 7, L.stroke('#5E3812', 1.6, 0.6)); c.drawRRect(RR(47, 172, 46, 8, 4), L.linePaint(0, 172, 0, 180, ['#FFE0A8', '#8A5626']));
});

// ---------- icons and the store banner ----------
/** A turned room with a marble rolling to the hole, in cells of 128. */
function smallRoom(c, n, st, i, walls, things) {
  L.glow(c, n * M + 20, n * M + 40, n * 100, '#04122E', 0.5);
  for (let k = 0; k < n * n; k++) at(c, (k % n) * S, Math.floor(k / n) * S, () => { if (walls.includes(k)) WALLS[i](c, st, k % 2); else { c.drawRect(R(0, 0, S, S), L.fill((k % n + Math.floor(k / n)) % 2 ? st.floorAlt : st.floor)); FLOORS[i](c, st.floor, st); } });
  for (const [k, draw] of things) at(c, (k % n) * S, Math.floor(k / n) * S, () => draw(c));
  for (let k = 0; k < 20; k++) c.drawRRect(RR(-22 + k, -22 + k, n * S + 44 - k * 2, n * S + 44 - k * 2, 40 - k), L.stroke(mix(darker(st.frame, 0.4), lighter(st.wall, 0.5), Math.sin(((k + 1) / 21) * Math.PI)), 3));
}
const spinArrow = (c, r, w) => { for (const t of [0, 180]) at(c, 0, 0, () => { const b = Skia.PathBuilder.Make(); b.arcToOval(R(-r, -r, r * 2, r * 2), 200, 80, true); c.drawPath(b.build(), L.stroke('#FFFFFF', w, 0.95)); at(c, Math.cos((283 * Math.PI) / 180) * r, Math.sin((283 * Math.PI) / 180) * r, () => c.drawPath(poly([-w * 0.4, -w * 1.5, w * 1.9, 0, -w * 0.4, w * 1.5]), L.fill('#FFFFFF')), { turn: 13 }); }, { turn: t }); };
const iconRoom = (c) => smallRoom(c, 3, ROOMS[0], 0, [0, 1, 5], [[8, hole], [2, gem]]);
saveIcons(save, (c, s) => at(c, 0, 0, () => { c.drawRect(R(0, 0, 512, 512), L.linePaint(0, 0, 420, 512, ['#6FC0FF', '#2F7CF6', '#10308E'])); L.glow(c, 256, 250, 300, '#DDF2FF', 0.7); }, { s: s / 512 }), (c, s, size) => at(c, s / 2, s / 2, () => { at(c, 0, 0, () => spinArrow(c, 226, 17)); at(c, 0, 0, () => at(c, -192, -192, () => { iconRoom(c); marble(c, 118, 262, 84, MARBLES[0]); }), { turn: 16, s: 0.8 }); }, { s: (s / 512) * size }), (c) => {
  const w = L.fill('#FFFFFF'), hol = Skia.Paint(); hol.setAntiAlias(true); hol.setBlendMode(CK.BlendMode.Clear.value ?? 0);
  at(c, 216, 216, () => { c.drawRRect(RR(-74, -74, 148, 148, 26), w); c.drawRRect(RR(-56, -56, 112, 112, 14), hol); c.drawCircle(-22, 22, 30, w); c.drawCircle(-31, 13, 8, hol); c.drawCircle(30, -30, 17, L.stroke('#FFFFFF', 9)); }, { turn: 16 });
});
save('store-assets/feature-base.png', 1024, 500, (c) => {
  c.drawRect(R(0, 0, 1024, 500), L.linePaint(0, 0, 0, 500, ['#6FBCF8', '#BFE4FF', '#EFFAFF'])); L.glow(c, 760, 230, 420, '#FFFFFF', 0.8);
  at(c, -120, 220, () => VIEWS[0](c), { s: 0.67 }); L.glow(c, 750, 486, 330, '#0E2A5A', 0.4, 40);
  at(c, 752, 246, () => at(c, -256, -256, () => { smallRoom(c, 4, ROOMS[0], 0, [0, 1, 7, 12], [[11, hole], [3, gem], [5, mine], [14, crate]]); }), { turn: -14, s: 0.68 });
  marble(c, 556, 388, 74, MARBLES[0]); marble(c, 950, 420, 44, MARBLES[7]); marble(c, 480, 440, 34, MARBLES[2]);
});
