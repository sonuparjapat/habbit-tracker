// Paints every picture of the game with real light: the five wooden boards, marbles, holes, cup, keys, gems, mud, ice,
// the forest, the icons and the store banner. Run with: npm run art   (add a word to paint only files with it in their name)
import path from 'node:path';
import { CK, L, R, RR, Skia, at, hash, makeSaver, saveIcons } from '../../scripts/art-kit.mjs';
import { curve, gem, grain, hills, marble, marbleCore, marbleGlass, mushroom, oval, pine, poly, ring, roundTree, sparkle } from '../../scripts/art-things.mjs';
import { BOARDS, KEY_COLORS, MARBLES } from '../src/theme.ts';

const all = makeSaver(path.resolve(import.meta.dirname, '..')), only = process.argv[2];
const save = (file, ...rest) => (!only || file.includes(only) ? all(file, ...rest) : null);
const { lighter, darker, mix } = L;

// ---------- the boards ----------
/** Floor planks in a picture of w × h. */
function floor(c, b, w, h) {
  const n = 8, ph = h / n;
  for (let i = 0; i < n; i++) {
    const hex = mix(b.floor, b.floorLine, hash(i * 3 + 1) * 0.9), y = i * ph, joint = w * (0.2 + hash(i * 7) * 0.6);
    c.drawRect(R(0, y, w, ph), L.linePaint(0, y, 0, y + ph, [lighter(hex, 0.18), hex, darker(hex, 0.06)]));
    grain(c, 0, y, joint, ph, darker(b.floorLine, 0.45), i, 0.32); grain(c, joint, y, w - joint, ph, darker(b.floorLine, 0.45), i + 20, 0.32);
    for (const [x0, y0, x1, y1] of [[0, y, w, y], [joint, y, joint, y + ph]]) { c.drawLine(x0, y0, x1, y1, L.stroke(darker(b.floorLine, 0.5), 2, 0.6)); c.drawLine(x0 + 1.5, y0 + 1.8, x1 + 1.5, y1 + 1.8, L.stroke('#FFFFFF', 1.2, 0.5)); }
  }
  L.glow(c, w * 0.32, h * 0.24, w * 0.7, '#FFFFFF', 0.3); // light from the cabin window
}
/** Long boards for the frame. */
function rail(c, b, w, h) {
  c.drawRect(R(0, 0, w, h), L.linePaint(0, 0, w * 0.7, h, [lighter(b.frame, 0.28), b.frame, darker(b.frame, 0.3)]));
  for (let i = 0; i < 12; i++) grain(c, 0, (i * h) / 12, w, h / 12, i % 3 ? b.frameDark : lighter(b.frame, 0.4), i * 5, 0.5);
}
BOARDS.forEach((b, i) => {
  save(`assets/board/floor${i}.webp`, 720, 720, (c) => floor(c, b, 720, 720), 84);
  save(`assets/board/frame${i}.webp`, 720, 720, (c) => rail(c, b, 720, 720), 84);
});
save('assets/board/screw.webp', 48, 48, (c) => { L.glow(c, 26, 28, 22, '#000000', 0.6); L.ball(c, 24, 24, 16, '#D9A43A'); c.drawCircle(24, 24, 11, L.linePaint(14, 14, 34, 34, ['#8A5A10', '#F2C860'])); at(c, 24, 24, () => { c.drawRRect(RR(-10, -2, 20, 4, 2), L.fill('#4A2E06')); }, { turn: 35 }); });

// ---------- things on the board, 128 × 128, the thing itself 100 across ----------
const S = 128, M = 64;
function hole(c, rim = '#B58E5C') {
  c.drawCircle(M, M, 54, L.linePaint(16, 12, 112, 116, [darker(rim, 0.5), rim, lighter(rim, 0.5)]));
  c.drawCircle(M, M, 49, L.fill('#1A0F08'));
  for (let k = 0; k < 10; k++) c.drawCircle(M, M + 4 - k * 0.4, 48 - k * 4, L.fill(mix('#4A2E1A', '#000000', Math.min(1, k / 6))));
  c.save(); const b = Skia.PathBuilder.Make(); b.addOval(R(M - 49, M - 49, 98, 98)); c.clipPath(b.build(), 1, true); L.glow(c, M + 16, M + 48, 44, '#C89A64', 0.5, 14); c.restore();
}
save('assets/things/hole.webp', S, S, (c) => hole(c));
function cup(c) {
  L.glow(c, M, M, 64, '#FFD04A', 0.6);
  c.drawCircle(M, M, 52, L.fill('#0A2A1C'));
  ring(c, M, M, 49, 11, ['#FFF6C8', '#F2B52E', '#8A5600']);
  c.drawCircle(M, M, 43, L.linePaint(M, 22, M, 106, ['#0C3524', '#1D5640', '#3E9C72']));
  for (let k = 0; k < 6; k++) c.drawCircle(M, M + 5, 37 - k * 5, L.fill('#04150D', 0.17));
  for (let k = 0; k < 12; k++) L.ball(c, M + Math.cos(k * 0.5236) * 49, M + Math.sin(k * 0.5236) * 49, 2.6, '#FFEFB8');
  at(c, M, M + 2, () => { const p = []; for (let k = 0; k < 10; k++) { const a = (k * 36 - 90) * (Math.PI / 180), r = k % 2 ? 10 : 23; p.push(Math.cos(a) * r, Math.sin(a) * r); } c.drawPath(poly(p), L.linePaint(-18, -20, 18, 22, ['#FFF6C8', '#F2B52E', '#A86A08'])); });
}
save('assets/things/cup.webp', S, S, cup);
save('assets/things/lid.webp', S, S, (c) => {
  L.glow(c, M + 3, M + 6, 60, '#000000', 0.5); c.drawCircle(M, M, 50, L.linePaint(20, 16, 108, 112, ['#E8BE86', '#A8774A', '#5E3E1E']));
  c.save(); const b = Skia.PathBuilder.Make(); b.addOval(R(M - 45, M - 45, 90, 90)); c.clipPath(b.build(), 1, true); c.drawRect(R(0, 0, S, S), L.linePaint(20, 16, 100, 108, ['#C99460', '#A8774A', '#8A5C34'])); for (let i = 0; i < 4; i++) grain(c, 14, 14 + i * 25, 100, 25, '#5E3E1E', i, 0.5); c.restore();
  L.glow(c, M, M, 26, '#000000', 0.6); gem(c, M, M, 19);
});
save('assets/things/gem.webp', S, S, (c) => { L.glow(c, M + 5, M + 26, 36, '#2A1404', 0.45, 14); gem(c, M, M, 40); });
KEY_COLORS.slice(1).forEach((hex, i) => save(`assets/things/key${i + 1}.webp`, S, S, (c) => at(c, M, M, () => {
  L.glow(c, 6, 10, 58, '#2A1404', 0.4, 26); L.glow(c, 0, 0, 58, hex, 0.45);
  const metal = [lighter(hex, 0.75), hex, darker(hex, 0.5)];
  c.drawRRect(RR(-8, -6.5, 60, 13, 5), L.linePaint(0, -7, 0, 7, metal)); for (const [x, h] of [[30, 20], [43, 25]]) c.drawRRect(RR(x, 2, 9, h, 2.5), L.linePaint(x, 0, x + 9, 0, metal));
  ring(c, -28, 0, 19, 11, metal); c.drawCircle(-28, 0, 24.5, L.stroke(darker(hex, 0.6), 1.4, 0.6)); L.ball(c, -7, 0, 9, hex); L.ball(c, -28, -20, 5, lighter(hex, 0.3)); sparkle(c, -36, -12, 11);
}, { turn: -38, s: 1.06 })));
save('assets/things/mud.webp', S, S, (c) => {
  c.drawPath(L.outline([4, 20, 30, 3, 74, 6, 118, 4, 124, 40, 122, 88, 124, 120, 84, 123, 40, 125, 6, 122, 3, 70]), L.linePaint(0, 0, 100, 128, ['#A07A4A', '#7A5830', '#54381A']));
  for (const [x, y, r] of [[34, 38, 18], [88, 30, 13], [72, 84, 22], [28, 94, 11], [106, 98, 10]]) { oval(c, x + 1, y + 3, r, r * 0.66, L.fill('#3E2810', 0.8)); oval(c, x, y, r, r * 0.62, L.linePaint(x - r, y - r, x + r, y + r, ['#8A6638', '#5E4020'])); at(c, x - r * 0.3, y - r * 0.25, () => oval(c, 0, 0, r * 0.4, r * 0.13, L.fill('#FFF2D8', 0.55)), { turn: -20 }); }
  for (let i = 0; i < 18; i++) c.drawCircle(12 + hash(i) * 104, 12 + hash(i * 3) * 104, 1.6, L.fill('#FFE9C0', 0.4));
});
save('assets/things/ice.webp', S, S, (c) => {
  c.drawRect(R(0, 0, S, S), L.linePaint(0, 0, S, S, ['#F2FCFF', '#A8DCF4', '#DCF4FF', '#7CC2E4']));
  for (const p of [[8, 100, 40, 70, 62, 20], [40, 72, 80, 80, 116, 62], [78, 78, 88, 100, 82, 122]]) { curve(c, p, '#FFFFFF', 3, 0.9); curve(c, p.map((x) => x + 2), '#4A9AC4', 1.3, 0.55); }
  for (const [x, y, w] of [[36, 30, 34], [92, 98, 28], [88, 30, 18]]) at(c, x, y, () => c.drawRRect(RR(-w / 2, -3, w, 6, 3), L.fill('#FFFFFF', 0.85)), { turn: -32 });
  c.drawRect(R(1, 1, 126, 126), L.stroke('#FFFFFF', 2, 0.7));
});
save('assets/things/boost.webp', S, S, (c) => {
  L.glow(c, M, M, 64, '#FFB020', 0.5); c.drawRRect(RR(8, 8, 112, 112, 24), L.linePaint(10, 8, 100, 120, ['#8A8E9C', '#4A4E5C', '#22242E'])); c.drawRRect(RR(14, 14, 100, 100, 19), L.linePaint(14, 14, 90, 114, ['#FFD96A', '#FF9A14', '#C85A00']));
  for (let k = 0; k < 3; k++) { const x = 28 + k * 26; L.glow(c, x + 14, M, 24, '#FFF6C0', 0.5 + k * 0.15); c.drawPath(poly([x, 32, x + 12, 32, x + 32, M, x + 12, 96, x, 96, x + 19, M]), L.linePaint(x, 32, x + 30, 96, ['#FFFFFF', '#FFF0B0'], 0.62 + k * 0.17)); }
});

// Lights out: dark at the edges, clear in the middle. The game moves it with the marble (8 cells wide).
save('assets/things/dark.webp', 512, 512, (c) => {
  const p = Skia.Paint(), dark = (a) => Skia.Color(`rgba(14, 18, 30, ${a})`);
  p.setShader(Skia.Shader.MakeRadialGradient({ x: 256, y: 256 }, 256, [dark(0), dark(0.05), dark(0.7), dark(0.96), dark(0.96)], [0, 0.44, 0.68, 0.84, 1], 0));
  c.drawRect(R(0, 0, 512, 512), p);
}, 92);

// ---------- marbles: the inside rolls, the glass stands still ----------
const LOOK = MARBLES.map((m) => ({ body: m.color, deep: m.deep, swirl: m.swirl ?? lighter(m.color, 0.55), swirl2: m.name === 'Rainbow' ? null : m.name === 'Lava' ? '#FFC23A' : darker(m.color, 0.25), sparkle: m.name === 'Galaxy' || m.name === 'Pearl', rainbow: m.name === 'Rainbow' ? ['#FF5E5E', '#FFA63D', '#FFE45E', '#4FD27A', '#3DA9FF', '#8E6BFF'] : null }));
LOOK.forEach((m, i) => save(`assets/marbles/${i}.webp`, S, S, (c) => at(c, M, M, () => marbleCore(c, { ...m, swirl2: m.swirl2 ?? undefined })), 92));
save('assets/marbles/glass.webp', S, S, (c) => at(c, M, M, () => marbleGlass(c)), 92);

// ---------- the wood behind the cabin, 1800 × 420 ----------
const W = 1800, H = 420;
function forest(c) {
  hills(c, W, H, 220, 36, 1, ['#CFE0B8', '#9CBC8C'], 180);
  for (let i = 0; i < 34; i++) pine(c, i * 54 + hash(i) * 30, 306 + hash(i * 3) * 12, 0.8 + hash(i * 5) * 0.4, '#8FB490');
  hills(c, W, H, 292, 20, 4, ['#86AC6A', '#5E8A4A'], 270);
  for (let i = 0; i < 24; i++) pine(c, 20 + i * 78 + hash(i * 7) * 40, 352 + hash(i * 2) * 8, 0.95 + hash(i * 9) * 0.45, i % 3 ? '#4E8A5A' : '#5E9A56');
  // the cabin
  const cabin = (x) => at(c, x, 372, () => {
    L.glow(c, 6, 4, 140, '#1A1204', 0.45, 14);
    for (let k = 0; k < 7; k++) { c.drawRRect(RR(-92, -20 - k * 15, 184, 16, 8), L.linePaint(0, -20 - k * 15, 0, -4 - k * 15, ['#D8A266', '#A8703A', '#5E3A18'])); for (const s of [-92, 92]) { L.ball(c, s, -12 - k * 15, 7.6, '#D8A870'); c.drawCircle(s, -12 - k * 15, 3.4, L.stroke('#7A4A20', 1.4)); } }
    c.drawPath(poly([-84, -110, 0, -172, 84, -110]), L.linePaint(-60, -160, 60, -110, ['#C08A50', '#7A4E26'])); c.drawPath(poly([-118, -100, 0, -188, 118, -100, 104, -92, 0, -168, -104, -92]), L.linePaint(-100, -180, 100, -96, ['#B8584A', '#8A3226', '#4E1610']));
    c.drawRRect(RR(46, -190, 24, 52, 3), L.linePaint(46, 0, 70, 0, ['#C8BEB0', '#8E8476', '#5A5248'])); for (const [a, b, r] of [[60, -206, 10], [70, -224, 14], [62, -246, 18]]) L.glow(c, a, b, r * 1.7, '#FFFFFF', 0.7);
    c.drawRRect(RR(-22, -72, 44, 72, 6), L.linePaint(-22, 0, 22, 0, ['#8A5A2E', '#5E3A1A'])); L.ball(c, 13, -34, 3.6, '#F2C14A');
    for (const s of [-60, 58]) { L.glow(c, s, -58, 36, '#FFC04A', 0.75); c.drawRRect(RR(s - 17, -76, 34, 34, 4), L.linePaint(0, -76, 0, -42, ['#FFF2B0', '#FFC45A'])); c.drawRRect(RR(s - 17, -76, 34, 34, 4), L.stroke('#5E3A18', 4)); c.drawLine(s, -76, s, -42, L.stroke('#5E3A18', 3)); c.drawLine(s - 17, -59, s + 17, -59, L.stroke('#5E3A18', 3)); }
  });
  cabin(900);
  hills(c, W, H, 374, 9, 2, ['#6E9A3E', '#3E6A26'], 350);
  for (const [x, s] of [[70, 1.35], [330, 1.2], [600, 1.3], [1190, 1.25], [1470, 1.35], [1740, 1.2]]) pine(c, x, 398, s, '#2F6E48');
  for (const [x, s] of [[200, 1.1], [1330, 1.05], [1620, 1.1]]) roundTree(c, x, 396, s, '#C88A2E');
  for (const [x, s, h] of [[140, 1, '#D0402E'], [170, 0.7, '#D0402E'], [480, 0.95, '#D8862A'], [720, 1, '#D0402E'], [1060, 0.9, '#D0402E'], [1092, 0.65, '#D8862A'], [1400, 1, '#D0402E'], [1560, 0.8, '#D8862A']]) mushroom(c, x, 408, s, h);
  for (let i = 0; i < 240; i++) { const x = hash(i) * W, y = 386 + hash(i * 5) * 34; c.drawLine(x, y, x + 3, y - 7 - hash(i * 3) * 8, L.stroke(i % 3 ? '#A8CC5E' : '#2A4A16', 2, 0.6)); }
}
save('assets/scene/forest.webp', W, H, forest, 86);
['#E08A2A', '#C8442C', '#D8AE2A'].forEach((hex, i) => save(`assets/scene/leaf${i}.webp`, 64, 64, (c) => at(c, 32, 32, () => {
  c.drawPath(L.outline([0, -26, 15, -14, 17, 6, 0, 24, -17, 6, -15, -14]), L.linePaint(-16, -20, 14, 20, [lighter(hex, 0.45), hex, darker(hex, 0.4)]));
  c.drawLine(0, -22, 0, 30, L.stroke(darker(hex, 0.5), 2)); for (const y of [-12, -2, 8]) for (const s of [-1, 1]) c.drawLine(0, y + 5, s * 11, y - 4, L.stroke(darker(hex, 0.5), 1.4, 0.7));
}, { turn: 30 })));

// ---------- icons and the store banner ----------
/** A wall like the game draws it: a round wooden rod. */
const rod = (c, x0, y0, x1, y1, t, hex) => { const v = x0 === x1, x = Math.min(x0, x1) - t / 2, y = Math.min(y0, y1) - t / 2, w = Math.abs(x1 - x0) + t, h = Math.abs(y1 - y0) + t; c.drawRRect(RR(x + t * 0.25, y + t * 0.4, w, h, t / 2), L.fill('#1A0C04', 0.4)); c.drawRRect(RR(x, y, w, h, t / 2), L.linePaint(x, y, v ? x + t : x, v ? y : y + t, [lighter(hex, 0.55), lighter(hex, 0.12), darker(hex, 0.5)])); };
/** A small labyrinth of n × m cells of 100. */
function maze(c, n, m, b, walls, holes, goal, extra) {
  const f = 44; L.glow(c, n * 50 + 26, m * 50 + 60, n * 78, '#140A02', 0.55, m * 76);
  c.save(); const r = Skia.PathBuilder.Make(); r.addRRect(RR(-f, -f, n * 100 + 2 * f, m * 100 + 2 * f, 40)); c.clipPath(r.build(), 1, true); at(c, -f, -f, () => rail(c, b, n * 100 + 2 * f, m * 100 + 2 * f)); c.restore();
  c.drawRRect(RR(-f + 3, -f + 3, n * 100 + 2 * f - 6, m * 100 + 2 * f - 6, 38), L.stroke(lighter(b.frame, 0.5), 4, 0.7));
  c.save(); c.clipRect(R(0, 0, n * 100, m * 100), 1, true); floor(c, b, n * 100, m * 100); c.drawRect(R(0, 0, n * 100, 16), L.linePaint(0, 0, 0, 16, ['#1A0C0480', '#1A0C0400'])); c.drawRect(R(0, 0, 16, m * 100), L.linePaint(0, 0, 16, 0, ['#1A0C0480', '#1A0C0400'])); c.restore();
  for (const [x, y] of holes) at(c, x * 100, y * 100, () => at(c, -M, -M, () => hole(c)), { s: 0.62 });
  at(c, goal[0] * 100, goal[1] * 100, () => at(c, -M, -M, () => cup(c)), { s: 0.74 });
  for (const [a, d, e, g] of walls) rod(c, a * 100, d * 100, e * 100, g * 100, 17, b.wall);
  for (const [x, y] of [[-22, -22], [n * 100 + 22, -22], [-22, m * 100 + 22], [n * 100 + 22, m * 100 + 22]]) { L.ball(c, x, y, 11, '#D9A43A'); c.drawLine(x - 5, y - 4, x + 5, y + 4, L.stroke('#5A3606', 3)); }
  extra?.();
}
const back = (c, s) => at(c, 0, 0, () => { c.drawRect(R(0, 0, 512, 512), L.linePaint(0, 0, 380, 512, ['#8FCB8E', '#2F7D5B', '#0E3A28'])); L.glow(c, 220, 200, 300, '#F6FFD8', 0.55); for (const [x, y, k] of [[40, 470, 2.4], [470, 480, 2.6]]) pine(c, x, y, k, '#1D5640'); }, { s: s / 512 });
const front = (c, s, size) => at(c, s / 2, s / 2, () => at(c, 0, 0, () => at(c, -150, -150, () => maze(c, 3, 3, BOARDS[0], [[1, 0, 1, 1], [1, 2, 3, 2], [2, 1, 2, 2]], [[2.5, 0.55]], [2.5, 2.5], () => marble(c, 88, 160, 82, LOOK[0]))), { s: 1.04, turn: -9 }), { s: (s / 512) * size });
saveIcons(save, back, front, (c) => {
  const w = L.fill('#FFFFFF'), cut = Skia.Paint(); cut.setAntiAlias(true); cut.setBlendMode(CK.BlendMode.Clear.value ?? 0);
  at(c, 216, 216, () => { c.drawRRect(RR(-76, -76, 152, 152, 28), w); c.drawRRect(RR(-57, -57, 114, 114, 14), cut); c.drawCircle(-20, 18, 29, w); c.drawCircle(-29, 9, 8, cut); c.drawRRect(RR(2, -57, 11, 50, 5), w); c.drawCircle(35, 34, 12, L.stroke('#FFFFFF', 8)); }, { turn: -9 });
});
save('store-assets/feature-base.png', 1024, 500, (c) => {
  c.drawRect(R(0, 0, 1024, 500), L.linePaint(0, 0, 0, 500, ['#F6DFA8', '#FBF2D8', '#CFE0B0'])); L.glow(c, 700, 160, 460, '#FFFDEE', 0.9); at(c, -190, 180, () => forest(c), { s: 0.77 });
  L.glow(c, 760, 486, 330, '#0E1A06', 0.5, 40);
  at(c, 760, 244, () => at(c, -200, -150, () => maze(c, 4, 3, BOARDS[0], [[1, 0, 1, 2], [2, 1, 3, 1], [2, 1, 2, 3], [3, 2, 4, 2]], [[2.5, 0.5], [1.5, 2.5]], [3.5, 2.55], () => { gem(c, 350, 50, 24); marble(c, 252, 178, 50, LOOK[0]); })), { s: 0.98, turn: -7 });
  marble(c, 520, 430, 46, LOOK[4]); marble(c, 984, 440, 40, LOOK[2]);
});
