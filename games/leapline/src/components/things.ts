/**
 * What the runner meets on the track: hurdles, crates, walls, barriers, barrels, birds, sandbags,
 * carts, springs, coins, hearts, and the finish. Every obstacle is drawn exactly as big as the part
 * that counts as a hit (see `obBox` in the engine); only its depth and its shadow reach further.
 */
import { type SkCanvas } from '@shopify/react-native-skia';
import { swingY, type Run } from '../engine/run.ts';
import { ball, ballPaint, block, darker, fill, glow, lighter, linePaint, mix, outline, pipePaint, rect, rrect, shape, stamp, stroke, tube, unit } from './light.ts';
import type { Pal } from './places.ts';
import { hash, poly } from './props.ts';

type C = SkCanvas;
const DX = 12, DY = -14; // things reach this far to the back (in centimetres)

/** A box with its front, its top and its right side. */
function box(c: C, x: number, y: number, w: number, h: number, hex: string) {
  c.drawPath(outline([x, y, x + DX, y + DY, x + w + DX, y + DY, x + w, y]), linePaint(x, 0, x + w, 0, [lighter(hex, 0.5), lighter(hex, 0.3)]));
  c.drawPath(outline([x + w, y, x + w + DX, y + DY, x + w + DX, y + h + DY, x + w, y + h]), linePaint(0, y, 0, y + h, [darker(hex, 0.36), darker(hex, 0.55)]));
  c.drawRect(rect(x, y, w, h), linePaint(x, y, x + w * 0.7, y + h, [lighter(hex, 0.28), hex, darker(hex, 0.18)]));
}
const ground = (c: C, x: number, r: number, a = 0.62) => glow(c, x, 1, r, '#04060F', a, r * 0.16);

/** A real athletics hurdle: two legs with feet, and a striped board that reaches to the back. */
function hurdle(c: C) {
  for (const [x, y, dark] of [[DX + 2, DY, 0.3], [0, 0, 0]]) {
    tube(c, x - 22, y - 2, x + 16, y - 2, 2.6, 2.6, darker('#AEB6C4', dark));
    tube(c, x + 2, y - 2, x + 2, y - 72, 3, 2.6, darker('#C6CDD8', dark));
  }
  for (let q = 0; q < 4; q++) {
    const a = q / 4, b = (q + 1) / 4, x = -4;
    c.drawPath(outline([x + a * 20, -62 + a * DY, x + b * 20, -62 + b * DY, x + b * 20, -82 + b * DY + 6, x + a * 20, -82 + a * DY + 6]), fill(q % 2 ? '#F7F9FC' : '#E8392F'));
  }
  c.drawPath(outline([-9, -82, -4, -82, 16, -82 + DY + 6, 11, -82 + DY + 6]), fill('#FFFFFF'));
  c.drawRRect(rrect(-9, -82, 7, 21, 2), linePaint(-9, 0, -2, 0, ['#FFFFFF', '#C9D0DC']));
}
function crate(c: C, y: number, hex: string, seed: number) {
  box(c, 0, y, 50, 75, hex);
  for (let q = 1; q < 5; q++) c.drawLine(q * 10, y + 8, q * 10, y + 67, stroke(darker(hex, 0.5), 1.5, 0.6));
  for (let q = 0; q < 9; q++) c.drawLine(4 + 40 * hash(seed + q), y + 14 + 44 * hash(seed + q * 3), 4 + 40 * hash(seed + q) + 1, y + 24 + 44 * hash(seed + q * 3), stroke(darker(hex, 0.45), 1, 0.4));
  c.drawPath(outline([4, y + 60, 38, y + 8, 46, y + 14, 12, y + 67]), linePaint(4, 0, 46, 0, [lighter(hex, 0.3), darker(hex, 0.08)]));
  for (const yy of [y, y + 66]) c.drawRect(rect(0, yy, 50, 9), linePaint(0, yy, 0, yy + 9, [lighter(hex, 0.42), darker(hex, 0.12)]));
  for (const x of [0, 42]) c.drawRect(rect(x, y, 8, 75), linePaint(x, 0, x + 8, 0, [lighter(hex, 0.4), darker(hex, 0.14)]));
  for (const x of [4, 46]) for (const yy of [y + 5, y + 70]) c.drawCircle(x, yy, 1.4, fill('#3A2A1C'));
}
function wall(c: C) {
  const hex = '#A8705A';
  ground(c, 44, 66);
  box(c, 0, -205, 70, 205, hex);
  for (let r = 0; r < 14; r++) {
    const y = -205 + r * 14.6;
    for (let q = -1; q < 3; q++) {
      const x = Math.max(0, q * 28 + (r % 2 ? 14 : 0)), end = Math.min(70, q * 28 + (r % 2 ? 14 : 0) + 27);
      if (end - x < 3) continue;
      const tint = hash(r * 7 + q * 3.3);
      c.drawRect(rect(x, y + 1.4, end - x, 12.6), linePaint(0, y, 0, y + 14, [lighter(hex, 0.2 + tint * 0.2), mix(hex, tint > 0.5 ? '#8A4A3A' : '#C08A6A', tint * 0.6), darker(hex, 0.26)]));
    }
  }
  c.drawPath(boxesOf([[0, -205, 70, 205]]), linePaint(0, 0, 70, 0, ['#FFFFFF20', '#00000000', '#00000038']));
  box(c, -6, -215, 82, 13, '#D5CEC4');
}
const boxesOf = (list: number[][]) => outline(list.flatMap(([x, y, w, h]) => [x, y, x + w, y, x + w, y + h, x, y + h]));
/** A barrier you must slide under: a yellow sign with an arrow down, and a striped board at head height. */
function bar(c: C, w: number) {
  for (const x of [6, w - 6]) {
    tube(c, x + DX, DY - 4, x + DX, -278, 4, 3.6, '#7E8798');
    ground(c, x + DX, 20, 0.5);
  }
  box(c, -8, -262, w + 16, 134, '#FFC22E');
  c.drawRRect(rrect(-3, -257, w + 6, 124, 6), stroke('#3A3020', 3.4));
  const x = w / 2;
  c.drawPath(outline([x - 7, -240, x + 7, -240, x + 7, -192, x + 26, -192, x, -152, x - 26, -192, x - 7, -192]), linePaint(0, -240, 0, -152, ['#4A3E2A', '#1E180E']));
  for (const sx of [0, w]) for (const y of [-254, -136]) c.drawCircle(sx, y, 2.2, fill('#6A5A30'));
  box(c, -10, -124, w + 20, 24, '#F7F9FC');
  c.save();
  for (let q = 0; q < Math.ceil((w + 20) / 26); q++) {
    const a = -10 + q * 26, b = Math.min(w + 10, a + 13);
    if (b > a) c.drawPath(outline([a, -100, Math.min(w + 10, a + 8), -124, Math.min(w + 10, a + 21), -124, b, -100]), linePaint(0, -124, 0, -100, ['#FF6A5A', '#D8281E']));
  }
  c.restore();
  // soft light on the lower edge, so it is clear where the danger ends
  c.drawRect(rect(-10, -101.4, w + 20, 1.8), fill('#5A1410', 0.8));
}
function barrel(c: C) {
  const r = 31;
  unit(c, 0, 0, r, r, () => c.drawCircle(0, 0, 1, ballPaint('#A5662F')));
  for (let q = -2; q <= 2; q++) c.drawLine(q * 9.4, -Math.sqrt(27 * 27 - (q * 9.4) ** 2), q * 9.4, Math.sqrt(27 * 27 - (q * 9.4) ** 2), stroke('#5A3414', 1.8, 0.75));
  c.drawLine(-25, -4, 25, -4, stroke('#C98A4B', 5, 0.9));
  c.drawLine(-25, -1.6, 25, -1.6, stroke('#5A3414', 1.2, 0.7));
  c.drawCircle(0, 0, 28.6, stroke('#6E7686', 4.8));
  c.drawCircle(0, 0, 29.8, stroke('#C3CAD6', 1.4, 0.8));
  for (let q = 0; q < 6; q++) c.drawCircle(Math.cos(q * 1.047) * 28.6, Math.sin(q * 1.047) * 28.6, 1.5, fill('#2E3340'));
  c.drawCircle(10, 12, 4, fill('#3A200C'));
}
/** Light and shade that stay still while the thing under them rolls. */
const rollingLight = (c: C, r: number) => c.drawCircle(0, 0, r, linePaint(-r * 0.6, -r * 0.8, r * 0.6, r * 0.8, ['#FFFFFF55', '#FFFFFF00', '#00000000', '#00000078'], 1, [0, 0.35, 0.55, 1]));

function cartBody(c: C) {
  // a runaway trolley full of sacks
  box(c, -80, -48, 160, 28, '#2F78D8');
  c.drawPath(outline([-75, -49, -75 + DX, -48 + DY + 3, 76 + DX, -48 + DY + 3, 75, -49]), fill('#10203E'));
  for (const [x, w, h, hex] of [[-38, 24, 18, '#C9A06A'], [18, 25, 19, '#E0C69A'], [62, 19, 15, '#C9A06A'], [-54, 23, 17, '#E3CBA0'], [-6, 26, 20, '#D0AA76'], [44, 23, 17, '#D9B98A']] as const) {
    unit(c, x, -52, w, h, () => c.drawPath(shape('sack', () => [-1, 0.5, -0.9, -0.4, -0.3, -0.84, -0.12, -1, 0.14, -0.98, 0.3, -0.8, 0.92, -0.4, 1, 0.5, 0, 0.7]), ballPaint(hex)));
    c.drawLine(x - w * 0.24, -52 - h * 0.72, x + w * 0.26, -52 - h * 0.7, stroke('#7A5A34', 1.8));
  }
  c.drawRect(rect(-80, -48, 160, 28), linePaint(-80, -48, 40, -20, ['#8DB8F2', '#2F78D8', '#2460B2']));
  for (const x of [-74, -26, 22, 70]) c.drawRect(rect(x - 3, -48, 8, 28), linePaint(x - 3, 0, x + 5, 0, ['#8FBCF4', '#2560B4']));
  c.drawRect(rect(-80, -39, 160, 6), fill('#FFFFFF', 0.85));
  block(c, -84, -24, 168, 8, 3, '#3A4254');
}
function cartWheel(c: C) {
  ball(c, 0, 0, 16, '#22252E');
  ball(c, 0, 0, 9.6, '#B9C0CC');
  for (let q = 0; q < 5; q++) c.drawLine(0, 0, Math.cos(q * 1.257) * 8.6, Math.sin(q * 1.257) * 8.6, stroke('#3A4050', 2.4));
  ball(c, 0, 0, 2.8, '#F4F6FA');
}
function sandbag(c: C, worn: boolean) {
  const hex = worn ? '#8E6A52' : '#C2492E';
  for (const x of [-16, 16]) c.drawLine(x, 4, 0, -16, stroke('#5A4A3A', 3));
  unit(c, 0, 35, 30, 35, () => c.drawPath(shape('bag', () => [-0.8, -0.94, 0, -1, 0.8, -0.94, 0.94, -0.3, 1, 0.5, 0.8, 0.92, 0, 1, -0.8, 0.92, -1, 0.5, -0.94, -0.3]), ballPaint(hex)));
  for (const [y, h] of [[18, 9], [42, 6]]) c.drawRect(rect(-28.6, y, 57.2, h), linePaint(-29, 0, 29, 0, ['#FFE49A', '#FFC52E', '#B07A12']));
  for (let y = 4; y < 66; y += 6) c.drawLine(-2, y, -2, y + 3, stroke('#5A1A10', 1.5, 0.6));
  ball(c, 0, -15, 4.4, '#C9CFDA');
}
function wingPath(c: C, hex: string) {
  poly(c, 'wing', [-12, 0, -4, -26, 12, -44, 26, -50, 22, -40, 34, -40, 26, -30, 34, -26, 22, -16, 14, 0], linePaint(0, -50, 0, 0, [lighter(hex, 0.36), hex, darker(hex, 0.3)]), false);
  for (const [x, y] of [[20, -36], [22, -26], [16, -16]]) c.drawLine(2, -8, x, y, stroke(darker(hex, 0.5), 1.3, 0.5));
}
function birdBody(c: C, hex: string) {
  poly(c, 'birdtail', [20, -6, 46, -14, 40, -4, 48, 2, 22, 6], linePaint(0, -12, 0, 6, [hex, darker(hex, 0.42)]), true);
  unit(c, 0, 0, 30, 14, () => c.drawPath(shape('birdbody', () => [-1, -0.2, -0.6, -0.85, 0.2, -0.95, 0.85, -0.3, 1, 0.1, 0.3, 0.92, -0.5, 0.9, -0.95, 0.4]), ballPaint(hex)));
  unit(c, -4, 6, 20, 6.4, () => c.drawCircle(0, 0, 1, pipePaint(lighter(hex, 0.5), 0.6)));
  ball(c, -27, -7, 12, hex, 11);
  poly(c, 'beak1', [-37, -10, -52, -4, -37, -3], linePaint(0, -10, 0, -3, ['#FFD98A', '#FFA31E']), true);
  poly(c, 'beak2', [-37, -3, -49, -2, -36, 1], fill('#D97A10'), true);
  c.drawCircle(-31, -10, 3.4, fill('#FFFFFF'));
  c.drawCircle(-32, -10, 2, fill('#14161C'));
  c.drawLine(-35, -14.6, -27.4, -13, stroke(darker(hex, 0.6), 1.8));
}

export function obstacle(c: C, r: Run, i: number, sx: number, gy: number, k: number, p: Pal, lowFx: boolean) {
  const o = r.lv.obs[i], cx = r.cx[i], knocked = r.hit[i];
  /** Dust behind something that rolls. */
  const dust = (x: number) => {
    if (r.on[i] && !lowFx) for (let q = 0; q < 3; q++) glow(c, x + ((r.t * 2 + q / 3) % 1) * 0.5 * k, gy - 0.06 * k, (0.1 + ((r.t * 2 + q / 3) % 1) * 0.14) * k, '#F2E8DA', 0.6 * (1 - ((r.t * 2 + q / 3) % 1)));
  };
  switch (o.k) {
    case 'hurdle':
      stamp(c, 'hurdleshadow', sx + 0.08 * k, gy, k, (s) => ground(s, 6, 34));
      stamp(c, 'hurdle', sx + 0.08 * k, gy, k, hurdle, { turn: knocked ? 1.22 : 0 });
      break;
    case 'tall':
      stamp(c, 'crates', sx, gy, k, (s) => {
        ground(s, 32, 50);
        crate(s, -75, '#B27A42', 1);
        crate(s, -150, '#C48C50', 7);
      });
      break;
    case 'wall':
      stamp(c, 'wall', sx, gy, k, wall);
      break;
    case 'bar': {
      const w = Math.round(o.w * 100);
      stamp(c, `bar${w}`, sx, gy, k, (s) => bar(s, w), { box: [-60, -340, w + 160, 400] });
      break;
    }
    case 'barrel':
      if (cx < r.x - 2.5) break; // rolled away behind the runner
      glow(c, sx + 0.05 * k, gy, 0.4 * k, '#04060F', 0.6, 0.06 * k);
      stamp(c, 'barrel', sx, gy - 0.31 * k, k, barrel, { turn: -(o.x - cx) / 0.31, box: [-40, -40, 80, 80] });
      stamp(c, 'barrellight', sx, gy - 0.31 * k, k, (s) => rollingLight(s, 31), { box: [-40, -40, 80, 80] });
      dust(sx + 0.3 * k);
      break;
    case 'bird':
    case 'high': {
      const by = gy - (o.k === 'bird' ? 1.25 : 2.35) * k + Math.sin(r.t * 6 + i) * 0.05 * k, flap = Math.sin(r.t * 18 + i);
      const hex = p.night ? mix(p.bird, '#9FB0E8', 0.42) : p.place === 7 ? '#7A6AC0' : p.bird;
      glow(c, sx, gy, 0.3 * k, '#04060F', 0.34, 0.05 * k);
      // the wings go up and down by stretching one drawing: the far one is behind the body
      const wing = (x: number, y: number, dark: number) => {
        const up = flap * 0.95 + 0.15;
        stamp(c, `wing${hex}${dark}${up < 0}`, sx + x * k, by + y * k, k, (s) => { if (up < 0) s.scale(1, -1); wingPath(s, darker(hex, dark)); }, { sy: Math.max(0.12, Math.abs(up)), box: [-40, -70, 100, 140] });
      };
      wing(0.04, -0.08, 0.35);
      stamp(c, `bird${hex}`, sx, by, k, (s) => birdBody(s, hex), { box: [-70, -40, 140, 80] });
      wing(-0.02, -0.03, 0);
      break;
    }
    case 'swing': {
      const bot = swingY(o, r.tOn[i]), sway = Math.sin(o.u * r.tOn[i] + o.w) * 0.25, top = 3.0;
      glow(c, sx + sway * k, gy, 0.42 * k, '#04060F', 0.3 + 0.4 * (1 - (bot - 0.1) / 1.8), 0.07 * k); // its shadow shows how low it is
      stamp(c, 'gallows', sx, gy, k, (s) => {
        for (const x of [-55, 55]) { ground(s, x + 8, 22, 0.5); tube(s, x + 8, DY, x + 8, -300, 5, 4.4, '#7E8798'); }
        tube(s, -66, -300, 76, -300, 7, 7, '#9AA3B4');
        for (const x of [-55, 55]) tube(s, x + 8, -270, x + 8 - Math.sign(x) * 28, -298, 3, 3, '#7E8798');
        ball(s, 0, -298, 8, '#5A6272');
      });
      const bx = sx + sway * k, by = gy - (bot + 0.7) * k;
      c.drawLine(sx, gy - top * k, bx, by - 0.15 * k, stroke('#6E5836', 0.05 * k));
      c.drawLine(sx, gy - top * k, bx, by - 0.15 * k, stroke('#D9C296', 0.025 * k));
      stamp(c, `bag${knocked}`, bx, by, k, (s) => sandbag(s, knocked), { box: [-50, -40, 100, 130] });
      break;
    }
    case 'cart': {
      if (cx < r.x - 3) break; // rolled away behind the runner
      glow(c, sx + 0.06 * k, gy, 1.05 * k, '#04060F', 0.62, 0.09 * k);
      for (const wx of [-0.46, 0.62]) stamp(c, 'cartwheel', sx + wx * k, gy - 0.22 * k, k * 0.9, cartWheel, { turn: -(o.x - cx) / 0.16, box: [-20, -20, 40, 40] });
      stamp(c, 'cart', sx, gy, k, cartBody);
      for (const wx of [-0.55, 0.55]) stamp(c, 'cartwheel', sx + wx * k, gy - 0.16 * k, k, cartWheel, { turn: -(o.x - cx) / 0.16, box: [-20, -20, 40, 40] });
      dust(sx + 0.8 * k);
      break;
    }
    case 'spring': {
      const sq = knocked ? 0.4 : 1;
      stamp(c, 'springbase', sx, gy, k, (s) => {
        ground(s, 48, 62);
        block(s, 2, -6, 88, 8, 3, '#3A4254');
      });
      stamp(c, 'coils', sx, gy - 0.05 * k, k, (s) => {
        for (const x of [24, 66]) for (let q = 0; q < 4; q++) tube(s, x - 13, -q * 3 - 1, x + 13, -q * 3 - 3, 1.7, 1.7, '#C9CFDA');
      }, { sy: sq });
      glow(c, sx + 0.45 * k, gy - 0.2 * k, 0.75 * k, '#C8FF4F', 0.35 + 0.15 * Math.sin(r.t * 5), 0.4 * k);
      stamp(c, 'springtop', sx, gy - (0.05 + 0.13 * sq) * k, k, (s) => {
        s.drawPath(outline([-2, -6, DX - 2, -14, 90 + DX, -14, 92, -6]), linePaint(0, 0, 92, 0, ['#F2FFC8', '#C8F24F']));
        block(s, -2, -7, 94, 9, 4, '#A6DE2E');
        for (const x of [22, 46, 70]) s.drawPath(outline([x - 8, -7.4, x + 4, -13.4, x + 14, -7.4, x + 6, -7.4, x + 3.6, -10, x, -7.4]), fill('#3F6A0E', 0.9));
      });
      break;
    }
    case 'gap':
      break;
  }
}

/** A gold coin that turns, or a heart. */
export function pickup(c: C, x: number, y: number, k: number, heart: boolean, t: number, seed: number) {
  if (heart) {
    const beat = 1 + 0.1 * Math.sin(t * 6);
    glow(c, x, y, 0.62 * k, '#FF4F7B', 0.55);
    stamp(c, 'heart', x, y, k * beat, (s) => {
      const h = () => [0, -14, 7, -23, 18, -25, 27, -17, 27, -5, 19, 8, 0, 25, -19, 8, -27, -5, -27, -17, -18, -25, -7, -23];
      poly(s, 'heart', h(), linePaint(-14, -24, 14, 22, ['#FF9AB4', '#FF3F6E', '#B0123E']), false);
      s.drawOval(rect(-20, -20, 12, 8), fill('#FFFFFF', 0.8));
      s.drawOval(rect(8, -19, 8, 5), fill('#FFFFFF', 0.4));
    }, { box: [-40, -40, 80, 80] });
    return;
  }
  const spin = Math.cos(t * 3.5 + seed * 0.7), w = Math.max(0.12, Math.abs(spin)), R = 0.19 * k, side = 0.035 * k * Math.sqrt(1 - spin * spin);
  // the thick edge behind the face
  unit(c, x + side, y, R * w, R, () => c.drawCircle(0, 0, 1, fill('#A8680E')));
  c.drawRect(rect(x, y - R, side, R * 2), linePaint(0, -1, 0, 1, ['#C98A1C', '#8A5208']));
  stamp(c, 'coin', x, y, k, (s) => {
    s.drawCircle(0, 0, 19, linePaint(-12, -15, 12, 15, ['#FFF3B0', '#FFCB2E', '#C27C0E']));
    s.drawCircle(0, 0, 14.4, linePaint(-10, -11, 10, 11, ['#D98F14', '#FFC62E', '#FFE88A']));
    s.drawPath(shape('coinstar', () => Array.from({ length: 10 }, (_, q) => { const a = -Math.PI / 2 + (q * Math.PI) / 5, r = q % 2 ? 4 : 9; return [Math.cos(a) * r, Math.sin(a) * r]; }).flat(), true), fill('#FFF6CC', 0.95));
  }, { sx: w, box: [-24, -24, 48, 48] });
  if (Math.sin(t * 3.5 + seed * 0.7) > 0.94) glow(c, x - R * 0.4, y - R * 0.5, R * 0.9, '#FFFFFF', 0.9);
}

/** The finish: two posts, a chequered banner in the wind, and a red tape that the runner breaks. */
export function finish(c: C, x: number, y: number, k: number, broken: number) {
  stamp(c, 'finish', x, y, k, (s) => {
    for (const [px, py] of [[34, DY - 4], [-14, 2]]) { ground(s, px, 24); tube(s, px, py, px, -300 + py, 5.4, 4.6, '#E4E8F0'); block(s, px - 10, py - 8, 20, 9, 3, '#5A6272'); ball(s, px, -304 + py, 8, '#FFC83D'); }
    // 7 × 4 squares on a cloth that bends a little
    const at = (u: number, v: number) => [-16 + u * 52 + 4 * Math.sin(v * 3), -296 + v * 58 + u * (DY - 6) + 5 * Math.sin(u * 6)];
    for (let q = 0; q < 7; q++) for (let w = 0; w < 4; w++) s.drawPath(outline([...at(q / 7, w / 4), ...at((q + 1) / 7, w / 4), ...at((q + 1) / 7, (w + 1) / 4), ...at(q / 7, (w + 1) / 4)]), fill((q + w) % 2 ? '#1A1C26' : mix('#FFFFFF', '#AEB8CC', q / 9)));
  });
  if (broken) {
    // the two loose ends fly forward
    c.drawLine(x - 0.14 * k, y - 1.1 * k, x + 0.7 * k * broken, y - (1.1 + 0.1 * broken) * k, stroke('#FF3B3B', 0.07 * k));
    c.drawLine(x + 0.34 * k, y - 1.28 * k, x + (0.34 + 0.8 * broken) * k, y - (1.28 - 0.3 * broken) * k, stroke('#D8281E', 0.06 * k));
  } else c.drawLine(x - 0.14 * k, y - 1.1 * k, x + 0.34 * k, y - 1.28 * k, stroke('#FF3B3B', 0.08 * k));
}

/** Endless: a gold flag where the best run ended. */
export function flag(c: C, x: number, y: number, k: number, t: number) {
  stamp(c, 'pole', x, y, k, (s) => { ground(s, 4, 26); tube(s, 0, 0, 0, -262, 4, 3, '#E4E8F0'); ball(s, 0, -266, 7, '#FFC83D'); });
  const pts: number[] = [], low: number[] = [];
  for (let q = 0; q <= 8; q++) {
    const u = q / 8, wave = Math.sin(t * 5 - u * 5) * 0.06 * u;
    pts.push(x + u * 0.95 * k, y - (2.58 - 0.2 * u + wave) * k);
    low.unshift(x + u * 0.95 * k, y - (2.05 + 0.2 * u + wave) * k);
  }
  c.save();
  c.drawPath(outline([...pts, ...low]), fill('#FFC83D'));
  for (let q = 0; q < 8; q += 1) c.drawPath(outline([pts[q * 2], pts[q * 2 + 1], pts[q * 2 + 2], pts[q * 2 + 3], low[14 - q * 2], low[15 - q * 2], low[16 - q * 2], low[17 - q * 2]]), fill(Math.sin(t * 5 - (q / 8) * 5) > 0 ? '#FFFFFF' : '#7A4A00', 0.22 * Math.abs(Math.sin(t * 5 - (q / 8) * 5))));
  c.restore();
}
