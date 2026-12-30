/**
 * The ground of the eight worlds, seen from above at night. One big piece of ground is drawn once
 * per world (see `stamp`) and repeated. Decorations are dim and flat on purpose: only monsters,
 * gems and shots may shine, so nobody runs from a stone or towards a mushroom.
 * Everything here is drawn in world units.
 */
import { Skia, type SkCanvas, type SkImage } from '@shopify/react-native-skia';
import { ballPaint, darker, fill, glow, leaves, lighter, linePaint, mix, outline, rock, stamp, stroke, unit } from './light.ts';

type C = SkCanvas;
/** 0..1 from a number: the same input always gives the same answer, so decorations stay put. */
export const spot = (n: number) => {
  const t = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return t - Math.floor(t);
};

/** base = the ground, vein = cracks and light in it, stone = rocks lying on it. */
export const LAND = [
  { base: '#2B2552', vein: '#8F7BFF', stone: '#4A4186' }, // Violet Rift
  { base: '#33201F', vein: '#FF7A2E', stone: '#4C3330' }, // Ember Wastes
  { base: '#2C4766', vein: '#BFE9FF', stone: '#5C82A6' }, // Frost Nebula
  { base: '#1F3A2A', vein: '#8FE05A', stone: '#3B5A3E' }, // Toxic Bloom
  { base: '#55432B', vein: '#D9B36A', stone: '#75603F' }, // Golden Dunes
  { base: '#46222F', vein: '#E0607A', stone: '#6B3947' }, // Crimson Moon
  { base: '#17395A', vein: '#7FD0E8', stone: '#3A5F80' }, // Deep Ocean
  { base: '#25253E', vein: '#C9B8FF', stone: '#45456A' }, // Starfall Void
];
const T = 560; // one piece of ground is this big

/** Many small ovals in one path (x, y, rx, ry …): costs one drawing call. */
function dots(list: number[], sides = 7) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(0, 0);
  for (let i = 0; i < list.length; i += 4) {
    for (let q = 0; q < sides; q++) {
      const a = (q / sides) * Math.PI * 2, x = list[i] + Math.cos(a) * list[i + 2], y = list[i + 1] + Math.sin(a) * list[i + 3];
      if (q) pb.lineTo(x, y);
      else pb.moveTo(x, y);
    }
    pb.close();
  }
  return pb.build();
}
/** Many bent lines in one path. Each line is a list x, y, x, y … */
function lines(list: number[][]) {
  const pb = Skia.PathBuilder.Make();
  for (const l of list) {
    pb.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) pb.lineTo(l[i], l[i + 1]);
  }
  return pb.build();
}
/** Draws a thing again on the other side when it crosses the edge, so the pieces of ground fit together. */
function wrap(x: number, y: number, r: number, draw: (x: number, y: number) => void) {
  for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) if (x + dx > -r && x + dx < T + r && y + dy > -r && y + dy < T + r) draw(x + dx, y + dy);
}
/** A crack that wanders over the ground, with a branch. It stays inside the piece. */
function crack(seed: number, long: number): number[][] {
  let x = 60 + spot(seed) * (T - 120), y = 60 + spot(seed * 2.3) * (T - 120), a = spot(seed * 3.7) * 6.28;
  const main = [x, y], side: number[] = [];
  for (let i = 0; i < long; i++) {
    a += (spot(seed + i * 5.1) - 0.5) * 1.5;
    x = Math.max(8, Math.min(T - 8, x + Math.cos(a) * 17));
    y = Math.max(8, Math.min(T - 8, y + Math.sin(a) * 17));
    main.push(x, y);
    if (i === Math.floor(long / 2)) side.push(x, y, x + Math.cos(a + 1) * 15, y + Math.sin(a + 1) * 15, x + Math.cos(a + 0.7) * 32, y + Math.sin(a + 0.7) * 32);
  }
  return side.length ? [main, side] : [main];
}

function piece(c: C, world: number) {
  const { base, vein, stone } = LAND[world];
  // uneven light and dark patches: hills and hollows
  for (let i = 0; i < 16; i++) {
    const r = 60 + 80 * spot(i * 1.9 + world), hex = i % 2 ? darker(base, 0.55) : lighter(base, 0.16);
    wrap(spot(i * 3.1 + world) * T, spot(i * 7.7 + world) * T, r, (x, y) => glow(c, x, y, r, hex, i % 2 ? 0.55 : 0.4, r * 0.72));
  }
  // grains and small stones, each with a bright and a dark side
  const lo: number[] = [], hi: number[] = [];
  for (let i = 0; i < 150; i++) {
    const x = 4 + spot(i * 1.31 + world * 9) * (T - 8), y = 4 + spot(i * 2.71 + world * 5) * (T - 8), r = 0.7 + 1.9 * spot(i * 4.1) ** 3;
    lo.push(x + r * 0.4, y + r * 0.5, r * 1.2, r);
    hi.push(x, y, r, r * 0.8);
  }
  c.drawPath(dots(lo, 5), fill(darker(base, 0.75), 0.6));
  c.drawPath(dots(hi, 5), fill(lighter(stone, 0.2), 0.75));

  switch (world) {
    case 0:
    case 1:
    case 2: {
      const all = Array.from({ length: world === 1 ? 9 : 6 }, (_, i) => crack(i * 13.7 + world * 31, world === 1 ? 13 : 9)).flat(), p = lines(all);
      if (world === 1) {
        c.drawPath(p, stroke('#FF5A1E', 13, 0.05));
        c.drawPath(p, stroke('#160A0A', 6, 0.9));
        c.drawPath(p, stroke('#7A2A16', 3, 0.42));
        c.drawPath(p, stroke('#C06A38', 1, 0.24));
      } else {
        c.save();
        c.translate(1, 1.4);
        c.drawPath(p, stroke(lighter(base, 0.5), 1.4, 0.4));
        c.restore();
        c.drawPath(p, stroke(darker(base, 0.75), 2.2, 0.8));
        if (world === 0) c.drawPath(p, stroke(vein, 0.8, 0.45));
      }
      if (world === 2) for (let i = 0; i < 9; i++) wrap(spot(i * 5.3) * T, spot(i * 9.7) * T, 60, (x, y) => unit(c, x, y, 34 + 26 * spot(i), 16 + 14 * spot(i * 3), () => c.drawPath(leaves(i), linePaint(0, -1, 0.2, 1, ['#9DBAD6', '#5F83A8'], 0.2))));
      break;
    }
    case 3: {
      // swamp: moss and still puddles
      const moss: number[] = [];
      for (let i = 0; i < 190; i++) moss.push(6 + spot(i * 1.7) * (T - 12), 6 + spot(i * 3.9) * (T - 12), 1.4 + 3 * spot(i * 2.2), 1 + 2 * spot(i * 5.2));
      c.drawPath(dots(moss, 6), fill(lighter('#3E6B34', 0.05), 0.5));
      for (let i = 0; i < 7; i++)
        wrap(spot(i * 6.1 + 2) * T, spot(i * 4.3 + 7) * T, 60, (x, y) => {
          const w = 26 + 24 * spot(i * 2), h = w * 0.56;
          unit(c, x, y, w + 3, h + 3, () => c.drawPath(leaves(i), fill('#0E1D14', 0.75)));
          unit(c, x, y, w, h, () => c.drawPath(leaves(i), linePaint(-0.4, -1, 0.4, 1, ['#2F6E48', '#16402A', '#1D5636'], 0.9)));
          c.drawOval(Skia.XYWHRect(x - w * 0.5, y - h * 0.5, w * 0.5, h * 0.2), fill('#C9FFD0', 0.2));
        });
      break;
    }
    case 4:
    case 6: {
      // ripples in the sand; under water, light dances on them
      const up: number[][] = [], down: number[][] = [];
      for (let y = 0; y < T; y += 20) {
        const l: number[] = [];
        for (let x = 0; x <= T; x += 20) l.push(x, y + 7 * Math.sin((x / T) * Math.PI * 4 + y * 0.09) + 4 * Math.sin((x / T) * Math.PI * 10 + y * 0.31));
        up.push(l);
        down.push(l.map((v, i) => (i % 2 ? v + 3 : v)));
      }
      c.drawPath(lines(down), stroke(darker(base, 0.6), 3.4, 0.32));
      c.drawPath(lines(up), stroke(lighter(base, 0.45), 1.7, 0.32));
      if (world === 6) {
        const net = Array.from({ length: 12 }, (_, i) => crack(i * 7.3 + 90, 7)).flat();
        c.drawPath(lines(net), stroke('#8FE4F4', 7, 0.05));
        c.drawPath(lines(net), stroke('#BFF4FF', 2, 0.13));
      }
      break;
    }
    case 5:
      // craters: a dark hollow with a lit far wall and a raised rim
      for (let i = 0; i < 12; i++) {
        const r = i < 4 ? 32 + 16 * spot(i) : 8 + 12 * spot(i);
        wrap(spot(i * 6.7 + 1) * T, spot(i * 3.3 + 4) * T, r + 8, (x, y) => {
          c.drawCircle(x - r * 0.05, y - r * 0.05, r * 1.12, fill(lighter(base, 0.28), 0.5));
          c.drawCircle(x, y, r, linePaint(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7, [darker(base, 0.72), darker(base, 0.36), lighter(base, 0.26)]));
        });
      }
      break;
    default: {
      // polished dark tiles with worn edges and sparks of stars in them
      const s = 70, dark: number[][] = [], light: number[][] = [];
      for (let i = 0; i <= T / s; i++) {
        dark.push([i * s, 0, i * s, T], [0, i * s, T, i * s]);
        light.push([i * s + 1.6, 0, i * s + 1.6, T], [0, i * s + 1.6, T, i * s + 1.6]);
      }
      for (let i = 0; i < 22; i++) c.drawRect(Skia.XYWHRect(Math.floor(spot(i) * 8) * s, Math.floor(spot(i * 3.3) * 8) * s, s, s), fill(i % 2 ? darker(base, 0.6) : lighter(base, 0.22), 0.25));
      c.drawPath(lines(light), stroke(lighter(base, 0.35), 1, 0.5));
      c.drawPath(lines(dark), stroke(darker(base, 0.8), 2, 0.8));
      const stars: number[] = [];
      for (let i = 0; i < 40; i++) stars.push(10 + spot(i * 2.9) * 540, 10 + spot(i * 8.3) * 540, 0.5 + 0.7 * spot(i), 0.5 + 0.7 * spot(i));
      c.drawPath(dots(stars, 5), fill('#E9E0FF', 0.5));
    }
  }
}

/** A bigger decoration, still dim: rocks, crystals, ice, mushrooms, bones, coral, old plates. */
export function decor(c: C, world: number, n: number) {
  const { base, vein, stone } = LAND[world];
  const boulder = (x: number, y: number, r: number, kind: number) => {
    glow(c, x + r * 0.35, y + r * 0.4, r * 1.35, '#04030C', 0.6, r * 1.05);
    unit(c, x, y, r, r * 0.8, () => {
      c.drawPath(rock(kind), ballPaint(stone));
      c.drawPath(outline([-0.6, -0.5, 0.05, -0.78, 0.25, -0.1, -0.3, 0.12]), fill('#FFFFFF', 0.08));
    });
  };
  const shard = (x: number, y: number, len: number, a: number, hex: string, lit = 0.3) => {
    const tx = x + Math.sin(a) * len, ty = y - Math.cos(a) * len, w = len * 0.2;
    c.drawPath(outline([x - w, y, tx - w * 0.5, ty + len * 0.22, tx, ty, x + (tx - x) * 0.6, y + (ty - y) * 0.6, x, y + 2]), linePaint(x - w, ty, x, y, [lighter(hex, lit), hex]));
    c.drawPath(outline([x, y + 2, x + (tx - x) * 0.6, y + (ty - y) * 0.6, tx, ty, tx + w * 0.5, ty + len * 0.22, x + w, y]), linePaint(x, ty, x + w, y, [darker(hex, 0.1), darker(hex, 0.55)]));
  };
  if (n === 0) {
    // every world has its own stones
    boulder(0, 0, 15, 1);
    boulder(17, 9, 8, 2);
    boulder(-15, 11, 6, 3);
    if (world === 2) unit(c, -2, -5, 12, 6, () => c.drawPath(leaves(1), linePaint(0, -1, 0, 1, ['#D5E6F5', '#86A6C6'], 0.8)));
    if (world === 1) c.drawPath(lines([[-8, -4, -2, 1, 3, -2, 9, 4]]), stroke('#D9581E', 1.4, 0.8));
    return;
  }
  switch (world) {
    case 0:
    case 2:
      glow(c, 4, 4, 30, '#04030C', 0.5, 12);
      shard(-9, 3, 22, -0.42, mix(stone, vein, 0.22));
      shard(10, 4, 19, 0.45, mix(stone, vein, 0.16));
      shard(0, 6, 32, 0.05, mix(stone, vein, 0.3));
      break;
    case 1:
      // an old vent, still warm
      glow(c, 0, 0, 34, '#FF5A1E', 0.16);
      unit(c, 0, 0, 22, 15, () => c.drawPath(rock(2), ballPaint(stone)));
      unit(c, 0, -2, 12, 7, () => c.drawCircle(0, 0, 1, linePaint(0, -1, 0, 1, ['#1A0A08', '#A8350F'])));
      break;
    case 3:
      for (const [x, y, s] of [[-10, 4, 0.8], [9, 7, 0.6], [0, -2, 1]]) {
        glow(c, x + 3, y + 5, 12 * s, '#04030C', 0.5, 5 * s);
        c.drawLine(x, y + 5, x, y - 6 * s, stroke('#6F8A6A', 4 * s));
        unit(c, x, y - 8 * s, 11 * s, 7 * s, () => c.drawPath(outline([-1, 0.35, -0.8, -0.4, -0.3, -0.9, 0.3, -0.9, 0.8, -0.4, 1, 0.35, 0.4, 0.6, -0.4, 0.6]), ballPaint('#4C7A5E')));
      }
      break;
    case 4:
      // bones of something big, half in the sand
      for (let i = 0; i < 4; i++) {
        const x = -21 + i * 14, h = 19 - Math.abs(i - 1.5) * 4;
        c.drawPath(lines([[x, 7, x - 4, -h * 0.4, x + 1, -h, x + 7, -h * 1.1]]), stroke('#04030C', 4.4, 0.3));
        c.drawPath(lines([[x, 6, x - 4, -h * 0.4 - 1, x + 1, -h - 1, x + 7, -h * 1.1 - 1]]), stroke('#A8946C', 3));
      }
      break;
    case 5:
      boulder(-9, 0, 12, 2);
      boulder(9, 4, 10, 0);
      shard(0, 6, 20, 0.1, mix(stone, vein, 0.2));
      break;
    case 6:
      // coral
      glow(c, 3, 6, 24, '#04030C', 0.5, 9);
      for (const [a, len] of [[-0.8, 20], [-0.3, 27], [0.25, 25], [0.75, 18]]) {
        const x = Math.sin(a) * len, y = 5 - Math.cos(a) * len;
        c.drawPath(lines([[0, 6, x * 0.5, 5 + (y - 5) * 0.55, x, y], [x * 0.5, 5 + (y - 5) * 0.55, x * 0.5 + 6, y + 3]]), stroke(darker('#8A5A78', 0.3), 5.4));
        c.drawPath(lines([[-1, 5, x * 0.5 - 1, 4 + (y - 5) * 0.55, x - 1, y]]), stroke('#8A5A78', 2.6));
      }
      break;
    default:
      // a fallen plate of an old gate
      glow(c, 4, 5, 34, '#04030C', 0.5, 16);
      c.drawPath(outline([-26, -6, 14, -16, 27, 2, -14, 14]), linePaint(-20, -14, 20, 12, [lighter(stone, 0.35), stone, darker(stone, 0.4)]));
      c.drawPath(outline([-14, -4, 9, -10, 15, 0, -8, 7]), stroke(darker(base, 0.5), 1.6, 0.8));
  }
}

/**
 * The ground of a world as a picture made of pixels. It is painted once (hundreds of shapes), then
 * only placed, which is many times faster. Only the last world is kept, to save memory.
 */
const PX = 1200;
let made: { world: number; image: SkImage | null } | null = null;
function groundImage(world: number) {
  if (made?.world !== world) {
    const s = Skia.Surface.Make(PX, PX);
    let image: SkImage | null = null;
    if (s) {
      const sc = s.getCanvas();
      sc.scale(PX / T, PX / T);
      sc.drawRect(Skia.XYWHRect(0, 0, T, T), fill(LAND[world].base));
      piece(sc, world);
      s.flush();
      image = s.makeImageSnapshot();
    }
    made = { world, image };
  }
  return made.image;
}

/** The whole ground on screen. (px, py) is the hero, who always stands in the middle. */
export function drawGround(c: C, world: number, w: number, h: number, k: number, px: number, py: number, X: (x: number) => number, Y: (y: number) => number, lowFx: boolean) {
  c.drawRect(Skia.XYWHRect(0, 0, w, h), fill(LAND[world].base));
  const hx = w / 2 / k + 10, hy = h / 2 / k + 10, image = groundImage(world);
  for (let gx = Math.floor((px - hx) / T); gx * T < px + hx; gx++)
    for (let gy = Math.floor((py - hy) / T); gy * T < py + hy; gy++) {
      // half a pixel bigger, so no thin line shows between two pieces
      if (image) c.drawImageRect(image, Skia.XYWHRect(0, 0, PX, PX), Skia.XYWHRect(X(gx * T), Y(gy * T), T * k + 0.5, T * k + 0.5), fill('#FFFFFF'));
      else stamp(c, `land${world}`, X(gx * T), Y(gy * T), k * 100, (s) => piece(s, world), { box: [-2, -2, T + 4, T + 4] });
    }
  if (lowFx) return;
  const cell = 190;
  for (let gx = Math.floor((px - hx) / cell) - 1; gx * cell < px + hx + cell; gx++)
    for (let gy = Math.floor((py - hy) / cell) - 1; gy * cell < py + hy + cell; gy++) {
      const r = spot(gx * 31.7 + gy * 17.3);
      if (r < 0.5) continue;
      const n = r < 0.74 ? 0 : 1;
      stamp(c, `decor${world}${n}`, X((gx + spot(gx * 3.1 + gy) * 0.8) * cell), Y((gy + spot(gy * 5.7 + gx) * 0.8) * cell), k * 100 * (0.85 + 0.5 * spot(gx + gy * 7.1)), (s) => decor(s, world, n), { sx: spot(gx * 9 + gy) > 0.5 ? 1 : -1, box: [-60, -60, 120, 120] });
    }
}
