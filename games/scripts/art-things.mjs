// Things that several games paint: glass marbles, gems, sparkles, hills, trees, wood. Everything is drawn round (0, 0)
// or at the place given, with the light from the upper left. Used by <game>/scripts/make-art.mjs.
import { L, R, Skia, at, hash } from './art-kit.mjs';
const { lighter, darker, mix } = L;

export const oval = (c, x, y, rx, ry, paint) => c.drawOval(R(x - rx, y - ry, rx * 2, ry * 2), paint);
export function poly(p) { const b = Skia.PathBuilder.Make(); b.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) b.lineTo(p[i], p[i + 1]); b.close(); return b.build(); }
/** A curve: start, then a control point and an end point for each bend. `fill` closes and fills it. */
export function curve(c, p, hex, width, a = 1, fill = false) { const b = Skia.PathBuilder.Make(); b.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) b.quadTo(p[i], p[i + 1], p[i + 2], p[i + 3]); c.drawPath(b.build(), fill ? L.fill(hex, a) : L.stroke(hex, width, a)); }
export function clipOval(c, x, y, rx, ry, draw) { const b = Skia.PathBuilder.Make(); b.addOval(R(x - rx, y - ry, rx * 2, ry * 2)); c.save(); c.clipPath(b.build(), 1, true); draw(); c.restore(); }
/** A metal ring lit from the upper left. */
export function ring(c, x, y, r, w, hexes, a = 1) { const p = L.linePaint(x - r, y - r, x + r * 0.6, y + r, hexes, a); p.setStyle(1); p.setStrokeWidth(w); c.drawCircle(x, y, r, p); p.setStyle(0); }
export const sparkle = (c, x, y, r) => at(c, x, y, () => { L.glow(c, 0, 0, r, '#FFFFFF', 0.8); c.drawPath(poly([0, -r, r * 0.16, -r * 0.16, r, 0, r * 0.16, r * 0.16, 0, r, -r * 0.16, r * 0.16, -r, 0, -r * 0.16, -r * 0.16]), L.fill('#FFFFFF')); });

/** The coloured inside of a glass marble, radius 60. m: { body, deep, swirl, swirl2, sparkle, rainbow: [colours] } */
export function marbleCore(c, m) {
  clipOval(c, 0, 0, 60, 60, () => {
    if (m.rainbow) for (let k = 0; k < 36; k++) at(c, 0, 0, () => c.drawPath(poly([0, 0, -7, -66, 7, -66]), L.fill(mix(m.rainbow[Math.floor(k / 6) % m.rainbow.length], m.rainbow[(Math.floor(k / 6) + 1) % m.rainbow.length], (k % 6) / 6))), { turn: k * 10 });
    else { c.drawRect(R(-64, -64, 128, 128), L.fill(mix(m.body, m.deep, 0.4))); L.glow(c, 0, 0, 62, lighter(m.body, 0.3), 0.95); }
    if (m.swirl) for (const t of [0, 180]) at(c, 0, 0, () => {
      const rib = (dy, hex, w) => { const b = Skia.PathBuilder.Make(); b.moveTo(-62, dy); b.cubicTo(-34, -50 + dy, -8, -38 + dy, 0, 0); b.cubicTo(-4, -24 + dy + w, -34, -30 + dy + w, -62, dy + w); b.close(); c.drawPath(b.build(), L.linePaint(-60, -44, 0, 6, [lighter(hex, 0.35), hex, darker(hex, 0.3)], 0.95)); };
      rib(14, m.swirl2 ?? m.deep, 26); rib(-6, m.swirl, 17); rib(34, mix(m.swirl, m.body, 0.4), 9);
    }, { turn: t });
    if (m.sparkle) for (let i = 0; i < 16; i++) sparkle(c, -50 + hash(i) * 100, -50 + hash(i * 3) * 100, 3 + hash(i * 7) * 7);
  });
}
/** The shade and shine that lie over the inside of a marble, radius 60. */
export function marbleGlass(c) {
  clipOval(c, 0, 0, 60, 60, () => {
    c.drawRect(R(-64, -64, 128, 128), L.linePaint(-40, -48, 40, 54, ['#00000000', '#00000010', '#00000078'], 1, [0, 0.5, 1]));
    for (let k = 0; k < 14; k++) c.drawCircle(-3, -4, 64 - k * 1.7, L.stroke('#060818', 3, 0.3 * (1 - k / 14)));
    L.glow(c, 20, 32, 30, '#FFFFFF', 0.62, 17);
    L.glow(c, -22, -28, 32, '#FFFFFF', 0.6);
    at(c, -22, -30, () => oval(c, 0, 0, 20, 12, L.linePaint(0, -12, 0, 12, ['#FFFFFF', '#FFFFFFB0'])), { turn: -38 });
    c.drawCircle(-38, -6, 4, L.fill('#FFFFFF', 0.85));
  });
  c.drawCircle(0, 0, 59, L.stroke('#0A1024', 2, 0.35));
}
export const marble = (c, x, y, r, m, turn = -30) => at(c, x, y, () => { L.glow(c, 10, 58, 72, '#000000', 0.45, 17); at(c, 0, 0, () => marbleCore(c, m), { turn }); marbleGlass(c); }, { s: r / 60 });

/** A cut gem, radius r. */
export function gem(c, x, y, r, hex = '#2FD4F2') {
  L.glow(c, x, y, r * 1.6, hex, 0.6);
  at(c, x, y, () => {
    const P = (k, q) => [Math.cos(k * 1.0472 - 0.5236) * q, Math.sin(k * 1.0472 - 0.5236) * q], six = [0, 1, 2, 3, 4, 5];
    for (const k of six) { const t = [0.75, 0.25, -0.35, -0.6, -0.2, 0.45][k]; c.drawPath(poly([...P(k, r), ...P(k + 1, r), ...P(k + 1, r * 0.55), ...P(k, r * 0.55)]), L.fill(t > 0 ? lighter(hex, t) : darker(hex, -t))); }
    c.drawPath(poly(six.flatMap((k) => P(k, r * 0.55))), L.linePaint(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5, [lighter(hex, 0.92), lighter(hex, 0.4), darker(hex, 0.15)]));
    c.drawPath(poly(six.flatMap((k) => P(k, r))), L.stroke('#FFFFFF', r * 0.06, 0.7));
  });
  sparkle(c, x - r * 0.45, y - r * 0.5, r * 0.4);
}

/** Lines of wood grain with a few knots inside a box. */
export function grain(c, x, y, w, h, hex, seed = 0, a = 0.3) {
  c.save();
  c.clipRect(R(x, y, w, h), 1, true);
  const n = Math.ceil(h / 5), kx = x + w * (0.2 + hash(seed) * 0.6), ky = y + h * (0.3 + hash(seed * 3) * 0.4);
  for (let i = 0; i < n; i++) {
    const yy = y + (i + 0.5) * (h / n), near = Math.max(0, 1 - Math.abs(yy - ky) / (h * 0.45)), push = (yy < ky ? -1 : 1) * near * h * 0.13;
    curve(c, [x, yy, (x + kx - w * 0.1) / 2, yy + (hash(i + seed) - 0.5) * 4, kx - w * 0.07, yy + push * 0.6, kx, yy + push * 1.5, kx + w * 0.07, yy + push * 0.6, (kx + x + w) / 2, yy + (hash(i * 3 + seed) - 0.5) * 5, x + w, yy], hex, 1 + hash(i * 7 + seed) * 1.2, a * (0.5 + hash(i * 5 + seed) * 0.6));
  }
  oval(c, kx, ky, w * 0.02 + 3, 2.6, L.fill(hex, a));
  c.restore();
}

/** Rolling land across a picture W × H. */
export function hills(c, W, H, y, amp, seed, hexes, top, sharp) {
  const p = Skia.PathBuilder.Make(), at0 = (x) => y + Math.sin(x * 0.009 + seed) * amp + hash(Math.round(x / 60) + seed) * amp * 0.4;
  p.moveTo(0, H); p.lineTo(0, at0(0));
  for (let x = 0; x < W; x += 60) { if (sharp) p.lineTo(x + 60, at0(x + 60) - (hash(x * 3 + seed) > 0.5 ? amp : 0)); else p.quadTo(x + 30, (at0(x) + at0(x + 60)) / 2 - amp * 0.12, x + 60, at0(x + 60)); }
  p.lineTo(W, H); p.close();
  c.drawPath(p.build(), L.linePaint(0, top, 0, H, hexes));
}
export const roundTree = (c, x, y, s, hex = '#4E8E38') => at(c, x, y, () => { L.glow(c, 6, 0, 52, '#1A1204', 0.4, 9); L.tube(c, 0, 0, 3, -56, 8, 5, '#7A4A26'); for (const [a, b, r, k] of [[-26, -66, 28, -0.25], [26, -70, 27, -0.3], [0, -92, 33, 0.05], [-12, -70, 22, 0.15]]) L.ball(c, a, b, r, k > 0 ? lighter(hex, k) : darker(hex, -k), r * 0.86); for (let i = 0; i < 26; i++) oval(c, -46 + hash(i + x) * 94, -110 + hash(i * 3 + x) * 60, 4, 2.6, L.fill(i % 2 ? lighter(hex, 0.45) : darker(hex, 0.5), 0.45)); }, { s });
export const pine = (c, x, y, s, hex = '#2F6E48') => at(c, x, y, () => {
  L.glow(c, 6, 0, 46, '#0E1A10', 0.45, 8); L.tube(c, 0, 0, 0, -30, 7, 6, '#6A4426');
  for (const [b, w, h] of [[-18, 46, 62], [-52, 38, 56], [-86, 28, 52]]) {
    const p = [0, b - h]; for (let i = 0; i <= 5; i++) p.push(w * (0.28 + i * 0.145), b - h + (h * (i + 1)) / 6 - (i % 2 ? 7 : 0)); for (let i = 5; i >= 0; i--) p.push(-w * (0.28 + i * 0.145), b - h + (h * (i + 1)) / 6 - (i % 2 ? 7 : 0));
    c.drawPath(poly(p), L.linePaint(-w, b - h, w, b, [lighter(hex, 0.38), hex, darker(hex, 0.5)]));
    for (let i = 0; i < 9; i++) { const k = hash(i + b + x), q = hash(i * 3 + b); c.drawLine((k - 0.5) * w * q * 1.5, b - h + h * q, (k - 0.5) * w * q * 1.5 + 4, b - h + h * q + 6, L.stroke(i % 2 ? lighter(hex, 0.45) : darker(hex, 0.5), 1.8, 0.6)); }
  }
}, { s });
export const mushroom = (c, x, y, s, hex = '#D0402E') => at(c, x, y, () => { L.glow(c, 2, 0, 24, '#140E04', 0.4, 5); L.tube(c, 0, 0, 0, -22, 7, 5.5, '#F2E6D0'); c.save(); c.clipRect(R(-30, -52, 60, 34), 1, true); L.ball(c, 0, -20, 23, hex, 25); for (const [a, b, r] of [[-10, -30, 4], [6, -36, 5], [13, -25, 3], [-2, -23, 3]]) oval(c, a, b, r, r * 0.8, L.fill('#FFF6E8')); c.restore(); oval(c, 0, -18.5, 23, 4, L.linePaint(-22, 0, 22, 0, ['#F2DCC0', '#A88660'])); }, { s });
