/**
 * The ground you drive on. From the top down: an edge of grass, sand, snow, stones, lava or ice that
 * follows the hill, a soft shadow under it, layers of earth, and things buried in the earth.
 */
import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { StageKey } from '../engine/hill';
import { ball, block, darker, fill, glow, lighter, linePaint, rrect, shape, stamp, stroke, tube } from './light.ts';
import { hash, propArt, stone } from './props.ts';

type C = SkCanvas;
type Edge = 'grass' | 'moss' | 'sand' | 'snow' | 'dust' | 'lava' | 'ice';
type Find = 'bone' | 'chest' | 'gem' | 'shell' | 'boot' | 'gear';
/** Colours of the ground: the surface, then the earth from the top to the depth. */
const GROUND: Record<StageKey, { edge: Edge; top: string; soil: [string, string, string]; stone: string; finds: Find[] }> = {
  hills: { edge: 'grass', top: '#58A83F', soil: ['#96663A', '#6F4525', '#3E2412'], stone: '#A99684', finds: ['bone', 'chest', 'boot'] },
  jungle: { edge: 'moss', top: '#3F8F3A', soil: ['#6B4626', '#4A2E18', '#26160B'], stone: '#77806A', finds: ['gem', 'chest', 'bone'] },
  desert: { edge: 'sand', top: '#F0C878', soil: ['#DDA055', '#B87638', '#7C4A20'], stone: '#D9A76A', finds: ['bone', 'shell', 'chest'] },
  snow: { edge: 'snow', top: '#F4F8FF', soil: ['#A9BBDA', '#7489B4', '#44557F'], stone: '#C5D3EA', finds: ['shell', 'gem', 'boot'] },
  mars: { edge: 'dust', top: '#D9744F', soil: ['#A84E33', '#7C3322', '#451A12'], stone: '#C27A5C', finds: ['gear', 'gem', 'shell'] },
  volcano: { edge: 'lava', top: '#4B3A3A', soil: ['#3A2523', '#231413', '#0F0808'], stone: '#5C4644', finds: ['gem', 'bone', 'gem'] },
  moon: { edge: 'dust', top: '#BDB8D4', soil: ['#7D7898', '#57526F', '#2F2B44'], stone: '#A39EBC', finds: ['gear', 'boot', 'gem'] },
  comet: { edge: 'ice', top: '#8FEAF6', soil: ['#5E63B0', '#40387F', '#1F1848'], stone: '#8C86D8', finds: ['gem', 'gem', 'gear'] },
};

const poly = (c: C, name: string, pts: number[], p: ReturnType<typeof fill>, sharp = true) => c.drawPath(shape(name, () => pts, sharp), p);

/** One piece of the ground's edge, 80 cm long, its surface along y = 0. `n` picks one of 4 kinds. */
export function edgeArt(c: C, stage: StageKey, n: number) {
  const g = GROUND[stage], top = g.top;
  // the lower border of the surface layer hangs over the earth in uneven tongues
  const drip = (name: string, hex: string, deep: number, wild: number, seed: number) => {
    const pts = [-2, 4, 82, 4];
    for (let i = 10; i >= 0; i--) pts.push(i * 8.2 - 1, deep + (i % 2 ? wild : 0) * (0.5 + 0.7 * hash(seed + i + n * 13)));
    poly(c, `${name}${stage}${n}`, pts, linePaint(0, 0, 0, deep + wild, [hex, darker(hex, 0.3)]));
  };
  if (g.edge === 'grass' || g.edge === 'moss') {
    drip('dA', darker(top, 0.34), 40, 22, 1);
    drip('dB', top, 26, 20, 40);
    for (const [seed, hex, len] of [[3, darker(top, 0.25), 19], [9, top, 16], [21, lighter(top, 0.28), 12]] as [number, string, number][]) {
      // blades of grass, all in one shape
      const pts: number[] = [-2, 5];
      for (let i = 0; i < 13; i++) {
        const x = i * 6.4 + 3 * hash(seed + i + n * 7), h = len * (0.55 + 0.75 * hash(seed + i * 3 + n * 5)), lean = (hash(seed + i * 2 + n) - 0.42) * 9;
        pts.push(x, 2, x + lean, -h, x + 3.6, 2);
      }
      pts.push(82, 5);
      poly(c, `bl${stage}${seed}${n}`, pts, fill(hex));
    }
    if (n === 1) for (const [x, y, h] of [[18, -20, '#FFFFFF'], [58, -16, g.edge === 'moss' ? '#FF7FB0' : '#FFD23D']] as [number, number, string][]) {
      c.drawLine(x, 2, x, y, stroke(darker(top, 0.3), 1.4));
      for (let q = 0; q < 5; q++) c.drawCircle(x + Math.cos(q * 1.257) * 3.4, y + Math.sin(q * 1.257) * 3.4, 2.5, fill(h));
      c.drawCircle(x, y, 2, fill('#FF9F1C'));
    }
    if (n === 3 && g.edge === 'moss') tube(c, 10, 6, 74, 10, 5, 3, '#7A5230'); // a root across the road
    return;
  }
  if (g.edge === 'snow') {
    drip('dA', '#B4C8E6', 44, 12, 5);
    drip('dB', '#F7FAFF', 30, 14, 60);
    poly(c, `bump${n}`, [-3, 6, 4, -3, 20, -6 - n, 36, -2, 52, -7, 66, -2 - n, 83, 0, 83, 8], linePaint(0, -8, 0, 8, ['#FFFFFF', '#EAF1FC']), false);
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 20 + 6 * hash(i + n), h = 16 + 22 * hash(i * 3 + n * 2);
      poly(c, `ice${n}${i}`, [x - 4, 36, x + 4, 36, x, 40 + h], linePaint(x - 4, 0, x + 4, 0, ['#FFFFFF', '#8FB4E6']));
    }
    for (let i = 0; i < 5; i++) c.drawCircle(80 * hash(i + n * 11), 4 + 14 * hash(i * 2 + n), 1.1, fill('#9FC4FF', 0.9));
    return;
  }
  if (g.edge === 'lava') {
    // cooled black rock with fire in the cracks
    drip('dA', '#1D1212', 44, 16, 8);
    poly(c, `slab${n}`, [-2, 7, 6, -3, 20, -5, 27, 0, 41, -4 - n, 58, -5, 66, 0, 78, -3, 82, 2, 82, 26, 60, 32, 40, 24, 18, 33, -2, 26], linePaint(0, -6, 0, 32, ['#7A6260', '#463534', '#241818']));
    glow(c, 40, 24, 46, '#FF5A1F', 0.55, 20);
    poly(c, `crk${n}`, [2, 12, 16, 17, 27, 9, 40, 18, 55, 11, 70, 19, 80, 13, 70, 23, 55, 15, 41, 23, 27, 14, 16, 21], linePaint(0, 0, 80, 0, ['#FF7A2E', '#FFE08A', '#FF5A1F', '#FFC04A']));
    if (n === 2) { glow(c, 28, 40, 22, '#FF7A2E', 0.8); poly(c, 'ldrip', [24, 20, 33, 20, 32, 44, 28, 56, 25, 44], linePaint(0, 20, 0, 56, ['#FFE08A', '#FF5A1F']), false); }
    return;
  }
  if (g.edge === 'ice') {
    drip('dA', darker(top, 0.45), 42, 16, 9);
    poly(c, `shard${n}`, [-2, 6, 10, -4, 26, -1, 38, -6 - n * 2, 50, 0, 68, -4, 82, 1, 82, 24, 66, 34, 52, 24, 34, 36, 18, 24, -2, 30], linePaint(0, -8, 30, 34, ['#FFFFFF', '#B9F6FF', '#4FB8E0', '#3A7AC8']));
    for (let i = 0; i < 4; i++) c.drawLine(8 + i * 20, 0, 18 + i * 19, 24, stroke('#FFFFFF', 1.6, 0.55));
    if (n % 2) { glow(c, 44, -8, 22, '#7DF9FF', 0.8); poly(c, 'spk', [38, 0, 41, -20, 46, -4, 52, -14, 53, 1], linePaint(38, 0, 53, 0, ['#FFFFFF', '#5FD0F0'])); }
    return;
  }
  // sand and moon or Mars dust: soft surface, ripples, little stones and craters
  drip('dA', darker(top, 0.24), 38, 12, 6);
  poly(c, `soft${stage}${n}`, [-2, 4, 14, -1.5, 34, 1, 56, -2, 82, 3, 82, 24, 60, 30, 40, 24, 20, 31, -2, 25], linePaint(0, -2, 0, 31, [lighter(top, 0.4), top, darker(top, 0.12)]), false);
  if (g.edge === 'sand') for (let i = 0; i < 3; i++) poly(c, `rip${n}${i}`, [4 + i * 25, 10 + i * 3, 16 + i * 25, 7 + i * 3, 30 + i * 24, 11 + i * 3, 16 + i * 25, 9.6 + i * 3], fill(darker(top, 0.35), 0.5), false);
  else for (let i = 0; i < 2; i++) {
    const x = 18 + i * 38 + 8 * hash(n + i), w = 6 + 6 * hash(n * 3 + i);
    c.drawRRect(rrect(x - w, 8 + i * 5, w * 2, 5, w, 2.5), fill(darker(top, 0.45), 0.6));
    c.drawRRect(rrect(x - w * 0.8, 10 + i * 5, w * 1.7, 3.4, w, 1.7), fill(lighter(top, 0.35), 0.6));
  }
  for (let i = 0; i < 3; i++) {
    const r = 2 + 3.4 * hash(i + n * 9);
    ball(c, 8 + i * 28 + 12 * hash(i * 2 + n), -r * 0.4, r, g.stone, r * 0.75);
  }
}

/** Things buried under the road, for eyes that like to look around. */
function findArt(c: C, kind: Find, n: number) {
  switch (kind) {
    case 'bone':
      tube(c, -34, 6, 30, -6, 5, 5, '#EADFC4');
      for (const [x, y] of [[-37, 1], [-34, 12], [33, -12], [35, -1]]) ball(c, x, y, 7, '#F4EAD2');
      break;
    case 'chest':
      glow(c, 0, -8, 62, '#FFC83D', 0.45);
      block(c, -30, -6, 60, 32, 5, '#8A5630');
      poly(c, 'lid', [-31, -6, -28, -24, -14, -32, 14, -32, 28, -24, 31, -6], linePaint(0, -32, 0, -6, ['#C98A4B', '#6B3F1E']), false);
      for (const x of [-20, 16]) c.drawRect(Skia.XYWHRect(x, -30, 5, 56), linePaint(0, -30, 0, 26, ['#FFE08A', '#B87A18']));
      c.drawLine(-30, -6, 30, -6, stroke('#FFD36B', 4));
      ball(c, 0, -2, 6, '#FFD23D');
      break;
    case 'gem':
      c.save();
      c.translate(0, 34);
      c.scale(0.62, 0.62);
      propArt('crystal', n, { leaf: '#7DF9FF', trunk: '#444444', stone: '#8C86D8', snowy: false })(c);
      c.restore();
      break;
    case 'shell':
      // a fossil: a spiral in the stone
      ball(c, 0, 0, 27, '#D9C6A0', 25);
      for (let i = 0; i < 26; i++) {
        const a = i * 0.5, r = 23 * (1 - i / 28);
        c.drawLine(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a + 0.5) * 23 * (1 - (i + 1) / 28), Math.sin(a + 0.5) * 23 * (1 - (i + 1) / 28), stroke('#7A5E38', 3 - i * 0.08, 0.75));
      }
      break;
    case 'boot':
      tube(c, -8, -24, -7, 8, 12, 11, '#6B4A32');
      tube(c, -8, 11, 18, 13, 11, 9, '#7A5638');
      block(c, -20, 18, 50, 7, 3, '#2E2018');
      for (let i = 0; i < 3; i++) c.drawLine(-1, -14 + i * 8, 7, -12 + i * 8, stroke('#E9DDC4', 2));
      break;
    case 'gear': {
      const pts: number[] = [];
      for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, r = i % 4 < 2 ? 27 : 20; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
      poly(c, 'gear', pts, linePaint(-20, -20, 20, 20, ['#DDE2EA', '#8A94A6', '#4A5264']));
      c.drawCircle(0, 0, 9, fill('#2A2F3C'));
      c.drawCircle(0, 0, 14, stroke('#EDF1F7', 2, 0.5));
      break;
    }
  }
}

/** Draws the ground between two points of the hill (`ys` has one height every 0.8 m). Before the start line (i0 below 0) it goes on flat. */
export function road(c: C, stage: StageKey, ys: number[], i0: number, i1: number, k: number, X: (x: number) => number, Y: (y: number) => number, h: number, lowFx: boolean) {
  if (i1 <= i0 + 1) return;
  const g = GROUND[stage];
  const at = (i: number) => ys[Math.max(0, i)];
  const x0 = X(i0 * 0.8), x1 = X(i1 * 0.8);
  // a filled shape that follows the hill, `depth` metres below it, with its own small waves
  const layer = (depth: number, wild: number, seed: number) => {
    const pb = Skia.PathBuilder.Make();
    pb.moveTo(x0, h + 10);
    for (let i = i0; i <= i1; i++) pb.lineTo(X(i * 0.8), Y(at(i) - depth - wild * (0.5 + 0.5 * Math.sin(i * 0.55 + seed) * Math.cos(i * 0.23 + seed))));
    pb.lineTo(x1, h + 10);
    pb.close();
    return pb.build();
  };
  const down = (cols: string[]) => linePaint(0, Math.round(h * 0.3), 0, h, cols);
  c.drawPath(layer(0.1, 0, 0), down([lighter(g.soil[0], 0.1), g.soil[0], g.soil[1]]));
  c.drawPath(layer(1.15, 0.5, 1), down([g.soil[0], g.soil[1], g.soil[1]]));
  c.drawPath(layer(2.3, 0.8, 4), down([g.soil[1], g.soil[1], g.soil[2]]));
  // the surface as one line, used for the shadow under it, its colour and its shine
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(x0, Y(at(i0)));
  for (let i = i0 + 1; i <= i1; i++) pb.lineTo(X(i * 0.8), Y(at(i)));
  const line = pb.build();
  const along = (depth: number, hex: string, width: number, a: number) => {
    c.save();
    c.translate(0, depth * k);
    c.drawPath(line, stroke(hex, width * k, a));
    c.restore();
  };
  if (!lowFx) {
    // stones in the earth, and now and then a find
    for (let i = i0; i <= i1; i++) {
      const a = hash(i * 1.7);
      if (i % 27 === 14) {
        const n = Math.floor(i / 27), kind = g.finds[n % g.finds.length];
        stamp(c, `find${kind}${n % 3}`, X(i * 0.8), Y(at(i) - 1.75), k * 0.85, (p) => findArt(p, kind, n), { turn: (hash(n) - 0.5) * 0.9, box: [-70, -70, 140, 140] });
      } else if (a < 0.42) {
        const s = 0.09 + 0.17 * hash(i + 3), n = i & 3;
        stamp(c, `st${stage}${n}`, X(i * 0.8 + a), Y(at(i) - 0.95 - hash(i + 7) * 2.7), k * s, (p) => stone(p, 0, 0, 100, g.stone, n), { turn: a * 9, box: [-110, -90, 220, 180] });
      }
    }
  }
  along(0.52, '#0A0508', 0.5, 0.16);
  along(0.42, '#0A0508', 0.34, 0.2);
  along(0.2, darker(g.top, 0.2), 0.4, 1);
  if (lowFx) along(0.06, lighter(g.top, 0.35), 0.13, 1);
  else {
    for (let i = i0; i < i1; i++) {
      const dx = 0.8 * k, dy = -(at(i + 1) - at(i)) * k;
      const n = (Math.floor(hash(i * 3.3) * 4) + i) & 3;
      stamp(c, `edge${stage}${n}`, X(i * 0.8), Y(at(i)), k, (p) => edgeArt(p, stage, n), { turn: Math.atan2(dy, dx), sx: Math.hypot(dx, dy) / dx, box: [-8, -34, 100, 110] });
    }
    // sunlight along the top
    along(0.03, lighter(g.top, 0.7), 0.035, g.edge === 'lava' ? 0.25 : 0.55);
  }
}
