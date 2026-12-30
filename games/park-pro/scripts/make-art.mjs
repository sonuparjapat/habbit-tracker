// Paints every picture in the game with our own drawing code (scripts/draw.ts): the cars seen from
// above, trees, ground, the city, the app icon and the banner. Needs no design tool.
// It borrows the drawing engine (Skia) from Hill Rush, so games/hill-rush must have its packages.
// Run with: npm run art
import { mock } from 'node:test';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const hill = path.resolve(root, '../hill-rush');
const req = createRequire(path.join(hill, 'package.json'));
const CK = await req('canvaskit-wasm/bin/full/canvaskit.js')({ locateFile: (f) => path.join(hill, 'node_modules/canvaskit-wasm/bin/full', f) });
const { JsiSkApi } = req(path.join(hill, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'));
const Skia = JsiSkApi(CK);
const createPicture = (fn, r) => {
  const p = Skia.PictureRecorder();
  fn(p.beginRecording(r));
  return p.finishRecordingAsPicture();
};
mock.module(pathToFileURL(req.resolve('@shopify/react-native-skia')).href, { namedExports: { Skia, PaintStyle: { Fill: 0, Stroke: 1 }, TileMode: { Clamp: 0 }, createPicture } });
const L = await import('../../hill-rush/src/components/light.ts');
L.setup();
L.setLight(false);
const D = await import('./draw.ts');
const { SKINS } = await import('../src/garage.ts');
const { PAINTS } = await import('../src/theme.ts');
const { carKey, LOCKED, TAXI } = await import('../src/carKey.ts');
const { linePaint, rect, rrect, fill, glow, unit, wob, stroke } = D;

function save(file, w, h, draw, quality = 90) {
  const s = CK.MakeSurface(Math.round(w), Math.round(h));
  s.getCanvas().clear(CK.TRANSPARENT);
  s.getCanvas().drawPicture(createPicture(draw, Skia.XYWHRect(0, 0, w, h)).ref);
  s.flush();
  const out = path.join(root, file);
  mkdirSync(path.dirname(out), { recursive: true });
  const bytes = file.endsWith('.webp') ? s.makeImageSnapshot().encodeToBytes(CK.ImageFormat.WEBP, quality) : s.makeImageSnapshot().encodeToBytes();
  writeFileSync(out, bytes);
  s.delete();
  total += bytes.length;
}
let total = 0;

// ---------- cars: every one the game can show ----------
// The picture is a little bigger than the car (mirrors, tyres): see CAR_PAD in LotBoard.tsx.
const PAD_X = 1.24, PAD_Y = 1.04;
const cars = new Map();
const add = (kind, hex, stripe) => cars.set(carKey(kind, hex, stripe), [kind, hex, stripe]);
for (const s of SKINS) {
  add(s.body, s.color, s.stripe);
  add('van', s.color, s.stripe);
  add('truck', s.color);
}
for (const b of ['hatch', 'sedan', 'suv', 'pickup']) for (const p of PAINTS) add(b, p);
add('taxi', TAXI);
for (const b of ['hatch', 'sedan', 'suv', 'pickup', 'taxi']) add(b, LOCKED);
const carImage = (kind) => { const [len, wid] = D.SIZE[kind], k = (kind === 'truck' ? 400 : 330) / len; return [wid * PAD_X * k, len * PAD_Y * k, k]; };
for (const [key, [kind, hex, stripe]] of cars) {
  const [w, h, k] = carImage(kind);
  save(`assets/cars/${key}.webp`, w, h, (c) => { c.translate(w / 2, h / 2); c.scale(k, k); D.drawCar(c, kind, hex, stripe); });
}
for (const kind of Object.keys(D.SIZE)) if (kind !== 'taxi') {
  const [w, h, k] = carImage(kind);
  save(`assets/cars/shadow-${kind}.webp`, w / 2, h / 2, (c) => { c.scale(0.5, 0.5); c.translate(w / 2, h / 2); c.scale(k, k); D.drawCarShadow(c, kind); });
}
const names = [...cars.keys(), ...Object.keys(D.SIZE).filter((k) => k !== 'taxi').map((k) => 'shadow-' + k)];
writeFileSync(path.join(root, 'src/carArt.ts'), `// Made by scripts/make-art.mjs (npm run art). Do not edit by hand.\nexport const CAR_ART: Record<string, number> = {\n${names.map((n) => `  '${n}': require('../assets/cars/${n}.webp'),`).join('\n')}\n};\n`);

// ---------- things and ground ----------
const mid = (S, cm, draw) => (c) => { c.translate(S / 2, S / 2); c.scale(S / cm, S / cm); draw(c); };
for (let i = 0; i < 4; i++) save(`assets/lot/tree${i}.webp`, 260, 260, mid(260, 290, (c) => D.drawTree(c, i)));
for (let i = 0; i < 3; i++) save(`assets/lot/bush${i}.webp`, 150, 150, mid(150, 240, (c) => D.drawBush(c, i)));
save('assets/lot/lamp.webp', 150, 150, mid(150, 200, D.drawLamp));
save('assets/lot/cone.webp', 110, 110, mid(110, 150, D.drawCone));
save('assets/lot/pillar.webp', 110, 110, mid(110, 150, D.drawPillar));
save('assets/lot/coin.webp', 130, 130, mid(130, 200, D.drawCoin));
save('assets/lot/asphalt.webp', 512, 512, (c) => D.drawAsphalt(c, 512), 80);
save('assets/lot/paving.webp', 384, 384, (c) => D.drawPaving(c, 384, 6), 84);
save('assets/lot/stain.webp', 140, 140, mid(140, 200, D.drawStain));
save('assets/lot/crack.webp', 240, 90, (c) => { c.translate(120, 45); D.drawCrack(c); });
save('assets/lot/skid.webp', 260, 260, mid(260, 330, D.drawSkid));
save('assets/lot/drain.webp', 100, 100, mid(100, 150, D.drawDrain));
// soft light: a headlight beam, a red glow, a white glow
save('assets/lot/beam.webp', 160, 220, (c) => {
  for (let i = 0; i < 44; i++) {
    const t = i / 43;
    glow(c, 80, 214 - t * 176, 14 + t * 62, '#FFF1B8', 0.115 * (1 - t) + 0.016, 12 + t * 26);
  }
});
save('assets/lot/red.webp', 96, 96, (c) => { glow(c, 48, 48, 48, '#FF2A1E', 0.9); glow(c, 48, 48, 20, '#FFB0A0', 0.7); });
save('assets/lot/white.webp', 96, 96, (c) => glow(c, 48, 48, 48, '#FFFFFF', 0.85));
// night: clear in the middle, dark at the edge (NIGHT_CLEAR in LotBoard.tsx)
save('assets/lot/night.webp', 512, 512, (c) => {
  const p = Skia.Paint();
  p.setShader(Skia.Shader.MakeRadialGradient({ x: 256, y: 256 }, 256, ['#070B1C00', '#070B1C00', '#070B1C70', '#070B1CE6'].map((h) => Skia.Color(h)), [0, 0.5, 0.78, 1], 0));
  c.drawRect(rect(0, 0, 512, 512), p);
}, 92);

// ---------- the city along the bottom of the menus ----------
save('assets/city.webp', 1400, 230, (c) => {
  const H = 230;
  const tower = (x, w, h, hex, far) => {
    const y = H - 16 - h;
    c.drawRect(rect(x, y, w, h), linePaint(x, 0, x + w, 0, [L.lighter(hex, 0.34), hex, L.darker(hex, 0.3)], 1, [0, 0.35, 1]));
    c.drawRect(rect(x + w * 0.74, y, w * 0.26, h), fill('#101C2C', 0.16)); // the side away from the sun
    c.drawRect(rect(x - 2, y - 4, w + 4, 6), linePaint(0, y - 4, 0, y + 2, [L.lighter(hex, 0.6), L.darker(hex, 0.2)]));
    if (wob(x) > 0.55) { c.drawRect(rect(x + w * 0.2, y - 16, w * 0.22, 12), fill(L.darker(hex, 0.25))); c.drawLine(x + w * 0.62, y - 4, x + w * 0.62, y - 26, stroke('#46586C', 2)); }
    const cols = Math.max(2, Math.floor((w * 0.94 - 8) / 13)), rows = Math.floor((h - 14) / 15);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const on = wob(x + i * 9 + j * 31) > 0.72, wx = x + 7 + i * ((w - 10) / cols), wy = y + 10 + j * 15;
      c.drawRect(rect(wx, wy, 7, 9), linePaint(wx, wy, wx + 7, wy + 9, on ? ['#FFF3B8', '#F4C95E'] : ['#D9ECF7', '#5E7E98', '#3C566E'], far ? 0.55 : 0.92));
    }
  };
  for (let x = -20, i = 0; x < 1400; i++) { const w = 50 + wob(i * 3) * 44; tower(x, w, 100 + wob(i * 5 + 2) * 88, '#A9BECE', true); x += w + 6 + wob(i) * 16; }
  unit(c, 0, 60, 1400, 156, () => c.drawRect(rect(0, 0, 1, 1), L.downPaint(['#E4EEF300', '#E4EEF3A0'])));
  for (let x = -30, i = 0; x < 1400; i++) { const w = 58 + wob(i * 7 + 1) * 52; tower(x, w, 46 + wob(i * 11 + 3) * 88, ['#7F9AB2', '#B08F7C', '#8FA69A', '#C2AE90', '#6E88A2'][i % 5], false); x += w + 10 + wob(i * 2) * 34; }
  // the street with trees and parked lights
  c.drawRect(rect(0, H - 18, 1400, 18), linePaint(0, H - 18, 0, H, ['#7A828B', '#474E56']));
  for (let i = 0; i < 24; i++) {
    const x = i * 60 + wob(i * 17) * 30, r = 11 + wob(i * 3 + 4) * 7;
    L.tube(c, x, H - 12, x, H - 30, 2.4, 1.8, '#6B4A2E');
    for (const [dx, dy, q] of [[-0.5, 0.1, 0.75], [0.5, 0.15, 0.72], [0, -0.45, 0.85]]) D.ball(c, x + dx * r, H - 34 + dy * r, r * q, i % 5 === 3 ? '#7FA046' : '#4F8F46');
  }
});
save('assets/cloud.webp', 260, 110, (c) => {
  unit(c, 130, 10, 120, 92, () => c.drawPath(L.cloudShape(0), linePaint(0, 0, 0, 1, ['#FFFFFF', '#FFFFFF', '#C9DBE8'], 0.96, [0, 0.45, 1])));
  for (const [x, y, r] of [[90, 48, 26], [150, 36, 30]]) glow(c, x, y, r, '#FFFFFF', 0.8);
});

// ---------- the app icon: your red car rolling into the glowing bay ----------
/** A piece of car park; `k` is pixels per centimetre. */
function lot(c, w, h, k, bayX, lines, top) {
  c.save();
  c.scale(k * 1.15, k * 1.15);
  for (let x = 0; x < w / k / 1.15; x += 512) for (let y = 0; y < h / k / 1.15; y += 512) { c.save(); c.translate(x, y); D.drawAsphalt(c, 512); c.restore(); }
  c.restore();
  c.save();
  c.scale(k, k);
  for (const x of lines) { c.drawRect(rect(x - 7, top, 14, 540), fill('#F6F3E8', 0.94)); c.drawRect(rect(x + 7, top, 3, 540), fill('#0B0D11', 0.25)); }
  if (bayX !== null) {
    c.drawRect(rect(bayX - 140, top - 10, 280, 552), linePaint(0, top, 0, top + 542, ['#2E8BFF', '#2E8BFF90']));
    c.drawRRect(rrect(bayX - 128, top - 10, 256, 540, 8), stroke('#B5DBFF', 10, 0.9));
    glow(c, bayX, top + 270, 330, '#5FB0FF', 0.5, 420);
  }
  c.restore();
}
const car = (c, kind, hex, stripe, x, y, deg, k, lights) => {
  c.save(); c.translate(x + 20 * k, y + 26 * k); c.rotate(deg, 0, 0); c.scale(k, k); D.drawCarShadow(c, kind); D.drawCarShadow(c, kind); c.restore();
  c.save(); c.translate(x, y); c.rotate(deg, 0, 0); c.scale(k, k);
  if (lights) for (const s of [-1, 1]) for (let i = 0; i < 30; i++) { const t = i / 29; glow(c, s * (62 + t * 34), -D.SIZE[kind][0] / 2 - t * 250, 22 + t * 84, '#FFF1B8', 0.13 * (1 - t) + 0.01, 26 + t * 50); }
  D.drawCar(c, kind, hex, stripe);
  c.restore();
};
const iconGround = (c) => lot(c, 1024, 1024, 1.66, 308, [168, 448, -112, 728], -60);
const corner = (c, w, h) => unit(c, w / 2, h / 2, w * 0.75, h * 0.75, () => c.drawRect(rect(-1, -1, 2, 2), L.cornerPaint()));
const iconArt = (S) => (c) => { c.scale(S / 1024, S / 1024); iconGround(c); corner(c, 1024, 1024); car(c, 'sedan', '#E2483C', '#FFFFFF', 512, 600, -12, 1.72, true); };
save('assets/icon.png', 1024, 1024, iconArt(1024));
save('assets/favicon.png', 96, 96, iconArt(96));
save('store-assets/play-icon-512.png', 512, 512, iconArt(512));
save('assets/android-icon-background.png', 1024, 1024, (c) => { iconGround(c); corner(c, 1024, 1024); });
save('assets/android-icon-foreground.png', 1024, 1024, (c) => car(c, 'sedan', '#E2483C', '#FFFFFF', 512, 530, -12, 1.3, false));
save('assets/splash-icon.png', 1024, 1024, (c) => car(c, 'sedan', '#E2483C', '#FFFFFF', 512, 512, -12, 1.75, false));
{
  // one-colour icon: Android only uses how see-through each dot is
  const S = 1024, s = CK.MakeSurface(S, S), info = { width: S, height: S, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Unpremul, colorSpace: CK.ColorSpace.SRGB };
  s.getCanvas().clear(CK.TRANSPARENT);
  s.getCanvas().drawPicture(createPicture((c) => { c.translate(512, 512); c.rotate(-12, 0, 0); c.scale(1.3, 1.3); D.drawCar(c, 'sedan', '#F2F2F2'); }, Skia.XYWHRect(0, 0, S, S)).ref);
  s.flush();
  const px = s.makeImageSnapshot().readPixels(0, 0, info);
  for (let i = 0; i < px.length; i += 4) {
    const bright = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
    px[i + 3] = Math.round(px[i + 3] * Math.min(1, 0.12 + bright * 1.05));
    px[i] = px[i + 1] = px[i + 2] = 255;
  }
  writeFileSync(path.join(root, 'assets/android-icon-monochrome.png'), CK.MakeImage(info, px, S * 4).encodeToBytes());
}
// the store banner without its words
save('store-assets/feature-base.png', 1024, 500, (c) => {
  lot(c, 1024, 500, 0.62, 1130, [430, 710, 990, 1270, 1550], -70);
  corner(c, 1024, 500);
  car(c, 'suv', '#3B6FB6', undefined, 850 * 0.62, 235 * 0.62, 0, 0.62);
  car(c, 'taxi', TAXI, undefined, 1410 * 0.62, 240 * 0.62, 180, 0.62);
  car(c, 'sedan', '#E2483C', '#FFFFFF', 730, 345, -16, 0.72, true);
  for (const [x, y, i, k] of [[985, 440, 0, 0.8], [905, 482, 3, 0.62], [600, 480, 2, 0.6]]) { c.save(); c.translate(x, y); c.scale(k, k); D.drawTree(c, i); c.restore(); }
  for (const x of [560, 615]) { c.save(); c.translate(x, 385 + (x - 560) * 0.4); c.scale(0.42, 0.42); D.drawCone(c); c.restore(); }
});
console.log(`${names.length} car pictures, ${Math.round(total / 1024)} KB drawn in all`);
if (process.argv[2]) {
  // a contact sheet to look at while drawing
  const list = [['hatch', '#3D8BE8', '#DDEBFF'], ['sedan', '#E2483C', '#FFFFFF'], ['taxi', TAXI], ['suv', '#24365C', '#5C7DB8'], ['pickup', '#F08A24'], ['van', '#3FC9A8'], ['truck', '#C8102E'], ['sedan', '#F0F0EE'], ['sedan', '#1B1E23', '#E2483C'], ['suv', '#9AA3AD'], ['hatch', '#6C8F57'], ['sedan', LOCKED]];
  const s = CK.MakeSurface(1800, 1300);
  s.getCanvas().drawPicture(createPicture((c) => {
    lot(c, 1800, 1300, 1, null, [], 0);
    list.forEach(([k, h, st], i) => car(c, k, h, st, 150 + (i % 7) * 245, i < 7 ? 380 : 920, 0, 0.95, i === 1));
    for (let i = 0; i < 4; i++) { c.save(); c.translate(1300 + i * 145, 770); c.scale(0.55, 0.55); D.drawTree(c, i); c.restore(); }
    [0, 1, 2].forEach((i) => { c.save(); c.translate(1290 + i * 120, 930); c.scale(0.55, 0.55); D.drawBush(c, i); c.restore(); });
    [D.drawLamp, D.drawCone, D.drawPillar, D.drawCoin, D.drawStain, D.drawDrain, D.drawSkid].forEach((f, i) => { c.save(); c.translate(1290 + (i % 4) * 140, 1070 + (i > 3 ? 140 : 0)); c.scale(0.6, 0.6); f(c); c.restore(); });
    c.save(); c.translate(1250, 550); D.drawPaving(c, 190, 4); c.restore();
  }, Skia.XYWHRect(0, 0, 1800, 1300)).ref);
  s.flush();
  writeFileSync(process.argv[2], s.makeImageSnapshot().encodeToBytes());
}
process.exit(0);
