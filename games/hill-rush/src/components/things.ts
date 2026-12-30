/** Things on the road: coins, fuel, boost pads, rocks, logs, gates, flags and what rolls after you. */
import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import { CHASER } from '../engine/events.ts';
import { BOULDER_R, type Obstacle, type Pickup, type StageKey } from '../engine/hill.ts';
import { ball, ballPaint, block, darker, fill, glow, leaves, lighter, linePaint, outline, rect, rock, rrect, shape, stamp, stroke, tube, unit } from './light.ts';
import { hash } from './props.ts';
import { THEMES } from './scenery.ts';

type C = SkCanvas;
const poly = (c: C, name: string, pts: number[], p: ReturnType<typeof fill>, sharp = true) => c.drawPath(shape(name, () => pts, sharp), p);
const BOX = [-110, -110, 220, 220];

// ---------- things to collect ----------
function coinArt(c: C, gold: boolean) {
  const rim = gold ? '#E07A12' : '#E0A21C', face = gold ? '#FFB02E' : '#FFD84A';
  c.drawCircle(0, 0, 100, linePaint(-70, -70, 70, 70, [lighter(rim, 0.7), rim, darker(rim, 0.45)]));
  for (let i = 0; i < 28; i++) c.drawLine(Math.cos(i * 0.2244) * 90, Math.sin(i * 0.2244) * 90, Math.cos(i * 0.2244) * 98, Math.sin(i * 0.2244) * 98, stroke(darker(rim, 0.4), 4, 0.5));
  c.drawCircle(0, 0, 80, linePaint(-56, -56, 56, 56, [darker(rim, 0.3), rim, lighter(rim, 0.5)]));
  c.drawCircle(0, 0, 73, linePaint(-52, -52, 52, 52, [lighter(face, 0.65), face, darker(face, 0.18)]));
  // a raised star (a mountain on the common coin), with its own light and shade
  const pts: number[] = [];
  if (gold) for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 22 : 52; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
  else pts.push(-48, 32, -16, -30, 0, -4, 14, -20, 48, 32);
  c.save();
  c.translate(3, 5);
  poly(c, `emb${gold}`, pts, fill(darker(rim, 0.35), 0.75));
  c.translate(-3, -5);
  poly(c, `emb${gold}`, pts, linePaint(0, -50, 0, 40, [lighter(face, 0.8), face]));
  c.restore();
  poly(c, 'coinshine', [-62, -10, -46, -48, -10, -66, -2, -58, -36, -38, -50, -6], fill('#FFFFFF', 0.75), false);
}
function fuelArt(c: C) {
  glow(c, 0, 0, 92, '#FF7A5A', 0.4);
  tube(c, 14, -52, 34, -66, 7, 6, '#3A3E4A');
  tube(c, -26, -50, 2, -50, 4, 4, '#B8281B');
  tube(c, -26, -50, -26, -40, 4, 4, '#B8281B');
  block(c, -40, -44, 80, 92, 13, '#EE3F2C');
  c.drawRRect(rrect(-32, -36, 64, 76, 9), linePaint(-32, -36, 32, 40, ['#FF8A72', '#EE3F2C', '#A81E12']));
  c.drawLine(-26, -30, 26, 34, stroke('#8A150C', 5, 0.4));
  c.drawLine(26, -30, -26, 34, stroke('#8A150C', 5, 0.4));
  ball(c, 0, 2, 20, '#FFFFFF');
  poly(c, 'drop', [0, -13, 9, 2, 8, 11, 0, 15, -8, 11, -9, 2], linePaint(-8, -10, 8, 14, ['#FF9A6A', '#E5341F']), false);
  poly(c, 'canshine', [-35, -26, -31, -37, -20, -39, -28, -30, -30, 20, -35, 24], fill('#FFFFFF', 0.6), false);
}
export function pickup(c: C, p: Pickup, x: number, y: number, k: number, t: number, turn: number) {
  if (p.kind === 'boost') {
    // a glowing pad on the road, with arrows that light up one after the other
    glow(c, x, y - 0.1 * k, 1.5 * k, '#2BFF8A', 0.35 + 0.15 * Math.sin(t * 8), 0.6 * k);
    stamp(c, 'pad', x, y, k, (q) => {
      poly(q, 'padbase', [-100, 10, -88, -9, 88, -9, 100, 10], linePaint(0, -9, 0, 10, ['#6B7484', '#2A2F3C']));
      poly(q, 'padtop', [-86, -8, -80, -13, 80, -13, 86, -8], linePaint(-80, 0, 80, 0, ['#1FB866', '#7DFFB8', '#1FB866']));
    }, { turn, box: BOX });
    for (let i = 0; i < 3; i++) {
      const on = Math.max(0.2, Math.sin(t * 9 - i * 1.1));
      stamp(c, 'arrow', x + (i - 1) * 0.5 * k, y - 0.42 * k, k, (q) => poly(q, 'arrowS', [-14, -22, 0, -22, 18, 0, 0, 22, -14, 22, 4, 0], linePaint(0, -22, 0, 22, ['#FFFFFF', '#6BFFB0'])), { turn, box: BOX, sx: 0.75 + 0.3 * on, sy: 0.75 + 0.3 * on });
    }
  } else if (p.kind === 'fuel') stamp(c, 'fuel', x, y, k * 1.05, fuelArt, { turn: 0.08 * Math.sin(t * 2 + p.x), box: BOX });
  else {
    const gold = p.kind === 'gold', r = (gold ? 0.44 : 0.31) * k, spin = Math.cos(t * 3 + p.x);
    if (gold) glow(c, x, y, r * 2, '#FFC83D', 0.5 + 0.15 * Math.sin(t * 6));
    // the edge of the coin shows while it turns
    const wide = Math.max(0.12, Math.abs(spin)), side = 0.16 * Math.sqrt(1 - spin * spin) * Math.sign(spin || 1);
    unit(c, x + side * r, y, r * wide, r, () => c.drawCircle(0, 0, 1, fill(gold ? '#8A4408' : '#8F6208')));
    stamp(c, `coin${gold}`, x, y, r, (q) => coinArt(q, gold), { sx: wide, box: BOX });
  }
}

// ---------- in the way ----------
/** A rock or a log with exactly the outline the physics uses (`pts` in metres around its middle, y up). */
export function obstacle(c: C, o: Obstacle, stage: StageKey, x: number, y: number, k: number, pts: { x: number; y: number }[]) {
  const side = (p: C, s: number[], paint: ReturnType<typeof fill>) => p.drawPath(outline(s), paint);
  const P = pts.map((q) => [q.x * 100, -q.y * 100]);
  stamp(c, `ob${stage}${o.kind}${P.map((q) => q.map(Math.round)).join()}`, x, y, k, (p) => {
    const [a, b, d, e] = P, w = e[0] - a[0], top = Math.min(b[1], d[1]);
    glow(p, 6, 0, w * 0.62, '#04060F', 0.55, 12);
    const hex = o.kind === 'rock' ? lighter(THEMES[stage].stone, 0.05) : '#8A5A34';
    const at = (m: number[], n: number[], t: number, out = 0) => [m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t - out];
    if (o.kind === 'rock') {
      const mid = [(b[0] + d[0]) / 2 + w * 0.08, top * 0.42];
      // three sides of the stone: lit, facing us, and in shade
      side(p, [...a, ...at(a, b, 0.35, 3), ...at(a, b, 0.7, 2), ...b, ...d, ...at(d, e, 0.4, 3), ...at(d, e, 0.75, 1), ...e], linePaint(a[0], top, e[0], 0, [lighter(hex, 0.45), hex, darker(hex, 0.4), darker(hex, 0.55)]));
      side(p, [...a, ...at(a, b, 0.35, 3), ...at(a, b, 0.7, 2), ...b, ...mid, a[0] + w * 0.36, 8], linePaint(a[0], top, mid[0], 0, [lighter(hex, 0.65), lighter(hex, 0.15)], 0.9));
      side(p, [...b, ...d, ...mid], fill(lighter(hex, 0.6), 0.75));
      p.drawLine(mid[0], mid[1], mid[0] + w * 0.12, 4, stroke(darker(hex, 0.6), 2, 0.6));
      p.drawLine(mid[0] - w * 0.2, mid[1] + 8, mid[0] - w * 0.12, 6, stroke(darker(hex, 0.6), 1.6, 0.45));
      if (stage === 'hills' || stage === 'jungle') for (let i = 0; i < 3; i++) unit(p, b[0] + i * (d[0] - b[0]) * 0.5, top + 2, w * 0.09, 6, () => p.drawPath(leaves(i), ballPaint('#5FA845')));
      if (stage === 'snow') side(p, [...at(a, b, 0.72, 4), b[0], b[1] - 5, d[0], d[1] - 5, ...at(d, e, 0.3, 4), ...at(d, e, 0.2, -6), mid[0], top + 9, ...at(a, b, 0.8, -7)], linePaint(0, top - 5, 0, top + 12, ['#FFFFFF', '#CBD9EE']));
      if (stage === 'volcano') { glow(p, mid[0], mid[1] + 10, w * 0.3, '#FF6A1F', 0.7); p.drawLine(mid[0], mid[1], mid[0] + w * 0.12, 4, stroke('#FFC04A', 2.4)); }
    } else {
      // a fallen trunk: bark along it, rings at the cut end
      side(p, [...a, ...at(a, b, 0.6, 2), ...b, ...d, ...at(d, e, 0.4, 2), ...e], linePaint(0, top, 0, 24, [lighter(hex, 0.45), hex, darker(hex, 0.3), darker(hex, 0.6)]));
      for (let i = 0; i < 5; i++) p.drawLine(b[0] - 4 + i * 5, top * (0.8 - i * 0.17), d[0] + 6 + i * 5, top * (0.82 - i * 0.17), stroke(darker(hex, 0.55), 1.8, 0.55));
      const r = Math.max(8, -top * 0.42);
      unit(p, d[0] + r * 0.75, top * 0.46, r * 0.72, r, () => {
        p.drawCircle(0, 0, 1, fill(darker(hex, 0.45)));
        p.drawCircle(0, 0, 0.86, fill('#E9BE82'));
        for (const q of [0.62, 0.38, 0.16]) p.drawCircle(0, 0, q, stroke('#A8703A', 0.09));
      });
      tube(p, b[0] + 8, top + 3, b[0] + 1, top - 15, 4.4, 2.4, hex);
      if (stage !== 'volcano') unit(p, b[0] - 2, top - 16, 8, 5, () => p.drawPath(leaves(1), ballPaint('#5FA845')));
    }
  }, { box: [-300, -200, 600, 320] });
}

/** A gate over the road where an event starts, or the chequered finish of a race. */
export function gate(c: C, x: number, y: number, k: number, hex: string, t: number, flag: boolean) {
  stamp(c, `gate${flag ? 'flag' : hex}`, x, y, k, (p) => {
    for (const s of [-1, 1]) {
      glow(p, s * 170, 2, 40, '#04060F', 0.6, 8);
      block(p, s * 170 - 24, -10, 48, 34, 6, '#4A505E');
      tube(p, s * 170 - 9, 6, s * 170 - 9, -300, 4, 4, '#C9CFDA');
      tube(p, s * 170 + 9, 6, s * 170 + 9, -300, 4, 4, '#8791A4');
      for (let i = 0; i < 9; i++) p.drawLine(s * 170 - 9, -10 - i * 32, s * 170 + 9, -26 - i * 32, stroke('#A9B2C0', 3));
      tube(p, s * 170 - 16, -60, s * 170 + 16, -60, 5, 5, hex);
      tube(p, s * 170 - 16, -160, s * 170 + 16, -160, 5, 5, hex);
    }
    block(p, -196, -334, 392, 72, 14, flag ? '#E9EDF4' : '#2A2F3C');
    p.drawRRect(rrect(-188, -326, 376, 56, 9), linePaint(0, -326, 0, -270, flag ? ['#FFFFFF', '#DDE2EA'] : [darker(hex, 0.35), darker(hex, 0.75)]));
    if (flag) for (let i = 0; i < 16; i++) for (let r = 0; r < 2; r++) if ((i + r) % 2) p.drawRect(rect(-188 + i * 23.5, -326 + r * 28, 23.5, 28), linePaint(0, -326, 0, -270, ['#3A3E4A', '#14161C']));
    p.drawRRect(rrect(-184, -330, 368, 9, 4), fill('#FFFFFF', 0.3));
  }, { box: [-220, -360, 440, 400] });
  if (flag) return;
  for (let i = 0; i < 8; i++) {
    // running lights
    const lx = x + (-1.49 + (i + 0.5) * 0.372) * k, on = (i + Math.floor(t * 6)) % 2 === 0;
    stamp(c, `bulb${hex}${on}`, lx, y - 2.98 * k, k, (p) => {
      if (on) glow(p, 0, 0, 34, hex, 0.9);
      ball(p, 0, 0, 12, on ? lighter(hex, 0.45) : darker(hex, 0.45));
    }, { box: [-40, -40, 80, 80] });
  }
}

/** Your best distance so far: a golden flag to chase. */
export function bestFlag(c: C, x: number, y: number, k: number, t: number) {
  stamp(c, 'bestpole', x, y, k, (p) => {
    glow(p, 0, 2, 26, '#04060F', 0.6, 6);
    tube(p, 0, 8, 0, -300, 4.4, 3.6, '#EDF1F7');
    ball(p, 0, -305, 9, '#FFC83D');
  }, { box: [-40, -330, 80, 350] });
  // the cloth: a wave runs through it, and its folds catch the light
  const pb = Skia.PathBuilder.Make(), n = 12;
  const at = (i: number) => 9 * Math.sin(t * 6 - i * 0.62) * (i / n);
  pb.moveTo(3, -298);
  for (let i = 1; i <= n; i++) pb.lineTo(3 + i * 12.5, -298 + i * 1.4 + at(i));
  pb.lineTo(3 + (n - 2) * 12.5, -252 + at(n - 1)); // a swallow's tail
  for (let i = n; i >= 0; i--) pb.lineTo(3 + i * 12.5, -204 - i * 1.4 + at(i));
  pb.close();
  c.save();
  c.translate(x, y);
  c.scale(k / 100, k / 100);
  c.drawPath(pb.build(), linePaint(0, -290, 150, -262, ['#FFE48A', '#FFC83D', '#E0920F', '#FFD95A', '#F0A81C', '#FFE48A', '#D98A0C']));
  c.restore();
}

/** The thing that rolls after you: its skin turns, the light on it stays. */
export function chaser(c: C, x: number, y: number, k: number, roll: number, stage: StageKey, t: number) {
  const look = CHASER[stage] ?? CHASER.hills;
  const fire = stage === 'volcano' || stage === 'comet';
  const r = BOULDER_R * k;
  if (fire) for (let i = 5; i >= 1; i--) glow(c, x - i * 0.42 * k, y - (i * 0.14 + 0.05 * Math.sin(t * 20 + i)) * k, r * (1.4 - i * 0.14), look.hex, 0.5);
  glow(c, x, y + r * 0.98, r * 1.15, '#04060F', 0.6, r * 0.16);
  stamp(c, `roll${stage}`, x, y, r, (p) => {
    const smooth = stage === 'snow' || stage === 'jungle' || stage === 'desert';
    const skin = shape(`skin${stage}`, () => {
      const out: number[] = [];
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = smooth ? 97 + 3 * hash(i) : 88 + 14 * hash(i * 2.7); out.push(Math.cos(a) * d, Math.sin(a) * d); }
      return out;
    }, !smooth);
    p.drawPath(skin, fill(look.hex));
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, d = 78 * Math.sqrt((i + 0.5) / 13), s = 12 + 13 * hash(i * 3.1);
      unit(p, Math.cos(a) * d, Math.sin(a) * d, s, s * 0.8, () => p.drawPath(fire || smooth ? leaves(i) : rock(i), fill(i % 3 ? look.spot : lighter(look.hex, 0.3), i % 3 ? 0.7 : 0.5)));
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      poly(p, `rc${stage}${i}`, [Math.cos(a) * 88, Math.sin(a) * 88, Math.cos(a + 0.2) * 56, Math.sin(a + 0.2) * 56, Math.cos(a - 0.1) * 30, Math.sin(a - 0.1) * 30, Math.cos(a + 0.12) * 54, Math.sin(a + 0.12) * 54], fill(fire ? '#FFF3B0' : darker(look.spot, 0.35), fire ? 0.9 : 0.6));
    }
  }, { turn: roll, box: BOX });
  stamp(c, `rollLight${fire}`, x, y, r, (p) => {
    p.drawCircle(0, 0, 98, linePaint(-66, -72, 66, 72, ['#FFFFFF80', '#FFFFFF1A', '#00000000', '#00000078', '#000000B0'], fire ? 0.6 : 1, [0, 0.26, 0.45, 0.8, 1]));
    // angry eyes under heavy brows, always looking at you
    for (const [ex, tilt] of [[22, 1], [68, -1]]) {
      ball(p, ex, -12, 19, '#FFFFFF');
      ball(p, ex + 6, -9, 9.5, '#D01828');
      p.drawCircle(ex + 7, -9, 4, fill('#1A0508'));
      tube(p, ex - 19, -30 - tilt * 6, ex + 19, -30 + tilt * 6, 7, 7, '#2A2228');
    }
    poly(p, 'jaws', [14, 34, 40, 27, 72, 26, 84, 32, 66, 56, 36, 58], fill('#22080C'), false);
    for (let i = 0; i < 4; i++) poly(p, `fang${i}`, [24 + i * 14, 32 - i * 0.8, 35 + i * 13, 31 - i * 0.8, 30 + i * 14, 45], fill('#FFFDF0'));
  }, { box: BOX });
}
