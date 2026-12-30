// Draws the still pictures with the game's own drawing code: the hero in every glow, the monsters
// and the night land for the menus, the app icon and the store pictures.
// Run with: npm run art        (npm run art -- look.png draws one sheet with all worlds instead)
import { mock } from 'node:test';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const req = createRequire(path.join(root, 'package.json'));
const CK = await req('canvaskit-wasm/bin/full/canvaskit.js')({ locateFile: (f) => path.join(root, 'node_modules/canvaskit-wasm/bin/full', f) });
const { JsiSkApi } = req(path.join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'));
const Skia = JsiSkApi(CK);
const createPicture = (fn, r) => {
  const p = Skia.PictureRecorder();
  fn(p.beginRecording(r));
  return p.finishRecordingAsPicture();
};
mock.module(pathToFileURL(req.resolve('@shopify/react-native-skia')).href, { namedExports: { Skia, PaintStyle: { Fill: 0, Stroke: 1 }, TileMode: { Clamp: 0 }, ClipOp: { Difference: 0, Intersect: 1 }, createPicture } });
const L = await import('../src/components/light.ts');
const { drawWorld } = await import('../src/components/world.ts');
const { drawHero, drawMonster } = await import('../src/components/monsters.ts');
const { drawGround } = await import('../src/components/ground.ts');
const { noMeta, setView, ENEMY_BASE } = await import('../src/engine/glow.ts');
const { WORLDS } = await import('../src/theme.ts');
const { playBot } = await import('../tests/bot.mjs');
L.setup();
L.setLight(true);

/** Draws at the given size in pixels and saves a PNG, or a much smaller WebP. */
function save(file, w, h, draw) {
  const s = CK.MakeSurface(w, h);
  s.getCanvas().clear(CK.TRANSPARENT);
  s.getCanvas().drawPicture(createPicture(draw, Skia.XYWHRect(0, 0, w, h)).ref);
  s.flush();
  const out = path.isAbsolute(file) ? file : path.join(root, file);
  mkdirSync(path.dirname(out), { recursive: true });
  const bytes = file.endsWith('.webp') ? s.makeImageSnapshot().encodeToBytes(CK.ImageFormat.WEBP, 88) : s.makeImageSnapshot().encodeToBytes();
  writeFileSync(out, bytes);
  s.delete();
  console.log(path.basename(file), w + 'x' + h, Math.round(bytes.length / 1024) + ' KB');
}
/** Plays night n with the test bot and draws the screen `at` seconds into it ("boss": just after the boss came). */
function scene(c, n, at, w, h, glow, zoom = 1) {
  const scale = (h / 560) * zoom, stop = {};
  let boss = 0;
  try {
    playBot({ mode: 'night', night: n, seed: 11 + n, meta: { ...noMeta(), health: 5, damage: 3 } }, {
      skill: 0.9,
      onFrame: (r) => {
        setView(r, w / scale / 2, h / scale / 2);
        if (r.bossSpawned && !boss) boss = r.t;
        if (at === 'boss' ? boss && r.t > boss + 5 : r.t >= at) {
          c.drawPicture(drawWorld(r, { w, h, scale, lowFx: false, glow }));
          throw stop;
        }
      },
    });
  } catch (e) {
    if (e !== stop) throw e;
  }
}
const monster = (kind, more = {}) => ({ id: 1, kind, x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1, r: ENEMY_BASE[kind].r, speed: 0, dmg: 0, hurt: 0, timer: 0, state: kind === 'runner' ? 1 : 0, orbHit: 0, boss: 0, ...more });
const inBox = (c, x, y, w, h, draw) => { c.save(); c.translate(x, y); c.clipRect(Skia.XYWHRect(0, 0, w, h), 1, true); draw(); c.restore(); };

if (process.argv[2]) {
  // the look sheet: all 8 worlds, or with "cast" every monster, big, or with a list "5:60,12:boss" those nights
  const how = process.argv[3] ?? '', W = 390, H = 780;
  if (how === 'cast') {
    const all = [...['drifter', 'dasher', 'tank', 'splitter', 'mini', 'shooter', 'imp', 'runner'].map((k) => monster(k)), ...[0, 1, 2, 3].map((boss) => monster('boss', { boss, state: 0.1 })), monster('drifter', { hurt: 1 }), monster('tank', { hp: 0.4 })];
    save(process.argv[2], 1500, 1000, (c) => {
      drawGround(c, 0, 1500, 1000, 1.6, 0, 0, (x) => x * 1.6 + 750, (y) => y * 1.6 + 500, true);
      all.forEach((e, i) => drawMonster(c, e, 150 + (i % 5) * 300, 180 + Math.floor(i / 5) * 330, 75 / e.r, false, 0.6, i === 12 && false, '#4FE3FF', 1, 0.2));
      drawHero(c, 1350, 840, 70, '#4FE3FF', 0.4, 1);
    });
  } else {
    const list = how ? how.split(',').map((s) => s.split(':')) : WORLDS.map((_, i) => [i * 12 + 7 + (i % 3), 50 + i * 7]);
    const cols = 4;
    save(process.argv[2], W * cols, H * Math.ceil(list.length / cols), (c) => list.forEach(([n, t], i) => inBox(c, (i % cols) * W, Math.floor(i / cols) * H, W, H, () => scene(c, Number(n), t === 'boss' ? t : Number(t), W, H, WORLDS[i % 8].glow))));
  }
  process.exit(0);
}

const { LAND, decor, spot } = await import('../src/components/ground.ts');
/** One monster standing with its feet at (x, y), looking towards the hero. */
const guest = (c, e, x, y, r, look, light) => drawMonster(c, { ...e, r }, x, y - r * 0.9, 1, false, look, false, light, 0.8, 0.1);

// ---------- the hero in every glow, and one of the orbs that circle him ----------
WORLDS.forEach((w, i) => save(`assets/hero/${i}.webp`, 420, 420, (c) => {
  L.glow(c, 210, 210, 205, w.glow, 0.5);
  drawHero(c, 210, 222, 62, w.glow, 0, 0.35);
}));
save('assets/orb.webp', 96, 96, (c) => {
  L.glow(c, 48, 48, 46, '#4FE3FF', 0.7);
  L.ball(c, 48, 48, 21, '#4FD8FF');
  L.glow(c, 51, 55, 14, '#FFFFFF', 0.7);
  L.unit(c, 42, 39, 7, 4, () => c.drawCircle(0, 0, 1, L.fill('#FFFFFF', 0.85)));
});

// ---------- the four bosses, for their bar and their warning ----------
for (const boss of [0, 1, 2, 3]) save(`assets/boss/${boss}.webp`, 200, 200, (c) => { c.clipRect(Skia.XYWHRect(0, 0, 200, 200), 1, true); c.save(); c.translate(100, 112); drawMonster(c, monster('boss', { boss, state: 0.1, r: 58 }), 0, 0, 1, true, 1.2, false, '#4FE3FF', 0, 0.1); c.restore(); });

// ---------- a floating island for every world: the hero stands on it on the home screen ----------
/** Island top at y = 0, `w` wide on each side. */
function island(c, world, w) {
  const { base, stone, vein } = LAND[world], top = L.lighter(base, 0.3);
  L.glow(c, 0, 30, w * 1.12, WORLDS[world].glow, 0.3, 120);
  const under = [-w, 0];
  for (let i = 1; i < 18; i++) { const u = i / 18, x = -w + 2 * w * u; under.push(x, 24 + Math.sin(Math.PI * u) ** 1.4 * 120 * (i % 2 ? 0.72 + 0.2 * spot(i) : 1)); }
  under.push(w, 0);
  c.drawPath(L.outline(under), L.linePaint(-w * 0.6, 0, w * 0.4, 140, [L.lighter(stone, 0.2), stone, L.darker(base, 0.62)]));
  // facets of the rock underneath: slanted faces, some in the light and some in the dark
  for (let i = 1; i < 16; i++) { const at = (j) => [under[j * 2], under[j * 2 + 1]], [ax, ay] = at(i), [bx, by] = at(i + 1), tx = -w + (2 * w * (i + 0.9 * spot(i * 2.3))) / 18; c.drawPath(L.outline([tx, 14, bx, by, ax, ay]), L.fill(i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#05030F' : L.lighter(stone, 0.4), i % 3 === 1 ? 0.24 : 0.1)); }
  for (const x of [-0.5, 0.1, 0.46]) c.drawLine(x * w, 16, x * w * 0.9 + 6, 62, L.stroke(vein, 2.4, 0.5));
  L.unit(c, 0, 4, w, 27, () => c.drawCircle(0, 0, 1, L.fill(L.darker(base, 0.5))));
  L.unit(c, 0, 0, w, 26, () => c.drawCircle(0, 0, 1, L.linePaint(-0.5, -1, 0.5, 1, [L.lighter(top, 0.25), top, base])));
  L.glow(c, 0, 2, w * 0.7, WORLDS[world].glow, 0.42, 20);
  for (let i = 0; i < 24; i++) { const a = spot(i * 3.1) * 6.28, r = Math.sqrt(spot(i * 7.7)) * 0.9; L.unit(c, Math.cos(a) * r * w, Math.sin(a) * r * 24, 2.4, 1.4, () => c.drawCircle(0, 0, 1, L.fill(L.lighter(stone, 0.4), 0.7))); }
}
const GUESTS = [['drifter', 'imp'], ['dasher', 'mini'], ['shooter', 'drifter'], ['splitter', 'mini'], ['imp', 'dasher'], ['tank', 'drifter'], ['shooter', 'splitter'], ['dasher', 'tank']];
WORLDS.forEach((w, i) => save(`assets/island/${i}.webp`, 760, 380, (c) => {
  c.save(); c.translate(380, 222);
  island(c, i, 330);
  for (const [n, x, y, s] of [[1, -268, -6, 1.5], [0, 274, 0, 1.2], [1, 90, -14, 0.9]]) { c.save(); c.translate(x, y - 6); c.scale(s, s); decor(c, i, n); c.restore(); }
  guest(c, monster(GUESTS[i][0]), -186, 15, 36, 0, w.glow);
  guest(c, monster(GUESTS[i][1]), 182, 17, 31, Math.PI, w.glow);
  c.restore();
}));

// ---------- the land at the bottom of the menus, the planet and the moon ----------
save('assets/land.webp', 2400, 200, (c) => {
  for (const [y, hex, amp, seed] of [[70, '#2A2463', 26, 1], [104, '#1D194A', 22, 5], [140, '#120F33', 16, 9]]) {
    const hill = (x) => y + amp * Math.sin((x / 2400) * Math.PI * 2 * (4 + seed) + seed) + amp * 0.5 * Math.sin((x / 2400) * Math.PI * 2 * 17 + seed * 2);
    const pts = [0, 200];
    for (let x = 0; x <= 2400; x += 20) pts.push(x, hill(x));
    pts.push(2400, 200);
    c.drawPath(L.outline(pts), L.linePaint(0, y - amp, 0, 200, [L.lighter(hex, 0.22), hex, L.darker(hex, 0.4)]));
    for (let i = 0; i < 9; i++) { const x = 60 + ((i + 0.6 * spot(i + seed)) / 9) * 2280; c.save(); c.translate(x, hill(x) + 6); c.scale(0.9, 0.9); decor(c, 0, (i + seed) % 3 ? 1 : 0); c.restore(); }
  }
});
save('assets/planet.webp', 300, 220, (c) => {
  L.glow(c, 150, 110, 105, '#8A6CFF', 0.3);
  const ring = (back) => { c.save(); c.translate(150, 110); c.rotate(-16, 0, 0); c.clipRect(Skia.XYWHRect(-150, back ? -60 : 0, 300, 60), 1, true); for (const [r, w, hex, a] of [[128, 9, '#E6D8FF', 0.85], [113, 7, '#A892E8', 0.7], [139, 3, '#C8B8FF', 0.6]]) c.drawOval(Skia.XYWHRect(-r, -r * 0.24, r * 2, r * 0.48), L.stroke(hex, w, a)); c.restore(); };
  ring(true);
  L.ball(c, 150, 110, 72, '#6B4BE0');
  c.save(); c.translate(150, 110); c.rotate(-16, 0, 0);
  for (const [y, h, hex] of [[-36, 9, '#A48CFF'], [-10, 14, '#4E34B8'], [20, 8, '#9A80F4']]) { const w = Math.sqrt(72 * 72 - y * y) * 0.96; c.drawOval(Skia.XYWHRect(-w, y - h / 2, w * 2, h), L.fill(hex, 0.3)); }
  c.restore();
  ring(false);
});
save('assets/moon.webp', 90, 90, (c) => {
  L.ball(c, 45, 45, 36, '#2DBFAE');
  for (const [x, y, r] of [[34, 36, 7], [54, 52, 9], [40, 60, 5], [56, 30, 4]]) { c.drawCircle(x + 1, y + 1, r, L.fill('#9FF5E8', 0.4)); c.drawCircle(x, y, r, L.fill('#125A54', 0.5)); }
});

// ---------- the app icon, the splash picture and the store banner ----------
function iconBack(c, s) {
  c.save(); c.scale(s / 512, s / 512);
  drawGround(c, 0, 512, 512, 1.5, 30, 60, (x) => x * 1.5 + 210, (y) => y * 1.5 + 160, true);
  c.drawRect(Skia.XYWHRect(0, 0, 512, 512), L.linePaint(0, 0, 0, 512, ['#1B1048A0', '#3A1C7A60', '#120A34C0']));
  L.glow(c, 256, 262, 300, '#4FE3FF', 0.75);
  c.restore();
}
/** The hero in front, monsters closing in from the corners. */
function iconFront(c, s, size = 1) {
  c.save(); c.translate(s / 2, s / 2); c.scale((s / 512) * size, (s / 512) * size);
  drawMonster(c, monster('dasher', { r: 62 }), -160, -134, 1, false, 0.8, false, '#4FE3FF', 1, 0.1);
  drawMonster(c, monster('drifter', { r: 62 }), 168, -128, 1, false, 2.4, false, '#4FE3FF', 1, 0.1);
  drawMonster(c, monster('imp', { r: 54 }), -170, 160, 1, false, -0.7, false, '#4FE3FF', 1, 0.1);
  drawMonster(c, monster('shooter', { r: 58 }), 172, 158, 1, false, -2.4, false, '#4FE3FF', 1, 0.1);
  drawHero(c, 8, 26, 104, '#4FE3FF', 1.25, 0.35);
  c.restore();
}
const icon = (file, s) => save(file, s, s, (c) => { iconBack(c, s); iconFront(c, s); });
icon('assets/icon.png', 1024);
icon('store-assets/play-icon-512.png', 512);
icon('assets/favicon.png', 48);
save('assets/android-icon-background.png', 512, 512, (c) => iconBack(c, 512));
save('assets/android-icon-foreground.png', 512, 512, (c) => iconFront(c, 512, 0.62));
save('assets/android-icon-monochrome.png', 432, 432, (c) => {
  // Android colours this itself: only the outline counts
  const { x, y, r } = { x: 216, y: 236, r: 74 };
  c.drawPath(L.shape('monoflame', () => [-0.98, 0.1, -0.86, -0.6, -0.5, -1.3, 0.1, -2.1, 0.12, -1.4, 0.7, -0.9, 0.98, 0.1, 0.7, 0.72, 0, 1, -0.7, 0.72].map((n, i) => (i % 2 ? y : x) + n * r)), L.fill('#FFFFFF'));
  c.save(); c.translate(x, y);
  const hole = Skia.Paint(); hole.setAntiAlias(true); hole.setBlendMode(CK.BlendMode.Clear.value ?? 0);
  for (const s of [-1, 1]) c.drawOval(Skia.XYWHRect(s * 26 - 10, -22, 20, 38), hole);
  c.restore();
  for (const a of [0.2, 2.3, 4.4]) c.drawCircle(216 + Math.cos(a) * 128, 226 + Math.sin(a) * 118, 17, L.fill('#FFFFFF'));
});
save('assets/splash-icon.png', 1024, 1024, (c) => iconFront(c, 1024, 0.92));
save('store-assets/feature-base.png', 1024, 500, (c) => {
  drawGround(c, 0, 1024, 500, 1.7, 40, 20, (x) => x * 1.7 + 640, (y) => y * 1.7 + 250, false);
  L.glow(c, 730, 260, 420, '#4FE3FF', 0.6);
  for (const [e, x, y, r, look] of [[monster('boss', { boss: 0 }), 905, 128, 70, 2.4], [monster('dasher'), 560, 118, 40, 0.8], [monster('drifter'), 940, 330, 42, -2.8], [monster('imp'), 870, 440, 36, -2.2], [monster('tank'), 590, 420, 44, -0.8], [monster('shooter'), 720, 74, 34, 1.6], [monster('splitter'), 480, 270, 36, 0]]) drawMonster(c, { ...e, r }, x, y, 1, false, look, false, '#4FE3FF', 0.9, 0.1);
  drawHero(c, 735, 270, 66, '#4FE3FF', 2.8, 0.35);
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.6; L.glow(c, 735 + Math.cos(a) * 128, 270 + Math.sin(a) * 128, 34, '#4FE3FF', 0.7); L.ball(c, 735 + Math.cos(a) * 128, 270 + Math.sin(a) * 128, 15, '#4FD8FF'); }
  c.drawRect(Skia.XYWHRect(0, 0, 1024, 500), L.linePaint(0, 0, 620, 0, ['#0B0A24F5', '#0B0A24C0', '#0B0A2400'], 1, [0, 0.5, 1]));
});
