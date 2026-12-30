// Draws the still pictures with the game's own drawing code: the runner in every outfit for the
// locker room, the stadium under the menus, the app icon and the store pictures.
// Run with: npm run art        (npm run art -- look.png draws one sheet with all places instead)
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
const { cameraFor, drawRunner, drawWorld, emit, poseOf } = await import('../src/components/world.ts');
const { levelFor, feed, newRun, step } = await import('../src/engine/run.ts');
const { OUTFITS, SKINS } = await import('../src/theme.ts');
L.setup();
L.setLight(false);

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
/** A real moment of a level: the test robot runs until `x` metres. */
function moment(level, x, look) {
  const lv = levelFor(level), r = newRun(lv, 3), at = { i: 0 };
  while (r.x < x && !r.done) {
    feed(r, lv.script, at);
    step(r);
    emit(r, r.events, look, false);
  }
  return r;
}
const scene = (c, level, x, w, h, look = { outfit: 0, trail: 0, skin: 1 }, zoom = 1) => {
  const r = moment(level, x, look), v = cameraFor(r, w, h, { lift: 0 }, 1, false, 0);
  if (zoom !== 1) { v.k *= zoom; v.camX = r.x - (0.3 * w) / v.k; }
  c.drawPicture(drawWorld(r, v, look));
};

if (process.argv[2]) {
  // the look sheet: all 24 worlds, or with a level list "57:40,80:33" those moments, big
  const list = (process.argv[3] ?? '').split(',').filter(Boolean).map((s) => s.split(':').map(Number));
  const W = 844, H = 390;
  if (list.length) save(process.argv[2], W * 2, H * Math.ceil(list.length / 2), (c) => list.forEach(([n, x, o = 0], i) => { c.save(); c.translate((i % 2) * W, Math.floor(i / 2) * H); c.clipRect(Skia.XYWHRect(0, 0, W, H), 1, true); scene(c, n, x, W, H, { outfit: o, trail: 0, skin: (i + 1) % 5 }); c.restore(); }));
  else save(process.argv[2], W * 3, H * 8, (c) => { for (let w = 0; w < 24; w++) { c.save(); c.translate(Math.floor(w / 8) * W, (w % 8) * H); c.clipRect(Skia.XYWHRect(0, 0, W, H), 1, true); scene(c, w * 25 + 7, 34 + w * 3, W, H, { outfit: w % 8, trail: w % 6, skin: w % 5 }); c.restore(); } });
  process.exit(0);
}

// ---------- the runner in every outfit and skin tone, for the cards in the locker room ----------
const mid = moment(50, 21.2, { outfit: 0, trail: 0, skin: 1 });
const running = poseOf({ ...mid, mode: 'run', y: 0, x: 0.42, landT: 9, stumble: 0, flipT: 0, done: false, over: null });
const names = [];
OUTFITS.forEach((o, i) =>
  SKINS.forEach((skin, q) => {
    names.push(`${i}-${q}`);
    save(`assets/runner/${i}-${q}.webp`, 150, 162, (c) => { L.glow(c, 76, 152, 46, '#04060F', 0.55, 7); drawRunner(c, running, 74, 150, 78, o, skin, 1, 0.1); });
  }),
);
writeFileSync(path.join(root, 'src/runnerArt.ts'), `/** Made by scripts/make-art.mjs: the runner in outfit A with skin tone B, as 'A-B'. */\nexport const RUNNER_ART: Record<string, number> = {\n${names.map((n) => `  '${n}': require('../assets/runner/${n}.webp'),`).join('\n')}\n};\n`);

// ---------- the evening stadium along the bottom of the menus ----------
const P = await import('../src/components/places.ts');
const T = await import('../src/components/things.ts');
save('assets/stadium.webp', 2200, 160, (c) => {
  const v = { w: 2200, h: 160, k: 58, camX: 12, groundY: 116, lowFx: false, shake: 0 }, p = P.palette(10), X = (x) => (x - v.camX) * v.k;
  L.setLight(false);
  P.farAway(c, v, p, 0.4);
  P.beside(c, v, p, 0.4);
  P.ground(c, v, p, [[v.camX - 1, v.camX + 40]], [], X, 0);
  const lv = { obs: [15, 21.5, 28, 34.5, 41, 47].map((x) => ({ k: 'hurdle', x, w: 0.16 })) };
  lv.obs.forEach((o, i) => T.obstacle(c, { lv, cx: lv.obs.map((q) => q.x), hit: [], on: [], tOn: [], t: 0, x: 0 }, i, X(o.x), v.groundY, v.k, p, false));
});

// ---------- the app icon, the store banner and the splash picture ----------
const hero = moment(57, 63, { outfit: 0, trail: 0, skin: 1 });
const leap = poseOf({ ...hero, mode: 'air', y: 0, vy: 3, stumble: 0, flipT: 0, done: false, over: null });
/** The runner leaping over a hurdle at sunset; `s` is the picture's size. */
function iconBack(c, s) {
  L.unit(c, 0, 0, s, s, () => c.drawRect(Skia.XYWHRect(0, 0, 1, 1), L.downPaint(['#2B2F7E', '#8A3F8E', '#FF6A4A', '#FFC46A'], 1, [0, 0.32, 0.62, 0.8])));
  L.glow(c, s * 0.72, s * 0.42, s * 0.55, '#FFE2A0', 0.85);
  c.drawCircle(s * 0.72, s * 0.42, s * 0.13, L.fill('#FFF6DA'));
  const v = { w: s, h: s, k: s / 4.2, camX: 0.6, groundY: s * 0.85, lowFx: false, shake: 0 }, p = P.palette(10);
  P.ground(c, v, p, [[-2, 9]], [], (x) => (x - v.camX) * v.k, 0);
}
function iconFront(c, s, cx = 0.5, size = 1) {
  const k = s * 0.34 * size, x = s * cx, y = s * (0.5 + 0.37 * size);
  L.glow(c, x + 0.12 * k, y, 0.7 * k, '#04060F', 0.6, 0.09 * k);
  T.obstacle(c, { lv: { obs: [{ k: 'hurdle', x: 0, w: 0.16 }] }, cx: [0], hit: [], on: [], tOn: [], t: 0, x: 0 }, 0, x + 0.3 * k, y, k * 0.62, P.palette(2), false);
  drawRunner(c, leap, x + 0.03 * k, y - 0.34 * k, k, OUTFITS[0], SKINS[1], 1, 0.1);
}
const icon = (file, s) => save(file, s, s, (c) => { iconBack(c, s); iconFront(c, s, 0.46, 0.94); });
icon('assets/icon.png', 1024);
icon('store-assets/play-icon-512.png', 512);
icon('assets/favicon.png', 48);
save('assets/android-icon-background.png', 512, 512, (c) => iconBack(c, 512));
save('assets/android-icon-foreground.png', 512, 512, (c) => iconFront(c, 512, 0.47, 0.66));
save('assets/android-icon-monochrome.png', 432, 432, (c) => {
  // Android colours this itself: only the outline counts
  const white = { ...OUTFITS[0], shirt: '#FFFFFF', stripe: '#FFFFFF', shorts: '#FFFFFF', shoes: '#FFFFFF', band: '#FFFFFF' };
  drawRunner(c, leap, 205, 300, 112, white, '#FFFFFF', 1, 0.1);
});
save('assets/splash-icon.png', 1024, 1024, (c) => iconFront(c, 1024, 0.47, 0.95));
save('store-assets/feature-base.png', 1024, 500, (c) => {
  const r = moment(57, 60.6, { outfit: 0, trail: 1, skin: 1 }), v = { w: 1024, h: 500, k: 104, camX: r.x - 6.6, groundY: 420, lowFx: false, shake: 0 };
  c.drawPicture(drawWorld(r, v, { outfit: 0, trail: 1, skin: 1 }));
  c.drawRect(Skia.XYWHRect(0, 0, 1024, 500), L.linePaint(0, 0, 640, 0, ['#0B1238F0', '#0B1238B0', '#0B123800'], 1, [0, 0.55, 1]));
});
