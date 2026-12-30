/**
 * Things that stand in the world: trees, cacti, rocks, a cabin, a snowman, fans.
 * Each one is drawn in centimetres with its foot at (0, 0) and y going down, and lit from the upper left.
 * They are always used through `stamp`, so each kind is drawn once and then only placed.
 */
import { type SkCanvas } from '@shopify/react-native-skia';
import { ball, ballPaint, block, darker, fill, glow, leaves, lighter, linePaint, pillarPaint, rect, rock, shape, speckles, stroke, tube, unit } from './light.ts';

type C = SkCanvas;
export type PropKind = 'tree' | 'bush' | 'palm' | 'cactus' | 'pine' | 'rock' | 'deadtree' | 'fan' | 'snowman' | 'house';
/** The colours a place gives to its props. */
export type PropLook = { leaf: string; trunk: string; stone: string; snowy: boolean };

/** 0..1 from a number: the same input always gives the same answer. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** The item at position i, counting round and round; also safe for negative i (in JavaScript -1 % 3 is -1). */
export const pick = <T>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length];

export const FAN_SHIRT = ['#FF7A3D', '#2F9FE8', '#B060F0'];
export const FAN_SKIN = ['#F0BE94', '#C98A5C', '#8A5636'];

export const poly = (c: C, name: string, pts: number[], p: ReturnType<typeof fill>, sharp = true) => c.drawPath(shape(name, () => pts, sharp), p);
export const shadow = (c: C, r: number) => glow(c, r * 0.12, 0, r, '#04060F', 0.6, r * 0.14);
/** A round crown of leaves with a lit side and little leaves on it. */
export function crown(c: C, x: number, y: number, r: number, hex: string, kind: number, h = r * 0.9) {
  unit(c, x, y, r, h, () => {
    c.drawPath(leaves(kind), ballPaint(hex));
    c.drawPath(speckles(), fill(lighter(hex, 0.5), 0.22));
  });
}
export function stone(c: C, x: number, y: number, r: number, hex: string, kind: number, h = r * 0.7) {
  unit(c, x, y, r, h, () => {
    c.drawPath(rock(kind), ballPaint(hex));
    c.drawPath(shape(`facet${kind & 3}`, () => (kind & 1 ? [-0.6, -0.55, 0.05, -0.8, 0.2, -0.1, -0.35, 0.1] : [-0.7, -0.3, -0.1, -0.78, 0.25, -0.4, -0.1, 0.05]), true), fill('#FFFFFF', 0.16));
    c.drawPath(shape(`crackr${kind & 3}`, () => [0.2, -0.1, 0.34, 0.2, 0.28, 0.55, 0.4, 0.22], true), fill('#000000', 0.28));
  });
}
/** One layer of a fir tree: drooping branches, light on the left. */
function firLayer(c: C, i: number, y: number, w: number, h: number, hex: string, snow: boolean) {
  const pts: number[] = [0, -1];
  for (let s = 1; s <= 6; s++) pts.push((s / 6) * (0.92 + 0.16 * hash(i + s)), -1 + s / 6 + 0.02, (s / 6) * 0.78, -1 + s / 6 + 0.1);
  pts.push(0.4, 0.02, 0, 0.12, -0.4, 0.02);
  for (let s = 6; s >= 1; s--) pts.push(-(s / 6) * 0.78, -1 + s / 6 + 0.1, -(s / 6) * (0.92 + 0.16 * hash(i + s + 9)), -1 + s / 6 + 0.02);
  unit(c, 0, y, w, h, () => {
    c.drawPath(shape(`fir${i}`, () => pts, true), pillarPaint(hex));
    if (snow) c.drawPath(shape('firsnow', () => [0, -1.02, 0.3, -0.62, 0.16, -0.68, 0.1, -0.5, -0.05, -0.62, -0.22, -0.36, -0.3, -0.5, -0.62, -0.2, -0.8, -0.18, -0.4, -0.6], true), pillarPaint('#F4F8FF'));
  });
}
/** A palm leaf that bends down, with its little fingers. */
function frond(c: C, x: number, y: number, ang: number, len: number, hex: string, n: number) {
  const pts: number[] = [], under: number[] = [];
  const at = (t: number) => [x + Math.cos(ang) * len * t, y + Math.sin(ang) * len * t + len * 0.42 * t * t];
  for (let i = 0; i <= 8; i++) {
    const [px, py] = at(i / 8), w = len * 0.13 * Math.sin(Math.PI * Math.min(1, i / 8 + 0.12));
    pts.push(px, py - w * 0.5);
    if (i < 8) {
      const [qx, qy] = at((i + 0.5) / 8);
      under.push(px, py, qx + Math.cos(ang) * 4, qy + w * 2.1);
    } else under.push(px, py);
  }
  const all = [...pts];
  for (let i = under.length - 2; i >= 0; i -= 2) all.push(under[i], under[i + 1]);
  poly(c, `frond${n}`, all, linePaint(0, y - len * 0.7, 0, y + len * 0.5, [lighter(hex, 0.45), hex, darker(hex, 0.45)]));
}

function house(c: C, i: number, snowy: boolean) {
  const wall = pick(['#F4E3C1', '#F2C9A0', '#DCE7F2'], i), roof = pick(['#C8553D', '#6C4A96', '#3D6FC8'], i);
  shadow(c, 190);
  // the front with its gable, and the long side in shade
  poly(c, 'houseSide', [20, -112, 150, -112, 150, 0, 20, 0], linePaint(20, 0, 150, 0, [darker(wall, 0.18), darker(wall, 0.42)]));
  poly(c, 'houseFront', [-110, 0, -110, -112, -45, -178, 20, -112, 20, 0], linePaint(-110, -150, 20, 0, [lighter(wall, 0.4), wall, darker(wall, 0.12)]));
  poly(c, 'houseRoof', [-45, -190, 92, -190, 168, -106, 34, -106], linePaint(0, -190, 0, -106, snowy ? ['#FFFFFF', '#C9D8EE'] : [lighter(roof, 0.25), roof, darker(roof, 0.35)]));
  poly(c, 'houseEave', [-45, -192, 36, -106, 24, -101, -45, -174, -114, -101, -126, -106], fill(snowy ? '#F7FAFF' : darker(roof, 0.25)));
  if (!snowy) for (let r = 1; r < 5; r++) c.drawLine(-45 + r * 16, -190 + r * 17, 92 + r * 15, -190 + r * 17, stroke(darker(roof, 0.5), 2, 0.4));
  block(c, 78, -222, 24, 46, 3, '#9A6A50');
  // door and glowing windows
  poly(c, 'houseDoor', [-66, 0, -66, -66, -24, -66, -24, 0], linePaint(-66, 0, -24, 0, ['#8A5630', '#5A3418']));
  ball(c, -32, -32, 4, '#FFD36B');
  for (const [x, y, w, h] of [[-62, -128, 34, 30], [48, -82, 32, 36], [100, -82, 32, 36]]) {
    c.drawRect(rect(x - 5, y - 5, w + 10, h + 10), fill(x < 0 ? '#FFFFFF' : '#C9BFB0'));
    c.drawRect(rect(x, y, w, h), linePaint(0, y, 0, y + h, ['#7FB9E6', '#FFD98A']));
    c.drawLine(x + w / 2, y, x + w / 2, y + h, stroke('#FFFFFF', 3));
  }
}

function drawProp(c: C, kind: PropKind, i: number, L: PropLook) {
  switch (kind) {
    case 'tree': {
      shadow(c, 90);
      tube(c, 0, 2, 4, -120, 15, 9, L.trunk);
      tube(c, 3, -90, 36, -140, 6, 3, L.trunk);
      const d = darker(L.leaf, 0.22);
      crown(c, 44, -138, 48, d, i + 1);
      crown(c, -42, -136, 50, d, i + 2);
      crown(c, 4, -184, 66, L.leaf, i, 58);
      crown(c, -22, -158, 40, lighter(L.leaf, 0.1), i + 3);
      if (i % 2) for (const [x, y] of [[-40, -150], [18, -200], [40, -150], [2, -148], [-12, -196]]) ball(c, x, y, 6.5, '#E5402F'); // apples
      break;
    }
    case 'bush':
      shadow(c, 72);
      crown(c, 34, -20, 34, darker(L.leaf, 0.2), i + 1, 26);
      crown(c, -34, -22, 36, darker(L.leaf, 0.08), i + 2, 28);
      crown(c, 2, -32, 42, L.leaf, i, 36);
      if (i % 2 === 0) for (let q = 0; q < 7; q++) ball(c, -48 + q * 16, -26 - 18 * hash(q + i), 4.4, pick(['#FF7FB0', '#FFFFFF', '#FFD23D'], i));
      break;
    case 'palm': {
      shadow(c, 80);
      let px = 0, py = 2;
      for (let q = 1; q <= 8; q++) {
        const x = 26 * Math.sin(q * 0.17), y = -q * 27;
        tube(c, px, py, x, y, 12 - q * 0.6, 11.4 - q * 0.6, q % 2 ? L.trunk : lighter(L.trunk, 0.1));
        px = x;
        py = y;
      }
      const angs = [-2.9, -0.25, -2.45, -0.7, -1.95, -1.2, -1.57];
      angs.forEach((a, q) => frond(c, px, py - 4, a, 118, q < 3 ? darker(L.leaf, 0.2) : q % 2 ? L.leaf : lighter(L.leaf, 0.12), q));
      for (const [x, y] of [[-9, 8], [9, 9], [0, 14]]) ball(c, px + x, py + y, 9, '#8A5A2B');
      break;
    }
    case 'cactus': {
      shadow(c, 60);
      const g = L.leaf;
      tube(c, 24, -62, 52, -66, 11, 11, darker(g, 0.12));
      tube(c, 52, -66, 54, -118, 11, 10, darker(g, 0.12));
      tube(c, 0, 0, 0, -150, 20, 18, g);
      tube(c, -20, -48, -48, -54, 11, 11, g);
      tube(c, -48, -54, -50, -98, 11, 10, g);
      for (const x of [-10, -2, 7]) c.drawLine(x, -8, x, -152, stroke(darker(g, 0.5), 1.8, 0.5));
      for (let q = 0; q < 12; q++) c.drawLine(-20 + (q % 3) * 18, -16 - q * 11, -25 + (q % 3) * 19, -20 - q * 11, stroke('#F4F0D0', 1.3, 0.9));
      for (const [x, y] of [[0, -170], [-50, -110], [54, -130]]) { ball(c, x, y, 8, '#FF5FA0'); ball(c, x, y - 1, 3.4, '#FFE45C'); }
      break;
    }
    case 'pine':
      shadow(c, 74);
      tube(c, 0, 2, 0, -50, 10, 9, L.trunk);
      firLayer(c, 0, -30, 76, 84, darker(L.leaf, 0.12), L.snowy);
      firLayer(c, 1, -78, 62, 78, L.leaf, L.snowy);
      firLayer(c, 2, -122, 46, 70, lighter(L.leaf, 0.06), L.snowy);
      firLayer(c, 3, -162, 30, 58, lighter(L.leaf, 0.1), L.snowy);
      break;
    case 'rock':
      shadow(c, 76);
      stone(c, 38, -14, 26, darker(L.stone, 0.12), i + 1);
      stone(c, -6, -26, 50, L.stone, i, 38);
      stone(c, -50, -8, 15, L.stone, i + 2);
      if (L.snowy) poly(c, 'rocksnow', [-44, -46, -20, -62, 6, -64, 30, -52, 24, -44, 12, -50, 0, -42, -14, -50, -28, -40], linePaint(0, -64, 0, -40, ['#FFFFFF', '#CBD9EE']));
      break;
    case 'deadtree': {
      shadow(c, 60);
      const t = L.trunk;
      tube(c, 0, 2, -4, -90, 13, 8, t);
      tube(c, -4, -88, 8, -165, 8, 3, t);
      tube(c, -3, -70, -52, -122, 6, 2.4, t);
      tube(c, -30, -99, -34, -140, 3.4, 1.4, t);
      tube(c, 0, -100, 46, -146, 6, 2, t);
      tube(c, 26, -126, 52, -120, 3, 1.2, t);
      break;
    }
    case 'fan': {
      // someone who came to watch you run (the waving arm is drawn by the scenery, because it moves)
      const shirt = pick(FAN_SHIRT, i), skin = pick(FAN_SKIN, i);
      shadow(c, 34);
      tube(c, -7, -2, -6, -44, 6, 7, '#2B3A67');
      tube(c, 8, -2, 6, -44, 6, 7, '#22305A');
      block(c, -14, -5, 15, 7, 3, '#F4F6FA');
      block(c, 2, -5, 15, 7, 3, '#D9DDE6');
      tube(c, 0, -46, 0, -78, 13, 14, shirt);
      tube(c, -13, -78, -20, -50, 5.4, 4.6, shirt);
      ball(c, -20, -46, 5, skin);
      tube(c, 0, -88, 0, -96, 5, 5, darker(skin, 0.15));
      ball(c, 0, -108, 16, skin, 17);
      unit(c, 0, -115, 17, 12, () => c.drawPath(shape('cap2', () => [-1, 0.5, -0.94, -0.3, -0.5, -0.9, 0.2, -0.95, 0.8, -0.5, 1, 0.3, 1.5, 0.45, 1.45, 0.65, 0.4, 0.55], false), ballPaint(pick(['#E5402F', '#22305A', '#2BA05A'], i))));
      for (const x of [2, 10]) c.drawCircle(x, -107, 1.8, fill('#1A1C23'));
      poly(c, 'grin', [0, -101, 12, -102, 8, -96, 3, -96], fill('#7A2A22'), false);
      break;
    }
    case 'snowman':
      shadow(c, 50);
      ball(c, 0, -26, 32, '#F2F6FF', 29);
      ball(c, 0, -70, 23, '#F6F9FF');
      ball(c, 0, -102, 17, '#FFFFFF');
      tube(c, -14, -88, 15, -86, 5, 5, '#E5402F');
      tube(c, 12, -86, 18, -62, 4.6, 4, '#C2321F');
      tube(c, -20, -74, -52, -96, 2.4, 1.4, '#5A3A1A');
      tube(c, 20, -74, 50, -100, 2.4, 1.4, '#5A3A1A');
      tube(c, 4, -101, 24, -98, 4, 0.8, '#FF8A1F');
      for (const x of [-4, 7]) c.drawCircle(x, -107, 2.4, fill('#14161C'));
      for (const y of [-78, -68, -58]) c.drawCircle(4, y, 2.4, fill('#22252E'));
      unit(c, 0, -116, 22, 4.4, () => c.drawCircle(0, 0, 1, ballPaint('#22252E')));
      block(c, -13, -142, 26, 27, 3, '#2A2E3A');
      c.drawRect(rect(-13, -124, 26, 5), fill('#E5402F'));
      break;
    case 'house':
      house(c, i, L.snowy);
      break;
  }
}
/** Draws prop `kind` (variant i) with its foot at 0,0. */
export const propArt = (kind: PropKind, i: number, L: PropLook) => (c: C) => drawProp(c, kind, i, L);
