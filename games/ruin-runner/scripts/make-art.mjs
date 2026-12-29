// Draws the still pictures with the game's own light and drawing code: the hero cards, the jungle
// band under the menus, the app icon and the store pictures. Needs no design tool.
// Run with: node --experimental-test-module-mocks scripts/make-art.mjs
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
mock.module(pathToFileURL(req.resolve('@shopify/react-native-skia')).href, { namedExports: { Skia, PaintStyle: { Fill: 0, Stroke: 1 }, TileMode: { Clamp: 0 }, createPicture } });
const L = await import('../src/components/light.ts');
const { emit, forArt } = await import('../src/components/world.ts');
const { levelFor, newRun, step } = await import('../src/engine/run.ts');
const { HEROES, SKINS } = await import('../src/theme.ts');
const { ball, block, darker, downPaint, fill, FLAME, glow, leaves, lighter, pillarPaint, ballPaint, rect, rrect, shape, speckles, stroke, tube, unit } = L;
L.setup();
L.setLight(false);

/** Draws at the given size in pixels and saves a PNG, or a much smaller WebP. */
function save(file, w, h, draw) {
  const s = CK.MakeSurface(w, h);
  s.getCanvas().clear(CK.TRANSPARENT);
  s.getCanvas().drawPicture(createPicture(draw, Skia.XYWHRect(0, 0, w, h)).ref);
  s.flush();
  const out = path.join(root, file);
  mkdirSync(path.dirname(out), { recursive: true });
  const bytes = file.endsWith('.webp') ? s.makeImageSnapshot().encodeToBytes(CK.ImageFormat.WEBP, 88) : s.makeImageSnapshot().encodeToBytes();
  writeFileSync(out, bytes);
  s.delete();
  console.log(file, w + 'x' + h, Math.round(bytes.length / 1024) + ' KB');
}
const strip = (c, x, y, w, h, hex) => unit(c, x, y, w, h, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.12, 0.7), pillarPaint(hex)));

// ---------- hero cards: head and shoulders from the front ----------
function bust(c, H, skin) {
  // drawn in a square of 100 x 108
  const R = 21, x = 50, y = 45;
  const cap = (w, h, dy, hex) => unit(c, x, y - dy * R, w * R, h * R, () => c.drawPath(shape('cap', () => [0, -1, 0.7, -0.76, 0.98, -0.1, 1, 0.7, 0.5, 0.86, 0, 0.9, -0.5, 0.86, -1, 0.7, -0.98, -0.1, -0.7, -0.76]), ballPaint(hex)));
  if (H.hat === 'hood') unit(c, x, y + 3, R * 1.3, R * 1.5, () => c.drawPath(shape('hoodBack', () => [0.1, -1.1, 0.8, -0.8, 1.05, 0, 1, 1, 0, 1.1, -1, 1, -1.05, 0, -0.75, -0.8]), ballPaint(H.hatColor)));
  // shoulders, arms and the stripe of the shirt
  tube(c, x - 27, 84, x - 31, 112, 9, 8, H.shirt);
  tube(c, x + 27, 84, x + 31, 112, 9, 8, H.shirt);
  unit(c, x, 70, 33, 42, () => c.drawPath(shape('chestF', () => [-0.3, 0, 0.3, 0, 0.84, 0.1, 1, 0.34, 0.82, 0.8, 0.8, 1.1, -0.8, 1.1, -0.82, 0.8, -1, 0.34, -0.84, 0.1]), pillarPaint(H.shirt)));
  strip(c, x, 92, 5, 24, H.trim);
  for (const d of [-1, 1]) tube(c, x + d * 17, 72, x + d * 19, 112, 3.2, 3.2, H.pack);
  tube(c, x, y + 14, x, 73, 8, 9, darker(skin, 0.2));
  // face
  for (const d of [-1, 1]) ball(c, x + d * R * 0.96, y + 3, 4.4, skin, 5.6);
  if (H.hat !== 'antenna') unit(c, x, y - 1, R * 1.06, R * 1.06, () => c.drawPath(shape('hairF', () => [0, -1.05, 0.7, -0.85, 1, -0.2, 0.96, 0.4, 0, 0.5, -0.96, 0.4, -1, -0.2, -0.7, -0.85]), ballPaint(H.hair)));
  unit(c, x, y + 2, R * 0.94, R * 1.06, () => c.drawPath(shape('faceF', () => [0, -0.95, 0.72, -0.72, 0.98, -0.1, 0.84, 0.5, 0.42, 0.92, 0, 1.02, -0.42, 0.92, -0.84, 0.5, -0.98, -0.1, -0.72, -0.72]), ballPaint(H.hat === 'antenna' ? '#C9D4E2' : skin)));
  if (H.hat === 'antenna') {
    c.drawRRect(rrect(x - 16, y - 5, 32, 14, 7), fill('#141A2A'));
    for (const d of [-1, 1]) { glow(c, x + d * 7, y + 2, 9, '#FF4FA3', 0.8); c.drawCircle(x + d * 7, y + 2, 2.6, fill('#FFE3F2')); }
  } else {
    for (const d of [-1, 1]) {
      c.drawOval(rect(x + d * 7.6 - 4, y - 1.5, 8, 7.6), fill('#FFFFFF'));
      c.drawCircle(x + d * 7.4, y + 2.5, 2.9, fill('#3A2413'));
      c.drawCircle(x + d * 7.4 - 0.9, y + 1.4, 0.95, fill('#FFFFFF'));
      c.drawLine(x + d * 4, y - 4.6, x + d * 11.4, y - 5.4, stroke(darker(H.hair, 0.2), 2));
      glow(c, x + d * 11, y + 9, 5, '#FF6A5A', 0.28);
    }
    c.drawOval(rect(x - 2.4, y + 6.6, 4.8, 3), fill(darker(skin, 0.4), 0.55));
    // a brave smile
    unit(c, x + 0.6, y + 12.2, 6.2, 3.8, () => c.drawPath(shape('smile', () => [-1, -0.2, 0, 0.12, 1, -0.3, 0.6, 0.62, 0, 0.9, -0.6, 0.6]), fill('#6B1F22')));
    unit(c, x + 0.6, y + 12, 5, 1.5, () => c.drawPath(shape('teeth', () => [-1, -0.4, 0, 0.3, 1, -0.55, 0.7, 0.6, 0, 1, -0.7, 0.6]), fill('#FFFFFF')));
  }
  // fringe and hat
  if (!['hood', 'cap', 'goggles', 'horns', 'antenna'].includes(H.hat)) unit(c, x, y - 11, R * 0.98, R * 0.52, () => c.drawPath(shape('fringe', () => [-0.95, 0.7, -0.98, -0.2, -0.6, -0.9, 0, -1.05, 0.65, -0.9, 1, -0.1, 0.94, 0.75, 0.6, 0.2, 0.3, 0.6, 0, 0.1, -0.35, 0.65, -0.62, 0.2]), ballPaint(H.hair)));
  const k = H.hat;
  if (k === 'band') {
    strip(c, x, y - 9, R * 1.03, 3.8, H.hatColor);
    tube(c, x + 20, y - 7, x + 31, y + 6, 3, 1.6, H.hatColor);
    tube(c, x + 20, y - 7, x + 26, y + 12, 2.8, 1.4, darker(H.hatColor, 0.2));
  } else if (k === 'explorer') {
    cap(0.98, 0.72, 0.95, lighter(H.hatColor, 0.12));
    unit(c, x, y - 10, R * 1.7, 6.4, () => c.drawCircle(0, 0, 1, ballPaint(H.hatColor)));
    strip(c, x, y - 15.5, R * 0.97, 2.6, '#4A2C17');
  } else if (k === 'cap') {
    cap(1.08, 0.72, 0.82, H.hatColor);
    unit(c, x, y - 7.5, R * 0.92, 4.4, () => c.drawCircle(0, 0, 1, ballPaint(darker(H.hatColor, 0.15))));
    ball(c, x, y - 18, 4.4, H.trim);
  } else if (k === 'hood') {
    unit(c, x, y, R * 1.28, R * 1.4, () => c.drawPath(shape('hoodF', () => [0, -1.15, 0.8, -0.85, 1.08, 0, 0.98, 0.95, 0.78, 0.5, 0.74, -0.1, 0.42, -0.55, 0, -0.68, -0.42, -0.55, -0.74, -0.1, -0.78, 0.5, -0.98, 0.95, -1.08, 0, -0.8, -0.85]), ballPaint(H.hatColor)));
  } else if (k === 'bun') {
    ball(c, x, y - 27, 9.5, H.hair);
    tube(c, x - 8, y - 20, x + 8, y - 20, 2.8, 2.8, H.hatColor);
  } else if (k === 'goggles') {
    cap(1.1, 0.78, 0.76, H.hatColor);
    strip(c, x, y - 12, R * 1.08, 3, '#4A2C17');
    for (const d of [-1, 1]) { ball(c, x + d * 8.5, y - 12.5, 7.4, '#E9C25C'); ball(c, x + d * 8.5, y - 12.5, 5.2, '#4FB8D8'); c.drawCircle(x + d * 8.5 - 1.8, y - 14.4, 1.3, fill('#FFFFFF', 0.9)); }
  } else if (k === 'horns') {
    for (const d of [-1, 1]) { tube(c, x + d * 18, y - 13, x + d * 30, y - 16, 5, 3.8, '#F0E2BE'); tube(c, x + d * 30, y - 16, x + d * 33, y - 31, 3.8, 0.8, '#F0E2BE'); }
    cap(1.08, 0.76, 0.78, H.hatColor);
    strip(c, x, y - 8.5, R * 1.08, 3, darker(H.hatColor, 0.25));
    tube(c, x, y - 9, x, y + 1, 2.2, 1.8, darker(H.hatColor, 0.1));
  } else if (k === 'mask') {
    for (let q = -2; q <= 2; q++) tube(c, x + q * 6, y - 12, x + q * 12.5, y - 38 + Math.abs(q) * 5, 4, 1, q % 2 ? '#FFD23F' : H.hatColor);
    strip(c, x, y - 11, R * 1.03, 3.6, '#FFD23F');
    ball(c, x, y - 11, 3, '#1FA3A0');
  } else if (k === 'crown') {
    unit(c, x, y - 23, R * 0.95, 12, () => c.drawPath(shape('crownF', () => [-1, 0.9, -1.1, -0.6, -0.55, 0.1, 0, -1, 0.55, 0.1, 1.1, -0.6, 1, 0.9], true), pillarPaint(H.hatColor)));
    for (const d of [-1, 0, 1]) ball(c, x + d * 12, y - 16.5, 2.5, d ? '#33B6E8' : '#E5383B');
  } else {
    c.drawLine(x, y - 18, x, y - 32, stroke('#5E6E82', 2.6));
    glow(c, x, y - 34, 13, '#FF4FA3', 0.7);
    ball(c, x, y - 34, 4.6, '#FF4FA3');
  }
}
// one picture with all heroes (columns) in all skin tones (rows)
const CELL = 132;
save('assets/hero-cards.webp', HEROES.length * CELL, SKINS.length * CELL, (c) => {
  SKINS.forEach((skin, row) =>
    HEROES.forEach((H, i) => {
      c.save();
      c.clipRect(rect(i * CELL + 1, row * CELL + 1, CELL - 2, CELL - 2), 1, true);
      c.translate(i * CELL, row * CELL);
      c.scale(CELL / 100, CELL / 100);
      bust(c, H, skin);
      c.restore();
    }),
  );
});

// ---------- the jungle band at the bottom of the menus: 520 x 84, repeats sideways ----------
const BAND = 520;
function band(c) {
  const base = 64;
  const temple = (x, s) => {
    glow(c, x + 45 * s, base, 74 * s, '#04140F', 0.6, 9);
    for (let q = 0; q < 4; q++) {
      const l = x + q * 9 * s, w = (90 - q * 18) * s, t = base - (q + 1) * 12 * s, h = 12 * s;
      unit(c, l, t, w * 0.72, h, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#5E9A84', '#2B6354'])));
      unit(c, l + w * 0.72, t, w * 0.28, h, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#2C5F54', '#153B36'])));
      c.drawRect(rect(l, t, w, 1.3), fill('#B7E0C4', 0.65));
      for (let j = 1; j < 7 - q; j++) c.drawRect(rect(l + (j * w) / (7 - q), t + 1.5, 0.8, h - 1.5), fill('#061A18', 0.35));
    }
    glow(c, x + 45 * s, base - 9 * s, 34 * s, '#FFA63A', 0.6);
    unit(c, x + 38 * s, base - 18 * s, 14 * s, 18 * s, () => c.drawRRect(rrect(0, 0, 1, 1, 0.35, 0.25), downPaint(['#FFF0B0', '#FF9A2E'])));
    for (const e of [6, 74]) unit(c, x + e * s + 5, base - 13 * s, 10 * s, 6 * s, () => c.drawPath(leaves(e), ballPaint('#3C9A5C')));
  };
  const palm = (x, h) => {
    glow(c, x + 4, base, 20, '#04140F', 0.6, 5);
    tube(c, x, base, x + 3, base - h, 3.4, 2.2, '#8A6238');
    for (let q = 0; q < 7; q++) {
      const a = -Math.PI * (0.02 + q * 0.16), len = 17;
      const mx = x + 3 + Math.cos(a) * len * 0.6, my = base - h + Math.sin(a) * len * 0.5 - 2;
      tube(c, x + 3, base - h, mx, my, 1.6, 2.6, q % 2 ? '#2F9455' : '#3FAE66');
      tube(c, mx, my, x + 3 + Math.cos(a) * len * 1.15, my + 8, 2.6, 0.6, q % 2 ? '#2F9455' : '#3FAE66');
    }
  };
  const pillar = (x, h) => {
    glow(c, x + 4, base, 18, '#04140F', 0.6, 4);
    tube(c, x, base - 3, x, base - h, 6, 5.6, '#8FB09C');
    block(c, x - 9, base - 5, 18, 6, 1.5, '#7C9C8A');
    block(c, x - 9, base - h - 5, 18, 6, 1.5, '#9DBDAA');
    unit(c, x - 3, base - h - 5, 7, 4, () => c.drawPath(leaves(x), ballPaint('#3C9A5C')));
  };
  const torch = (x) => {
    tube(c, x, base, x, base - 20, 1.6, 2.4, '#7A5230');
    glow(c, x, base - 25, 20, '#FF9A2A', 0.6);
    unit(c, x, base - 33, 9, 13, () => c.drawPath(FLAME(), downPaint(['#FF5A1A', '#FF9A2A', '#FFF3B0'])));
  };
  temple(26, 1.15);
  temple(296, 0.85);
  pillar(172, 34); palm(224, 40); torch(262); pillar(408, 27); palm(452, 46); torch(148); pillar(494, 38);
  for (let i = 0; i < 26; i++) unit(c, 10 + i * 20, base - 1, 9 + (i % 3) * 3, 6 + (i % 4) * 1.6, () => { c.drawPath(leaves(i), ballPaint(i % 2 ? '#2A7F4C' : '#37935A')); });
  // the stone path in front, lit from above
  unit(c, 0, base, BAND, 20, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#D9C28E', '#9C8354'])));
  for (let i = 0; i < 10; i++) {
    const x = i * 52;
    unit(c, x + 1, base + 3, 50, 10, () => c.drawRRect(rrect(0, 0, 1, 1, 0.05, 0.2), downPaint(i % 2 ? ['#E8D5A6', '#B79E6C'] : ['#DEC996', '#AD945F'])));
    c.drawRect(rect(x + 14 + (i * 7) % 20, base + 6, 5, 1.2), fill('#7A6238', 0.5));
  }
  c.drawRect(rect(0, base + 14.5, BAND, 1), fill('#5E4A28', 0.6));
}
save('assets/menu-band.webp', BAND * 3, 84 * 3, (c) => { c.scale(3, 3); band(c); });

// ---------- the icon: the hero runs from the stone giant at sunrise ----------
const look = { hero: 0, trail: 0, skin: 1 };
const run = newRun(levelFor(10), 3);
for (let i = 0; i < 40; i++) step(run);
Object.assign(run, { x: 0, lane: 0, y: 0, air: false, invuln: 0, shield: false, magnet: 0 });
run.z = (Math.PI * 0.5 + Math.PI * 2 * 30) / 1.9; // in the middle of a big step
run.lv = { ...run.lv, n: 1, obs: [], picks: [] }; // the mossy grey giant
emit(run, [], look, true, 0.66);
/** Draws the hero or the giant with the feet at (x, y), `size` pixels for one metre. */
function actor(c, who, x, y, size) {
  const v = { w: 1000, h: 1000, lowFx: false, shake: 0 };
  const at = forArt.aim(run, v);
  // find where the game itself would draw it, then move that place to where we want it
  const f = Math.min(v.w * 0.78, v.h * 0.46) , d = who === 'hero' ? 4.7 : 26 + 4.7;
  const wide = Math.min(v.h * 0.82, v.w * 0.5), k = (v.h > v.w ? f : wide) / d, up = 3.5, hor = v.h * 0.22;
  const s = size / k;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.translate(-500, -(hor + up * k));
  if (who === 'hero') forArt.heroArt(c, run, at, look);
  else forArt.giant(c, run);
  c.restore();
}
function scene(c, W, H, gx, giantSize = 0.062) {
  const hor = H * 0.58;
  unit(c, 0, 0, W, hor + 2, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#0B4F63', '#2F8F8C', '#F7A84A', '#FFE3A0'], 1, [0, 0.35, 0.8, 1])));
  glow(c, gx, hor * 0.72, H * 0.62, '#FFE9A0', 0.95);
  for (let i = 0; i < Math.ceil(W / 300) + 1; i++) {
    const x = i * 330 - 40, ht = H * (0.2 + 0.07 * (i % 3)), wd = 270;
    unit(c, x, hor - ht, wd, ht + 2, () => {
      c.drawPath(shape('pa', () => [-1, 1, -0.66, 0.6, -0.5, 0.52, -0.24, 0.16, 0, 0, 0.09, 0.3, -0.03, 0.56, 0.18, 1], true), downPaint(['#7FB79A', '#E9C98A']));
      c.drawPath(shape('pb', () => [0, 0, 0.2, 0.2, 0.34, 0.24, 0.62, 0.62, 0.76, 0.68, 1, 1, 0.17, 1, -0.03, 0.56, 0.09, 0.3], true), downPaint(['#1F5C58', '#C99F6A']));
    });
  }
  unit(c, 0, hor, W, H - hor, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#7FB35A', '#1F7A46', '#0D4A30'])));
  actor(c, 'giant', gx, hor + H * 0.03, H * giantSize);
  const road = (l, r, l1, r1) => { const pb = Skia.PathBuilder.Make(); pb.moveTo(gx + l * H, 0); pb.lineTo(gx + r * H, 0); pb.lineTo(gx + r1 * H, 1); pb.lineTo(gx + l1 * H, 1); pb.close(); return pb.build(); };
  const top = hor + H * 0.05;
  unit(c, 0, top, 1, H - top, () => {
    c.drawPath(road(-0.16, 0.16, -0.62, 0.62), downPaint(['#8A9A58', '#4E6234']));
    c.drawPath(road(-0.145, 0.145, -0.56, 0.56), downPaint(['#D8C08A', '#A3875A']));
    c.drawPath(road(-0.05, -0.045, -0.2, -0.185), fill('#5E4A2C', 0.55));
    c.drawPath(road(0.045, 0.05, 0.185, 0.2), fill('#5E4A2C', 0.55));
    for (const q of [0.12, 0.3, 0.6]) c.drawRect(rect(gx - (0.145 + 0.415 * q) * H, q, (0.29 + 0.83 * q) * H, 0.012 + q * 0.01), fill('#5E4A2C', 0.5));
  });
  for (const [x, y, s] of [[-0.42, 0.7, 0.13], [0.43, 0.68, 0.12], [-0.5, 0.82, 0.18], [0.52, 0.8, 0.18]]) {
    const px = gx + x * H, py = y * H, r = s * H;
    glow(c, px, py + r * 0.7, r * 1.3, '#04140F', 0.5, r * 0.3);
    unit(c, px, py, r, r * 0.85, () => c.drawPath(leaves(x > 0 ? 1 : 2), ballPaint('#2F9A52')));
    unit(c, px, py, r, r * 0.85, () => c.drawPath(speckles(), fill('#9BE08A', 0.35)));
  }
}
const icon = (c, S) => { c.scale(S / 1024, S / 1024); scene(c, 1024, 1024, 512); actor(c, 'hero', 512, 975, 310); };
save('assets/icon.png', 1024, 1024, (c) => icon(c, 1024));
save('assets/favicon.png', 96, 96, (c) => icon(c, 96));
save('store-assets/play-icon-512.png', 512, 512, (c) => icon(c, 512));
save('assets/android-icon-background.png', 1024, 1024, (c) => { c.translate(-230, -90); scene(c, 1484, 1130, 742, 0.05); });
save('assets/android-icon-foreground.png', 1024, 1024, (c) => actor(c, 'hero', 512, 860, 310));
save('assets/splash-icon.png', 1024, 1024, (c) => actor(c, 'hero', 512, 960, 480));
save('store-assets/feature-base.png', 1024, 500, (c) => { scene(c, 1024, 500, 740); actor(c, 'hero', 740, 486, 175); });
process.exit(0);
