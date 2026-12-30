/**
 * Things that stand in the world: trees, cacti, houses, pyramids, moon domes, animals, fans…
 * Each one is drawn in centimetres with its foot at (0, 0) and y going down, and lit from the upper left.
 * They are always used through `stamp`, so each kind is drawn once and then only placed.
 */
import { type SkCanvas } from '@shopify/react-native-skia';
import { ball, ballPaint, block, darker, fill, glow, leaves, lighter, linePaint, pillarPaint, rect, rock, rrect, shape, speckles, stroke, tube, unit } from './light.ts';

type C = SkCanvas;
export type PropKind =
  | 'tree' | 'bush' | 'palm' | 'cactus' | 'pine' | 'rock' | 'deadtree' | 'flag' | 'antenna' | 'fan' | 'cow' | 'skull' | 'snowman' | 'alien' | 'crystal'
  | 'house' | 'windmill' | 'hut' | 'pyramid' | 'dome' | 'tower' | 'cone';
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

const poly = (c: C, name: string, pts: number[], p: ReturnType<typeof fill>, sharp = true) => c.drawPath(shape(name, () => pts, sharp), p);
const shadow = (c: C, r: number) => glow(c, r * 0.12, 0, r, '#04060F', 0.6, r * 0.14);
/** A round crown of leaves with a lit side and little leaves on it. */
function crown(c: C, x: number, y: number, r: number, hex: string, kind: number, h = r * 0.9) {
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

/** The four sails of the windmill; they turn, so they are a stamp of their own. */
export function sails(c: C) {
  for (let b = 0; b < 4; b++) {
    c.save();
    c.rotate(b * 90, 0, 0);
    tube(c, 0, 0, 0, -165, 4, 3, '#7A5230');
    poly(c, 'sail', [4, -40, 38, -44, 34, -162, 4, -160], linePaint(4, 0, 38, 0, ['#FFFFFF', '#D9CBB0']));
    for (let q = 0; q < 5; q++) c.drawLine(4, -62 - q * 22, 36, -64 - q * 22, stroke('#8A6A42', 2.4, 0.8));
    c.restore();
  }
  ball(c, 0, 0, 13, '#7A4A1F');
}
export const SAIL_Y = -250;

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
      const g = '#4E9F5A';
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
      // embers still glowing in the bark
      for (const [x, y, r] of [[-2, -26, 14], [-5, -60, 11], [2, -110, 9]]) glow(c, x, y, r, '#FF7A2E', 0.9);
      c.drawLine(-3, -18, 0, -34, stroke('#FFD23D', 2));
      c.drawLine(-7, -54, -4, -66, stroke('#FFD23D', 1.8));
      break;
    }
    case 'flag': {
      const hex = pick(['#4FD8FF', '#FF7A3D', '#5CF2A6'], i);
      shadow(c, 40);
      stone(c, 0, -5, 18, L.stone, i);
      tube(c, 0, 0, 0, -152, 2.6, 2.4, '#DDE2EA');
      poly(c, `cloth${i % 3}`, [2, -150, 24, -154, 48, -148, 74, -152, 74, -106, 48, -102, 24, -108, 2, -104], linePaint(0, 0, 76, 0, [lighter(hex, 0.35), hex, darker(hex, 0.3), hex, darker(hex, 0.35)]), false);
      ball(c, 0, -155, 5, '#FFC83D');
      break;
    }
    case 'antenna':
      shadow(c, 50);
      tube(c, -20, 0, 0, -50, 2.4, 2, '#A9B2C0');
      tube(c, 20, 0, 0, -50, 2.4, 2, '#7C8698');
      tube(c, 0, 0, 0, -112, 3.4, 3, '#C9CFDA');
      unit(c, 4, -134, 46, 25, () => c.drawPath(shape('dish', () => [-1, -0.5, 1, -0.9, 0.8, 0.1, 0.3, 0.8, -0.3, 0.9, -0.8, 0.4], false), ballPaint('#EDF1F7')));
      unit(c, 4, -152, 45, 7, () => c.drawCircle(0, 0, 1, linePaint(-1, 0, 1, 0, ['#8E98AA', '#F6F8FC'])));
      tube(c, 4, -148, 8, -176, 1.6, 1.4, '#A9B2C0');
      glow(c, 8, -178, 20, '#FF4F4F', 0.8);
      ball(c, 8, -178, 5, '#FF5A4F');
      break;
    case 'fan': {
      // someone who came to watch you drive (the waving arm is drawn by the scenery, because it moves)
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
    case 'cow': {
      shadow(c, 78);
      const w = '#F6F2EA', b = i % 2 ? '#2B2A30' : '#8A5230';
      for (const x of [-38, 34]) tube(c, x + 8, -40, x + 9, -3, 6, 5, darker(w, 0.35));
      tube(c, 50, -72, 58, -30, 2.4, 1.6, w);
      unit(c, 4, -58, 54, 27, () => c.drawPath(shape('cowbody', () => [-1, -0.3, -0.7, -0.9, 0.2, -0.85, 0.85, -0.95, 1, -0.4, 0.95, 0.5, 0.5, 0.95, -0.4, 0.9, -0.9, 0.55]), ballPaint(w)));
      for (const [x, y, rx, ry] of [[14, -66, 18, 12], [-22, -56, 12, 13]]) unit(c, x, y, rx, ry, () => c.drawPath(shape('patch', () => [-1, 0, -0.4, -0.9, 0.7, -0.8, 1, 0.2, 0.3, 0.9, -0.6, 0.7]), ballPaint(b)));
      for (const x of [-42, 38]) tube(c, x, -42, x, -3, 7, 5.4, w);
      ball(c, 20, -32, 10, '#F2A8A8', 7);
      tube(c, -48, -72, -62, -78, 13, 11, w);
      unit(c, -74, -74, 16, 14, () => c.drawPath(shape('cowhead', () => [1, -0.6, 0.3, -1, -0.6, -0.4, -1, 0.4, -0.6, 0.9, 0.2, 0.7, 0.9, 0.5]), ballPaint(b)));
      ball(c, -86, -68, 9, '#F2B8A8', 7);
      c.drawCircle(-76, -78, 2.2, fill('#FFFFFF'));
      c.drawCircle(-76.6, -78, 1.3, fill('#14161C'));
      tube(c, -62, -88, -54, -92, 4, 2, b);
      tube(c, -70, -88, -72, -98, 2.4, 1, '#F0E2BE');
      break;
    }
    case 'skull':
      shadow(c, 50);
      stone(c, 20, -8, 24, '#C9A06A', i);
      tube(c, -14, -34, -46, -44, 4, 3.4, '#F0E2BE');
      tube(c, -46, -44, -52, -66, 3.4, 1, '#F0E2BE');
      tube(c, 10, -34, 40, -46, 4, 3.4, '#F0E2BE');
      tube(c, 40, -46, 46, -66, 3.4, 1, '#F0E2BE');
      unit(c, -2, -22, 16, 24, () => c.drawPath(shape('skull', () => [-0.9, -0.8, 0, -1, 0.9, -0.8, 0.8, -0.1, 0.45, 0.4, 0.4, 0.95, -0.4, 0.95, -0.45, 0.4, -0.8, -0.1]), ballPaint('#F4EAD2')));
      for (const x of [-9, 5]) c.drawOval(rect(x - 1, -30, 7, 8), fill('#2A1A10'));
      break;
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
    case 'alien': {
      // a friendly one, very interested in your car
      const g = pick(['#6FE36A', '#7FD8FF', '#D08CFF'], i);
      shadow(c, 38);
      tube(c, -7, 0, -5, -26, 5, 6, g);
      tube(c, 8, 0, 5, -26, 5, 6, darker(g, 0.15));
      tube(c, 0, -26, 0, -50, 13, 10, '#5A6BD0');
      tube(c, -10, -48, -24, -26, 4, 3.4, g);
      unit(c, 0, -80, 27, 24, () => c.drawPath(shape('alienhead', () => [0, -1, 0.75, -0.75, 1, -0.1, 0.6, 0.6, 0, 1, -0.6, 0.6, -1, -0.1, -0.75, -0.75]), ballPaint(g)));
      for (const x of [-9, 12]) { ball(c, x, -80, 8, '#14161C', 10); c.drawCircle(x - 2.4, -84, 2.4, fill('#FFFFFF', 0.95)); }
      c.drawLine(-4, -64, 7, -65, stroke(darker(g, 0.6), 2));
      for (const x of [-12, 13]) { tube(c, x * 0.7, -100, x * 1.4, -122, 1.8, 1.4, g); glow(c, x * 1.4, -124, 14, '#FFF27A', 0.8); ball(c, x * 1.4, -124, 4.6, '#FFF27A'); }
      break;
    }
    case 'crystal': {
      const h = pick(['#7DF9FF', '#C58CFF', '#FF8AD8'], i);
      glow(c, 0, -30, 100, h, 0.42);
      shadow(c, 50);
      [[-30, 62, -0.32, 13], [32, 78, 0.3, 14], [0, 128, 0.04, 20], [-14, 50, -0.1, 11], [18, 44, 0.12, 10]].forEach(([x, len, a, w], q) => {
        const tx = x + Math.sin(a) * len, ty = -Math.cos(a) * len;
        poly(c, `cl${q}`, [x - w, 2, x - w * 0.9 + (tx - x) * 0.78, ty * 0.78, tx, ty, x + (tx - x) * 0.6, ty * 0.62, x, 2], linePaint(x - w, ty, x, 0, ['#FFFFFF', lighter(h, 0.3), h]));
        poly(c, `cr${q}`, [x, 2, x + (tx - x) * 0.6, ty * 0.62, tx, ty, x + w * 0.9 + (tx - x) * 0.78, ty * 0.78, x + w, 2], linePaint(x, ty, x + w, 0, [h, darker(h, 0.5)]));
      });
      break;
    }
    case 'house':
      house(c, i, L.snowy);
      break;
    case 'windmill':
      shadow(c, 120);
      poly(c, 'mill', [-62, 0, -38, -232, 38, -232, 62, 0], linePaint(-62, 0, 62, 0, ['#FFFAEE', '#F0E0C0', '#B8A482']));
      for (let r = 1; r < 9; r++) c.drawLine(-60 + r * 2.6, -r * 26, 60 - r * 2.6, -r * 26, stroke('#9A865F', 1.6, 0.4));
      poly(c, 'millcap', [-46, -230, -36, -264, 0, -284, 36, -264, 46, -230], linePaint(-46, -284, 46, -230, ['#E07A5A', '#A83E2A', '#6E2418']), false);
      poly(c, 'milldoor', [-16, 0, -16, -48, 0, -58, 16, -48, 16, 0], linePaint(-16, 0, 16, 0, ['#8A5630', '#4E2C14']));
      c.drawRRect(rrect(-9, -146, 18, 26, 6), linePaint(0, -146, 0, -120, ['#5E8FB8', '#FFD98A']));
      break;
    case 'hut':
      shadow(c, 130);
      for (const x of [-62, 62]) tube(c, x, 2, x, -40, 6, 6, '#6B4524');
      poly(c, 'hutwall', [-76, -34, -76, -110, 76, -110, 76, -34], linePaint(-76, 0, 76, 0, ['#D9A868', '#B9874F', '#7A5230']));
      for (let q = 0; q < 10; q++) c.drawLine(-76 + q * 16, -110, -76 + q * 16, -34, stroke('#5A3A1C', 2, 0.45));
      poly(c, 'hutdoor', [-18, -34, -18, -90, 18, -90, 18, -34], fill('#2E1C0E', 0.85));
      glow(c, 0, -58, 26, '#FFB04A', 0.6);
      poly(c, 'thatch', [0, -196, 40, -160, 78, -124, 108, -88, 86, -96, 70, -84, 50, -96, 30, -84, 8, -96, -14, -84, -34, -96, -56, -84, -76, -96, -108, -86, -78, -124, -40, -160], linePaint(-100, -190, 90, -90, ['#E9CB7F', '#B98F45', '#6E5122']));
      for (let q = -6; q <= 6; q++) c.drawLine(q * 2, -188, q * 14, -100, stroke('#5E451C', 1.6, 0.35));
      break;
    case 'pyramid':
      shadow(c, 330);
      poly(c, 'pyrL', [-300, 0, 0, -270, 70, 0], linePaint(-200, -200, 60, 0, ['#FFE9B8', '#E8BC74', '#C99650']));
      poly(c, 'pyrR', [0, -270, 300, 0, 70, 0], linePaint(0, -200, 260, 0, ['#A9743C', '#7A4E26']));
      for (let r = 1; r < 9; r++) {
        const y = -270 + r * 30, t = r / 9;
        c.drawLine(-300 * t, y, 70 * t, y, stroke('#8A5F2C', 2.4, 0.35));
        c.drawLine(70 * t, y, 300 * t, y, stroke('#3E2410', 2.4, 0.3));
      }
      break;
    case 'dome': {
      shadow(c, 190);
      const half: number[] = [];
      for (let q = 0; q <= 20; q++) half.push(Math.cos(Math.PI * (1 + q / 20)) * 130, Math.sin(Math.PI * (1 + q / 20)) * 118 - 14);
      glow(c, 0, -40, 180, '#8FE6FF', 0.3);
      poly(c, 'dome1', half, linePaint(-110, -110, 120, 0, ['#FFFFFF', '#A9DCF2', '#4E8FB8', '#23486E']));
      for (const q of [-0.62, -0.2, 0.24, 0.66]) c.drawLine(q * 130, -14, q * 70, -118 + Math.abs(q) * 34, stroke('#EAF6FF', 3, 0.55));
      c.drawLine(-108, -76, 108, -76, stroke('#EAF6FF', 3, 0.5));
      poly(c, 'domeshine', [-92, -52, -74, -92, -40, -116, -30, -108, -60, -84, -76, -48], fill('#FFFFFF', 0.7), false);
      crown(c, -30, -34, 26, '#3FA95A', 1);
      crown(c, 26, -30, 20, '#4FBF6A', 2);
      block(c, -146, -18, 292, 20, 6, '#C3CAD6');
      block(c, 104, -56, 56, 56, 10, '#DDE2EA');
      c.drawRRect(rrect(116, -40, 30, 40, 6), fill('#2A3550'));
      break;
    }
    case 'tower':
      shadow(c, 70);
      for (const s of [-1, 1]) tube(c, s * 44, 0, s * 9, -260, 4.4, 2.6, s < 0 ? '#C9CFDA' : '#8791A4');
      for (let q = 0; q < 8; q++) {
        const a = 44 - q * 4.6, b = 44 - (q + 1) * 4.6, y = -q * 32;
        c.drawLine(-a, y, b, y - 32, stroke('#A9B2C0', 3));
        c.drawLine(a, y, -b, y - 32, stroke('#7C8698', 3));
      }
      unit(c, 26, -190, 20, 24, () => c.drawCircle(0, 0, 1, ballPaint('#EDF1F7')));
      tube(c, 0, -258, 0, -296, 2.4, 1.6, '#DDE2EA');
      glow(c, 0, -300, 46, '#FF4F4F', 0.75);
      ball(c, 0, -300, 7, '#FF6A5F');
      break;
    case 'cone':
      // a small volcano with lava running down
      glow(c, 0, -250, 190, '#FF6A2F', 0.6);
      poly(c, 'coneL', [-290, 0, -200, -70, -120, -170, -60, -240, -20, -232, 10, -150, -10, -70, 30, 0], linePaint(-220, -200, 20, 0, ['#8A4A3A', '#5A2A22', '#331613']));
      poly(c, 'coneR', [-20, -232, 60, -240, 130, -150, 190, -80, 290, 0, 30, 0, -10, -70, 10, -150], linePaint(0, -200, 220, 0, ['#46201B', '#1F0D0C']));
      poly(c, 'lava1', [-44, -238, 20, -238, 14, -196, 34, -150, 16, -100, 36, -40, 16, -44, -2, -104, 14, -150, -6, -190], linePaint(0, -240, 0, -40, ['#FFF3B0', '#FFA12E', '#E5401A']), false);
      unit(c, 0, -240, 60, 12, () => c.drawCircle(0, 0, 1, linePaint(0, -1, 0, 1, ['#FFF3B0', '#FF7A2E'])));
      break;
  }
}
/** Draws prop `kind` (variant i) with its foot at 0,0. */
export const propArt = (kind: PropKind, i: number, L: PropLook) => (c: C) => drawProp(c, kind, i, L);
