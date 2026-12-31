// Paints every picture of the game with real light: floors, walls, plates, doors, the robot hero, his echoes,
// the ruins behind the menus, the icons and the store banner. Run with: npm run art
import path from 'node:path';
import { CK, L, R, RR, Skia, at, hash, inside, line, makeSaver, saveIcons, star } from '../../scripts/art-kit.mjs';
import { GHOSTS, HEROES, KEYS, LABS, RAINBOW } from '../src/theme.ts';

const root = path.resolve(import.meta.dirname, '..');
const all = makeSaver(root), only = process.argv[2];
const save = (file, ...rest) => (!only || file.includes(only) ? all(file, ...rest) : null); // npm run art wall: only the walls
const { lighter, darker, mix } = L;

// ---------- the room: a cell is 128 wide; things that stand up have 16 more on the sides and below, 32 above ----------
const S = 128, BOX = [160, 176];
const thing = (file, draw) => save(file, ...BOX, (c) => { c.translate(16, 32); draw(c); });
/** A panel with bevelled edges: light from the upper left. */
function panel(c, x, y, w, h, r, hex, up = 1) {
  c.drawRRect(RR(x, y, w, h, r), L.linePaint(x, y, x + w * 0.6, y + h, [lighter(hex, 0.45 * up), hex, darker(hex, 0.45)]));
  c.drawRRect(RR(x + 3, y + 3, w - 6, h - 6, Math.max(1, r - 3)), L.linePaint(x, y, x + w * 0.5, y + h, [lighter(hex, 0.14), hex, darker(hex, 0.14)]));
}
const bolt = (c, x, y, hex) => { c.drawCircle(x + 0.8, y + 1.2, 4, L.fill('#000000', 0.35)); L.ball(c, x, y, 3.4, lighter(hex, 0.25)); };

LABS.forEach((lab, l) => {
  for (const v of [0, 1, 2]) save(`assets/room/floor${l}-${v}.webp`, S, S, (c) => {
    const hex = v % 2 ? lab.floorAlt : lab.floor;
    c.drawRect(R(0, 0, S, S), L.fill(darker(lab.wall, 0.2)));
    panel(c, 2, 2, S - 4, S - 4, 9, hex);
    // brushed metal and wear
    for (let i = 0; i < 26; i++) { const y = 10 + hash(i + v * 40) * 108, x = 10 + hash(i * 3 + v) * 60; c.drawLine(x, y, x + 14 + 40 * hash(i * 7), y, L.stroke(i % 2 ? '#FFFFFF' : '#000000', 1, 0.05)); }
    for (const [x, y] of [[14, 14], [114, 14], [14, 114], [114, 114]]) bolt(c, x, y, hex);
    if (v === 1) { c.drawRRect(RR(30, 30, 68, 68, 8), L.stroke(darker(hex, 0.4), 3)); c.drawRRect(RR(31.5, 31.5, 68, 68, 8), L.stroke(lighter(hex, 0.3), 1.2, 0.6)); }
    if (v === 2) for (let i = 0; i < 5; i++) { c.drawRRect(RR(32, 34 + i * 13, 64, 6, 3), L.fill('#05040F', 0.55)); c.drawLine(34, 41 + i * 13, 94, 41 + i * 13, L.stroke(lighter(hex, 0.5), 1, 0.5)); }
  });
  for (const v of [0, 1]) thing(`assets/room/wall${l}-${v}.webp`, (c) => {
    // a block that stands up: the top is lit, the front is in the shade
    const top = lighter(mix(lab.edge, lab.floorAlt, 0.7), 0.13), front = mix(lab.wall, lab.edge, 0.55), up = 15;
    L.glow(c, S / 2 + 6, S - 2, 76, '#000000', 0.7, 20);
    c.drawRRect(RR(1, -up + 6, S - 2, S + up - 8, 12), L.linePaint(0, S - 40, 0, S, [front, darker(front, 0.55)]));
    c.drawRRect(RR(1, -up, S - 2, S - 8, 12), L.linePaint(0, -up, S * 0.7, S - up, [lighter(top, 0.5), top, darker(top, 0.35)]));
    c.drawRRect(RR(6, -up + 5, S - 12, S - 18, 9), L.linePaint(0, -up, S * 0.6, S - up, [lighter(top, 0.16), top, darker(top, 0.18)]));
    if (v) { for (const y of [14, 34, 54]) { c.drawRRect(RR(28, y - 6, 72, 9, 4), L.fill('#04030C', 0.6)); c.drawLine(30, y + 4, 98, y + 4, L.stroke(lighter(top, 0.5), 1.2, 0.6)); } }
    else { c.drawRRect(RR(26, 2, 76, 62, 9), L.linePaint(26, -8, 90, 54, [darker(top, 0.35), lighter(top, 0.12)])); c.drawRRect(RR(31, 7, 66, 52, 7), L.linePaint(31, -3, 90, 50, [lighter(top, 0.1), darker(top, 0.1)])); }
    for (const [x, y] of [[14, -2], [114, -2], [14, 88], [114, 88]]) bolt(c, x, y, top);
    // a line of light low on the front
    L.glow(c, S / 2, S - 12, 58, lab.glow, 0.5, 9);
    c.drawRRect(RR(22, S - 14, S - 44, 4, 2), L.fill(lighter(lab.glow, 0.4), 0.95));
  });
});

KEYS.forEach(({ color }, k) => {
  for (const on of [0, 1]) thing(`assets/room/plate${k}-${on}.webp`, (c) => {
    const m = 64, metal = '#6A6790';
    if (on) L.glow(c, m, m, 78, color, 0.75);
    L.glow(c, m + 3, m + 8, 54, '#000000', 0.55, 48);
    c.drawCircle(m, m, 48, L.linePaint(20, 16, 100, 112, [lighter(metal, 0.7), metal, darker(metal, 0.65)]));
    c.drawCircle(m, m, 42, L.linePaint(24, 20, 100, 108, [darker(metal, 0.72), darker(metal, 0.3)]));
    for (let i = 0; i < 8; i++) L.ball(c, m + Math.cos(i * 0.785 + 0.39) * 45, m + Math.sin(i * 0.785 + 0.39) * 45, 2.6, lighter(metal, 0.4));
    // the lens: raised and dim, or pressed down and full of light
    const y = on ? m + 2 : m - 4, hex = on ? lighter(color, 0.15) : darker(color, 0.35);
    if (!on) c.drawCircle(m, m + 1, 35, L.fill(darker(color, 0.72)));
    c.drawCircle(m, y, on ? 36 : 35, L.linePaint(36, y - 32, 92, y + 34, on ? ['#FFFFFF', lighter(color, 0.45), color] : [lighter(hex, 0.45), hex, darker(hex, 0.4)]));
    c.drawCircle(m, y, 27, L.stroke(on ? '#FFFFFF' : lighter(color, 0.2), 3, on ? 0.9 : 0.75));
    if (on) L.glow(c, m, y, 30, '#FFFFFF', 0.85);
    at(c, m - 14, y - 20, () => c.drawOval(R(-13, -5, 26, 10), L.fill('#FFFFFF', on ? 0.85 : 0.4)), { turn: -28 });
  });
  for (const open of [0, 1]) thing(`assets/room/door${k}-${open}.webp`, (c) => {
    const metal = '#5E5B86', post = (x) => {
      c.drawRRect(RR(x, -14, 18, S + 8, 7), L.linePaint(x, 0, x + 18, 0, [lighter(metal, 0.6), metal, darker(metal, 0.6)]));
      L.glow(c, x + 9, -2, 20, color, open ? 0.45 : 0.9);
      L.ball(c, x + 9, -2, 6.5, open ? darker(color, 0.25) : lighter(color, 0.3));
    };
    if (open) {
      // the slab is down in the floor: only its glowing slot shows
      L.glow(c, 64, 70, 52, color, 0.4, 34);
      c.drawRRect(RR(18, 58, 92, 20, 6), L.fill('#05040F', 0.85));
      c.drawRRect(RR(21, 63, 86, 10, 4), L.linePaint(0, 63, 0, 73, [darker(color, 0.2), darker(color, 0.7)]));
      c.drawLine(24, 62, 104, 62, L.stroke(lighter(color, 0.5), 2, 0.9));
    } else {
      L.glow(c, 64, 60, 79, color, 0.55);
      L.glow(c, 70, S - 4, 66, '#000000', 0.7, 16);
      c.drawRRect(RR(10, -10, 108, S + 2, 9), L.linePaint(10, -10, 80, S, [lighter(color, 0.55), color, darker(color, 0.5)]));
      inside(c, 15, -5, 98, S - 9, 6, () => {
        c.drawRect(R(15, -5, 98, S - 9), L.linePaint(15, -5, 90, S, [lighter(color, 0.12), color, darker(color, 0.32)]));
        for (let i = -1; i < 4; i++) c.drawPath(L.outline([15 + i * 44, S, 37 + i * 44, S, 81 + i * 44, -8, 59 + i * 44, -8]), L.fill('#160A20', 0.2));
        c.drawPath(L.outline([15, -5, 70, -5, 15, 66]), L.fill('#FFFFFF', 0.16));
      });
      c.drawCircle(64, 52, 25, L.linePaint(44, 32, 84, 76, ['#FFFFFF', lighter(color, 0.3), darker(color, 0.5)]));
      c.drawCircle(64, 52, 20, L.linePaint(48, 36, 80, 70, [darker(color, 0.55), darker(color, 0.15)]));
      if (!open) L.glow(c, 64, 52, 13, lighter(color, 0.6), 0.75);
    }
    post(-2);
    post(112);
  });
});

for (const shut of [0, 1]) thing(`assets/room/gate-${shut}.webp`, (c) => {
  const hex = shut ? '#FF4A62' : '#43E68C', metal = '#5E5B86';
  L.glow(c, 64, 66, shut ? 80 : 56, hex, shut ? 0.6 : 0.4);
  if (shut) for (const y of [16, 44, 72, 100]) { L.glow(c, 64, y, 60, hex, 0.85, 13); line(c, [10, y, 118, y], hex, 8); line(c, [10, y, 118, y], '#FFE4E8', 3); }
  else c.drawRRect(RR(26, 26, 76, 76, 12), L.stroke(hex, 3, 0.45));
  for (const x of [0, 108]) {
    c.drawRRect(RR(x, -12, 20, S + 4, 7), L.linePaint(x, 0, x + 20, 0, [lighter(metal, 0.6), metal, darker(metal, 0.6)]));
    for (const y of [16, 44, 72, 100]) L.ball(c, x + 10, y, 5, shut ? '#FF8A98' : darker(metal, 0.35));
    L.glow(c, x + 10, -4, 17, hex, 0.9);
    L.ball(c, x + 10, -4, 6, lighter(hex, 0.3));
  }
});
thing('assets/room/exit.webp', (c) => {
  L.glow(c, 64, 64, 77, '#FFC83D', 0.8);
  c.drawCircle(66, 70, 54, L.fill('#000000', 0.35));
  c.drawCircle(64, 64, 54, L.linePaint(24, 14, 104, 116, ['#FFF6C8', '#E0A020', '#6E4306']));
  c.drawCircle(64, 64, 45, L.linePaint(30, 24, 100, 104, ['#5A3205', '#C98A18']));
  c.drawCircle(64, 64, 42, L.fill('#2A1604'));
  for (let i = 0; i < 12; i++) L.ball(c, 64 + Math.cos(i * 0.5236) * 49.5, 64 + Math.sin(i * 0.5236) * 49.5, 3, '#FFE9A0');
});
/** A swirl of light that the game turns round. */
const swirl = (file, a, b) => save(file, 128, 128, (c) => {
  c.translate(64, 64);
  L.glow(c, 0, 0, 62, a, 0.9);
  for (let arm = 0; arm < 5; arm++) {
    const pts = [], back = [];
    for (let i = 0; i <= 22; i++) { const u = i / 22, an = arm * 1.2566 + u * 3.4, r = 4 + 52 * u, w = 0.42 * (1 - u) + 0.05; pts.push(Math.cos(an) * r, Math.sin(an) * r); back.unshift(Math.cos(an + w) * r, Math.sin(an + w) * r); }
    pts.push(...back);
    c.drawPath(L.outline(pts), L.fill(arm % 2 ? b : '#FFFFFF', arm % 2 ? 0.75 : 0.5));
  }
  L.glow(c, 0, 0, 22, '#FFFFFF', 1);
});
swirl('assets/room/swirl-gold.webp', '#FFB52A', '#FFE27A');
swirl('assets/room/swirl-purple.webp', '#9A4DFF', '#D9B8FF');
save('assets/room/star.webp', 96, 96, (c) => {
  c.translate(48, 48);
  L.glow(c, 0, 0, 46, '#FFE07A', 0.8);
  at(c, 1.5, 3, () => c.drawPath(star(5, 35, 16), L.fill('#5A3205', 0.6)));
  c.drawPath(star(5, 35, 16), L.linePaint(-22, -30, 20, 30, ['#FFFFFF', '#FFE27A', '#E89A10']));
  for (let i = 0; i < 5; i++) { const a = ((i * 72 - 90) * Math.PI) / 180, b = a + 0.628; c.drawPath(L.outline([0, 0, Math.cos(a) * 35, Math.sin(a) * 35, Math.cos(b) * 16, Math.sin(b) * 16]), L.fill('#8A4A00', 0.2)); }
});
thing('assets/room/warp.webp', (c) => {
  L.glow(c, 64, 64, 77, '#9A4DFF', 0.8);
  c.drawCircle(66, 70, 52, L.fill('#000000', 0.35));
  c.drawCircle(64, 64, 52, L.linePaint(24, 14, 104, 116, ['#F2E4FF', '#8A5AD8', '#2E1460']));
  c.drawCircle(64, 64, 42, L.fill('#1A0A38'));
  for (let i = 0; i < 6; i++) { const a = i * 1.047; L.glow(c, 64 + Math.cos(a) * 47, 64 + Math.sin(a) * 47, 11, '#E0C0FF', 0.9); L.ball(c, 64 + Math.cos(a) * 47, 64 + Math.sin(a) * 47, 4.5, '#D8B4FF'); }
});
// one-way belt: it points up, the game turns it
save('assets/room/arrow.webp', S, S, (c) => {
  c.drawRRect(RR(18, 8, 92, 112, 14), L.fill('#070A1C', 0.72));
  c.drawRRect(RR(18, 8, 92, 112, 14), L.stroke('#5FD8FF', 2.5, 0.5));
  for (const [y, a] of [[84, 0.45], [58, 0.75], [32, 1]]) {
    L.glow(c, 64, y + 8, 40, '#3CC8FF', 0.4 * a, 22);
    c.drawPath(L.outline([32, y + 22, 64, y - 8, 96, y + 22, 96, y + 36, 64, y + 7, 32, y + 36]), L.linePaint(0, y - 8, 0, y + 36, ['#F0FCFF', '#5FDCFF', '#1C8FC4'], a));
  }
});
save('assets/room/crack.webp', S, S, (c) => {
  c.drawRRect(RR(4, 4, 120, 120, 9), L.fill('#C98A50', 0.16));
  const lines = [[64, 62, 44, 40, 30, 34, 8, 14], [64, 62, 88, 44, 98, 24, 118, 12], [64, 62, 84, 82, 86, 100, 104, 122], [64, 62, 46, 80, 40, 102, 22, 120], [64, 62, 100, 66, 124, 60], [64, 62, 30, 64, 6, 70], [44, 40, 52, 18, 50, 4], [84, 82, 108, 84, 122, 92]];
  for (const l of lines) line(c, l.map((v, i) => v + (i % 2 ? 2 : 1.4)), '#FFDCA8', 2.4, 0.45);
  for (const l of lines) line(c, l, '#0A0612', 4.5, 0.95);
  for (const l of lines.slice(0, 4)) line(c, l, '#FF8A3C', 1.4, 0.7);
});
save('assets/room/hole.webp', S, S, (c) => {
  const edge = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283, r = i % 2 ? 49 : 60; return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r]; }).flat();
  c.drawPath(L.outline(edge.map((v) => 64 + (v - 64) * 1.04)), L.fill('#FFFFFF', 0.12));
  c.drawPath(L.outline(edge), L.linePaint(0, 6, 0, 122, ['#000000', '#05040C', '#1C1636']));
  for (let i = 0; i < 9; i++) c.drawCircle(34 + hash(i) * 60, 44 + hash(i * 3) * 50, 1.3, L.fill('#8FA0FF', 0.5));
});
save('assets/room/start.webp', S, S, (c) => {
  L.glow(c, 64, 64, 54, '#7FE7FF', 0.28);
  c.drawCircle(64, 64, 44, L.stroke('#05040F', 7, 0.5));
  c.drawCircle(64, 64, 44, L.stroke('#8FEAFF', 3, 0.7));
  for (let i = 0; i < 4; i++) at(c, 64, 64, () => c.drawRRect(RR(-6, -40, 12, 16, 4), L.fill('#8FEAFF', 0.55)), { turn: i * 90 });
});

// ---------- the hero: a small time robot. 200 × 220, his feet at (100, 206) ----------
/** look = { core, deep, glow }; `ghost` = 0 solid … 1 a hologram of light. */
function robot(c, look, { ghost = 0, back = false } = {}) {
  const { core, deep } = look, body = mix(core, deep, 0.45), dark = '#232046';
  if (!ghost) L.glow(c, 104, 204, 58, '#000000', 0.6, 13);
  L.glow(c, 100, 110, 100, look.glow, ghost ? 0.55 : 0.42);
  // feet
  for (const s of [-1, 1]) { c.drawRRect(RR(100 + s * 27 - 19, 184, 38, 22, 11), L.linePaint(0, 184, 0, 206, [lighter(deep, 0.35), deep, darker(deep, 0.5)])); }
  for (const s of [-1, 1]) c.drawRRect(RR(100 + s * 24 - 8, 166, 16, 24, 7), L.linePaint(100 + s * 24 - 8, 0, 100 + s * 24 + 8, 0, ['#8A88B4', '#4A4878', dark]));
  // arms with round hands
  for (const s of [-1, 1]) { line(c, [100 + s * 48, 132, 100 + s * 66, 148], '#6A6898', 12); L.ball(c, 100 + s * 68, 153, 11.5, body); }
  // body
  c.drawRRect(RR(54, 112, 92, 66, 30), L.linePaint(58, 112, 130, 182, [lighter(core, 0.3), body, deep, darker(deep, 0.45)], 1, [0, 0.35, 0.72, 1]));
  // the clock in his chest: time is his power
  c.drawCircle(100, 146, 19, L.linePaint(86, 132, 114, 162, ['#FFFFFF', '#8E8CB8', '#3A3866']));
  c.drawCircle(100, 146, 15, L.fill('#0D0B26'));
  L.glow(c, 100, 146, 15, look.glow, 0.7);
  line(c, [100, 146, 100, 136], '#FFFFFF', 2.8);
  line(c, [100, 146, 107, 150], '#FFFFFF', 2.8);
  // head
  c.drawRRect(RR(36, 34, 128, 88, 40), L.linePaint(48, 34, 140, 126, [lighter(core, 0.55), core, body, deep, darker(deep, 0.35)], 1, [0, 0.22, 0.5, 0.8, 1]));
  for (const s of [-1, 1]) { c.drawRRect(RR(100 + s * 67 - 8, 62, 16, 32, 7), L.linePaint(0, 62, 0, 94, [lighter(deep, 0.4), deep, darker(deep, 0.5)])); }
  // antenna
  line(c, [100, 36, 100, 18], '#8A88B4', 6);
  L.glow(c, 100, 14, 24, look.glow, 0.95);
  L.ball(c, 100, 14, 9, lighter(look.glow, 0.35));
  if (!back) {
    // glass visor with two bright eyes
    c.drawRRect(RR(50, 52, 100, 54, 25), L.linePaint(50, 52, 120, 106, ['#3A3670', '#141130', '#07061A']));
    c.drawRRect(RR(50, 52, 100, 54, 25), L.stroke('#FFFFFF', 2, 0.3));
    for (const s of [-1, 1]) { L.glow(c, 100 + s * 21, 78, 21, look.glow, 0.9); c.drawRRect(RR(100 + s * 21 - 7.5, 66, 15, 24, 7.5), L.linePaint(0, 66, 0, 90, ['#FFFFFF', lighter(look.glow, 0.55)])); }
    line(c, [92, 95, 97, 98, 103, 98, 108, 95], lighter(look.glow, 0.5), 3);
    c.drawPath(L.outline([60, 58, 92, 55, 74, 82, 56, 84]), L.fill('#FFFFFF', 0.13));
  }
  at(c, 66, 46, () => c.drawOval(R(-17, -6, 34, 12), L.fill('#FFFFFF', 0.8)), { turn: -24 });
}
/** An echo: the same robot made of light, with scan lines through him. */
function hologram(c, hex) {
  const layer = Skia.Paint();
  layer.setAlphaf(0.74);
  c.saveLayer(layer);
  robot(c, { core: lighter(hex, 0.45), deep: darker(hex, 0.12), glow: hex }, { ghost: 1 });
  const cut = Skia.Paint();
  cut.setAlphaf(0.34);
  cut.setBlendMode(CK.BlendMode.DstOut.value ?? 8);
  for (let y = 4; y < 214; y += 8) c.drawRect(R(0, y, 200, 3), cut);
  c.restore(); // the scan lines cut only the echo, not what is behind him
  L.glow(c, 100, 206, 60, hex, 0.8, 11);
}
const lookOf = (h) => (h.rainbow ? { core: '#FFFFFF', deep: '#A06BFF', glow: '#FF8AD8' } : h);
HEROES.forEach((h, i) => save(`assets/hero/${i}.webp`, 200, 220, (c) => {
  robot(c, lookOf(h));
  if (h.rainbow) {
    // Prism: every colour runs over his shell
    const p = L.linePaint(40, 30, 160, 190, [...RAINBOW], 0.5);
    p.setBlendMode(CK.BlendMode.SrcATop.value ?? 9);
    c.drawRRect(RR(36, 34, 128, 18, 9), p);
    c.drawRRect(RR(54, 160, 92, 18, 9), p);
    c.drawRRect(RR(36, 104, 128, 18, 9), p);
    p.setBlendMode(3); // the paint is shared: back to normal
  }
}));
GHOSTS.forEach((hex, i) => save(`assets/ghost/${i}.webp`, 200, 220, (c) => hologram(c, hex)));

// ---------- behind the menus: old ruins with machines in them, and the moon ----------
LABS.forEach((lab, l) => save(`assets/ruins/${l}.webp`, 1800, 260, (c) => {
  for (let layer = 0; layer < 3; layer++) {
    const hex = mix(lab.floor, lab.top, [0.72, 0.42, 0.1][layer]), y0 = [96, 140, 196][layer], pts = [0, 260];
    for (let x = 0; x <= 1800; x += 30) pts.push(x, y0 - 44 * hash(x / 30 + layer * 90) * (layer === 2 ? 0.35 : 1) + 12 * Math.sin((x / 1800) * 6.283 * 3));
    pts.push(1800, 260);
    c.drawPath(L.outline(pts), L.linePaint(0, y0 - 40, 0, 260, [lighter(hex, 0.2), hex, darker(hex, 0.45)]));
    if (layer === 1) for (let i = 0; i < 9; i++) {
      // broken arches with a lamp in the middle
      const x = 60 + i * 200 + 50 * hash(i * 3.1), h = 92 + 34 * hash(i * 5), top = 214 - h, stone = lighter(lab.floor, 0.14);
      L.glow(c, x + 36, 214, 70, '#000000', 0.45, 10);
      for (const dx of [0, 58]) { const cut = dx && i % 3 === 1 ? 34 : 0; c.drawRRect(RR(x + dx, top + cut, 18, h - cut, 3), L.linePaint(x + dx, 0, x + dx + 18, 0, [lighter(stone, 0.35), stone, darker(stone, 0.55)])); for (let q = 1; q < 4; q++) c.drawLine(x + dx, top + cut + q * 26, x + dx + 18, top + cut + q * 26, L.stroke('#05040F', 1.5, 0.35)); }
      if (i % 3 !== 1) { c.drawRRect(RR(x - 7, top - 14, 90, 19, 5), L.linePaint(0, top - 14, 0, top + 5, [lighter(stone, 0.45), stone, darker(stone, 0.5)])); L.glow(c, x + 38, top + 16, 44, lab.glow, 0.8); L.ball(c, x + 38, top + 13, 7, lighter(lab.glow, 0.3)); }
    }
  }
  for (let i = 0; i < 26; i++) { const x = hash(i * 7) * 1800, y = 206 + hash(i * 3) * 44, r = 5 + 9 * hash(i * 9); at(c, x, y, () => c.drawPath(L.rock(i % 4), L.ballPaint(mix(lab.floor, lab.wall, 0.4))), { sx: r, sy: r * 0.7 }); }
}));
save('assets/moon.webp', 200, 200, (c) => {
  L.glow(c, 100, 100, 98, '#B9A8FF', 0.5);
  L.ball(c, 100, 100, 50, '#CFC8EE');
  inside(c, 50, 50, 100, 100, 50, () => { for (const [x, y, r] of [[84, 82, 11], [116, 104, 15], [92, 122, 8], [122, 74, 6], [74, 104, 6]]) { c.drawCircle(x + 1.5, y + 1.5, r, L.fill('#FFFFFF', 0.4)); c.drawCircle(x, y, r, L.fill('#8E86B8', 0.55)); } });
});

// ---------- the icons and the store banner ----------
function back(c, s) {
  at(c, 0, 0, () => {
    c.drawRect(R(0, 0, 512, 512), L.linePaint(0, 0, 420, 512, ['#5A3CE0', '#2A1C86', '#120C40']));
    L.glow(c, 256, 270, 290, '#8F6BFF', 0.75);
    // rings of time
    for (const [r, a] of [[226, 0.5], [184, 0.32], [270, 0.2]]) { c.drawCircle(256, 262, r, L.stroke('#C9B8FF', 5, a)); }
    for (let i = 0; i < 12; i++) at(c, 256, 262, () => c.drawRRect(RR(-4, -236, 8, i % 3 ? 18 : 32, 4), L.fill('#F0EAFF', 0.75)), { turn: i * 30 });
  }, { s: s / 512 });
}
function front(c, s, size) {
  at(c, s / 2, s / 2, () => {
    at(c, -232, -128, () => hologram(c, '#FF8AD8'), { s: 1.05 });
    at(c, 26, -128, () => hologram(c, '#FFD36B'), { s: 1.05 });
    at(c, -153, -190, () => robot(c, HEROES[0]), { s: 1.53 });
  }, { s: (s / 512) * size });
}
saveIcons(save, back, front, (c) => {
  const w = L.fill('#FFFFFF'), hole = Skia.Paint();
  hole.setAntiAlias(true);
  hole.setBlendMode(CK.BlendMode.Clear.value ?? 0);
  at(c, 116, 106, () => {
    for (const s of [-1, 1]) { c.drawRRect(RR(100 + s * 27 - 19, 182, 38, 22, 11), w); line(c, [100 + s * 48, 136, 100 + s * 66, 152], '#FFFFFF', 15); }
    c.drawRRect(RR(54, 112, 92, 66, 30), w);
    c.drawRRect(RR(36, 34, 128, 88, 40), w);
    line(c, [100, 36, 100, 14], '#FFFFFF', 7);
    c.drawCircle(100, 12, 11, w);
    c.drawRRect(RR(52, 54, 96, 50, 24), hole);
    for (const s of [-1, 1]) c.drawRRect(RR(100 + s * 21 - 8, 66, 16, 25, 8), w);
    c.drawCircle(100, 147, 13, hole);
  });
});
save('store-assets/feature-base.png', 1024, 500, (c) => {
  c.drawRect(R(0, 0, 1024, 500), L.linePaint(0, 0, 900, 500, ['#1A1048', '#33208C', '#160E44']));
  L.glow(c, 760, 250, 420, '#8F6BFF', 0.7);
  for (const [r, a] of [[196, 0.5], [156, 0.3], [250, 0.22], [310, 0.14]]) c.drawCircle(770, 250, r, L.stroke('#C9B8FF', 4, a));
  for (let i = 0; i < 12; i++) at(c, 770, 250, () => c.drawRRect(RR(-4, -208, 8, i % 3 ? 18 : 30, 4), L.fill('#F0EAFF', 0.7)), { turn: i * 30 });
  L.glow(c, 770, 438, 300, '#05031A', 0.75, 34);
  at(c, 480, 218, () => hologram(c, '#B28CFF'), { s: 0.98 });
  at(c, 858, 218, () => hologram(c, '#FFD36B'), { s: 0.98 });
  at(c, 562, 180, () => hologram(c, '#FF8AD8'), { s: 1.16 });
  at(c, 630, 118, () => robot(c, HEROES[0]), { s: 1.45 });
});
