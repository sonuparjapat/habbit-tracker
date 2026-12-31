// Shared tools to paint pictures with real light for the games that have no Skia themselves.
// Skia and its web engine are borrowed from Glow Survivors' packages (run npm install there first).
// Used by <game>/scripts/make-art.mjs; start those with: node --experimental-test-module-mocks
import { mock } from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const lender = path.resolve(import.meta.dirname, '../glow-survivors');
const req = createRequire(path.join(lender, 'package.json'));
export const CK = await req('canvaskit-wasm/bin/full/canvaskit.js')({ locateFile: (f) => path.join(lender, 'node_modules/canvaskit-wasm/bin/full', f) });
const { JsiSkApi } = req(path.join(lender, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'));
export const Skia = JsiSkApi(CK);
export const createPicture = (fn, r) => {
  const p = Skia.PictureRecorder();
  fn(p.beginRecording(r));
  return p.finishRecordingAsPicture();
};
mock.module(pathToFileURL(req.resolve('@shopify/react-native-skia')).href, { namedExports: { Skia, PaintStyle: { Fill: 0, Stroke: 1 }, TileMode: { Clamp: 0 }, ClipOp: { Difference: 0, Intersect: 1 }, createPicture } });
export const L = await import(pathToFileURL(path.join(lender, 'src/components/light.ts')).href);
L.setup();
L.setLight(false);

export const R = (x, y, w, h) => Skia.XYWHRect(x, y, w, h);
export const RR = (x, y, w, h, r) => Skia.RRectXY(R(x, y, w, h), r, r);
/** 0..1 from a number: the same input always gives the same answer. */
export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Draws `draw` moved to (x, y), scaled and turned (degrees). */
export function at(c, x, y, draw, { s = 1, sx = s, sy = s, turn = 0 } = {}) {
  c.save();
  c.translate(x, y);
  if (turn) c.rotate(turn, 0, 0);
  c.scale(sx, sy);
  draw();
  c.restore();
}
/** Draws only inside a rounded box. */
export function inside(c, x, y, w, h, r, draw) {
  c.save();
  c.clipRRect(RR(x, y, w, h, r), 1, true);
  draw();
  c.restore();
}
/** Straight or round-cornered lines from a list x, y, x, y … */
export function line(c, pts, hex, width, a = 1) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) pb.lineTo(pts[i], pts[i + 1]);
  c.drawPath(pb.build(), L.stroke(hex, width, a));
}
/** A star outline with n points. */
export const star = (n, big, small, turn = -90) => L.outline(Array.from({ length: n * 2 }, (_, i) => [Math.cos(((i * 180) / n + turn) * (Math.PI / 180)) * (i % 2 ? small : big), Math.sin(((i * 180) / n + turn) * (Math.PI / 180)) * (i % 2 ? small : big)]).flat());

/** makeSaver(root)('assets/a.webp', 100, 100, c => …): saves a PNG, or a much smaller WebP. */
export const makeSaver = (root) => (file, w, h, draw, quality = 90) => {
  const s = CK.MakeSurface(w, h);
  s.getCanvas().clear(CK.TRANSPARENT);
  s.getCanvas().drawPicture(createPicture(draw, R(0, 0, w, h)).ref);
  s.flush();
  const out = path.isAbsolute(file) ? file : path.join(root, file);
  mkdirSync(path.dirname(out), { recursive: true });
  const img = s.makeImageSnapshot();
  const bytes = file.endsWith('.webp') ? img.encodeToBytes(CK.ImageFormat.WEBP, quality) : img.encodeToBytes();
  writeFileSync(out, bytes);
  s.delete();
  console.log(file.split(/[\\/]/).slice(-2).join('/'), w + 'x' + h, Math.round(bytes.length / 1024) + ' KB');
};
/** All app icons from two drawings: `back(c, size)` and `front(c, size, scale)`, plus `mono(c, size)` in white. */
export function saveIcons(save, back, front, mono) {
  const full = (file, s) => save(file, s, s, (c) => { back(c, s); front(c, s, 1); });
  full('assets/icon.png', 1024);
  full('store-assets/play-icon-512.png', 512);
  full('assets/favicon.png', 48);
  save('assets/android-icon-background.png', 512, 512, (c) => back(c, 512));
  save('assets/android-icon-foreground.png', 512, 512, (c) => front(c, 512, 0.64));
  save('assets/android-icon-monochrome.png', 432, 432, (c) => mono(c, 432));
  save('assets/splash-icon.png', 1024, 1024, (c) => front(c, 1024, 0.92));
}
