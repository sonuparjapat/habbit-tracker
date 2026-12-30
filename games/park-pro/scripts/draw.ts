/**
 * Draws the cars, trees and ground seen from above, for scripts/make-art.mjs. The finished pictures
 * go into assets/, so the game itself only shows small images and stays fast on simple phones.
 * Everything is in centimetres; a car's middle is (0, 0) and its front points up.
 * The light helper is shared with Hill Rush.
 */
import type { SkCanvas } from '@shopify/react-native-skia';
import { ball, block, darker, downPaint, fill, glow, glowPaint, leaves, lighter, linePaint, mix, outline, pipePaint, rect, rrect, shape, speckles, stroke, unit } from '../../hill-rush/src/components/light.ts';

export type Shape = 'hatch' | 'sedan' | 'suv' | 'pickup' | 'taxi' | 'van' | 'truck';
/** Length and width of each kind in centimetres. */
export const SIZE: Record<Shape, [number, number]> = { hatch: [390, 175], sedan: [450, 185], taxi: [450, 185], suv: [460, 192], pickup: [480, 192], van: [530, 200], truck: [700, 230] };

/** Half of an outline (x, y in parts of half the width and half the length), mirrored to the other side. */
const mirrored = (half: number[][], hw: number, hl: number) => {
  const right = half.map(([x, y]) => [x * hw, y * hl]);
  const left = half.filter(([x]) => x > 0).reverse().map(([x, y]) => [-x * hw, y * hl]);
  return [...right, ...left].flat();
};
const BODY: Record<Exclude<Shape, 'truck'>, number[][]> = {
  sedan: [[0, -1], [0.46, -0.985], [0.78, -0.94], [0.93, -0.84], [0.985, -0.62], [0.965, -0.2], [0.965, 0.2], [0.99, 0.55], [0.95, 0.84], [0.8, 0.96], [0.46, 0.995], [0, 1]],
  taxi: [[0, -1], [0.5, -0.985], [0.82, -0.94], [0.95, -0.84], [0.985, -0.62], [0.97, -0.2], [0.97, 0.2], [0.99, 0.55], [0.96, 0.84], [0.82, 0.96], [0.5, 0.995], [0, 1]],
  hatch: [[0, -1], [0.45, -0.98], [0.76, -0.92], [0.93, -0.79], [0.985, -0.56], [0.96, -0.1], [0.97, 0.3], [1, 0.6], [0.95, 0.88], [0.8, 0.975], [0.5, 1], [0, 1]],
  suv: [[0, -1], [0.6, -0.99], [0.88, -0.95], [0.97, -0.86], [1, -0.6], [0.98, -0.1], [0.98, 0.3], [1, 0.6], [0.98, 0.9], [0.9, 0.975], [0.6, 1], [0, 1]],
  pickup: [[0, -1], [0.6, -0.99], [0.87, -0.95], [0.97, -0.86], [1, -0.62], [0.98, -0.1], [0.98, 0.3], [1, 0.62], [0.98, 0.94], [0.93, 0.985], [0.6, 1], [0, 1]],
  van: [[0, -1], [0.55, -0.985], [0.85, -0.95], [0.96, -0.86], [1, -0.68], [1, -0.2], [1, 0.3], [1, 0.7], [0.99, 0.95], [0.94, 0.99], [0.6, 1], [0, 1]],
};
/** Where the cabin sits: bottom of the windscreen, front and back of the roof, bottom of the rear window. */
const CABIN: Record<Exclude<Shape, 'truck'>, [number, number, number, number]> = { sedan: [-0.42, -0.17, 0.3, 0.55], taxi: [-0.42, -0.17, 0.32, 0.56], hatch: [-0.44, -0.18, 0.56, 0.8], suv: [-0.48, -0.27, 0.72, 0.9], pickup: [-0.42, -0.2, 0.1, 0.2], van: [-0.74, -0.52, 0.95, 0.99] };

/** Paint that curves down at both sides of the car and shines on the shoulders. */
const lacquer = (hex: string, hw: number) =>
  linePaint(-hw, 0, hw, 0, [darker(hex, 0.62), darker(hex, 0.18), lighter(hex, 0.5), hex, lighter(hex, 0.1), hex, lighter(hex, 0.26), darker(hex, 0.3), darker(hex, 0.7)], 1, [0, 0.06, 0.13, 0.24, 0.46, 0.76, 0.86, 0.94, 1]);

const lamp = (c: SkCanvas, x: number, y: number, w: number, h: number, hex: string, side: number) => {
  // a slanted lamp glass with a bright middle
  const p = outline([x - (w / 2) * side, y - h * 0.62, x + (w / 2) * side, y + h * 0.2, x + (w / 2) * side, y + h * 0.75, x - (w / 2) * side, y + h * 0.15]);
  c.drawPath(p, fill('#20242B'));
  c.save();
  c.clipPath(p, 1, true);
  glow(c, x, y, w * 0.62, hex, 1, h * 1.1);
  glow(c, x - w * 0.1 * side, y, w * 0.24, '#FFFFFF', 0.95, h * 0.5);
  c.restore();
};

function mirrors(c: SkCanvas, hw: number, y: number, hex: string) {
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * hw * 0.99, y);
    c.rotate(s * -14, 0, 0);
    block(c, s > 0 ? -4 : -18, -6, 22, 12, 5, hex);
    c.drawLine(-9 * 1, 7, 9, 7, stroke('#0C1016', 2, 0.8));
    c.restore();
  }
}
/** Dark window glass with the sky mirrored in it. */
function glass(c: SkCanvas, pts: number[], y0: number, y1: number, shine = 1) {
  const p = outline(pts), hw = Math.max(...pts.filter((_, i) => i % 2 === 0));
  c.drawPath(p, linePaint(0, y0, 0, y1, ['#0B121C', '#27405A', '#0E1825']));
  c.save();
  c.clipPath(p, 1, true);
  c.drawPath(outline([-hw * 0.75, y1, -hw * 0.3, y0, hw * 0.06, y0, -hw * 0.38, y1]), fill('#BFE0FF', 0.26 * shine));
  c.drawPath(outline([-hw * 0.28, y1, hw * 0.15, y0, hw * 0.24, y0, -hw * 0.18, y1]), fill('#BFE0FF', 0.18 * shine));
  c.restore();
}
const seam = (c: SkCanvas, x0: number, y0: number, x1: number, y1: number, a = 0.4) => {
  c.drawLine(x0, y0, x1, y1, stroke('#05070C', 1.5, a));
  c.drawLine(x0 + 1.4, y0 + 1.4, x1 + 1.4, y1 + 1.4, stroke('#FFFFFF', 1, a * 0.45));
};

export function drawCar(c: SkCanvas, kind: Shape, hex: string, stripe?: string) {
  // black paint mirrors a lot of sky; without that, dark cars would vanish on the asphalt
  const n = parseInt(hex.slice(1), 16);
  if ((n >> 16) + ((n >> 8) & 255) + (n & 255) < 190) hex = mix(hex, '#93A6BF', 0.25);
  if (kind === 'truck') return drawTruck(c, hex);
  const [len, wid] = SIZE[kind], hl = len / 2, hw = wid / 2;
  const [y0, y1, y2, y3] = CABIN[kind].map((v) => v * hl);
  const body = shape('body-' + kind, () => mirrored(BODY[kind], hw, hl));
  // tyres just showing under the arches
  for (const s of [-1, 1]) for (const y of [-0.63, 0.6]) c.drawRRect(rrect(s * hw - 9, y * hl - 30, 18, 60, 6), fill('#101216'));
  mirrors(c, hw, y0 + (y1 - y0) * 0.45, hex);
  c.drawPath(body, lacquer(hex, hw));
  c.save();
  c.clipPath(body, 1, true);
  // the nose and tail bend down, away from the light
  c.drawRect(rect(-hw, -hl, wid, len), linePaint(0, -hl, 0, hl, ['#05070CB0', '#05070C00', '#FFFFFF22', '#05070C00', '#05070C00', '#05070CC0'], 1, [0, 0.045, 0.14, 0.26, 0.93, 1]));
  // racing stripes over the bonnet and the boot
  const stripes = (from: number, to: number, w: number) => {
    if (stripe) for (const s of [-1, 1]) c.drawRect(rect(s * hw * 0.2 - w / 2, from, w, to - from), linePaint(0, from, 0, to, [lighter(stripe, 0.12), stripe, darker(stripe, 0.16)]));
  };
  stripes(-hl, hl, hw * 0.2);
  // bonnet: two pressed lines and its edge
  const front = -hl * 0.9;
  for (const s of [-1, 1]) {
    seam(c, s * hw * 0.8, y0 - 4, s * hw * 0.74, front + 10, 0.42);
    c.drawPath(outline([s * hw * 0.5, y0, s * hw * 0.42, front + 14, s * hw * 0.47, front + 14, s * hw * 0.56, y0]), fill('#FFFFFF', 0.17));
    c.drawPath(outline([s * hw * 0.56, y0, s * hw * 0.47, front + 14, s * hw * 0.5, front + 14, s * hw * 0.61, y0]), fill('#05070C', 0.13));
  }
  seam(c, -hw * 0.74, front + 10, hw * 0.74, front + 10, 0.42);
  glow(c, -hw * 0.3, (y0 + front) / 2, hw * 0.62, '#FFFFFF', 0.28, (y0 - front) * 0.5);
  // grille and bumper
  c.drawRRect(rrect(-hw * 0.42, -hl + 3, hw * 0.84, 9, 4), fill('#0D1015', 0.85));
  for (let i = -3; i <= 3; i++) c.drawLine(i * hw * 0.11, -hl + 4, i * hw * 0.11, -hl + 11, stroke('#8D97A3', 1.2, 0.6));
  // doors
  for (const s of [-1, 1]) {
    const doors = kind === 'pickup' || kind === 'van' ? [y0 + 14, y2 * (kind === 'van' ? -0.12 : 1) + 6] : [y0 + 14, (y1 + y2) / 2 + 6, y2 + (y3 - y2) * 0.35];
    for (const y of doors) seam(c, s * hw * 0.86, y, s * hw, y, 0.55);
    for (const y of doors.slice(1)) c.drawRRect(rrect(s * hw * 0.945 - 2, y - 24, 4, 14, 2), fill('#E9EEF4', 0.75));
  }
  c.restore();

  if (kind === 'pickup') {
    // the open load bed
    const b0 = hl * 0.27, b1 = hl * 0.93, bw = hw * 0.8;
    c.drawRRect(rrect(-bw - 4, b0 - 4, bw * 2 + 8, b1 - b0 + 8, 10), fill(darker(hex, 0.45)));
    c.drawRRect(rrect(-bw, b0, bw * 2, b1 - b0, 7), linePaint(-bw, b0, bw, b1, ['#15181D', '#343A42', '#4A515B']));
    for (let i = -4; i <= 4; i++) c.drawLine(i * bw * 0.2, b0 + 8, i * bw * 0.2, b1 - 6, stroke('#0B0D11', 2.4, 0.55));
    c.drawRect(rect(-bw, b0, bw * 2, 20), linePaint(0, b0, 0, b0 + 20, ['#000000B0', '#00000000']));
    c.drawRect(rect(-bw, b0, 16, b1 - b0), linePaint(-bw, 0, -bw + 16, 0, ['#000000A0', '#00000000']));
  } else if (kind !== 'van' && kind !== 'suv' && kind !== 'hatch') {
    seam(c, -hw * 0.76, y3 + 6, hw * 0.76, y3 + 6, 0.4); // boot lid
    glow(c, -hw * 0.2, (y3 + hl * 0.95) / 2, hw * 0.55, '#FFFFFF', 0.24, (hl * 0.95 - y3) * 0.42);
  }

  // the cabin: dark glass all round, then the pillars and the roof on top
  const gw = hw * 0.85, rw = hw * (kind === 'suv' || kind === 'van' ? 0.76 : 0.68), bow = hl * 0.035;
  if (kind === 'van') {
    glass(c, [-gw, y0 + bow, -gw * 0.5, y0 - bow * 0.4, 0, y0 - bow, gw * 0.5, y0 - bow * 0.4, gw, y0 + bow, rw, y1, -rw, y1], y0 - bow, y1);
    const r = rrect(-rw - 6, y1 - 2, rw * 2 + 12, y2 - y1 + 2, 14);
    c.drawRRect(r, linePaint(-rw, 0, rw, 0, [darker(hex, 0.3), lighter(hex, 0.45), hex, lighter(hex, 0.12), darker(hex, 0.34)], 1, [0, 0.12, 0.34, 0.66, 1]));
    for (let i = 0; i < 7; i++) {
      const y = y1 + 34 + i * ((y2 - y1 - 60) / 6);
      c.drawRRect(rrect(-rw * 0.86, y, rw * 1.72, 7, 3), fill('#05070C', 0.16));
      c.drawRRect(rrect(-rw * 0.86, y - 3, rw * 1.72, 3.4, 1.7), fill('#FFFFFF', 0.3));
    }
    if (stripe) for (const s of [-1, 1]) c.drawRect(rect(s * hw * 0.2 - hw * 0.1, y1 + 4, hw * 0.2, y2 - y1 - 14), fill(stripe, 0.92));
  } else {
    const cabin = [-gw, y0 + bow, -gw * 0.5, y0 - bow * 0.4, 0, y0 - bow, gw * 0.5, y0 - bow * 0.4, gw, y0 + bow, gw * 1.03, (y1 + y2) / 2, gw * 0.96, y3 - bow * 0.4, gw * 0.5, y3 + bow * 0.4, 0, y3 + bow * 0.7, -gw * 0.5, y3 + bow * 0.4, -gw * 0.96, y3 - bow * 0.4, -gw * 1.03, (y1 + y2) / 2];
    c.drawPath(outline(cabin), stroke('#05070C', 5, 0.55));
    glass(c, cabin, y0 - bow, y3 + bow, 0.0);
    // windscreen and rear window, each with its own mirrored sky
    glass(c, [-gw * 0.94, y0 + bow, 0, y0 - bow * 0.8, gw * 0.94, y0 + bow, rw * 0.97, y1, -rw * 0.97, y1], y0 - bow, y1);
    glass(c, [-rw * 0.95, y2, rw * 0.95, y2, gw * 0.88, y3 - bow * 0.3, 0, y3 + bow * 0.4, -gw * 0.88, y3 - bow * 0.3], y2, y3, 0.7);
    // wipers
    for (const x of [-0.5, 0.12]) c.drawLine(x * gw, y0 + 1, (x + 0.42) * gw, y0 + (y1 - y0) * 0.34, stroke('#04060A', 2.4, 0.85));
    // pillars
    const paint = mix(hex, '#05070C', 0.22);
    for (const s of [-1, 1]) {
      c.drawLine(s * gw * 0.96, y0 + bow, s * rw * 0.96, y1 + 4, stroke(paint, 7));
      c.drawLine(s * gw * 0.93, y3 - bow * 0.5, s * rw * 0.96, y2 - 4, stroke(paint, 8));
      if (kind !== 'pickup') c.drawLine(s * gw, (y1 + y2) / 2 + 4, s * rw * 0.96, (y1 + y2) / 2 + 4, stroke(paint, 6));
    }
    // the roof
    const roof = rrect(-rw, y1 - 3, rw * 2, y2 - y1 + 6, rw * 0.24);
    c.drawRRect(rrect(-rw - 2, y1 - 1, rw * 2 + 4, y2 - y1 + 7, rw * 0.26), fill('#05070C', 0.35));
    c.drawRRect(roof, linePaint(-rw, 0, rw, 0, [darker(hex, 0.22), lighter(hex, 0.46), hex, lighter(hex, 0.08), darker(hex, 0.3)], 1, [0, 0.12, 0.36, 0.66, 1]));
    c.save();
    c.clipRRect(roof, 1, true);
    if (stripe) for (const s of [-1, 1]) c.drawRect(rect(s * hw * 0.2 - hw * 0.1, y1 - 4, hw * 0.2, y2 - y1 + 8), linePaint(0, y1, 0, y2, [lighter(stripe, 0.2), stripe, darker(stripe, 0.12)]));
    glow(c, -rw * 0.4, y1 + (y2 - y1) * 0.24, rw * 0.8, '#FFFFFF', 0.42, (y2 - y1) * 0.3);
    c.drawRect(rect(-rw, y1 + (y2 - y1) * 0.72, rw * 2, (y2 - y1) * 0.32), linePaint(0, y1 + (y2 - y1) * 0.72, 0, y2 + 4, ['#05070C00', '#05070C48']));
    c.restore();
    if (kind === 'suv') {
      // roof rails with cross bars
      for (const y of [0.22, 0.72]) c.drawRRect(rrect(-rw * 0.86, y1 + (y2 - y1) * y, rw * 1.72, 7, 3), fill('#14181E'));
      for (const s of [-1, 1]) unit(c, s * rw * 0.86, (y1 + y2) / 2, 4, (y2 - y1) * 0.42, () => c.drawRRect(rrect(-1, -1, 2, 2, 1, 0.06), linePaint(-1, 0, 1, 0, ['#59626D', '#D9E0E8', '#2A3038'])));
    } else if (kind === 'sedan' || kind === 'hatch') {
      // a glass sunroof
      if (!stripe) {
        const sy = y1 + (y2 - y1) * 0.12, sh = (y2 - y1) * 0.36;
        c.drawRRect(rrect(-rw * 0.56, sy, rw * 1.12, sh, 7), linePaint(-rw * 0.5, sy, rw * 0.5, sy + sh, ['#4A6A88', '#16222F', '#0B121B']));
        c.drawRRect(rrect(-rw * 0.56, sy, rw * 1.12, sh, 7), stroke('#05070C', 2, 0.6));
      }
      block(c, -4, y2 - 20, 8, 15, 4, '#14181E'); // aerial
    }
    if (kind === 'taxi') {
      // the sign on the roof, and the chequered band
      const w = rw * 1.05, y = (y1 + y2) / 2 - 14;
      c.drawRRect(rrect(-w / 2 + 4, y + 6, w, 28, 6), fill('#05070C', 0.35));
      c.drawRRect(rrect(-w / 2, y, w, 28, 6), linePaint(0, y, 0, y + 28, ['#FFFFFF', '#FFF3C4', '#D9C27A']));
      for (let i = 0; i < 8; i++) for (const r of [0, 1]) if ((i + r) % 2) c.drawRect(rect(-w / 2 + 6 + (i * (w - 12)) / 8, y + 7 + r * 7, (w - 12) / 8, 7), fill('#15181D'));
      for (const s of [-1, 1]) for (let i = 0; i < 18; i++) c.drawRect(rect(s * hw * 0.89 - 3.5 + (i % 2) * 3.5, -hl * 0.36 + i * hl * 0.05, 3.5, hl * 0.05), fill('#15181D', 0.85));
    }
  }
  // lights
  const ly = -hl * (kind === 'hatch' ? 0.915 : 0.935);
  for (const s of [-1, 1]) {
    lamp(c, s * hw * 0.68, ly, hw * 0.4, 12, '#FFF3C8', s);
    const by = hl * 0.955;
    c.drawRRect(rrect(s * hw * 0.66 - hw * 0.19, by - 7, hw * 0.38, 12, 5), linePaint(0, by - 7, 0, by + 5, ['#7A0F0C', '#F0382C', '#8E1510']));
    glow(c, s * hw * 0.66, by - 1, hw * 0.16, '#FF9A86', 0.85, 5);
  }
  c.drawRRect(rrect(-hw * 0.24, hl * 0.965, hw * 0.48, 8, 2), fill('#E8E6DC', 0.9)); // number plate
}

/** A lorry: a coloured cab in front and a ribbed cargo box behind. */
function drawTruck(c: SkCanvas, hex: string) {
  const [len, wid] = SIZE.truck, hl = len / 2, hw = wid / 2, cab = -hl + 165;
  for (const s of [-1, 1]) for (const y of [-0.72, 0.42, 0.66]) c.drawRRect(rrect(s * hw - 11, y * hl - 40, 22, 80, 7), fill('#101216'));
  c.drawRect(rect(-hw * 0.5, cab - 20, hw, 60), fill('#1A1E24')); // the frame between cab and box
  mirrors(c, hw * 0.97, -hl + 62, '#2A3038');
  const r = rrect(-hw * 0.96, -hl, hw * 1.92, 158, 30);
  c.drawRRect(r, lacquer(hex, hw * 0.96));
  c.save();
  c.clipRRect(r, 1, true);
  c.drawRect(rect(-hw, -hl, wid, 160), linePaint(0, -hl, 0, -hl + 160, ['#05070CB0', '#05070C00', '#05070C00', '#05070C90'], 1, [0, 0.12, 0.86, 1]));
  c.restore();
  glass(c, [-hw * 0.84, -hl + 38, 0, -hl + 22, hw * 0.84, -hl + 38, hw * 0.72, -hl + 72, -hw * 0.72, -hl + 72], -hl + 22, -hl + 72);
  // wind deflector on the cab roof
  c.drawRRect(rrect(-hw * 0.66, -hl + 80, hw * 1.32, 64, 16), linePaint(0, -hl + 80, 0, -hl + 144, [darker(hex, 0.2), lighter(hex, 0.45), hex]));
  for (const x of [-0.42, -0.14, 0.14, 0.42]) ball(c, x * hw, -hl + 88, 6, '#FFC24D');
  for (const s of [-1, 1]) lamp(c, s * hw * 0.7, -hl + 13, hw * 0.34, 11, '#FFF3C8', s);
  // the box
  const y0 = cab + 14, h = hl - y0;
  c.drawRRect(rrect(-hw, y0, wid, h, 9), linePaint(-hw, 0, hw, 0, ['#A9AEB3', '#FFFFFF', '#EEF0F0', '#D9DCDD', '#8F959B'], 1, [0, 0.07, 0.4, 0.86, 1]));
  for (const s of [-1, 1]) c.drawRect(rect(s * hw * 0.34 - hw * 0.12, y0, hw * 0.24, h), linePaint(0, y0, 0, hl, [lighter(hex, 0.2), hex, darker(hex, 0.2)], 0.92));
  for (let i = 1; i < 12; i++) {
    const y = y0 + (i * h) / 12;
    c.drawRect(rect(-hw + 6, y, wid - 12, 4), fill('#05070C', 0.13));
    c.drawRect(rect(-hw + 6, y - 3, wid - 12, 3), fill('#FFFFFF', 0.55));
  }
  c.drawRect(rect(-hw, hl - 26, wid, 26), linePaint(0, hl - 26, 0, hl, ['#05070C00', '#05070C80']));
  c.drawRRect(rrect(-hw + 1, y0 + 1, wid - 2, h - 2, 9), stroke('#6E757C', 3, 0.8));
  for (const s of [-1, 1]) c.drawRRect(rrect(s * hw * 0.78 - 17, hl - 10, 34, 9, 3), fill('#E2352A'));
}

/** The soft outline a car throws on the ground (moved aside by the game, always away from the sun). */
export function drawCarShadow(c: SkCanvas, kind: Shape) {
  const [len, wid] = SIZE[kind];
  for (let i = 0; i < 9; i++) c.drawRRect(rrect(-wid / 2 - 10 + i * 3, -len / 2 - 10 + i * 3, wid + 20 - i * 6, len + 20 - i * 6, 46 - i * 2), fill('#060A14', 0.085));
}

// ---------- things around the car park (each with its own shadow, light from the upper left) ----------
const wob = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const TREES = [['#2F6B33', '#5FA647', '#9BD067'], ['#2A5F45', '#4B936A', '#8CCB99'], ['#54702A', '#87A63C', '#C8D966'], ['#A34E72', '#DE86A6', '#FFD0DE']];
/** The crown of a tree from above, about 100 cm in every direction. */
export function drawTree(c: SkCanvas, kind: number) {
  const [dark, mid, light] = TREES[kind];
  glow(c, 26, 32, 116, '#060A14', 0.62);
  c.save();
  c.scale(100, 100);
  c.drawPath(leaves(kind), fill(dark));
  c.restore();
  // bunches of leaves: the lower ring first, the top of the tree last
  const ring = (n: number, r: number, size: number, hex: string, seed: number) => {
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2 + wob(seed + i) * 0.7, d = r * (0.86 + wob(seed + i * 3) * 0.26), x = Math.cos(t) * d, y = Math.sin(t) * d;
      const face = (-x - y) / 150; // bunches on the sunny side are brighter
      const col = face > 0 ? mix(hex, light, Math.min(0.75, face)) : mix(hex, dark, Math.min(0.75, -face));
      c.save();
      c.translate(x, y);
      c.rotate(wob(seed + i * 7) * 360, 0, 0);
      c.scale(size, size);
      c.drawPath(leaves(i), fill(mix(dark, '#0A1A12', 0.45), 0.6));
      c.translate(-0.09, -0.12);
      c.scale(0.93, 0.93);
      c.drawPath(leaves(i + 1), fill(col));
      c.restore();
      glow(c, x - size * 0.3, y - size * 0.34, size * 0.62, light, 0.55);
    }
  };
  ring(12, 70, 29, mix(dark, mid, 0.55), kind * 50 + 1);
  ring(9, 44, 30, mid, kind * 50 + 200);
  ring(5, 17, 29, mix(mid, light, 0.35), kind * 50 + 400);
  c.save();
  c.scale(86, 86);
  c.drawPath(speckles(), fill(light, 0.5));
  c.restore();
}
/** A round garden bush; kinds 1 and 2 have flowers. */
export function drawBush(c: SkCanvas, kind: number) {
  const [dark, mid, light] = TREES[kind === 2 ? 1 : 0];
  glow(c, 16, 20, 104, '#060A14', 0.55);
  c.save();
  c.scale(88, 88);
  c.drawPath(leaves(kind + 1), fill(dark));
  c.restore();
  for (let i = 0; i < 15; i++) {
    const t = i * 2.4, d = 68 * Math.sqrt(i / 15), x = Math.cos(t) * d, y = Math.sin(t) * d;
    c.save();
    c.translate(x, y);
    c.scale(28, 28);
    c.drawPath(leaves(i), fill(mix(mid, x + y > 0 ? dark : light, Math.min(0.6, Math.abs(x + y) / 130))));
    c.restore();
    glow(c, x - 8, y - 9, 18, light, 0.5);
  }
  if (kind) for (let i = 0; i < 13; i++) {
    const t = i * 2.4 + 1, d = 74 * Math.sqrt((i + 0.4) / 13), x = Math.cos(t) * d, y = Math.sin(t) * d, hex = kind === 1 ? ['#FFD94A', '#FFFFFF'][i % 2] : ['#FF6F91', '#FFC1D4'][i % 2];
    for (let k = 0; k < 5; k++) ball(c, x + Math.cos(k * 1.257) * 5.4, y + Math.sin(k * 1.257) * 5.4, 4.6, hex);
    ball(c, x, y, 3.2, '#C8821E');
  }
}
export function drawLamp(c: SkCanvas) {
  glow(c, 0, 0, 98, '#FFE9A0', 0.5);
  c.drawLine(10, 14, 62, 72, stroke('#060A14', 9, 0.3)); // the pole's shadow
  ball(c, 0, 0, 24, '#3A424D');
  ball(c, 0, 0, 15, '#FFF0B8');
  glow(c, -3, -4, 12, '#FFFFFF', 0.95);
}
/** A traffic cone from above: a square foot, an orange cone and its white band. */
export function drawCone(c: SkCanvas) {
  glow(c, 22, 26, 74, '#060A14', 0.7);
  c.drawRRect(rrect(-50, -50, 100, 100, 16), fill('#5E1F05'));
  c.drawRRect(rrect(-47, -47, 94, 94, 14), linePaint(-47, -47, 47, 47, ['#FF9A4A', '#F2641A', '#C4480C']));
  // seen from a little to one side, so it stands up: every ring is smaller and leans to the upper left
  for (let i = 0; i <= 26; i++) {
    const t = i / 26, white = t > 0.2 && t < 0.62;
    ball(c, -t * 20, -t * 24, 42 * (1 - t) + 8 * t, white ? '#FFFFFF' : '#FF6A1A');
  }
}
export function drawPillar(c: SkCanvas) {
  c.drawRRect(rrect(-30, -28, 92, 92, 12), fill('#060A14', 0.22));
  c.drawRRect(rrect(-38, -36, 92, 92, 10), fill('#060A14', 0.25));
  c.drawRRect(rrect(-50, -50, 100, 100, 9), linePaint(-50, -50, 50, 50, ['#F0EDE4', '#B9B5AA', '#837F76']));
  // yellow and black corner guards
  c.save();
  c.clipRRect(rrect(-50, -50, 100, 100, 9), 1, true);
  c.drawRRect(rrect(-50, -50, 100, 100, 9), stroke('#F2BE22', 24));
  for (let i = -9; i < 10; i++) c.drawPath(outline([i * 24, -50, i * 24 + 11, -50, i * 24 - 89, 50, i * 24 - 100, 50]), fill('#15171B', 0.85));
  c.drawRRect(rrect(-38, -38, 76, 76, 5), linePaint(-38, -38, 38, 38, ['#E9E6DD', '#BDB9AF', '#96928A']));
  c.restore();
}
export function drawCoin(c: SkCanvas) {
  glow(c, 0, 0, 100, '#FFC83D', 0.7);
  glow(c, 12, 16, 64, '#060A14', 0.5);
  ball(c, 0, 0, 52, '#C98A0B');
  ball(c, -2, -2, 46, '#FFC83D');
  c.drawCircle(-1, -1, 36, stroke('#A86C06', 4, 0.7));
  const star: number[] = [];
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 26, t = (i * Math.PI) / 5 - Math.PI / 2; star.push(Math.cos(t) * r, Math.sin(t) * r); }
  c.save(); c.translate(2, 3); c.drawPath(outline(star), fill('#8A5A0B')); c.restore();
  c.drawPath(outline(star), linePaint(-20, -20, 20, 20, ['#FFFFFF', '#FFE58A']));
}

// ---------- ground ----------
/** A square of asphalt that fits against itself on every side. */
export function drawAsphalt(c: SkCanvas, S: number) {
  c.save();
  c.clipRect(rect(0, 0, S, S), 1, false);
  c.drawRect(rect(0, 0, S, S), fill('#5A616A'));
  const wrap = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) draw(x + dx, y + dy);
  };
  for (let i = 0; i < 26; i++) { // lighter and darker, worn patches
    const x = wob(i) * S, y = wob(i + 90) * S, r = S * (0.12 + wob(i + 40) * 0.16);
    wrap(x, y, r, (a, b) => glow(c, a, b, r, i % 2 ? '#7B838D' : '#3D434B', 0.24));
  }
  for (let i = 0; i < 9000; i++) { // little stones
    const v = wob(i * 1.3 + 7), x = wob(i * 2.1) * S, y = wob(i * 3.7 + 5) * S;
    c.drawCircle(x, y, 0.5 + wob(i * 5.3) * 0.9, fill(v > 0.5 ? '#AEB6BF' : '#23282E', 0.12 + 0.3 * wob(i * 7.7)));
  }
  c.restore();
}
/** Paving slabs, also fitting on every side. n slabs across. */
export function drawPaving(c: SkCanvas, S: number, n: number) {
  c.drawRect(rect(0, 0, S, S), fill('#8F897C'));
  const s = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = wob(i * 13 + j * 57), hex = mix('#D8D2C5', k > 0.5 ? '#C2BAAA' : '#E6E1D6', Math.abs(k - 0.5) * 1.7), x = i * s + 1.2, y = j * s + 1.2, w = s - 2.4;
    c.drawRRect(rrect(x, y, w, w, 3), linePaint(x, y, x + w, y + w, [lighter(hex, 0.35), hex, darker(hex, 0.1)]));
    c.drawLine(x + 2, y + 1, x + w - 2, y + 1, stroke('#FFFFFF', 1.4, 0.5));
    for (let q = 0; q < 22; q++) c.drawCircle(x + wob(q + i * 9 + j * 31) * w, y + wob(q * 3 + i * 7 + j * 11) * w, 0.7, fill('#6E6758', 0.3));
  }
}
export function drawStain(c: SkCanvas) {
  for (const [x, y, r, a] of [[0, 0, 88, 0.55], [26, 14, 48, 0.5], [-36, 20, 34, 0.45], [48, -34, 14, 0.6], [-10, -62, 10, 0.55]]) glow(c, x, y, r, '#0A0C10', a, r * 0.78);
  glow(c, -12, -8, 34, '#6A7C9A', 0.28, 20);
}
export function drawCrack(c: SkCanvas) {
  let x = -92, y = 4;
  for (let i = 0; i < 24; i++) {
    const nx = x + 7.8, ny = y + (wob(i * 3) - 0.5) * 20;
    c.drawLine(x, y + 1.6, nx, ny + 1.6, stroke('#AAB2BB', 1.6, 0.35));
    c.drawLine(x, y, nx, ny, stroke('#14171B', 1 + 2 * Math.sin((i / 24) * Math.PI), 0.8));
    if (i % 7 === 4) c.drawLine(nx, ny, nx + 14, ny + (wob(i) - 0.5) * 60, stroke('#14171B', 1.4, 0.65));
    x = nx; y = ny;
  }
}
/** Two dark curved tyre marks. */
export function drawSkid(c: SkCanvas) {
  for (const s of [-1, 1]) for (let i = 0; i < 40; i++) {
    const t = i / 40, a = Math.sin(t * Math.PI) * 0.34, at = (q: number) => [Math.cos(q * 1.1 + 2.4) * (130 + s * 20) + 95, Math.sin(q * 1.1 + 2.4) * (130 + s * 20) - 20];
    const [x0, y0] = at(t), [x1, y1] = at(t + 1 / 38);
    c.drawLine(x0, y0, x1, y1, stroke('#0B0D11', 10, a));
  }
}
export function drawDrain(c: SkCanvas) {
  glow(c, 0, 0, 74, '#060A14', 0.4);
  ball(c, 0, 0, 46, '#59616B');
  c.drawCircle(0, 0, 39, linePaint(-39, -39, 39, 39, ['#7C8692', '#444B54', '#2F353C']));
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.hypot(i, j) < 3.4) block(c, i * 10 - 3, j * 10 - 3, 6, 6, 2, (i + j) & 1 ? '#8A949F' : '#5C656F');
}
export { downPaint, fill, glow, glowPaint, linePaint, pipePaint, rect, rrect, unit, wob, ball, block, stroke, outline, darker, lighter, mix };
