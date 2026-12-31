// Draws the still pictures with the game's own light and cells: the laboratory shelf under the menus,
// the app icon and the base of the store banner. Needs no design tool.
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
const { ball, block, downPaint, fill, glow, lighter, pillarPaint, rect, rrect, setup, shape, stroke, tube, unit } = await import('../src/components/light.ts');
const { drawCell, drawVirus } = await import('../src/components/paint.ts');
setup();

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

// ---------- the laboratory shelf under the menus: 520 x 84, repeats sideways ----------
const BAND = 520, BASE = 66;
const shadow = (c, x, r) => glow(c, x + 3, BASE, r, '#010A0D', 0.7, 5);
/** Glass is mostly its edges: a clear body, a bright left side and a thin rim. */
function shine(c, x, y0, y1, r) {
  c.drawLine(x - r * 0.62, y0, x - r * 0.62, y1, stroke('#FFFFFF', r * 0.16, 0.65));
  c.drawLine(x + r * 0.72, y0, x + r * 0.72, y1, stroke('#FFFFFF', r * 0.07, 0.35));
}
function beaker(c, x, r, h, hex, level) {
  shadow(c, x, r * 1.4);
  unit(c, x, BASE - h / 2, r, h / 2, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.24, (r / h) * 0.48), pillarPaint('#BFEDEE', 0.22)));
  const t = h * level;
  unit(c, x, BASE - t / 2 - 1, r * 0.92, t / 2, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.22, 0.18), pillarPaint(hex, 0.92)));
  c.drawOval(rect(x - r * 0.92, BASE - t - 3.4, r * 1.84, 4.8), fill(lighter(hex, 0.45)));
  for (let i = 0; i < 4; i++) c.drawCircle(x + Math.sin(i * 2.4) * r * 0.5, BASE - t * (0.2 + i * 0.18), 1 + (i % 2) * 0.7, fill('#FFFFFF', 0.55));
  c.drawOval(rect(x - r, BASE - h - 2, r * 2, 4), stroke('#E9FFFF', 1.1, 0.85));
  shine(c, x, BASE - h + 4, BASE - 5, r);
}
function flask(c, x, r, hex) {
  shadow(c, x, r * 1.4);
  const neck = BASE - r * 2.9;
  unit(c, x, BASE - r * 1.5, r * 0.28, r * 1.4, () => c.drawRect(rect(-1, -1, 2, 2), pillarPaint('#BFEDEE', 0.3)));
  ball(c, x, BASE - r, r, '#BFEDEE', r, 0.3);
  c.save();
  c.translate(x, BASE - r);
  c.scale(r * 0.9, r * 0.9);
  const pts = [-0.98, 0.06];
  for (let i = 0; i <= 16; i++) { const t = Math.PI - (i / 16) * Math.PI; pts.push(Math.cos(t), Math.sin(t)); }
  c.drawPath(shape('liquid', () => pts, true), pillarPaint(hex, 0.95));
  c.restore();
  c.drawOval(rect(x - r * 0.9, BASE - r - 2.2, r * 1.8, 4.6), fill(lighter(hex, 0.5)));
  for (const [dx, dy, q] of [[-0.2, 0.3, 1.8], [0.25, 0.5, 1.3], [0.05, 0.1, 1.1], [0.02, -0.9, 1.6], [-0.05, -1.5, 1.2]]) c.drawCircle(x + dx * r, BASE - r + dy * r, q, stroke('#FFFFFF', 0.8, 0.85));
  c.drawOval(rect(x - r * 0.36, neck - 1.5, r * 0.72, 3.2), stroke('#E9FFFF', 1.2, 0.9));
  unit(c, x - r * 0.45, BASE - r * 1.4, r * 0.18, r * 0.3, () => c.drawCircle(0, 0, 1, fill('#FFFFFF', 0.7)));
}
function plantPot(c, x) {
  shadow(c, x, 20);
  for (const [dx, dy, s] of [[-13, -34, 1], [0, -43, 1.15], [13, -33, 1], [-7, -26, 0.8], [8, -25, 0.8]]) {
    tube(c, x, BASE - 14, x + dx * 0.7, BASE + dy + 6, 1.5, 0.9, '#3E8E4C');
    c.save(); c.translate(x + dx, BASE + dy); c.rotate(dx * 3, 0, 0); c.scale(7 * s, 11 * s);
    c.drawPath(shape('leafy', () => [0, -1, 0.75, -0.2, 0.5, 0.65, 0, 1, -0.5, 0.65, -0.75, -0.2]), pillarPaint('#5CC26A'));
    c.drawLine(0, -0.8, 0, 0.9, stroke('#2C7A3E', 0.09, 0.7));
    c.restore();
  }
  block(c, x - 12, BASE - 18, 24, 18, 4, '#D9824F');
  block(c, x - 14, BASE - 21, 28, 6, 2.5, '#E89864');
}
function tubes(c, x) {
  shadow(c, x + 26, 40);
  for (const [i, hex] of ['#FF7DBB', '#FFD04A', '#6FC8FF'].entries()) {
    const px = x + 10 + i * 16;
    unit(c, px, BASE - 24, 5, 20, () => c.drawRRect(rrect(-1, -1, 2, 2, 1, 0.25), pillarPaint('#BFEDEE', 0.35)));
    unit(c, px, BASE - 17, 4.4, 12 - i * 2, () => c.drawRRect(rrect(-1, -1, 2, 2, 1, 0.35), pillarPaint(hex)));
    shine(c, px, BASE - 40, BASE - 10, 5);
    c.drawOval(rect(px - 5.4, BASE - 45, 10.8, 2.6), stroke('#E9FFFF', 1, 0.9));
  }
  block(c, x, BASE - 31, 52, 5, 2, '#C98A58');
  block(c, x, BASE - 7, 52, 7, 2, '#B87848');
}
function band(c) {
  beaker(c, 30, 15, 38, '#7BD93B', 0.55);
  drawCell(c, 66, BASE - 11, 12, 0, 'happy', 0.6);
  flask(c, 104, 19, '#2FC7D6');
  plantPot(c, 152);
  drawCell(c, 186, BASE - 9, 10, 2, 'joy', 1.4);
  tubes(c, 206);
  drawCell(c, 280, BASE - 13, 14, 1, 'happy', 2.6);
  beaker(c, 316, 12, 30, '#FF9E5E', 0.65);
  flask(c, 356, 17, '#A56BF0');
  drawCell(c, 390, BASE - 9, 10, 5, 'happy', 3.1);
  beaker(c, 424, 17, 42, '#F5BE2E', 0.45);
  plantPot(c, 466);
  drawCell(c, 498, BASE - 10, 11, 3, 'joy', 0.2);
  unit(c, 0, BASE, BAND, 18, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#8FC4C6', '#3F7F86', '#174850'], 1, [0, 0.25, 1])));
  c.drawRect(rect(0, BASE, BAND, 1.4), fill('#E6FFFF', 0.85));
}
save('assets/menu-band.webp', BAND * 3, 84 * 3, (c) => { c.scale(3, 3); band(c); });

// ---------- the icon: one happy cell in a glass dish, a bud beside it and a grumpy virus behind ----------
function backdrop(c, W, H) {
  unit(c, 0, 0, W, H, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#1FA39A', '#0C5F6B', '#063540'])));
  glow(c, W * 0.3, H * 0.22, Math.max(W, H) * 0.7, '#A9FFE2', 0.5);
  for (let i = 0; i < 14; i++) c.drawCircle(((i * 397) % 1000) / 1000 * W, ((i * 611) % 1000) / 1000 * H, (6 + (i * 7) % 20) * W / 1024, stroke('#D9FFF4', 3 * W / 1024, 0.25));
}
function family(c, x, y, k) {
  const at = (dx, dy) => [x + dx * k, y + dy * k];
  // the dish: a glass ring seen from above
  glow(c, ...at(20, 60), 470 * k, '#01161B', 0.75, 440 * k);
  ball(c, x, y, 400 * k, '#125E66');
  glow(c, ...at(-90, -110), 300 * k, '#7DF3E0', 0.35);
  c.drawCircle(x, y, 400 * k, stroke('#CFF8F6', 34 * k, 0.55));
  c.drawCircle(x, y, 414 * k, stroke('#FFFFFF', 9 * k, 0.9));
  c.drawCircle(x, y, 384 * k, stroke('#0A3C44', 7 * k, 0.7));
  drawVirus(c, ...at(205, -185), 118 * k, 0.4);
  drawCell(c, ...at(-205, 190), 112 * k, 1, 'joy', 0.8);
  drawCell(c, ...at(215, 175), 92 * k, 2, 'happy', 2);
  drawCell(c, ...at(-25, -10), 232 * k, 0, 'joy', 0.3);
}
const icon = (c, S) => { c.scale(S / 1024, S / 1024); backdrop(c, 1024, 1024); family(c, 512, 512, 1.08); };
save('assets/icon.png', 1024, 1024, (c) => icon(c, 1024));
save('assets/favicon.png', 96, 96, (c) => icon(c, 96));
save('store-assets/play-icon-512.png', 512, 512, (c) => icon(c, 512));
save('assets/android-icon-background.png', 1024, 1024, (c) => backdrop(c, 1024, 1024));
save('assets/android-icon-foreground.png', 1024, 1024, (c) => family(c, 512, 512, 0.72));
save('assets/splash-icon.png', 1024, 1024, (c) => family(c, 512, 512, 1.08));
/** One colour for phones that tint their icons: a cell with its face cut out. */
save('assets/android-icon-monochrome.png', 1024, 1024, (c) => {
  c.drawCircle(512, 512, 270, stroke('#FFFFFF', 46));
  c.drawCircle(425, 480, 38, fill('#FFFFFF'));
  c.drawCircle(599, 480, 38, fill('#FFFFFF'));
  c.drawPath(shape('mouth', () => [-1, -0.2, 0, -0.05, 1, -0.2, 0.6, 0.7, 0, 0.95, -0.6, 0.7]), (c.translate(512, 590), c.scale(100, 70), fill('#FFFFFF')));
});
save('store-assets/feature-base.png', 1024, 500, (c) => { backdrop(c, 1024, 500); family(c, 765, 255, 0.53); });
process.exit(0);
