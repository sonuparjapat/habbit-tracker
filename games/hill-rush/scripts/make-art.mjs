// Draws the still pictures with the game's own drawing code: the cars and places in the menus, the
// hills under the menus, the app icon and the store pictures. Needs no design tool.
// Run with: npm run art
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
const { drawBody, drawWheel, wheelLight } = await import('../src/components/car.ts');
const { drawScenery } = await import('../src/components/world.ts');
const { propArt } = await import('../src/components/props.ts');
const { edgeArt } = await import('../src/components/road.ts');
const { birds, farAway, sky, THEMES } = await import('../src/components/scenery.ts');
const { STAGES, STAGE_KEYS, VEHICLES, VEHICLE_KEYS, Terrain } = await import('../src/engine/hill.ts');
const { downPaint, glow, linePaint, rect, stamp, unit } = L;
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

// ---------- the cars for the menus: the body, a wheel, and the light that lies on a wheel ----------
const K = 150; // pixels per metre
for (const v of VEHICLE_KEYS) {
  const def = VEHICLES[v];
  save(`assets/cars/${v}.webp`, 3.5 * K, 2.44 * K, (c) => {
    const x = 1.75 * K, y = 1.25 * K, wy = y + (def.hh + 0.05) * K;
    for (const s of [-1, 1]) drawWheel(c, v, x + (s * def.wheelX + 0.13) * K, wy - 0.07 * K, def.wheelR * K, 0.3, true);
    drawBody(c, v, def, x, y, K, 0);
  });
  save(`assets/cars/${v}-wheel.webp`, 220, 220, (c) => drawWheel(c, v, 110, 110, 100, 0.2, false, false, false));
}
save('assets/cars/wheel-light.webp', 220, 220, (c) => { c.translate(110, 110); wheelLight(c); });

// ---------- postcards of the places ----------
const flat = (seed, stage) => { const t = new Terrain(seed, STAGES[stage]); t.extend(200); return t; };
/** A view of a place without any car. `x` is where the camera stands, `k` how many pixels a metre has. */
function place(c, stage, w, h, k, x, up, seed = 7) {
  const t = flat(seed, stage);
  drawScenery(c, stage, t.ys, { w, h, k, camX: x, camY: t.heightAt(x) + up, lowFx: false }, 3);
}
STAGE_KEYS.forEach((s, i) => save(`assets/places/${s}.webp`, 660, 264, (c) => place(c, s, 660, 264, 34, [38, 60, 58, 47, 60, 62, 64, 52][i], 0.75)));

// ---------- the title picture: the far view stands still, the road scrolls under your car ----------
save('assets/places/home.webp', 1200, 340, (c) => {
  const v = { w: 1200, h: 340, k: 80, camX: 13, camY: 1, t: 3, lowFx: false };
  sky(c, v, 'hills', STAGES.hills);
  birds(c, v, 'hills');
  farAway(c, v, 'hills');
  // a warm evening
  unit(c, 0, 0, 1200, 340, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#8A3AD855', '#FF8A4A40', '#FFC06718', '#FFC06700'], 1, [0, 0.5, 0.8, 1])));
});
// 16 pieces of road of 0.8 m: exactly 512 px wide on the phone (drawn at double size), so it repeats without a gap
save('assets/places/home-road.webp', 1024, 340, (c) => {
  const k = 80, y = 280;
  [['tree', 0, 110, 1.25], ['bush', 0, 330, 1], ['cow', 0, 520, 0.95], ['tree', 1, 760, 1.1], ['bush', 1, 930, 0.9]].forEach(([kind, n, x, s]) => stamp(c, `home${kind}${n}`, x, y + 6, k * s, propArt(kind, n, THEMES.hills)));
  c.drawRect(rect(0, y + 8, 1024, 60), linePaint(0, y, 0, 340, ['#96663A', '#6F4525']));
  for (let i = -1; i < 17; i++) stamp(c, `edge${(i + 16) % 4}`, i * 64, y, k, (p) => edgeArt(p, 'hills', (i + 16) % 4), { box: [-8, -34, 100, 110] });
});

// ---------- moonlit hills at the bottom of the menus: 560 x 70, repeats sideways ----------
const BAND = 560;
save('assets/menu-band.webp', BAND * 3, 70 * 3, (c) => {
  c.scale(3, 3);
  L.setLight(true);
  const y = (x, base, amp, n, o) => base + amp * Math.sin((x / BAND) * Math.PI * 2 * n + o);
  const hill = (base, amp, n, o, hexes) => {
    const pts = [];
    for (let x = -10; x <= BAND + 10; x += 5) pts.push(x, y(x, base, amp, n, o));
    c.drawPath(L.outline([...pts, BAND + 10, 80, -10, 80]), linePaint(0, base - amp, 0, 70, hexes));
  };
  const look = (leaf) => ({ leaf, trunk: '#1B2550', stone: '#2A3A78', snowy: false });
  const put = (kind, x, base, size, leaf, i = 0) => stamp(c, `band${kind}${i}${leaf}`, x, base, size, propArt(kind, i, look(leaf)));
  hill(26, 7, 2, 0.4, ['#3A56A8', '#22387C']);
  for (let i = 0; i < 26; i++) { const x = 12 + i * 21 + 7 * Math.sin(i * 5); put('pine', x, y(x, 26, 7, 2, 0.4) + 2, 6 + (i % 3) * 1.4, '#2C4794'); }
  hill(44, 6, 3, 2, ['#2B4590', '#182A62']);
  for (let i = 0; i < 17; i++) { const x = 16 + i * 32 + 9 * Math.sin(i * 3.3); put(i % 3 ? 'pine' : 'tree', x, y(x, 44, 6, 3, 2) + 3, 12 + (i % 4) * 2, '#22397C', (i % 2) * 2); }
  hill(62, 2.5, 4, 1, ['#22387A', '#101C46']);
});

// ---------- icon and store banner: the monster truck jumps over a hill at sunset ----------
/** Sunset, mountains and a grassy ramp, in any size. The truck is in the middle of the jump. */
function jump(c, W, H, car, x, y, k, turn, hero = true) {
  place(c, 'hills', W, H, H / 9, 47, 2.4);
  unit(c, 0, 0, W, H, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#6A1ED0A0', '#FF5A5A78', '#FFA04A40', '#FFB06700'], 1, [0, 0.4, 0.68, 0.9])));
  glow(c, W * 0.5, H * 0.42, H * 0.62, '#FFD98A', 0.85);
  if (hero) truck(c, car, x, y, k, turn);
}
function truck(c, v, x, y, k, turn, fire = true) {
  const def = VEHICLES[v];
  c.save();
  c.translate(x, y);
  c.rotate((turn * 180) / Math.PI, 0, 0);
  // turbo flames behind it
  if (fire) for (let i = 5; i >= 0; i--) glow(c, (-1.25 - i * 0.28) * k, (-0.02 + 0.03 * i) * k, (0.55 - i * 0.03) * k, i < 2 ? '#FFF3B0' : i < 4 ? '#FF9F1C' : '#FF4F2B', 0.95 - i * 0.1);
  const wy = (def.hh + 0.12) * k;
  for (const s of [-1, 1]) drawWheel(c, v, (s * def.wheelX + 0.13) * k, wy - 0.07 * k, def.wheelR * k, 0.4, true);
  drawBody(c, v, def, 0, 0, k, 0);
  for (const s of [-1, 1]) drawWheel(c, v, s * def.wheelX * k, wy, def.wheelR * k, 0.4 + s);
  c.restore();
}
const icon = (c, S) => { c.scale(S / 1024, S / 1024); jump(c, 1024, 1024, 'monster', 500, 530, 262, -0.3); };
save('assets/icon.png', 1024, 1024, (c) => icon(c, 1024));
save('assets/favicon.png', 96, 96, (c) => icon(c, 96));
save('store-assets/play-icon-512.png', 512, 512, (c) => icon(c, 512));
save('assets/android-icon-background.png', 1024, 1024, (c) => jump(c, 1024, 1024, 'monster', 0, 0, 1, 0, false));
save('assets/android-icon-foreground.png', 1024, 1024, (c) => truck(c, 'monster', 520, 520, 205, -0.3));
// The one-colour icon for themed home screens: Android only uses how see-through each dot is,
// so the bright parts of the truck become solid and the dark parts faint.
{
  const S = 1024, s = CK.MakeSurface(S, S), info = { width: S, height: S, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Unpremul, colorSpace: CK.ColorSpace.SRGB };
  s.getCanvas().clear(CK.TRANSPARENT);
  s.getCanvas().drawPicture(createPicture((c) => truck(c, 'monster', 520, 520, 205, -0.3, false), Skia.XYWHRect(0, 0, S, S)).ref);
  s.flush();
  const px = s.makeImageSnapshot().readPixels(0, 0, info);
  for (let i = 0; i < px.length; i += 4) {
    const bright = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
    px[i + 3] = Math.round(px[i + 3] * Math.min(1, 0.22 + bright * 1.25));
    px[i] = px[i + 1] = px[i + 2] = 255;
  }
  writeFileSync(path.join(root, 'assets/android-icon-monochrome.png'), CK.MakeImage(info, px, S * 4).encodeToBytes());
}
save('assets/splash-icon.png', 1024, 1024, (c) => truck(c, 'monster', 520, 540, 290, -0.2, false));
save('store-assets/feature-base.png', 1024, 500, (c) => { jump(c, 1024, 500, 'monster', 720, 250, 135, -0.24); });
process.exit(0);
