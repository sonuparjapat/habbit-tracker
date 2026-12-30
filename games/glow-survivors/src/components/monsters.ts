/**
 * The monsters and the hero. Every monster has its own body shape and its own colour, a face that
 * watches the hero, and the hero's light on the side that faces him.
 * Bodies are drawn with a radius of 100 and placed with `stamp`, so each kind is drawn only once.
 */
import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Enemy } from '../engine/glow.ts';
import { BOSSES } from '../engine/twists.ts';
import { ENEMY } from '../theme.ts';
import { ball, ballPaint, darker, fill, glow, lighter, linePaint, mix, outline, pipePaint, rrect, shape, stamp, stroke, unit } from './light.ts';

type C = SkCanvas;
/** Outlines of the bodies, in units of the monster's radius. */
const BODY: Record<Enemy['kind'], { pts: number[]; sharp?: boolean }> = {
  // a fluffy night puff: soft bumps all round
  drifter: { pts: Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 0.88 : 1.05; return [Math.cos(a) * r, Math.sin(a) * r]; }).flat() },
  // horns and a pointed chin
  dasher: { pts: [0, -0.8, -0.42, -0.84, -0.7, -1.42, -0.92, -0.62, -1, 0, -0.68, 0.66, 0, 1.12, 0.68, 0.66, 1, 0, 0.92, -0.62, 0.7, -1.42, 0.42, -0.84] },
  // a block of living rock
  tank: { pts: [-0.98, -0.6, -0.62, -1, 0.5, -1.03, 1, -0.66, 1.05, 0.5, 0.66, 1, -0.56, 1.04, -1.04, 0.6], sharp: true },
  // two drops that are still one
  splitter: { pts: [-1.15, 0, -0.92, -0.64, -0.42, -0.78, 0, -0.5, 0.42, -0.78, 0.92, -0.64, 1.15, 0, 0.92, 0.66, 0.42, 0.8, 0, 0.55, -0.42, 0.8, -0.92, 0.66] },
  mini: { pts: [0, -1.15, 0.6, -0.55, 1, 0.1, 0.72, 0.8, 0, 1, -0.72, 0.8, -1, 0.1, -0.6, -0.55] },
  shooter: { pts: [0, -1.2, 1.12, 0, 0, 1.2, -1.12, 0], sharp: true },
  // a goblin with big ears
  imp: { pts: [0, -1, 0.5, -0.84, 0.86, -0.4, 1.5, -0.62, 1.02, 0.22, 0.7, 0.76, 0, 1, -0.7, 0.76, -1.02, 0.22, -1.5, -0.62, -0.86, -0.4, -0.5, -0.84] },
  // a charging beast, seen from the side (it runs to the right)
  runner: { pts: [-1.15, -0.1, -0.8, -0.72, -0.1, -0.92, 0.5, -0.7, 1, -0.5, 1.3, 0, 1.12, 0.42, 0.6, 0.5, 0.2, 0.72, -0.7, 0.74, -1.08, 0.4] },
  boss: { pts: [0, -1.02, 0.55, -0.9, 0.94, -0.4, 1.03, 0.16, 0.82, 0.7, 0.38, 1, 0, 0.94, -0.38, 1, -0.82, 0.7, -1.03, 0.16, -0.94, -0.4, -0.55, -0.9] },
};
const bodyPath = (kind: Enemy['kind']) => shape('m' + kind, () => BODY[kind].pts, BODY[kind].sharp);
const body = (c: C, kind: Enemy['kind'], hex: string) => unit(c, 0, 0, 100, 100, () => c.drawPath(bodyPath(kind), ballPaint(hex)));
/** Light through a jelly-like body: brighter near the lower edge, and a wet shine on top. */
function wet(c: C, hex: string, w = 1) {
  glow(c, 8 * w, 42, 62 * w, lighter(hex, 0.6), 0.5, 36);
  c.save();
  c.translate(-44 * w, -56);
  c.rotate(-32, 0, 0);
  c.drawOval(Skia.XYWHRect(-26, -11, 52, 22), fill('#FFFFFF', 0.6));
  c.restore();
}

/** Everything of a monster that never changes. */
function drawBody(c: C, kind: Enemy['kind'], hex: string) {
  switch (kind) {
    case 'drifter':
      // two feelers with a light at the end, and two little feet
      for (const s of [-1, 1]) {
        c.drawLine(s * 24, -86, s * 40, -128, stroke(darker(hex, 0.3), 9));
        c.drawLine(s * 40, -128, s * 62, -142, stroke(darker(hex, 0.3), 9));
        glow(c, s * 66, -146, 34, '#FFD0E0', 0.7);
        ball(c, s * 66, -146, 14, '#FFE3EC');
        ball(c, s * 38, 98, 24, darker(hex, 0.35), 16);
      }
      body(c, kind, hex);
      wet(c, hex);
      c.drawPath(shape('puffmouth', () => [-20, 44, 0, 50, 20, 44, 14, 62, 0, 68, -14, 62]), fill('#5A0E2A', 0.9));
      break;
    case 'dasher':
      body(c, kind, hex);
      for (const s of [-1, 1]) c.drawPath(outline([s * 48, -84, s * 70, -142, s * 82, -92, s * 64, -74]), linePaint(0, -142, 0, -74, ['#FFF6DC', '#D9A066', '#7A3A1E']));
      wet(c, hex, 0.9);
      c.drawPath(outline([-26, 56, -14, 76, -5, 58, 5, 58, 14, 76, 26, 56, 0, 48]), fill('#FFF4E0'));
      break;
    case 'tank': {
      body(c, kind, mix(hex, '#5A5070', 0.35));
      const s = mix(hex, '#5A5070', 0.35);
      c.drawPath(outline([-98, -60, -62, -100, 50, -103, 20, -58, -52, -46]), fill(lighter(s, 0.5), 0.6));
      c.drawPath(outline([50, -103, 100, -66, 105, 50, 62, 22, 20, -58]), fill(darker(s, 0.3), 0.45));
      c.drawPath(outline([105, 50, 66, 100, -56, 104, -20, 62, 62, 22]), fill(darker(s, 0.6), 0.5));
      // light burns inside, in the cracks
      for (const l of [[-90, 20, -52, 34, -34, 70], [40, -96, 30, -66, 52, -40, 48, -14], [96, 10, 66, 26, 58, 58]]) for (let i = 0; i + 3 < l.length; i += 2) {
        c.drawLine(l[i], l[i + 1], l[i + 2], l[i + 3], stroke(lighter(hex, 0.2), 11, 0.5));
        c.drawLine(l[i], l[i + 1], l[i + 2], l[i + 3], stroke('#FBE4FF', 4));
      }
      c.drawRRect(rrect(-62, -30, 124, 46, 20), fill('#1A0E2A', 0.85));
      break;
    }
    case 'splitter':
      body(c, kind, hex);
      for (const s of [-1, 1]) {
        glow(c, s * 52, 30, 42, '#FFFFFF', 0.45, 26);
        c.drawOval(Skia.XYWHRect(s * 52 - 34, -58, 34, 17), fill('#FFFFFF', 0.65));
      }
      c.drawLine(0, -44, 0, 48, stroke(darker(hex, 0.55), 9, 0.55));
      break;
    case 'mini':
      body(c, kind, hex);
      c.drawCircle(-26, -34, 22, fill('#FFFFFF', 0.6));
      for (const x of [-30, 34]) c.drawCircle(x, 14, 17, fill('#1A1005'));
      break;
    case 'shooter':
      // a cut crystal with an eye in the middle
      c.drawPath(outline([0, -120, -112, 0, 0, 0]), linePaint(-80, -80, 0, 0, [lighter(hex, 0.75), hex]));
      c.drawPath(outline([0, -120, 112, 0, 0, 0]), linePaint(0, -100, 90, 0, [lighter(hex, 0.3), darker(hex, 0.2)]));
      c.drawPath(outline([0, 120, -112, 0, 0, 0]), linePaint(-90, 0, 0, 100, [hex, darker(hex, 0.35)]));
      c.drawPath(outline([0, 120, 112, 0, 0, 0]), linePaint(0, 0, 60, 80, [darker(hex, 0.3), darker(hex, 0.66)]));
      c.drawPath(outline([0, -120, 112, 0, 0, 120, -112, 0]), stroke(lighter(hex, 0.7), 6, 0.6));
      ball(c, 0, 0, 46, '#1B1C4A');
      break;
    case 'imp':
      body(c, kind, hex);
      for (const s of [-1, 1]) {
        c.drawPath(outline([s * 90, -30, s * 136, -52, s * 100, 8]), fill(darker(hex, 0.35), 0.7));
        c.drawPath(outline([s * 26, -92, s * 42, -140, s * 58, -84]), linePaint(0, -140, 0, -84, ['#FFFFFF', '#B8742A']));
      }
      wet(c, hex, 0.8);
      c.drawPath(shape('impgrin', () => [-46, 34, 0, 48, 46, 34, 28, 66, 0, 74, -28, 66]), fill('#5A2A08'));
      for (const x of [-20, 6]) c.drawRect(Skia.XYWHRect(x, 45, 14, 11), fill('#FFFFFF'));
      break;
    case 'runner':
      for (const [x, d] of [[-70, 0.4], [40, 0.4], [-44, 0], [66, 0]]) c.drawLine(x, 50, x - 16, 104, stroke(darker(hex, 0.3 + d), 21));
      body(c, kind, hex);
      wet(c, hex, 0.9);
      for (const y of [-60, -36]) c.drawPath(outline([84, y + 6, 124, y - 44, 104, y + 14]), linePaint(80, 0, 130, 0, ['#B8844A', '#FFF6DC']));
      c.drawPath(outline([-112, -14, -156, -44, -120, 14]), fill(darker(hex, 0.35)));
      ball(c, 112, 14, 22, darker(hex, 0.18), 17);
      c.drawCircle(118, 12, 5, fill('#2A0C08'));
      break;
  }
}

/** The four bosses: a ring of fire, a bull, a queen bee and a machine. */
function drawBoss(c: C, n: number, hex: string) {
  if (n === 0) {
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 2;
      c.drawPath(outline([Math.cos(a - 0.16) * 92, Math.sin(a - 0.16) * 92, Math.cos(a) * 132, Math.sin(a) * 132, Math.cos(a + 0.16) * 92, Math.sin(a + 0.16) * 92]), linePaint(Math.cos(a) * 92, Math.sin(a) * 92, Math.cos(a) * 132, Math.sin(a) * 132, [hex, '#FFB04A']));
    }
  }
  if (n === 1) for (const s of [-1, 1]) {
    c.drawPath(shape(`horn${s}`, () => [s * 60, -62, s * 104, -66, s * 138, -104, s * 134, -164, s * 160, -112, s * 146, -50, s * 98, -16]), linePaint(s * 60, 0, s * 160, 0, ['#8A5A30', '#E8CFA0', '#FFF8E8']));
  }
  unit(c, 0, 0, 100, 100, () => c.drawPath(bodyPath('boss'), ballPaint(hex)));
  if (n === 0) {
    // cracked armour plates with fire below
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2 + 0.3;
      c.drawLine(Math.cos(a) * 66, Math.sin(a) * 66, Math.cos(a + 0.14) * 96, Math.sin(a + 0.14) * 96, stroke('#FFC46A', 5, 0.8));
    }
    c.drawCircle(0, 0, 72, stroke(darker(hex, 0.45), 8, 0.6));
    c.drawCircle(-1.5, -2.5, 72, stroke(lighter(hex, 0.6), 2.5, 0.8));
  }
  if (n === 1) {
    c.drawPath(shape('plate', () => [-62, -84, 0, -98, 62, -84, 46, -46, 0, -34, -46, -46]), linePaint(-40, -98, 40, -34, ['#FFE3B8', '#B87038', '#6A3418']));
    ball(c, 0, 54, 44, lighter(hex, 0.12), 30);
    for (const x of [-15, 15]) c.drawOval(Skia.XYWHRect(x - 7, 46, 14, 11), fill('#3A1408'));
    c.drawCircle(0, 74, 14, stroke('#FFD23D', 5));
  }
  if (n === 2) {
    // the stripes of a queen bee
    for (const [y, w] of [[34, 88], [62, 72]]) c.drawPath(outline([-w, y - 8, 0, y + 4, w, y - 8, w * 0.95, y + 6, 0, y + 19, -w * 0.95, y + 6]), linePaint(-w, 0, w, 0, ['#5A1E78', '#2E0C44', '#1C0630']));
    c.drawPath(outline([-10, 94, 0, 128, 10, 94]), linePaint(0, 94, 0, 128, ['#F4E0FF', '#8A5AB0']));
  }
  if (n === 3) {
    c.drawCircle(0, 0, 76, stroke('#0E2450', 9, 0.6));
    for (let j = 0; j < 8; j++) ball(c, Math.cos((j * Math.PI) / 4) * 86, Math.sin((j * Math.PI) / 4) * 86, 7, '#C9DAF4');
    c.drawPath(outline([-58, 40, 58, 40, 44, 62, -44, 62]), fill('#0E1A38'));
    for (let j = 0; j < 6; j++) c.drawRect(Skia.XYWHRect(-44 + j * 15.5, 44, 8, 13), fill('#7FE6FF', 0.9));
  }
  glow(c, -38, -52, 40, '#FFFFFF', 0.5, 24);
  if (n !== 1) {
    // a golden crown
    c.drawPath(outline([-52, -76, -64, -128, -32, -104, 0, -142, 32, -104, 64, -128, 52, -76, 0, -90]), linePaint(-60, -120, 60, -80, ['#FFF3B0', '#FFC83D', '#B0700E']));
    for (const [x, y] of [[-64, -130], [0, -144], [64, -130]]) ball(c, x, y, 9, '#FF5A7A');
  }
}

/** Two eyes that look at the hero: they make every monster a character. */
function eyes(c: C, x: number, y: number, r: number, look: number, gap: number, size: number, angry = false) {
  const dx = Math.cos(look) * size * 0.4, dy = Math.sin(look) * size * 0.4;
  for (const s of [-1, 1]) {
    c.drawCircle(x + s * r * gap, y, size, fill('#FFFFFF'));
    c.drawCircle(x + s * r * gap + dx, y + dy, size * 0.54, fill('#14061F'));
    if (angry) c.drawLine(x + s * r * (gap + 0.24), y - size * 1.35, x + s * r * (gap - 0.2), y - size * 0.72, stroke('#1A0010', size * 0.42));
  }
}

const BOX = { box: [-190, -190, 380, 380] };
export function drawMonster(c: C, e: Enemy, sx: number, sy: number, k: number, lowFx: boolean, look: number, frozen: boolean, light: string, near: number, t: number) {
  const r = e.r * k, boss = e.kind === 'boss', own = boss ? (BOSSES[e.boss]?.color ?? ENEMY.boss) : ENEMY[e.kind];
  // each one moves: puffs breathe, runners gallop
  const beat = frozen ? 0 : Math.sin(t * (e.kind === 'runner' ? 22 : 7) + e.id * 1.7), sq = e.kind === 'tank' || e.kind === 'shooter' || boss ? 0.02 : 0.07;
  const sx1 = 1 + beat * sq, sy1 = 1 - beat * sq, up = e.kind === 'shooter' ? (0.16 + beat * 0.06) * r : e.kind === 'runner' ? Math.max(0, beat) * r * 0.2 : 0;
  const y = sy - up, side = e.kind === 'runner' && e.state < 0 ? -1 : 1;
  glow(c, sx + r * 0.12, sy + r * 0.86, r * 1.15, '#020108', 0.72, r * 0.42); // the shadow on the ground
  if (!lowFx && e.kind !== 'mini') glow(c, sx, y, r * 1.75, own, 0.24);

  if (boss && e.boss === 1 && e.state === 1) c.drawCircle(sx, sy, r * (1.5 + 0.25 * Math.sin(e.timer * 30)), stroke('#FFFFFF', 4, 0.9)); // about to charge
  if (e.kind === 'dasher' && e.state === 1) c.drawCircle(sx, sy, r * (1.5 + 0.4 * Math.sin(e.timer * 30)), stroke('#FFFFFF', 2, 0.9)); // winding up
  if (e.kind === 'dasher' && e.state === 2 && !lowFx) for (let j = 1; j <= 3; j++) glow(c, sx - Math.cos(look) * r * j * 0.7, sy - Math.sin(look) * r * j * 0.7, r * (1 - j * 0.18), '#FFB04A', 0.5 - j * 0.1);
  if (e.kind === 'imp' && !lowFx) for (let j = 1; j <= 3; j++) glow(c, sx + Math.cos(look) * r * j * 0.8, sy + Math.sin(look) * r * j * 0.8, r * (0.6 - j * 0.1), '#FFE9A8', 0.8 - j * 0.15);
  if (e.kind === 'runner' && !lowFx) for (let j = 0; j < 3; j++) glow(c, sx - side * r * (1.2 + j * 0.6), sy + r * 0.8, r * (0.34 + j * 0.12), '#D9C2B0', 0.4 - j * 0.1);
  if (boss && e.boss === 2) {
    // the queen's wings beat
    const flap = 0.72 + 0.28 * Math.sin(t * 24);
    for (const s of [-1, 1]) stamp(c, 'queenwing', sx + s * r * 0.55, y - r * 0.3, r, (p) => {
      p.drawPath(shape('qw1', () => [0, 0, 40, -70, 100, -96, 134, -60, 110, -14, 50, 10]), linePaint(0, -80, 110, 0, ['#F4DCFFC0', '#C98CFF70', '#8FD8FF90']));
      p.drawPath(shape('qw2', () => [0, 8, 60, 8, 104, 30, 96, 66, 50, 60, 14, 34]), linePaint(0, 0, 100, 60, ['#F4DCFFA0', '#A06BFF60']));
      for (const [ax, ay] of [[112, -70], [116, -34], [88, 48]]) p.drawLine(6, 0, ax, ay, stroke('#FFFFFF', 2.4, 0.5));
    }, { sx: s, sy: flap, ...BOX });
  }
  if (boss && e.boss === 3) stamp(c, 'blades', sx, sy, r, (p) => {
    for (let j = 0; j < 6; j++) {
      p.save();
      p.rotate(j * 60, 0, 0);
      p.drawPath(outline([84, -20, 122, -30, 156, 4, 118, 8, 88, 22]), linePaint(90, -26, 120, 18, ['#FFFFFF', '#A9BEDC', '#4A5E86']));
      p.restore();
    }
  }, { turn: e.state * 2, ...BOX });

  const name = boss ? `boss${e.boss}` : e.kind;
  stamp(c, name, sx, y, r, (p) => (boss ? drawBoss(p, e.boss, own) : drawBody(p, e.kind, own)), { sx: sx1 * side, sy: sy1, ...BOX });

  // faces (the mini one has its eyes in the picture)
  if (boss) eyes(c, sx, y - r * 0.08, r, look, 0.32, r * 0.22, true);
  else if (e.kind === 'drifter' || e.kind === 'imp') eyes(c, sx, y - r * 0.12, r, look, 0.36, r * 0.27);
  else if (e.kind === 'dasher') eyes(c, sx, y - r * 0.08, r, look, 0.34, r * 0.25, true);
  else if (e.kind === 'splitter') eyes(c, sx, y - r * 0.02, r, look, 0.54, r * 0.24);
  else if (e.kind === 'runner') {
    c.drawCircle(sx + side * r * 0.66, y - r * 0.26, r * 0.18, fill('#FFFFFF'));
    c.drawCircle(sx + side * r * 0.72, y - r * 0.24, r * 0.1, fill('#14061F'));
  } else if (e.kind === 'tank') for (const s of [-1, 1]) c.drawCircle(sx + s * r * 0.3 + Math.cos(look) * r * 0.08, y - r * 0.07 + Math.sin(look) * r * 0.06, r * 0.13, fill('#FFE07A'));
  else if (e.kind === 'shooter') {
    const ex = sx + Math.cos(look) * r * 0.16, ey = y + Math.sin(look) * r * 0.16;
    c.drawCircle(ex, ey, r * 0.24, fill('#FFF2A0'));
    c.drawCircle(ex, ey, r * 0.11, fill('#14061F'));
  }

  // the hero's light on the side that faces him
  if (!lowFx && near > 0.05 && e.kind !== 'mini') glow(c, sx + Math.cos(look) * r * 0.62, y + Math.sin(look) * r * 0.62, r * 0.6, mix(light, '#FFFFFF', 0.35), 0.27 * near);

  // hit: a white flash. Frozen: a coat of ice
  if (e.hurt > 0 || frozen) unit(c, sx, y, r * 1.02 * sx1, r * 1.02 * sy1, () => {
    if (side < 0) c.scale(-1, 1);
    c.drawPath(bodyPath(e.kind), fill(e.hurt > 0 ? '#FFFFFF' : '#A8E6FF', e.hurt > 0 ? 0.8 : 0.58));
  });
  if (frozen && !lowFx) c.drawOval(Skia.XYWHRect(sx - r * 0.7, y - r * 0.75, r * 0.6, r * 0.28), fill('#FFFFFF', 0.8));

  // the health bar shows once it is hurt
  if ((e.kind === 'tank' || boss) && e.hp < e.maxHp) {
    const f = Math.max(0, e.hp / e.maxHp), top = y - r * (boss ? 1.62 : 1.05) - 8, h = boss ? 6 : 5;
    c.drawRRect(rrect(sx - r - 1.5, top - 1.5, r * 2 + 3, h + 3, h), fill('#05030F', 0.8));
    if (f > 0) unit(c, sx - r + r * f, top + h / 2, Math.max(0.5, r * f), h / 2, () => c.drawRRect(rrect(-1, -1, 2, 2, Math.min(1, h / 2 / Math.max(1, r * f)), 1), pipePaint(own)));
  }
}

/** Only eyes in the dark. */
export function darkEyes(c: C, x: number, y: number, r: number, gold: boolean) {
  for (const s of [-1, 1]) {
    glow(c, x + s * r * 0.36, y, Math.max(3.4, r * 0.4), gold ? '#FFD85A' : '#FF3A54', 0.55);
    c.drawCircle(x + s * r * 0.36, y, Math.max(1.4, r * 0.15), fill(gold ? '#FFF0B0' : '#FF9AA8', 0.9));
  }
}

/**
 * The hero: a living flame with a face. `face` is the way he goes; his flame blows the other way.
 * `hex` is his colour, `r` his size in pixels.
 */
export function drawHero(c: C, x: number, y: number, r: number, hex: string, face: number, t: number) {
  const pulse = 1 + Math.sin(t * 5) * 0.06, bright = mix(hex, '#FFFFFF', 0.55);
  glow(c, x + r * 0.1, y + r * 1.05, r * 1.1, '#020108', 0.6, r * 0.36);
  glow(c, x, y, r * 3.1 * pulse, hex, 0.4);
  // the flame, drawn as tongues that never stop moving
  const back = face + Math.PI, bx = Math.cos(back), by = Math.sin(back);
  for (const [len, wide, tint, wave] of [[2.15, 0.98, 0, 1], [1.75, 0.72, 0.4, 1.7]]) {
    const pts: number[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, w = wide * Math.sin(Math.PI * (0.36 + 0.64 * u)) * (1 - u * 0.3), sway = Math.sin(t * 11 * wave - u * 5) * 0.2 * u;
      pts.push(x + (bx * len * u - by * (w + sway)) * r, y + (by * len * u + bx * (w + sway)) * r);
    }
    for (let i = 8; i >= 0; i--) {
      const u = i / 8, w = wide * Math.sin(Math.PI * (0.36 + 0.64 * u)) * (1 - u * 0.3), sway = Math.sin(t * 11 * wave - u * 5) * 0.2 * u;
      pts.push(x + (bx * len * u - by * (sway - w)) * r, y + (by * len * u + bx * (sway - w)) * r);
    }
    c.drawPath(outline(pts), fill(mix(hex, '#FFFFFF', tint), tint ? 0.75 : 0.62));
  }
  // the round body: white hot in the middle, its colour at the edge
  stamp(c, `hero${hex}`, x, y, r * pulse, (p) => {
    p.drawCircle(0, 0, 100, linePaint(-60, -75, 60, 80, [mix(hex, '#FFFFFF', 0.85), bright, hex, darker(hex, 0.25)]));
    glow(p, 0, 6, 80, '#FFFFFF', 0.85);
    p.save();
    p.translate(-46, -54);
    p.rotate(-38, 0, 0);
    p.drawOval(Skia.XYWHRect(-24, -10, 48, 20), fill('#FFFFFF', 0.95));
    p.restore();
  }, { box: [-120, -120, 240, 240] });
  // a face that looks where he goes, and blinks now and then
  const fx = x + Math.cos(face) * r * 0.3, fy = y + Math.sin(face) * r * 0.24, shut = t % 3.4 > 3.25 ? 0.15 : 1;
  for (const s of [-1, 1]) {
    c.drawOval(Skia.XYWHRect(fx + s * r * 0.3 - r * 0.13, fy - r * 0.24 * shut, r * 0.26, r * 0.48 * shut), fill('#12102E'));
    if (shut === 1) c.drawCircle(fx + s * r * 0.3 - r * 0.03, fy - r * 0.1, r * 0.06, fill('#FFFFFF'));
  }
  unit(c, fx, fy + r * 0.36, r * 0.16, r * 0.09, () => c.drawPath(shape('smile', () => [-1, -0.8, 0, -0.2, 1, -0.8, 0.6, 0.6, 0, 1, -0.6, 0.6]), fill('#12102E', 0.9)));
}
