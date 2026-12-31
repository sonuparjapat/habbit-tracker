/**
 * Draws the laboratory: the bench, the glass dish and the jelly cells that live in it.
 * What stands still (dish, squares, rocks) is one picture; what moves (cells, buds, glows) is another.
 */
import { createPicture, Skia, type SkCanvas, type SkPath, type SkPicture } from '@shopify/react-native-skia';
import { ICE, RED, ROCK, SUGAR, type Cell, type Day, type Dish, type Fate } from '../engine/life.ts';
import { LABS, labOf, SKINS } from '../theme.ts';
import { ball, block, cornerPaint, downPaint, fill, glow, lighter, mix, rect, rrect, setLight, setup, shape, stroke, tube, unit } from './light.ts';

export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const area = (w: number, h: number) => Skia.XYWHRect(0, 0, Math.max(1, w), Math.max(1, h));
/** The glass rim takes this much of the picture on every side. */
export const RIM = 0.035;
export const squareSize = (dish: Dish, size: number) => (size * (1 - RIM * 2)) / Math.max(dish.w, dish.h);
export const middleOf = (dish: Dish, size: number, i: number) => {
  const s = squareSize(dish, size);
  return { x: size * RIM + ((i % dish.w) + 0.5) * s, y: size * RIM + (Math.floor(i / dish.w) + 0.5) * s, s };
};
/** Which square is under a finger? -1 for none. */
export function squareAt(dish: Dish, size: number, px: number, py: number) {
  const s = squareSize(dish, size);
  const x = Math.floor((px - size * RIM) / s);
  const y = Math.floor((py - size * RIM) / s);
  return x < 0 || y < 0 || x >= dish.w || y >= dish.h ? -1 : y * dish.w + x;
}

// ---------- open lines (mouths), built once for size 1 ----------
const lines = new Map<string, SkPath>();
function curve(name: string, pts: number[]) {
  let p = lines.get(name);
  if (!p) {
    const pb = Skia.PathBuilder.Make();
    pb.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) pb.lineTo(pts[i], pts[i + 1]);
    p = pb.build();
    lines.set(name, p);
  }
  return p;
}
const arc = (bend: number, wide = 0.26) => Array.from({ length: 9 }, (_, i) => [(i / 4 - 1) * wide, bend * (1 - (i / 4 - 1) ** 2)]).flat();

export type Mood = 'happy' | 'sad' | 'squeezed' | 'asleep' | 'angry' | 'joy';
/** One jelly cell of radius r. `beat` makes it wobble softly. */
export function drawCell(c: SkCanvas, x: number, y: number, r: number, skin: number, mood: Mood, beat = 0, a = 1) {
  if (r < 1) return;
  const { body, core } = SKINS[((skin % SKINS.length) + SKINS.length) % SKINS.length];
  const tone = mood === 'sad' || mood === 'squeezed' ? mix(body, '#8A97A8', 0.45) : body;
  const wob = Math.sin(beat * 2.4) * 0.035;
  const rx = r * (mood === 'squeezed' ? 0.86 : 1 + wob);
  const ry = r * (mood === 'squeezed' ? 1.02 : mood === 'sad' ? 0.93 : 1 - wob);
  glow(c, x + r * 0.16, y + r * 0.72, r * 1.05, '#02080C', 0.5 * a, r * 0.55);
  ball(c, x, y, rx, tone, ry, a);
  // light shines through the jelly and gathers at the far side, and a paler core floats inside
  glow(c, x + rx * 0.28, y + ry * 0.42, rx * 0.62, core, 0.55 * a, ry * 0.42);
  c.drawCircle(x, y, Math.min(rx, ry) * 0.97, stroke(lighter(tone, 0.35), Math.max(0.6, r * 0.05), 0.35 * a));
  // the lamp's reflection
  unit(c, x - rx * 0.42, y - ry * 0.52, rx * 0.26, ry * 0.15, () => c.drawCircle(0, 0, 1, fill('#FFFFFF', 0.85 * a)));
  c.drawCircle(x - rx * 0.66, y - ry * 0.2, r * 0.06, fill('#FFFFFF', 0.7 * a));
  face(c, x, y + r * 0.08, r, mood, beat, a);
}
function face(c: SkCanvas, x: number, y: number, r: number, mood: Mood, beat: number, a: number) {
  const dark = '#14232B';
  const blink = mood !== 'asleep' && Math.sin(beat * 0.9) > 0.985;
  for (const side of [-1, 1]) {
    const ex = x + side * r * 0.33;
    const ey = y - r * 0.08;
    if (mood === 'asleep' || blink) unit(c, ex, ey, r, r, () => c.drawPath(curve('lid', arc(0.09, 0.14)), stroke(dark, 0.075, a)));
    else if (mood === 'joy') unit(c, ex, ey, r, r, () => c.drawPath(curve('smileeye', arc(-0.16, 0.16)), stroke(dark, 0.09, a)));
    else {
      const big = mood === 'sad' ? 0.23 : mood === 'angry' ? 0.21 : 0.2;
      c.drawCircle(ex, ey, r * big, fill('#FFFFFF', a));
      c.drawCircle(ex + (mood === 'squeezed' ? -side * r * 0.07 : 0), ey + r * (mood === 'sad' ? 0.06 : 0.02), r * big * 0.62, fill(dark, a));
      c.drawCircle(ex - r * 0.05, ey - r * 0.05, r * 0.05, fill('#FFFFFF', a));
      if (mood === 'angry') c.drawLine(ex - side * r * 0.2, ey - r * 0.16, ex + side * r * 0.2, ey - r * 0.34, stroke(dark, r * 0.1, a));
      if (mood === 'sad') c.drawLine(ex - side * r * 0.16, ey - r * 0.36, ex + side * r * 0.16, ey - r * 0.26, stroke(dark, r * 0.07, a));
    }
  }
  const my = y + r * 0.3;
  unit(c, x, my, r, r, () => {
    if (mood === 'joy') c.drawPath(shape('laugh', () => [-0.28, -0.06, 0, -0.02, 0.28, -0.06, 0.18, 0.2, 0, 0.27, -0.18, 0.2]), fill('#7A1F33', a));
    else if (mood === 'asleep') c.drawCircle(0, 0.04, 0.07, fill(dark, 0.8 * a));
    else if (mood === 'squeezed') c.drawPath(curve('wiggle', [-0.2, 0.04, -0.1, -0.04, 0, 0.04, 0.1, -0.04, 0.2, 0.04]), stroke(dark, 0.08, a));
    else if (mood === 'sad' || mood === 'angry') c.drawPath(curve('frown', arc(-0.12, 0.2).map((v, i) => (i % 2 ? v + 0.12 : v))), stroke(dark, 0.08, a));
    else c.drawPath(curve('smile', arc(0.13, 0.2)), stroke(dark, 0.08, a));
  });
  if (mood === 'happy' || mood === 'joy') for (const side of [-1, 1]) glow(c, x + side * r * 0.58, y + r * 0.2, r * 0.18, '#FF7A9A', 0.5 * a);
}
/** The virus: a red ball full of knobs, always in a bad mood. */
export function drawVirus(c: SkCanvas, x: number, y: number, r: number, beat = 0, a = 1) {
  if (r < 1) return;
  glow(c, x, y, r * 1.5, '#FF3B4E', (0.3 + 0.1 * Math.sin(beat * 3)) * a);
  glow(c, x + r * 0.16, y + r * 0.72, r, '#02080C', 0.5 * a, r * 0.5);
  for (let k = 0; k < 9; k++) {
    const t = (k / 9) * Math.PI * 2 + Math.sin(beat * 0.7) * 0.12;
    const far = r * (0.97 + 0.05 * Math.sin(beat * 4 + k * 2));
    tube(c, x + Math.cos(t) * r * 0.6, y + Math.sin(t) * r * 0.6, x + Math.cos(t) * far, y + Math.sin(t) * far, r * 0.07, r * 0.06, '#A3162E', a);
    ball(c, x + Math.cos(t) * far, y + Math.sin(t) * far, r * 0.12, '#FF6B5E', r * 0.12, a);
  }
  ball(c, x, y, r * 0.76, '#D9283F', r * 0.76, a);
  glow(c, x + r * 0.2, y + r * 0.3, r * 0.45, '#FFB08A', 0.45 * a, r * 0.3);
  unit(c, x - r * 0.3, y - r * 0.4, r * 0.2, r * 0.11, () => c.drawCircle(0, 0, 1, fill('#FFFFFF', 0.75 * a)));
  face(c, x, y + r * 0.04, r * 0.82, 'angry', beat, a);
}

// ---------- the special squares ----------
function drawRock(c: SkCanvas, x: number, y: number, s: number, i: number) {
  glow(c, x + s * 0.08, y + s * 0.26, s * 0.55, '#02080C', 0.6, s * 0.34);
  ball(c, x + s * 0.13, y + s * 0.09, s * 0.29, '#77808C', s * 0.25);
  ball(c, x - s * 0.1, y - s * 0.04, s * 0.33, '#8E97A3', s * 0.29);
  for (let k = 0; k < 4; k++) c.drawCircle(x + (hash(i + k) - 0.6) * s * 0.42, y + (hash(i * 3 + k) - 0.6) * s * 0.36, s * 0.025, fill('#4E5764', 0.8));
}
function drawSugar(c: SkCanvas, x: number, y: number, s: number) {
  glow(c, x + s * 0.06, y + s * 0.3, s * 0.52, '#02080C', 0.45, s * 0.26);
  for (const [dx, dy] of [[-0.17, 0.12], [0.16, 0.14], [0, -0.13]]) {
    const w = s * 0.29;
    block(c, x + dx * s - w / 2, y + dy * s - w / 2, w, w, w * 0.2, '#F7EFE6');
    c.drawRRect(rrect(x + dx * s - w * 0.4, y + dy * s - w * 0.42, w * 0.8, w * 0.26, w * 0.1), fill('#FFFFFF', 0.9));
  }
}
function drawIce(c: SkCanvas, x: number, y: number, s: number, a: number) {
  if (a <= 0) return;
  const w = s * 0.88;
  c.drawRRect(rrect(x - w / 2, y - w / 2, w, w, s * 0.16), fill('#BFEBFF', 0.55 * a));
  unit(c, x - w / 2, y - w / 2, w, w, () => c.drawRRect(rrect(0, 0, 1, 1, 0.18), downPaint(['#FFFFFFD0', '#BFEBFF30', '#5FB4E080'], a)));
  c.drawLine(x - s * 0.25, y + s * 0.05, x - s * 0.02, y - s * 0.24, stroke('#FFFFFF', s * 0.05, 0.9 * a));
  c.drawLine(x - s * 0.08, y + s * 0.12, x + s * 0.06, y - s * 0.05, stroke('#FFFFFF', s * 0.035, 0.7 * a));
  c.drawLine(x + s * 0.1, y + s * 0.28, x + s * 0.3, y + s * 0.02, stroke('#FFFFFF', s * 0.03, 0.6 * a));
}
function drawAcid(c: SkCanvas, x: number, y: number, s: number, clock: number, i: number) {
  glow(c, x, y, s * 0.62, '#D6FF2E', 0.35 + 0.1 * Math.sin(clock * 2 + i));
  unit(c, x, y, s * 0.42, s * 0.4, () => c.drawPath(shape('pool' + (i % 3), () => Array.from({ length: 9 }, (_, k) => { const t = (k / 9) * Math.PI * 2; const r = 0.82 + 0.18 * hash(k + (i % 3) * 20); return [Math.cos(t) * r, Math.sin(t) * r]; }).flat()), fill('#A8C80E')));
  glow(c, x - s * 0.1, y - s * 0.1, s * 0.3, '#F3FF9C', 0.8, s * 0.22);
  for (let k = 0; k < 3; k++) {
    const up = (clock * 0.5 + hash(i * 7 + k)) % 1;
    const bx = x + (hash(i + k * 5) - 0.5) * s * 0.44;
    c.drawCircle(bx, y + s * (0.16 - up * 0.32), s * (0.03 + 0.045 * up), stroke('#F9FFC8', Math.max(0.7, s * 0.025), 1 - up * 0.7));
  }
}
function drawGem(c: SkCanvas, x: number, y: number, s: number, clock: number, a: number) {
  if (a <= 0) return;
  const r = s * 0.27;
  glow(c, x, y, r * 1.9, '#FF7DF0', (0.35 + 0.12 * Math.sin(clock * 3)) * a);
  unit(c, x, y + Math.sin(clock * 2) * s * 0.03, r, r, () => {
    c.drawPath(shape('gemall', () => [-0.55, -0.7, 0.55, -0.7, 1, -0.15, 0, 1, -1, -0.15], true), fill('#D83CC4', a));
    c.drawPath(shape('gemlit', () => [-0.55, -0.7, 0, -0.7, -0.35, -0.15, -1, -0.15], true), fill('#FFC6F8', a));
    c.drawPath(shape('gemtop', () => [0, -0.7, 0.4, -0.15, -0.35, -0.15], true), fill('#FF94EC', a));
    c.drawPath(shape('gemmid', () => [-0.35, -0.15, 0.4, -0.15, 0, 1], true), fill('#EE5ADB', a));
    c.drawPath(shape('gemdark', () => [0.4, -0.15, 1, -0.15, 0, 1], true), fill('#A81F9C', a));
  });
}

// ---------- pictures ----------
/** The dish itself: glass rim, jelly, a shallow well for every square, rocks and sugar. */
export function dishPicture(dish: Dish, world: number, size: number): SkPicture {
  return createPicture((c) => {
    setup();
    setLight(false);
    const lab = labOf(world);
    const m = size * RIM;
    glow(c, size * 0.53, size * 0.56, size * 0.72, '#010709', 0.55, size * 0.7);
    // glass
    unit(c, 0, 0, size, size, () => c.drawRRect(rrect(0, 0, 1, 1, 0.09), downPaint(['#EFFFFFB0', '#9FD6DA60', '#3F7C8490', '#CFF6F890'])));
    c.drawRRect(rrect(size * 0.006, size * 0.006, size * 0.988, size * 0.988, size * 0.085), stroke('#FFFFFF', size * 0.006, 0.75));
    // jelly
    unit(c, m * 0.8, m * 0.8, size - m * 1.6, size - m * 1.6, () => c.drawRRect(rrect(0, 0, 1, 1, 0.07), downPaint([lighter(lab.gel[0], 0.08), lab.gel[0], lab.gel[1]])));
    glow(c, size * 0.3, size * 0.24, size * 0.5, lab.glow, 0.2, size * 0.36);
    for (let i = 0; i < dish.tiles.length; i++) {
      const { x, y, s } = middleOf(dish, size, i);
      const w = s * 0.92;
      // a well: dark at the lit side, light at the far side
      c.drawRRect(rrect(x - w / 2, y - w / 2, w, w, s * 0.2), fill('#001014', 0.26));
      c.drawRRect(rrect(x - w / 2 + s * 0.02, y - w / 2 + s * 0.035, w - s * 0.02, w - s * 0.035, s * 0.19), fill(lab.gel[0], 0.75));
      glow(c, x + s * 0.1, y + s * 0.16, s * 0.36, lab.glow, 0.1);
      if (dish.tiles[i] === ROCK) drawRock(c, x, y, s, i);
      if (dish.tiles[i] === SUGAR) drawSugar(c, x, y, s);
    }
    if (dish.wrap) {
      // joined edges: glowing sides with arrows that show the way through
      for (const [x, y, dx, dy] of [[0.5, 0.018, 0, -1], [0.5, 0.982, 0, 1], [0.018, 0.5, -1, 0], [0.982, 0.5, 1, 0]])
        for (let k = -3; k <= 3; k++) {
          const px = (x + (dx ? 0 : k * 0.12)) * size;
          const py = (y + (dy ? 0 : k * 0.12)) * size;
          glow(c, px, py, size * 0.035, '#8DF5FF', 0.9);
          const q = size * 0.012;
          c.drawLine(px + dx * q, py + dy * q, px - dx * q + dy * q, py - dy * q + dx * q, stroke('#F2FFFF', size * 0.006));
          c.drawLine(px + dx * q, py + dy * q, px - dx * q - dy * q, py - dy * q - dx * q, stroke('#F2FFFF', size * 0.006));
        }
    }
    // the lamp on the glass
    c.drawLine(size * 0.07, size * 0.013, size * 0.4, size * 0.013, stroke('#FFFFFF', size * 0.01, 0.9));
  }, area(size, size));
}

export type Scene = {
  dish: Dish;
  size: number;
  skin: number;
  now: Day;
  next: Day | null; // the day it is turning into
  p: number; // how far (0–1)
  fates: Fate[] | null; // shown as faces and buds; null while the cells sleep
  spots: number[];
  start: Cell[]; // to know which spots are for the scalpel
  chosen: number[];
  targets: number[];
  acid: number[];
  gems: number[];
  found: number[]; // crystals collected so far
  glowing: number[]; // squares the coach points at
  verdict: 'win' | 'lose' | null; // the last day, once it is reached
  clock: number;
};
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);

/** Everything that lives or glows. */
export function lifePicture(v: Scene): SkPicture {
  return createPicture((c) => {
    setup();
    setLight(false);
    const { dish, size, now, next, p, clock } = v;
    const planning = v.spots.length > 0;
    for (const i of v.acid) { const m = middleOf(dish, size, i); drawAcid(c, m.x, m.y, m.s, clock, i); }
    for (let i = 0; i < dish.tiles.length; i++)
      if (dish.tiles[i] === ICE) { const m = middleOf(dish, size, i); drawIce(c, m.x, m.y, m.s, now.ice[i] ? (next && !next.ice[i] ? 1 - p : 1) : 0); }
    for (const i of v.targets) {
      // a golden nest: it lights up when one of our cells sits in it
      const { x, y, s } = middleOf(dish, size, i);
      const full = (next && p > 0.5 ? next : now).cells[i] === 1;
      const beat = 0.5 + 0.5 * Math.sin(clock * 2.6 + i);
      glow(c, x, y, s * 0.68, v.verdict === 'lose' && !full ? '#FF5A4A' : '#FFD04A', full ? 0.75 : 0.28 + 0.16 * beat);
      c.drawCircle(x, y + s * 0.03, s * 0.42, stroke('#3A2400', s * 0.09, 0.55));
      c.drawCircle(x, y, s * 0.42, stroke(v.verdict === 'lose' && !full ? '#FF7A6B' : '#F2B632', s * 0.085));
      c.drawCircle(x - s * 0.02, y - s * 0.025, s * 0.42, stroke('#FFF0B0', s * 0.025, 0.95));
      if (!full) for (let k = 0; k < 3; k++) { const t = clock * 0.8 + (k / 3) * Math.PI * 2; c.drawCircle(x + Math.cos(t) * s * 0.2, y + Math.sin(t) * s * 0.2, s * 0.035, fill('#FFE48A', 0.5 + 0.4 * beat)); }
    }
    for (const i of v.gems) {
      if (v.found.includes(i)) continue;
      const m = middleOf(dish, size, i);
      drawGem(c, m.x, m.y, m.s, clock + i, next?.cells[i] === 1 ? 1 - p : 1);
    }
    if (planning)
      for (const i of v.spots) {
        const { x, y, s } = middleOf(dish, size, i);
        const cut = v.start[i] > 0;
        const on = v.chosen.includes(i);
        const hue = cut ? '#FF9DB0' : '#B8FFE6';
        if (!cut && !on) {
          // a small hole in the jelly, ready for a seed
          glow(c, x, y, s * 0.3, '#00080A', 0.75);
          c.drawLine(x - s * 0.09, y, x + s * 0.09, y, stroke(hue, s * 0.05, 0.95));
          c.drawLine(x, y - s * 0.09, x, y + s * 0.09, stroke(hue, s * 0.05, 0.95));
        }
        for (let k = 0; k < 8; k++) {
          const t = (k / 8) * Math.PI * 2 + clock * 0.35;
          const q = s * 0.43;
          c.drawLine(x + Math.cos(t) * q, y + Math.sin(t) * q, x + Math.cos(t + 0.42) * q, y + Math.sin(t + 0.42) * q, stroke(on ? '#FFFFFF' : hue, s * (on ? 0.07 : 0.045), on ? 1 : 0.8));
        }
        if (cut && on) {
          c.drawLine(x - s * 0.14, y - s * 0.14, x + s * 0.14, y + s * 0.14, stroke('#FF9DB0', s * 0.07));
          c.drawLine(x + s * 0.14, y - s * 0.14, x - s * 0.14, y + s * 0.14, stroke('#FF9DB0', s * 0.07));
        }
      }
    for (const i of v.glowing) {
      const { x, y, s } = middleOf(dish, size, i);
      const t = (clock * 1.1) % 1;
      c.drawCircle(x, y, s * (0.44 + t * 0.4), stroke('#FFFFFF', s * 0.08, 1 - t));
      glow(c, x, y, s * 0.8, '#FFFFFF', 0.35 + 0.2 * Math.sin(clock * 5));
    }
    for (let i = 0; i < now.cells.length; i++) {
      const a = now.cells[i];
      const b = next ? next.cells[i] : a;
      const { x, y, s } = middleOf(dish, size, i);
      const beat = clock + i * 1.7;
      const fate = v.fates?.[i];
      if (!a && !b) {
        if (fate === 'born' && !next) {
          // a bud: tomorrow somebody new lives here
          const r = s * (0.17 + 0.02 * Math.sin(beat * 3));
          c.drawCircle(x, y, r, fill(SKINS[v.skin].core, 0.5));
          c.drawCircle(x, y, r, stroke('#FFFFFF', s * 0.03, 0.85));
        }
        continue;
      }
      const kind = a || b;
      const born = a ? 1 : pop(Math.max(0, p * 1.25 - 0.25));
      const gone = a && !b ? p : 0;
      const r = s * 0.39 * born * (1 - gone * 0.75);
      const alpha = 1 - gone;
      if (kind === RED) drawVirus(c, x, y, r * 1.08, beat, alpha);
      else {
        const mood: Mood = v.verdict === 'win' ? 'joy' : v.fates === null ? 'asleep' : next ? (b ? 'happy' : fate === 'crowded' ? 'squeezed' : 'sad') : fate === 'lonely' ? 'sad' : fate === 'crowded' ? 'squeezed' : 'happy';
        drawCell(c, x, y, r, v.skin, mood, beat, alpha);
      }
      if (gone > 0.05)
        for (let k = 0; k < 5; k++) {
          const t = hash(i + k) * Math.PI * 2;
          c.drawCircle(x + Math.cos(t) * s * (0.2 + gone * 0.35), y + Math.sin(t) * s * (0.2 + gone * 0.35), s * 0.045 * (1 - gone), fill(kind === RED ? '#FF8A7A' : SKINS[v.skin].core, 1 - gone));
        }
      if (!a && b && p < 1) c.drawCircle(x, y, s * (0.3 + p * 0.3), stroke('#FFFFFF', s * 0.05, 1 - p));
    }
  }, area(v.size, v.size));
}

/** The lab bench behind the dish: lamp light, a shelf of softly shaded glasses far away, and a dark edge. */
export function benchPicture(world: number, w: number, h: number): SkPicture {
  return createPicture((c) => {
    setup();
    setLight(false);
    const lab = LABS[((world % LABS.length) + LABS.length) % LABS.length];
    unit(c, 0, 0, w, h, () => c.drawRect(rect(0, 0, 1, 1), downPaint(lab.bench)));
    glow(c, w * 0.32, h * 0.18, Math.max(w, h) * 0.6, lab.glow, 0.24);
    // light spots out of focus
    for (let i = 0; i < 16; i++) {
      const r = (0.012 + hash(i + world * 9) * 0.035) * Math.max(w, h);
      const x = hash(i * 3.3 + world) * w;
      const y = hash(i * 5.1 + world) * h;
      c.drawCircle(x, y, r, fill(lab.glow, 0.035 + hash(i) * 0.045));
      c.drawCircle(x, y, r, stroke(lab.glow, 1, 0.07));
    }
    // bubbles rising in the gel light
    for (let i = 0; i < 26; i++) c.drawCircle(hash(i * 7.7 + world) * w, hash(i * 2.9 + world * 3) * h, 1 + hash(i) * 2.4, fill('#FFFFFF', 0.08 + hash(i + 3) * 0.12));
    unit(c, w / 2, h / 2, w * 0.75, h * 0.75, () => c.drawRect(rect(-1, -1, 2, 2), cornerPaint()));
  }, area(w, h));
}

/** Small still pictures on one canvas over a grid of cards: cell families, creatures or beaten viruses. */
export type Card = { x: number; y: number; on: boolean; kind: 'skin' | 'creature' | 'virus'; skin: number; rows?: string[] };
export function cardsPicture(cards: Card[], size: number, w: number, h: number): SkPicture {
  return createPicture((c) => {
    setup();
    setLight(false);
    cards.forEach((q, k) => {
      if (q.kind === 'skin') return drawCell(c, q.x, q.y, size * 0.42, q.skin, q.on ? 'joy' : 'asleep', k, q.on ? 1 : 0.5);
      if (q.kind === 'virus') {
        if (q.on) return drawVirus(c, q.x, q.y, size * 0.44, k);
        glow(c, q.x, q.y, size * 0.5, '#000000', 0.7);
        return void c.drawCircle(q.x, q.y, size * 0.3, fill('#0A2A32', 0.9));
      }
      const rows = q.rows ?? ['#'];
      const s = size / Math.max(3, rows.length, rows[0].length);
      rows.forEach((r, y) =>
        [...r].forEach((ch, x) => {
          if (ch !== '#') return;
          const px = q.x + (x - (r.length - 1) / 2) * s;
          const py = q.y + (y - (rows.length - 1) / 2) * s;
          if (q.on) drawCell(c, px, py, s * 0.44, q.skin, 'happy', x + y);
          else c.drawCircle(px, py, s * 0.36, fill('#04161B', 0.75));
        }),
      );
    });
  }, area(w, h));
}
