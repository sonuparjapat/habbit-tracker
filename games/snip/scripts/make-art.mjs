// Draws the still pictures with the game's own light and paper: the craft table under the menus, the
// app icon and the base of the store banner. Needs no design tool.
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
mock.module(pathToFileURL(req.resolve('@shopify/react-native-skia')).href, { namedExports: { Skia, PaintStyle: { Fill: 0, Stroke: 1 }, TileMode: { Clamp: 0 }, FillType: { Winding: 0, EvenOdd: 1 }, ClipOp: { Difference: 0, Intersect: 1 }, createPicture } });
const { ball, darker, downPaint, fill, glow, lighter, linePaint, pillarPaint, rect, rrect, setup, shape, stroke, tube, unit } = await import('../src/components/light.ts');
const { drawBeast, drawPaper, drawTable } = await import('../src/components/paint.ts');
const { build } = await import('../src/engine/paper.ts');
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
const turned = (c, x, y, deg, k, draw) => { c.save(); c.translate(x, y); c.rotate(deg, 0, 0); c.scale(k, k); draw(); c.restore(); };
const tri = (c, pts, top, bottom) => {
  const pb = Skia.PathBuilder.Make();
  for (let i = 0; i < pts.length; i += 2) if (i) pb.lineTo(pts[i], pts[i + 1]); else pb.moveTo(pts[i], pts[i + 1]);
  pb.close();
  c.drawPath(pb.build(), linePaint(pts[0], pts[1], pts[4], pts[5], [top, bottom], 1, false));
};

/** Scissors about 100 long, their points at the top. `open` in degrees. */
function scissors(c, open = 16, grip = '#F2496B') {
  for (const d of [-1, 1])
    turned(c, 0, 0, d * open, 1, () => {
      // blade: a bright ground edge along dark steel
      const blade = shape('blade' + d, () => [0, -58, 5.2 * d, -20, 5.4 * d, 4, -2.6 * d, 6, -2.2 * d, -20], true);
      c.drawPath(blade, linePaint(-6, -30, 6, -24, ['#F6F9FF', '#A9B4CC', '#5E6882'], 1, false));
      c.drawLine(-0.6 * d, -50, -1.9 * d, 0, stroke('#FFFFFF', 0.9, 0.8));
      // handle: a thick ring
      tube(c, 0.6 * d, 4, -5.5 * d, 17, 3.4, 3.8, grip);
      unit(c, -9.4 * d, 30, 9.6, 13, () => {
        c.drawCircle(0, 0, 0.84, stroke(darker(grip, 0.45), 0.42));
        c.drawCircle(-0.03, -0.04, 0.84, stroke(grip, 0.32));
        c.drawCircle(-0.07, -0.1, 0.86, stroke(lighter(grip, 0.6), 0.09, 0.8));
      });
    });
  ball(c, 0, 0, 3.4, '#C9D2E4');
  c.drawLine(-1.6, -1, 1.6, 1, stroke('#4A5470', 0.8));
}

// ---------- the craft table under the menus: 520 x 84, repeats sideways ----------
const BAND = 520, BASE = 64;
function hill(c, x, s, hex) {
  glow(c, x + s * 0.8, BASE, s * 1.1, '#0A0414', 0.55, 5);
  tri(c, [x, BASE, x + s * 0.75, BASE - s, x + s * 0.95, BASE], lighter(hex, 0.35), hex);
  tri(c, [x + s * 0.75, BASE - s, x + s * 0.95, BASE, x + s * 1.5, BASE], darker(hex, 0.14), darker(hex, 0.4));
  c.drawLine(x + s * 0.75, BASE - s, x + s * 0.95, BASE, stroke('#FFFFFF', 0.8, 0.55));
}
function boat(c, x, hex) {
  glow(c, x + 25, BASE, 34, '#0A0414', 0.55, 5);
  tri(c, [x + 13, BASE - 13, x + 26, BASE - 38, x + 25, BASE - 13], '#FFFFFF', '#E4DDF4');
  tri(c, [x + 26, BASE - 38, x + 25, BASE - 13, x + 39, BASE - 13], '#CFC4E8', '#9F90C4');
  tri(c, [x, BASE - 16, x + 10, BASE, x + 25, BASE - 10], lighter(hex, 0.35), hex);
  tri(c, [x + 25, BASE - 10, x + 10, BASE, x + 40, BASE], hex, darker(hex, 0.25));
  tri(c, [x + 50, BASE - 16, x + 25, BASE - 10, x + 40, BASE], darker(hex, 0.1), darker(hex, 0.4));
}
function band(c) {
  hill(c, 6, 46, '#F2496B'); hill(c, 58, 32, '#FFCF4A');
  drawBeast(c, 0, 142, BASE - 23, 24, 1.2, 0);
  boat(c, 178, '#4FB8F0');
  hill(c, 240, 38, '#7CF0CE'); hill(c, 286, 50, '#8FB8FF');
  drawBeast(c, 1, 388, BASE - 20, 25, 0.4, 0);
  // a jar with pencils
  glow(c, 436, BASE, 24, '#0A0414', 0.55, 5);
  for (const [dx, tilt, hex] of [[-6, -9, '#F2496B'], [0, 2, '#FFCF4A'], [6, 11, '#41B895']]) turned(c, 434 + dx * 0.4, BASE - 18, tilt, 1, () => { tube(c, 0, 0, 0, -25, 2.5, 2.5, hex); tri(c, [-2.5, -26, 0, -34, 2.5, -26], '#F6DDB8', '#C99A66'); tri(c, [-0.8, -31.4, 0, -34, 0.8, -31.4], '#3A2030', '#3A2030'); });
  unit(c, 434, BASE - 12, 12, 12, () => c.drawRRect(rrect(-1, -1, 2, 2, 0.2), pillarPaint('#8E7AC0')));
  c.drawOval(rect(422.5, BASE - 26.5, 23, 5), fill('#2A1840', 0.55));
  hill(c, 458, 34, '#FF9DE0');
  // the wooden table edge
  unit(c, 0, BASE, BAND, 20, () => c.drawRect(rect(0, 0, 1, 1), downPaint(['#C98A58', '#8A5534', '#6A3E24'], 1, [0, 0.3, 1])));
  c.drawRect(rect(0, BASE, BAND, 1.6), fill('#F2C492', 0.8));
  for (let i = 0; i < 22; i++) { const x = (i * 97) % BAND, y = BASE + 5 + ((i * 5) % 13), l = 22 + ((i * 13) % 40); if (x + l < BAND) c.drawLine(x, y, x + l, y + 0.8, stroke('#4A2814', 0.9, 0.32)); }
}
save('assets/menu-band.webp', BAND * 3, 84 * 3, (c) => { c.scale(3, 3); band(c); });

// ---------- the icon: a sheet with hearts, one corner bending over, scissors beside it ----------
const HEART = (x, y) => ({ k: 'punch', x, y, shape: 'heart' });
const sheetOf = build(4, [HEART(0, 0), HEART(2, 0), HEART(0, 2), { k: 'fold', f: { nx: 1, ny: 1, c: 5, s: 1 } }]);
/** The icon's paper, `size` big, its middle at (x, y). */
const paper = (c, x, y, size, deg) => turned(c, x, y, deg, 1, () => drawPaper(c, sheetOf, 3.74, { x: -size / 2, y: -size / 2, size }, { paper: 0, holes: 'all', bare: true }));
function desk(c, W, H, zoom) {
  c.save();
  c.scale(zoom, zoom);
  drawTable(c, 0, W / zoom, H / zoom);
  c.restore();
  glow(c, W * 0.25, H * 0.15, Math.max(W, H) * 0.85, '#FFD9A0', 0.42);
}
/** Scissors in the free corner, their points at the folded flap. */
const extras = (c, x, y, k) => turned(c, x + 300 * k, y + 325 * k, -43, 4.7 * k, () => { glow(c, 5, 3, 42, '#0A0414', 0.6, 54); scissors(c, 15); });
const icon = (c, S) => { c.scale(S / 1024, S / 1024); desk(c, 1024, 1024, 3); paper(c, 490, 480, 760, -8); extras(c, 512, 512, 1.08); };
save('assets/icon.png', 1024, 1024, (c) => icon(c, 1024));
save('assets/favicon.png', 96, 96, (c) => icon(c, 96));
save('store-assets/play-icon-512.png', 512, 512, (c) => icon(c, 512));
save('assets/android-icon-background.png', 1024, 1024, (c) => desk(c, 1024, 1024, 3));
save('assets/android-icon-foreground.png', 1024, 1024, (c) => { paper(c, 500, 500, 480, -8); extras(c, 512, 512, 0.66); });
save('assets/splash-icon.png', 1024, 1024, (c) => { paper(c, 495, 490, 680, -8); extras(c, 512, 512, 0.94); });
save('store-assets/feature-base.png', 1024, 500, (c) => { desk(c, 1024, 500, 2); paper(c, 735, 240, 375, -8); extras(c, 745, 250, 0.55); });
process.exit(0);
