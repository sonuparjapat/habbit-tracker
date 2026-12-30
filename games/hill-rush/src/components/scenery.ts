/**
 * Everything behind and around the road: sky, sun, clouds, far mountains, two lines of hills with
 * houses and trees, props beside the road, and birds. It is only decoration: nothing here touches the car.
 *
 * The mountains and hills of a place are drawn once as long pictures that repeat sideways. Each frame
 * only slides them along at different speeds, which gives depth and costs almost nothing.
 */
import { type SkCanvas } from '@shopify/react-native-skia';
import type { StageDef, StageKey } from '../engine/hill';
import { ball, cloudShape, darker, downPaint, fill, glow, leaves, lighter, linePaint, mix, rect, shape, stamp, stroke, tube, unit } from './light.ts';
import { FAN_SHIRT, FAN_SKIN, hash, pick, propArt, sails, SAIL_Y, type PropKind, type PropLook } from './props.ts';

export type Look = { w: number; h: number; k: number; camX: number; camY: number; t: number; lowFx: boolean };

type Peak = 'alps' | 'karst' | 'mesa' | 'cones' | 'craters' | 'spires';
export type Theme = PropLook & {
  haze: string; // colour of the air: far things fade into it
  peaks: Peak;
  far: string; // rock colour of the mountains
  hillA: string; // far hills
  hillB: string; // near hills
  mid: PropKind[]; // things standing on the near hills
  wood: PropKind; // small trees or rocks scattered over the hills
  near: PropKind[]; // beside the road
  birds: boolean;
};

export const THEMES: Record<StageKey, Theme> = {
  hills: { haze: '#D8EEF8', peaks: 'alps', far: '#6F8FB0', hillA: '#8CC48A', hillB: '#5DAA58', mid: ['house', 'windmill', 'house'], wood: 'tree', near: ['tree', 'bush', 'cow', 'tree', 'fan', 'bush'], leaf: '#3F9A48', trunk: '#7A4A24', stone: '#8E8E99', snowy: false, birds: true },
  jungle: { haze: '#C9F2D8', peaks: 'karst', far: '#4F9478', hillA: '#5FB083', hillB: '#2F8557', mid: ['hut', 'hut'], wood: 'palm', near: ['palm', 'tree', 'bush', 'palm', 'fan'], leaf: '#2E9450', trunk: '#7A5230', stone: '#6F7A68', snowy: false, birds: true },
  desert: { haze: '#FFE6BE', peaks: 'mesa', far: '#C9824E', hillA: '#EEC588', hillB: '#DDA75C', mid: ['pyramid', 'pyramid'], wood: 'cactus', near: ['cactus', 'rock', 'skull', 'palm', 'cactus'], leaf: '#4E9F5A', trunk: '#8A5A2B', stone: '#C08A55', snowy: false, birds: true },
  snow: { haze: '#EAF1FF', peaks: 'alps', far: '#7C90BC', hillA: '#D3E0F4', hillB: '#B9CBE8', mid: ['house', 'pine', 'house'], wood: 'pine', near: ['pine', 'snowman', 'pine', 'rock', 'fan'], leaf: '#2F7055', trunk: '#5A3A1A', stone: '#7F8FAE', snowy: true, birds: true },
  mars: { haze: '#FFC9A6', peaks: 'mesa', far: '#A84A32', hillA: '#CC7152', hillB: '#A84A33', mid: ['dome', 'tower'], wood: 'rock', near: ['rock', 'antenna', 'alien', 'rock', 'flag'], leaf: '#C96A45', trunk: '#7A3A22', stone: '#9C4A34', snowy: false, birds: false },
  volcano: { haze: '#8E3418', peaks: 'cones', far: '#4A211C', hillA: '#57241B', hillB: '#38170F', mid: ['cone', 'cone'], wood: 'rock', near: ['deadtree', 'rock', 'deadtree', 'rock'], leaf: '#3A2A22', trunk: '#3A2822', stone: '#3F2C2A', snowy: false, birds: false },
  moon: { haze: '#3A2F70', peaks: 'craters', far: '#77729A', hillA: '#5E5984', hillB: '#4C4870', mid: ['dome', 'tower'], wood: 'rock', near: ['rock', 'flag', 'alien', 'rock', 'antenna'], leaf: '#9A96B8', trunk: '#555555', stone: '#8F8AB0', snowy: false, birds: false },
  comet: { haze: '#48258A', peaks: 'spires', far: '#4A4596', hillA: '#40347E', hillB: '#312763', mid: ['tower', 'dome'], wood: 'crystal', near: ['crystal', 'rock', 'alien', 'crystal'], leaf: '#8A8AD8', trunk: '#444444', stone: '#5E4FA0', snowy: false, birds: false },
};

// The long pictures are drawn for a screen 390 high and stretched to the real one.
const BASE_H = 390;
const PERIOD = 1500;
type C = SkCanvas;
const poly = (c: C, name: string, pts: number[], p: ReturnType<typeof fill>, sharp = true) => c.drawPath(shape(name, () => pts, sharp), p);

/** A jagged line from (x0, y0) to (x1, y1): out and back, so slopes look like rock and not like a ruler. */
function jag(x0: number, y0: number, x1: number, y1: number, n: number, rough: number, seed: number) {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, side = i === 0 || i === n ? 0 : (hash(seed + i * 3.7) - 0.5) * rough;
    out.push(x0 + (x1 - x0) * t + side, y0 + (y1 - y0) * Math.pow(t, 0.92) + side * 0.4);
  }
  return out;
}
const back = (pts: number[]) => {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i], pts[i + 1]);
  return out;
};

/** One mountain, its foot at y = 0: a lit side, a dark side, gullies between, and snow if the place has it. */
function mountain(c: C, key: string, x: number, w: number, h: number, th: Theme, seed: number, depth: number) {
  const rockC = mix(th.far, th.haze, depth), foot = mix(th.far, th.haze, Math.min(0.94, depth + 0.42));
  const lit = [lighter(rockC, 0.38), lighter(rockC, 0.12), foot], dark = [darker(rockC, 0.34), darker(rockC, 0.18), mix(foot, darker(rockC, 0.2), 0.25)];
  if (th.peaks === 'karst') {
    // tall round rocks covered in forest
    const pts = [x - w * 0.3, 4, x - w * 0.29, -h * 0.5, x - w * 0.2, -h * 0.86, x - w * 0.02, -h, x + w * 0.16, -h * 0.9, x + w * 0.27, -h * 0.55, x + w * 0.3, 4];
    poly(c, `${key}k`, pts, linePaint(x - w * 0.3, 0, x + w * 0.3, 0, [lighter(rockC, 0.3), rockC, darker(rockC, 0.4)]), false);
    for (let i = 0; i < 16; i++) {
      const u = hash(seed + i) - 0.5, y = -h * (0.12 + 0.8 * hash(seed + i * 2.3)), s = w * 0.07;
      if (Math.abs(u) * 0.5 > 0.26 * Math.sqrt(1 - Math.pow(-y / h, 3))) continue;
      unit(c, x + u * w * 0.46, y, s, s * 0.8, () => c.drawPath(leaves(i), linePaint(-1, -1, 1, 1, [lighter(rockC, 0.34 - u * 0.4), darker(rockC, 0.2 + Math.max(0, u) * 0.4)], 0.8)));
    }
    poly(c, `${key}kf`, [x - w * 0.32, -h * 0.42, x + w * 0.32, -h * 0.42, x + w * 0.32, 6, x - w * 0.32, 6], linePaint(0, -h * 0.42, 0, 0, [foot + '00', foot + 'E0']));
    return;
  }
  if (th.peaks === 'mesa') {
    // flat table mountains with layers of stone
    const top = w * 0.2, y1 = -h * 0.78;
    const L = [x - w * 0.42, 4, x - w * 0.3, -h * 0.34, x - top * 1.12, -h * 0.42, x - top, y1, x - top * 0.4, y1 - 4, x + top * 0.35, y1 + 2];
    poly(c, `${key}ml`, [...L, x + top * 0.42, -h * 0.4, x + w * 0.12, 4], linePaint(0, y1, 0, 0, lit));
    poly(c, `${key}mr`, [x + top * 0.35, y1 + 2, x + top, y1 - 3, x + top * 1.1, -h * 0.42, x + w * 0.3, -h * 0.32, x + w * 0.42, 4, x + w * 0.12, 4, x + top * 0.42, -h * 0.4], linePaint(0, y1, 0, 0, dark));
    for (let i = 0; i < 5; i++) {
      const y = y1 + 6 + (i + 0.4 * hash(seed + i)) * h * 0.075;
      c.drawLine(x - top * 1.02, y, x + top * 0.37, y + 1, stroke(i % 2 ? lighter(rockC, 0.45) : darker(rockC, 0.3), 2.2, 0.4));
      c.drawLine(x + top * 0.37, y + 1, x + top * 1.03, y - 1, stroke(darker(rockC, 0.55), 2.2, 0.35));
    }
    for (let i = 0; i < 7; i++) {
      const gx = x - top * 0.94 + (i + 0.6 * hash(seed + i)) * top * 0.27, gw = top * (0.04 + 0.09 * hash(seed + i * 3)), gy = y1 + 2 + h * 0.1 * hash(seed + i * 5);
      const shade = gx > x + top * 0.32;
      poly(c, `${key}e${i}`, [gx, gy, gx + gw, -h * 0.5, gx + gw * 1.9, -h * 0.36, gx - gw * 0.5, -h * 0.37, gx - gw * 0.2, -h * 0.55], fill(darker(rockC, shade ? 0.6 : 0.42), 0.42));
    }
    // fallen stones at the foot of the cliff
    for (let i = 0; i < 8; i++) c.drawCircle(x - w * 0.34 + w * 0.68 * hash(seed + i * 2), -h * (0.06 + 0.2 * hash(seed + i * 4)), 1.2 + 2 * hash(seed + i), fill(i % 2 ? lighter(rockC, 0.3) : darker(rockC, 0.3), 0.5));
    return;
  }
  if (th.peaks === 'spires') {
    for (let i = 0; i < 5; i++) {
      const sx = x + (i - 2) * w * 0.12, sh = h * (0.36 + 0.42 * hash(seed + i)), lean = (hash(seed + i * 5) - 0.5) * 40, sw = w * 0.07;
      poly(c, `${key}s${i}`, [sx - sw, 4, sx - sw * 0.8 + lean * 0.7, -sh * 0.75, sx + lean, -sh, sx + lean * 0.5, -sh * 0.55, sx, 4], linePaint(0, -sh, 0, 0, [mix('#7DF9FF', rockC, 0.35), lighter(rockC, 0.2), foot]));
      poly(c, `${key}t${i}`, [sx, 4, sx + lean * 0.5, -sh * 0.55, sx + lean, -sh, sx + sw * 0.8 + lean * 0.7, -sh * 0.72, sx + sw, 4], linePaint(0, -sh, 0, 0, [rockC, darker(rockC, 0.4), foot]));
    }
    return;
  }
  const flat = th.peaks === 'cones' ? 0.07 : th.peaks === 'craters' ? 0.05 : 0;
  const hh = th.peaks === 'craters' ? h * 0.7 : h;
  const rough = th.peaks === 'craters' ? w * 0.03 : w * 0.05;
  const left = jag(x - w * 0.5, 4, x - flat * w, -hh, 9, rough, seed);
  const ridge = jag(x + flat * w * 0.4, -hh * (flat ? 0.97 : 1), x + w * 0.1, 4, 8, w * 0.09, seed + 40);
  const right = jag(x + flat * w, -hh * (flat ? 0.98 : 1), x + w * 0.5, 4, 9, rough, seed + 80);
  poly(c, `${key}l`, [...left, ...ridge], linePaint(0, -hh, 0, 0, lit));
  poly(c, `${key}r`, [...ridge.slice(0, 2), ...right, ...back(ridge)], linePaint(0, -hh, 0, 0, dark));
  // gullies run down from the ridge: dark on the bright side, bright on the dark side
  for (let i = 0; i < 6; i++) {
    const n = 1 + i, rx = ridge[n * 2], ry = ridge[n * 2 + 1], len = (4 - ry) * (0.45 + 0.4 * hash(seed + i * 7));
    const lx = rx - len * (0.5 + 0.3 * hash(seed + i)), dx = rx + len * (0.5 + 0.3 * hash(seed + i * 2));
    poly(c, `${key}g${i}`, [rx, ry, lx, ry + len * 0.92, lx + len * 0.13, ry + len * 0.96, rx - len * 0.12, ry + len * 0.5], linePaint(0, -hh, 0, 0, [darker(rockC, 0.3), darker(foot, 0.1)], 0.55));
    poly(c, `${key}h${i}`, [rx, ry, dx, ry + len * 0.9, dx - len * 0.1, ry + len * 0.97, rx + len * 0.14, ry + len * 0.55], linePaint(0, -hh, 0, 0, [lighter(rockC, 0.1), foot], 0.45));
  }
  if (th.peaks === 'alps') {
    // snow with an uneven lower edge that follows the slopes
    const cap = (side: number, name: string, cols: string[]) => {
      const pts = [x, -hh - 0.5], dd = 0.36;
      const ex = x + side * w * 0.5 * dd;
      pts.push(ex, -hh * (1 - dd * 0.94));
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        pts.push(ex + (x + w * 0.03 - ex) * t, -hh * (1 - dd * (i % 2 ? 0.72 : 1.08 + 0.3 * hash(seed + i + side))));
      }
      poly(c, `${key}${name}`, pts, linePaint(0, -hh, 0, -hh * 0.6, cols));
    };
    cap(-1, 'sl', ['#FFFFFF', '#F3F8FF']);
    cap(1, 'sr', ['#C4D4EE', '#A9BEE0']);
  }
  if (th.peaks === 'cones') {
    glow(c, x, -hh, w * 0.3, '#FF6A2F', 0.75, h * 0.42);
const lava = linePaint(0, -hh, 0, 0, ['#FFE9A0', '#FF8A2E', '#C2321A', '#7A1E12'], 1, [0, 0.3, 0.7, 1]);
    poly(c, `${key}lava`, [x - 0.018 * w, -hh, x + 0.03 * w, -hh, x + 0.045 * w, -hh * 0.8, x + 0.03 * w, -hh * 0.62, x + 0.07 * w, -hh * 0.42, x + 0.055 * w, -hh * 0.16, x + 0.052 * w, -hh * 0.42, x + 0.008 * w, -hh * 0.6, x + 0.022 * w, -hh * 0.8], lava, false);
    poly(c, `${key}lavb`, [x - 0.05 * w, -hh, x - 0.028 * w, -hh, x - 0.07 * w, -hh * 0.74, x - 0.1 * w, -hh * 0.5, x - 0.17 * w, -hh * 0.3, x - 0.112 * w, -hh * 0.54, x - 0.088 * w, -hh * 0.76], lava, false);
    unit(c, x, -hh + 1, flat * w * 1.02, 3.4, () => c.drawCircle(0, 0, 1, fill('#FFE9A0')));
  }
  if (th.peaks === 'craters') for (const [u, v, s] of [[-0.2, 0.36, 0.055], [-0.09, 0.62, 0.035], [0.2, 0.3, 0.045]]) {
    c.drawOval(rect(x + (u - s) * w, -hh * v - s * w * 0.35, 2 * s * w, s * w * 0.8), fill(darker(rockC, 0.45), 0.7));
    c.drawOval(rect(x + (u - s * 0.8) * w, -hh * v, 1.8 * s * w, s * w * 0.5), fill(lighter(rockC, 0.25), 0.55));
  }
}

/** The far mountains of a place: two rows, the back one paler. */
function mountainBand(c: C, stage: StageKey) {
  const th = THEMES[stage];
  for (const row of [0, 1]) {
    const n = row ? 5 : 6;
    for (let i = 0; i < n; i++) {
      const seed = i * 17 + row * 100 + 5, x = ((i + 0.3 + 0.4 * hash(seed)) / n) * PERIOD + (row ? 120 : 0);
      const w = (row ? 330 : 380) * (0.85 + 0.5 * hash(seed + 1)), h = (row ? 92 : 132) * (0.75 + 0.5 * hash(seed + 2));
      // what sticks out at one end is drawn again at the other, so the picture repeats without a gap
      for (const dx of [-PERIOD, 0, PERIOD]) if (x + dx > -w && x + dx < PERIOD + w) mountain(c, `mt${stage}${row}${i}${dx}`, x + dx, w, h, th, seed, row ? 0.22 : 0.5);
    }
  }
  // the air gets thicker towards the ground
  c.drawRect(rect(-20, -90, PERIOD + 40, 96), linePaint(0, -90, 0, 6, [th.haze + '00', th.haze + 'D8']));
  c.drawRect(rect(-20, 5.5, PERIOD + 40, 300), fill(mix(th.hillA, th.haze, 0.5)));
}

/** The height of a hill line inside its band (0 = its middle line). Whole waves only, so the ends meet. */
const wave = (near: boolean, x: number) => {
  const a = (x / PERIOD) * Math.PI * 2;
  return near ? Math.sin(a * 3) * 17 + Math.sin(a * 7 + 1.7) * 6 : Math.sin(a * 2 + 0.6) * 13 + Math.sin(a * 5 + 2.4) * 6;
};
const midItems = (stage: StageKey) =>
  Array.from({ length: 6 }, (_, i) => ({ i, x: ((i + 0.2 + 0.6 * hash(i * 7.7 + stage.length)) / 6) * PERIOD, kind: pick(THEMES[stage].mid, i) }));

function hillBand(c: C, stage: StageKey, near: boolean, low: boolean) {
  const th = THEMES[stage];
  const base = near ? th.hillB : mix(th.hillA, th.haze, 0.3);
  const line = (d: number) => {
    const pts: number[] = [];
    for (let x = -30; x <= PERIOD + 30; x += 15) pts.push(x, wave(near, x) + d);
    return pts;
  };
  const key = `hl${stage}${near}`;
  poly(c, key, [...line(0), PERIOD + 30, 420, -30, 420], linePaint(0, -30, 0, 130, [lighter(base, 0.3), base, darker(base, 0.3)]));
  // folds in the hills: long soft shadows, and stripes of fields on the green ones
  for (let i = 0; i < 9; i++) {
    const x = ((i + 0.5 * hash(i + 3)) / 9) * PERIOD, w = 130 + 120 * hash(i), y = wave(near, x) + 14 + 34 * hash(i * 3 + 1);
    if (x < w || x > PERIOD - w) continue;
    unit(c, x, y, w, 12 + 9 * hash(i * 5), () => c.drawPath(shape('fold', () => [-1, 0.1, -0.4, -0.7, 0.3, -0.6, 1, 0.3, 0.3, 0.2, -0.4, 0.5]), fill(i % 2 ? darker(base, 0.35) : lighter(base, 0.35), 0.22)));
  }
  poly(c, `${key}rim`, [...line(0), ...back(line(2.6))], fill(lighter(base, 0.6), 0.55));
  if (low) return;
  // little trees (or rocks, crystals…) in groups
  const look: PropLook = { leaf: near ? darker(th.leaf, 0.08) : mix(th.leaf, th.haze, 0.42), trunk: near ? th.trunk : mix(th.trunk, th.haze, 0.4), stone: near ? th.stone : mix(th.stone, th.haze, 0.4), snowy: th.snowy };
  const n = near ? 26 : 34;
  for (let i = 0; i < n; i++) {
    const group = Math.floor(i / 3), x = 30 + ((group + hash(group * 3.3 + (near ? 1 : 9))) / (n / 3)) * (PERIOD - 60) + (i % 3) * (near ? 21 : 13) * (0.7 + hash(i));
    const s = (near ? 17 : 10) * (0.8 + 0.5 * hash(i * 1.9)) * (th.wood === 'crystal' || th.wood === 'rock' ? 0.8 : 1);
    if (x > PERIOD - 20) continue;
    stamp(c, `w${stage}${near}${th.wood}${i % 2}`, x, wave(near, x) + 3 + (i % 3) * 3, s, propArt(th.wood, (i % 2) * 2, look));
  }
  if (near) for (const it of midItems(stage)) stamp(c, `m${stage}${it.kind}${it.i % 3}`, it.x, wave(true, it.x) + 5, 24, propArt(it.kind, it.i % 3, th));
}

/** Slides a long picture sideways and draws it as often as needed to fill the screen. */
function slide(c: C, name: string, v: Look, speed: number, y: number, draw: (c: C) => void, extra?: (x: number, s: number) => void) {
  const s = v.h / BASE_H, wide = PERIOD * s;
  const from = -((((v.camX * speed * v.k) % wide) + wide) % wide);
  for (let x = from; x < v.w; x += wide) {
    stamp(c, name, x, y, s * 100, draw, { box: [-40, -330, PERIOD + 80, 760] });
    extra?.(x, s);
  }
}

/** Sky, sun or moon, stars, planets and clouds. */
export function sky(c: C, v: Look, stage: StageKey, st: StageDef) {
  const th = THEMES[stage];
  unit(c, 0, 0, v.w, v.h, () => c.drawRect(rect(0, 0, 1, 1), downPaint([darker(st.sky1, 0.12), st.sky1, st.sky2, th.haze], 1, [0, 0.2, 0.5, 0.68])));
  const s = v.h / BASE_H;
  if (st.night) {
    stamp(c, `stars${stage}`, 0, 0, s * 100, (p) => {
      glow(p, 520, 120, 330, stage === 'comet' ? '#C04FD0' : '#4F5FD0', 0.3, 120);
      glow(p, 760, 60, 240, '#4FB8E0', 0.18, 90);
      for (let i = 0; i < 130; i++) p.drawCircle(hash(i) * 1400, hash(i * 2.3) * 230, 0.5 + 1.1 * hash(i * 5.1) ** 3, fill(i % 7 ? '#FFFFFF' : '#FFE3B0', 0.35 + 0.6 * hash(i * 3)));
      for (let i = 0; i < 6; i++) glow(p, hash(i + 60) * 1200, hash(i * 9) * 160, 7, '#FFFFFF', 0.9);
    }, { box: [-10, -10, 1420, 300] });
    stamp(c, `planet${stage}`, v.w * 0.22, v.h * 0.2, s * 100, stage === 'moon' ? earth : ringed, { box: [-140, -140, 280, 280] });
    stamp(c, 'fullmoon', v.w * 0.78, v.h * 0.14, s * 100, (p) => {
      glow(p, 0, 0, 90, '#DAD4FF', 0.45);
      ball(p, 0, 0, 26, '#E6E2F6');
      for (const [x, y, r] of [[-8, -7, 6], [9, 4, 7], [-6, 11, 4], [7, -13, 3.4], [-16, 4, 3]]) {
        p.drawCircle(x, y, r, fill('#A7A1C8', 0.55));
        p.drawCircle(x + r * 0.2, y + r * 0.24, r * 0.8, fill('#D8D3EC', 0.7));
      }
    }, { box: [-100, -100, 200, 200] });
    return;
  }
  const hot = stage === 'volcano';
  stamp(c, `sun${stage}`, v.w * 0.8, v.h * 0.16, s * 100, (p) => {
    glow(p, 0, 0, 250, hot ? '#FF7A3A' : '#FFF3C4', hot ? 0.5 : 0.75);
    glow(p, 0, 0, 78, hot ? '#FFB066' : '#FFFBE8', 0.95);
    p.drawCircle(0, 0, hot ? 20 : 24, fill(hot ? '#FFD9A0' : '#FFFDF2'));
  }, { box: [-260, -260, 520, 520] });
  if (v.lowFx) return;
  for (let i = 0; i < 5; i++) {
    const wide = v.w + 260 * s, sz = (0.75 + 0.5 * hash(i * 4.4)) * s;
    const x = ((((i * 0.23 * wide - v.camX * v.k * (0.03 + 0.02 * (i % 3)) - v.t * 3) % wide) + wide) % wide) - 130 * s;
    stamp(c, `cloud${i & 1}${stage}`, x, v.h * (0.09 + (i % 3) * 0.075), sz * 100, (p) => cloud(p, i, stage), { box: [-110, -60, 220, 110] });
  }
}
function cloud(c: C, i: number, stage: StageKey) {
  const dark = stage === 'volcano', top = dark ? '#6E3A30' : stage === 'mars' ? '#FFE9DA' : '#FFFFFF';
  const low = dark ? '#2E1412' : stage === 'desert' ? '#FFD9A8' : stage === 'mars' ? '#F2A888' : stage === 'jungle' ? '#C4EAD2' : '#C3D9EE';
  unit(c, 0, -46, 84, 58, () => c.drawPath(cloudShape(i), linePaint(-0.2, 0.2, 0.1, 1, [top, mix(top, low, 0.25), low], dark ? 0.75 : 0.94)));
  for (const [x, y, r] of i & 1 ? [[-46, -8, 20], [-9, -20, 26], [33, -12, 22]] : [[-25, -14, 24], [16, -22, 26], [52, -5, 17]]) glow(c, x - 4, y, r, dark ? '#A85A42' : '#FFFFFF', 0.6);
}
function earth(c: C) {
  glow(c, 0, 0, 62, '#7FC4FF', 0.6);
  ball(c, 0, 0, 32, '#3F86E8');
  unit(c, -9, -8, 14, 12, () => c.drawPath(leaves(1), fill('#4FA95A', 0.95)));
  unit(c, 11, 9, 10, 11, () => c.drawPath(leaves(2), fill('#C9B06A', 0.9)));
  unit(c, -14, 14, 9, 6, () => c.drawPath(leaves(3), fill('#4FA95A', 0.9)));
  for (const [x, y, w] of [[-4, -20, 16], [8, -4, 14], [-12, 6, 13], [4, 21, 12]]) c.drawOval(rect(x - w, y - 2, w * 2, 4), fill('#FFFFFF', 0.72));
  c.drawCircle(0, 0, 32, linePaint(-20, -22, 24, 26, ['#FFFFFF40', '#00000000', '#000418D8'], 1, [0, 0.45, 1]));
}
function ringed(c: C) {
  glow(c, 0, 0, 70, '#FFC98A', 0.35);
  const ring = (front: boolean) => {
    const pts: number[] = [];
    for (let i = 0; i <= 16; i++) pts.push(Math.cos((front ? 0 : Math.PI) + (i / 16) * Math.PI) * 58, Math.sin((front ? 0 : Math.PI) + (i / 16) * Math.PI) * 13);
    for (let i = 16; i >= 0; i--) pts.push(Math.cos((front ? 0 : Math.PI) + (i / 16) * Math.PI) * 40, Math.sin((front ? 0 : Math.PI) + (i / 16) * Math.PI) * 7);
    poly(c, `ring${front}`, pts, linePaint(-58, 0, 58, 0, ['#FFF3D6', '#D9B88A', '#7A5A48']));
  };
  c.save();
  c.rotate(-16, 0, 0);
  ring(false);
  ball(c, 0, 0, 29, '#E0A060');
  for (const [y, a] of [[-12, 0.35], [-2, 0.25], [9, 0.35]]) c.drawOval(rect(-26, y, 52, 4), fill('#8A4E2A', a));
  ring(true);
  c.restore();
}

/** Mountains and the two hill lines. The windmill sails turn, so they are placed on top. */
export function farAway(c: C, v: Look, stage: StageKey) {
  const s = v.h / BASE_H, up = v.camY * v.k;
  const low = v.lowFx;
  slide(c, `mts-${stage}`, v, 0.1, v.h * 0.6 + up * 0.03, (p) => mountainBand(p, stage));
  slide(c, `hA-${stage}${low}`, v, 0.25, v.h * 0.6 + up * 0.05, (p) => hillBand(p, stage, false, low));
  slide(c, `hB-${stage}${low}`, v, 0.5, v.h * 0.69 + up * 0.1, (p) => hillBand(p, stage, true, low), (x) => {
    if (low) return;
    const y0 = v.h * 0.69 + up * 0.1;
    for (const it of midItems(stage)) {
      const px = x + it.x * s;
      if (it.kind === 'windmill' && px > -60 * s && px < v.w + 60 * s) stamp(c, 'sails', px, y0 + (wave(true, it.x) + 5 + SAIL_Y * 0.24) * s, 24 * s, sails, { turn: v.t * 0.9 + it.i, box: [-180, -180, 360, 360] });
    }
  });
}

/** Trees and props standing right beside the road (behind the car). `groundY` is the road height at a world x. */
export function nearProps(c: C, v: Look, stage: StageKey, groundY: (wx: number) => number | null, slope: (wx: number) => number) {
  const th = THEMES[stage];
  const span = 3.6;
  const x0 = v.camX - v.w / 2 / v.k - 3;
  const x1 = v.camX + v.w / 2 / v.k + 3;
  for (let i = Math.floor(x0 / span); i <= Math.ceil(x1 / span); i++) {
    if (i < 1 || hash(i * 5.3 + 2) < 0.36) continue; // keep the start clear, and leave gaps
    const wx = i * span + hash(i * 4.1) * 2.4;
    const gy = groundY(wx);
    if (gy === null || Math.abs(slope(wx)) > 0.45) continue; // nothing on steep slopes: it would look like it floats
    const kind = pick(th.near, Math.floor(hash(i * 2.2) * th.near.length)), n = Math.floor(hash(i * 9.1) * 3);
    const x = (wx - v.camX) * v.k + v.w / 2, y = (v.camY - gy) * v.k + v.h / 2 + 0.1 * v.k;
    const tall = kind === 'tree' || kind === 'palm' || kind === 'pine';
    const size = v.k * (tall ? 1.05 + 0.35 * hash(i * 6.6) : 0.85);
    // trees lean a little in the wind
    const turn = tall && !v.lowFx ? Math.sin(v.t * 1.3 + i * 2) * 0.014 : 0;
    stamp(c, `n${stage}${kind}${n}`, x, y, size, propArt(kind, n, th), { turn, sx: hash(i * 8.8) > 0.5 || kind === 'fan' ? 1 : -1 });
    if (kind === 'fan') {
      const shirt = pick(FAN_SHIRT, n), a = -1.1 + Math.sin(v.t * 9 + i) * 0.42;
      tube(c, x + 0.12 * size, y - 0.77 * size, x + (0.12 + 0.36 * Math.cos(a)) * size, y + (-0.77 + 0.36 * Math.sin(a)) * size, 0.055 * size, 0.045 * size, shirt);
      ball(c, x + (0.12 + 0.4 * Math.cos(a)) * size, y + (-0.77 + 0.4 * Math.sin(a)) * size, 0.055 * size, pick(FAN_SKIN, n));
    }
  }
}

/** A flock of birds crossing the sky (day places only). */
export function birds(c: C, v: Look, stage: StageKey) {
  if (!THEMES[stage].birds || v.lowFx) return;
  const loop = v.w + 300;
  for (let i = 0; i < 5; i++) {
    const x = ((((v.t * 38 + i * 34 + (i % 2) * 18 - v.camX * v.k * 0.05) % loop) + loop) % loop) - 150;
    const y = v.h * 0.2 + (i % 3) * 14 + Math.sin(v.t * 2 + i) * 5 - i * 3;
    const flap = Math.sin(v.t * 10 + i * 1.7);
    // the wings go up and down by stretching one little drawing
    stamp(c, 'bird', x, y, 100, (p) => p.drawPath(shape('bird', () => [-9, -5, -4, -3, 0, 0, 4, -3, 9, -5, 5, -0.6, 2, 2, 3, 3, -3, 3, -2, 2, -5, -0.6], true), fill('#33404F', 0.85)), { sy: Math.abs(flap) < 0.15 ? 0.15 : flap, box: [-12, -8, 24, 14] });
  }
}
