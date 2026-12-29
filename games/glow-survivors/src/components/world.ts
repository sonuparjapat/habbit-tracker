/**
 * Draws one frame of the night (ground, enemies, gems, shots and the hero) into a Skia picture.
 * Plain TypeScript (no JSX), so tests/world.test.mjs can draw it with a strict fake Skia.
 */
import { createPicture, PaintStyle, Skia, type SkCanvas, type SkPaint, type SkPath, type SkPicture } from '@shopify/react-native-skia';
import { METEOR, ORBIT, has, heroR, lvlOf, worldOf, type Enemy, type PowerKind, type World } from '../engine/glow.ts';
import { BOSSES } from '../engine/twists.ts';
import { C, ENEMY, worldTheme } from '../theme.ts';

/** The playing field. The engine runs in world units; this draws them with Skia, one picture per frame. */
export type View2 = { w: number; h: number; scale: number; lowFx: boolean; glow?: string };

// Paints and paths are made once and reused every frame (making them 60 times a second would be slow)
let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
let diamond: SkPath | null = null;
const colors = new Map<string, Float32Array>();
const col = (hex: string) => {
  // a missing colour must never reach native Skia (it crashes the app there, while the web version ignores it)
  if (typeof hex !== 'string') hex = '#FF00FF';
  let c = colors.get(hex);
  if (!c) {
    c = Skia.Color(hex);
    colors.set(hex, c);
  }
  return c;
};
function setup() {
  if (fillP) return;
  fillP = Skia.Paint();
  fillP.setAntiAlias(true);
  strokeP = Skia.Paint();
  strokeP.setAntiAlias(true);
  strokeP.setStyle(PaintStyle.Stroke);
  diamond = Skia.PathBuilder.Make().moveTo(0, -1).lineTo(1, 0).lineTo(0, 1).lineTo(-1, 0).close().build();
}
const fill = (hex: string, a = 1) => {
  fillP!.setColor(col(hex));
  fillP!.setAlphaf(a);
  return fillP!;
};
const stroke = (hex: string, width: number, a = 1) => {
  strokeP!.setColor(col(hex));
  strokeP!.setStrokeWidth(width);
  strokeP!.setAlphaf(a);
  return strokeP!;
};

/** Two little eyes that look at the hero: they make every enemy a character, not a dot. */
function eyes(c: SkCanvas, sx: number, sy: number, r: number, look: number, gap = 0.34) {
  const lx = Math.cos(look) * r * 0.12;
  const ly = Math.sin(look) * r * 0.12;
  for (const side of [-1, 1]) {
    c.drawCircle(sx + side * r * gap, sy - r * 0.08, r * 0.26, fill('#FFFFFF', 0.95));
    c.drawCircle(sx + side * r * gap + lx, sy - r * 0.08 + ly, r * 0.13, fill('#14061F'));
  }
}

function drawEnemy(c: SkCanvas, e: Enemy, sx: number, sy: number, k: number, lowFx: boolean, look: number, frozen: boolean) {
  const r = e.r * k;
  const own = e.kind === 'boss' ? (BOSSES[e.boss]?.color ?? ENEMY.boss) : ENEMY[e.kind];
  const color = e.hurt > 0 ? '#FFFFFF' : frozen ? '#A8E6FF' : own;
  if (!lowFx && e.kind !== 'mini') c.drawCircle(sx, sy, r * 1.6, fill(own, 0.16)); // soft glow
  switch (e.kind) {
    case 'tank': {
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(sx - r, sy - r, r * 2, r * 2), r * 0.3, r * 0.3), fill(color));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(sx - r * 0.55, sy - r * 0.55, r * 1.1, r * 1.1), r * 0.2, r * 0.2), fill('#1B0B33', 0.5));
      break;
    }
    case 'shooter': {
      c.save();
      c.translate(sx, sy);
      c.scale(r * 1.15, r * 1.15);
      c.drawPath(diamond!, fill(color));
      c.restore();
      c.drawCircle(sx, sy, r * 0.28, fill('#0B0A1F'));
      break;
    }
    case 'dasher': {
      c.drawCircle(sx, sy, r, fill(color));
      eyes(c, sx, sy, r, look, 0.3);
      if (e.state === 1) c.drawCircle(sx, sy, r * (1.5 + 0.4 * Math.sin(e.timer * 30)), stroke('#FFFFFF', 2, 0.9)); // winding up
      if (e.state === 2) c.drawCircle(sx, sy, r * 1.25, stroke('#FFFFFF', 2, 0.6));
      break;
    }
    case 'splitter': {
      c.drawCircle(sx - r * 0.35, sy, r * 0.8, fill(color));
      c.drawCircle(sx + r * 0.35, sy, r * 0.8, fill(color));
      c.drawLine(sx, sy - r * 0.8, sx, sy + r * 0.8, stroke('#3A3000', 2, 0.6));
      break;
    }
    case 'boss': {
      c.drawCircle(sx, sy, r * 1.35, fill(color, 0.18));
      c.drawCircle(sx, sy, r, fill(color));
      c.drawCircle(sx, sy, r * 0.7, stroke('#FFFFFF', 3, 0.5));
      if (e.boss === 1 && e.state === 1) c.drawCircle(sx, sy, r * (1.5 + 0.25 * Math.sin(e.timer * 30)), stroke('#FFFFFF', 4, 0.9)); // about to charge
      if (e.boss === 2) for (const side of [-1, 1]) c.drawCircle(sx + side * r * 1.15, sy - r * 0.25, r * 0.5, fill(color, 0.45)); // the Queen's wings
      if (e.boss === 3)
        for (let j = 0; j < 6; j++) {
          const a = e.state * 2 + (j * Math.PI) / 3;
          c.drawCircle(sx + Math.cos(a) * r * 1.25, sy + Math.sin(a) * r * 1.25, r * 0.16, fill('#FFFFFF', 0.85)); // spinning blades
        }
      // angry eyes and a crown of spikes
      eyes(c, sx, sy, r, look, 0.32);
      c.drawLine(sx - r * 0.55, sy - r * 0.45, sx - r * 0.15, sy - r * 0.3, stroke('#1A0010', 4, 0.9));
      c.drawLine(sx + r * 0.55, sy - r * 0.45, sx + r * 0.15, sy - r * 0.3, stroke('#1A0010', 4, 0.9));
      for (let j = 0; j < 5; j++) {
        const a = -Math.PI / 2 + (j - 2) * 0.42;
        c.drawCircle(sx + Math.cos(a) * r * 1.08, sy + Math.sin(a) * r * 1.08, r * 0.13, fill('#FFD23D'));
      }
      break;
    }
    case 'imp': {
      // a golden runaway with little horns and a trail of sparkles
      if (!lowFx) for (let j = 1; j <= 3; j++) c.drawCircle(sx + Math.cos(look) * r * j * 0.9, sy + Math.sin(look) * r * j * 0.9, r * (0.34 - j * 0.07), fill('#FFE9A8', 0.7 - j * 0.15));
      for (const side of [-1, 1]) c.drawLine(sx + side * r * 0.45, sy - r * 0.7, sx + side * r * 0.8, sy - r * 1.35, stroke(color, r * 0.28));
      c.drawCircle(sx, sy, r, fill(color));
      eyes(c, sx, sy, r, look);
      break;
    }
    case 'runner': {
      // leans the way it runs, with speed lines behind
      const back = -e.state;
      if (!lowFx) for (const dy of [-0.5, 0, 0.5]) c.drawLine(sx + back * r * 1.1, sy + dy * r, sx + back * r * 2.3, sy + dy * r, stroke(color, 2, 0.5));
      c.drawCircle(sx, sy, r, fill(color));
      eyes(c, sx, sy, r, e.state > 0 ? 0 : Math.PI);
      break;
    }
    default: {
      c.drawCircle(sx, sy, r, fill(color));
      if (e.kind === 'mini') c.drawCircle(sx, sy, r * 0.38, fill('#1A0010', 0.55));
      else eyes(c, sx, sy, r, look);
    }
  }
  // a soft shine on the top left gives every enemy a rounded, solid look
  if (e.kind !== 'mini') c.drawCircle(sx - r * 0.35, sy - r * 0.42, r * 0.22, fill('#FFFFFF', 0.35));
  if (e.kind === 'tank' || e.kind === 'boss') {
    const f = Math.max(0, e.hp / e.maxHp);
    c.drawRect(Skia.XYWHRect(sx - r, sy - r - 8, r * 2, 4), fill('#000000', 0.5));
    c.drawRect(Skia.XYWHRect(sx - r, sy - r - 8, r * 2 * f, 4), fill(own));
  }
}

const RAINBOW = ['#FF5A7A', '#FFB03D', '#FFF27A', '#5CF2A6', '#4FE3FF', '#C98CFF'];
export const POWER: Record<PowerKind, string> = { star: '#FFC83D', freeze: '#4FC3FF', nova: '#FF5A3D', magnet: '#B04FFF', heart: '#FF4F7B' };

/** The sign on a power orb, drawn (no emoji inside Skia pictures). */
function powerSign(c: SkCanvas, kind: PowerKind, x: number, y: number, r: number) {
  const ray = (n: number, from: number, to: number, width: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      c.drawLine(x + Math.cos(a) * r * from, y + Math.sin(a) * r * from, x + Math.cos(a) * r * to, y + Math.sin(a) * r * to, stroke('#FFFFFF', width));
    }
  };
  if (kind === 'star') {
    const s = Skia.PathBuilder.Make();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const q = r * (i % 2 ? 0.3 : 0.7);
      if (i === 0) s.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      else s.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    s.close();
    c.drawPath(s.build(), fill('#FFFFFF'));
  } else if (kind === 'freeze') ray(6, 0, 0.68, r * 0.16);
  else if (kind === 'nova') {
    c.drawCircle(x, y, r * 0.28, fill('#FFFFFF'));
    ray(8, 0.42, 0.72, r * 0.16);
  } else if (kind === 'magnet') {
    // a horseshoe magnet
    c.drawLine(x - r * 0.38, y - r * 0.5, x - r * 0.38, y + r * 0.2, stroke('#FFFFFF', r * 0.26));
    c.drawLine(x + r * 0.38, y - r * 0.5, x + r * 0.38, y + r * 0.2, stroke('#FFFFFF', r * 0.26));
    c.drawLine(x - r * 0.5, y + r * 0.3, x + r * 0.5, y + r * 0.3, stroke('#FFFFFF', r * 0.26));
  } else {
    // a heart: two circles and a point
    c.drawCircle(x - r * 0.24, y - r * 0.14, r * 0.3, fill('#FFFFFF'));
    c.drawCircle(x + r * 0.24, y - r * 0.14, r * 0.3, fill('#FFFFFF'));
    const h = Skia.PathBuilder.Make();
    h.moveTo(x - r * 0.52, y - r * 0.02);
    h.lineTo(x + r * 0.52, y - r * 0.02);
    h.lineTo(x, y + r * 0.6);
    h.close();
    c.drawPath(h.build(), fill('#FFFFFF'));
  }
}

/** 0..1 from a number: the same input always gives the same answer, so decorations stay put. */
const spot = (n: number) => {
  const t = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return t - Math.floor(t);
};

export function drawWorld(w: World, v: View2): SkPicture {
  setup();
  return createPicture((c) => {
    const k = v.scale;
    const px = w.player.x;
    const py = w.player.y;
    const ox = v.w / 2 - px * k;
    const oy = v.h / 2 - py * k;
    // a short shake right after the hero is hit
    const kick = Math.max(0, w.player.iframes - 0.5) * 40;
    const ox2 = kick > 0 ? Math.sin(w.t * 90) * kick : 0;
    const oy2 = kick > 0 ? Math.cos(w.t * 77) * kick : 0;
    const theme = worldTheme(w.cfg.mode === 'night' ? worldOf(w.cfg.night) : w.cfg.mode === 'daily' ? 2 : 7);
    const X = (x: number) => x * k + ox + ox2;
    const Y = (y: number) => y * k + oy + oy2;

    // deep space: soft nebula clouds and far stars move slower than the field, so they feel far away
    if (!v.lowFx) {
      const NEB = theme.neb;
      const spanX = v.w + 700;
      const spanY = v.h + 700;
      for (let i = 0; i < 3; i++) {
        const cx = ((((i * 430 - px * k * 0.08) % spanX) + spanX) % spanX) - 350;
        const cy = ((((i * 290 + 120 - py * k * 0.08) % spanY) + spanY) % spanY) - 350;
        c.drawCircle(cx, cy, 240, fill(NEB[i], 0.28));
        c.drawCircle(cx + 90, cy + 40, 160, fill(NEB[(i + 1) % 3], 0.18));
      }
      for (let i = 0; i < 46; i++) {
        const sx = ((((spot(i) * spanX - px * k * 0.22) % v.w) + v.w) % v.w);
        const sy = ((((spot(i * 2.7) * spanY - py * k * 0.22) % v.h) + v.h) % v.h);
        c.drawCircle(sx, sy, spot(i * 5.1) > 0.85 ? 1.6 : 1, fill('#FFFFFF', 0.25 + spot(i * 3.3) * 0.4));
      }
    }

    // ground decorations: dim crystal clusters and old stone rings, fixed in the world (never touch anything)
    const cell = 260;
    for (let gx = Math.floor((px - v.w / 2 / k) / cell) - 1; gx <= Math.ceil((px + v.w / 2 / k) / cell); gx++) {
      for (let gy = Math.floor((py - v.h / 2 / k) / cell) - 1; gy <= Math.ceil((py + v.h / 2 / k) / cell); gy++) {
        const r = spot(gx * 31.7 + gy * 17.3);
        if (r < 0.55) continue;
        const dx = X(gx * cell + spot(gx * 3.1 + gy) * cell * 0.7);
        const dy = Y(gy * cell + spot(gy * 5.7 + gx) * cell * 0.7);
        if (r < 0.8) {
          for (let j = 0; j < 3; j++) {
            const hgt = (16 + j * 7) * k;
            const bx = dx + (j - 1) * 9 * k;
            const tri = Skia.PathBuilder.Make();
            tri.moveTo(bx - 5 * k, dy);
            tri.lineTo(bx, dy - hgt);
            tri.lineTo(bx + 5 * k, dy);
            tri.close();
            c.drawPath(tri.build(), fill(j === 1 ? theme.rock[0] : theme.rock[1], 0.55));
          }
        } else {
          c.drawCircle(dx, dy, 26 * k, stroke(theme.rock[1], 3 * k, 0.5)); // an old stone ring
          for (let j = 0; j < 5; j++) {
            const a = (j / 5) * Math.PI * 2 + r;
            c.drawCircle(dx + Math.cos(a) * 26 * k, dy + Math.sin(a) * 26 * k, 4 * k, fill(theme.rock[0], 0.6));
          }
        }
      }
    }

    // background: a field of dots that scrolls with the hero, so movement is always visible
    const gap = 46;
    const startX = Math.floor((px - v.w / 2 / k) / gap) * gap;
    const startY = Math.floor((py - v.h / 2 / k) / gap) * gap;
    const dot = fill(C.grid, 1);
    for (let gx = startX; gx < px + v.w / 2 / k + gap; gx += gap) for (let gy = startY; gy < py + v.h / 2 / k + gap; gy += gap) c.drawCircle(X(gx), Y(gy), 2 * k, dot);

    // a cold sheen when the floor is ice
    if (has(w, 'ice')) {
      c.drawRect(Skia.XYWHRect(0, 0, v.w, v.h), fill('#6FD3FF', 0.1));
      for (let i = 0; i < 12; i++) {
        const sx = (((spot(i * 4.3) * v.w * 1.4 - px * k) % (v.w * 1.4)) + v.w * 1.4) % (v.w * 1.4) - v.w * 0.2;
        const sy = (((spot(i * 9.1) * v.h * 1.4 - py * k) % (v.h * 1.4)) + v.h * 1.4) % (v.h * 1.4) - v.h * 0.2;
        c.drawLine(sx, sy, sx + 46 * k, sy - 20 * k, stroke('#C9F2FF', 2, 0.35));
      }
    }

    // meteor targets: a red circle that fills up as the fire falls
    for (const m of w.meteors) {
      const p = 1 - m.t / METEOR.warn;
      c.drawCircle(X(m.x), Y(m.y), METEOR.r * k, fill('#FF3B2E', 0.16));
      c.drawCircle(X(m.x), Y(m.y), METEOR.r * k * Math.max(0.05, p), fill('#FF3B2E', 0.28));
      c.drawCircle(X(m.x), Y(m.y), METEOR.r * k, stroke('#FF6A5A', 2.5, 0.9));
      const fall = (1 - p) * 260 * k;
      c.drawLine(X(m.x) + fall * 0.4, Y(m.y) - fall, X(m.x) + fall * 0.4 + 14 * k, Y(m.y) - fall - 36 * k, stroke('#FFB03D', 7 * k, 0.7));
      c.drawCircle(X(m.x) + fall * 0.4, Y(m.y) - fall, 8 * k, fill('#FFE08A'));
    }

    // power orbs: big, bright, each with its own sign; they blink before they go
    for (const o of w.drops) {
      if (o.life < 3 && Math.floor(o.life * 6) % 2 === 0) continue;
      const dx = X(o.x);
      const dy = Y(o.y) + Math.sin(w.t * 5) * 3 * k;
      const oc = POWER[o.kind];
      const r = 13 * k;
      c.drawCircle(dx, dy, r * (1.7 + 0.2 * Math.sin(w.t * 6)), fill(oc, 0.22));
      c.drawCircle(dx, dy, r, fill(oc));
      c.drawCircle(dx, dy, r, stroke('#FFFFFF', 2.5, 0.95));
      powerSign(c, o.kind, dx, dy, r);
    }

    // gems
    for (const g of w.gems) {
      const big = g.v >= 10 ? 1.9 : g.v >= 3 ? 1.4 : 1;
      const gc = g.v >= 10 ? '#FFC83D' : g.v >= 3 ? '#4FE3FF' : '#3DFFB0'; // bigger gems have their own colour
      const gx = X(g.x);
      const gy = Y(g.y) + Math.sin(w.t * 4 + g.x) * 1.5 * k; // a gentle bob
      if (!v.lowFx) c.drawCircle(gx, gy, 9 * k * big, fill(gc, 0.16));
      c.save();
      c.translate(gx, gy);
      c.scale(4 * k * big, 5.4 * k * big);
      c.drawPath(diamond!, fill(gc));
      c.restore();
      c.drawCircle(gx - 1.2 * k * big, gy - 1.6 * k * big, 1.1 * k * big, fill('#FFFFFF', 0.85));
    }

    // enemy shots
    for (const s of w.eshots) {
      c.drawCircle(X(s.x), Y(s.y), 4.5 * k, fill('#FF8A3D'));
      if (!v.lowFx) c.drawCircle(X(s.x), Y(s.y), 8 * k, fill('#FF8A3D', 0.2));
    }

    // enemies
    for (const e of w.enemies) {
      const sx = X(e.x);
      const sy = Y(e.y);
      if (sx < -40 || sy < -40 || sx > v.w + 40 || sy > v.h + 40) continue; // off screen: skip
      drawEnemy(c, e, sx, sy, k, v.lowFx, Math.atan2(py - e.y, px - e.x), w.freeze > 0);
    }

    // effects
    for (const f of w.fx) {
      const p = f.t / f.max;
      if (f.kind === 'ring') c.drawCircle(X(f.x), Y(f.y), f.r * k * (0.25 + 0.75 * p), stroke('#9CF3FF', 3, 0.7 * (1 - p)));
      else if (f.kind === 'pop') c.drawCircle(X(f.x), Y(f.y), f.r * k * (0.6 + p), fill('#FFFFFF', 0.5 * (1 - p)));
      else if (f.kind === 'boom') {
        c.drawCircle(X(f.x), Y(f.y), f.r * k * (0.7 + 0.4 * p), fill('#FF8A3D', 0.65 * (1 - p)));
        c.drawCircle(X(f.x), Y(f.y), f.r * k * (0.4 + 0.3 * p), fill('#FFF2C2', 0.8 * (1 - p)));
      } else if (f.kind === 'bolt') c.drawLine(X(f.x), Y(f.y), X(f.x2 ?? f.x), Y(f.y2 ?? f.y), stroke('#FFF27A', 3, 1 - p));
    }

    // hero shots
    for (const s of w.shots) {
      c.drawLine(X(s.x), Y(s.y), X(s.x - s.vx * 0.03), Y(s.y - s.vy * 0.03), stroke('#FFF27A', 3 * k, 0.8));
      c.drawCircle(X(s.x), Y(s.y), 3.6 * k, fill('#FFFFFF'));
    }

    // orbit orbs
    if (w.weapons.orbit > 0) {
      const n = ORBIT.count[lvlOf(w, 'orbit')];
      for (let i = 0; i < n; i++) {
        const a = w.orbit + (i * Math.PI * 2) / n;
        const sx = X(px + Math.cos(a) * ORBIT.radius);
        const sy = Y(py + Math.sin(a) * ORBIT.radius);
        c.drawCircle(sx, sy, 7 * k, fill('#9CF3FF'));
        if (!v.lowFx) c.drawCircle(sx, sy, 12 * k, fill('#4FE3FF', 0.22));
      }
    }

    // outside the ring of light the night burns: one very thick ring covers everything beyond its edge
    const far = Math.hypot(v.w, v.h);
    if (has(w, 'ring')) {
      const R = w.ring.r * k;
      const T = far + Math.hypot(w.ring.x - px, w.ring.y - py) * k;
      c.drawCircle(X(w.ring.x), Y(w.ring.y), R + T / 2, stroke('#FF2E4D', T, 0.24));
      c.drawCircle(X(w.ring.x), Y(w.ring.y), R, stroke('#FFE9A8', 4, 0.75 + 0.25 * Math.sin(w.t * 5)));
    }

    // lights out: three soft steps into the dark around the hero, and only eyes beyond them
    if (has(w, 'dark')) {
      for (const [R, a] of [
        [105, 0.45],
        [128, 0.55],
        [152, 0.72],
      ])
        c.drawCircle(X(px), Y(py), R * k + far / 2, stroke('#04030F', far, a));
      for (const e of w.enemies) {
        const d = Math.hypot(e.x - px, e.y - py);
        if (d < 128 || d > 420) continue;
        for (const side of [-1, 1]) c.drawCircle(X(e.x) + side * e.r * 0.36 * k, Y(e.y), Math.max(1.4, e.r * 0.15 * k), fill(e.kind === 'imp' ? '#FFD85A' : '#FF5A6E', 0.8));
      }
      for (const o of w.drops) if (Math.hypot(o.x - px, o.y - py) > 110) c.drawCircle(X(o.x), Y(o.y), 6 * k, fill(POWER[o.kind], 0.9));
    }

    // the stampede is coming: red arrows down the side it comes from
    if (w.herd.warn > 0 && Math.floor(w.herd.warn * 6) % 2 === 0) {
      const ex = w.herd.side > 0 ? v.w : 0;
      const s = -w.herd.side; // the way the arrows point
      c.drawRect(Skia.XYWHRect(w.herd.side > 0 ? v.w - 10 : 0, 0, 10, v.h), fill('#FF3B2E', 0.8));
      for (let j = 1; j <= 5; j++) {
        const ay = (v.h * j) / 6;
        const tri = Skia.PathBuilder.Make();
        tri.moveTo(ex + s * 18, ay - 15);
        tri.lineTo(ex + s * 42, ay);
        tri.lineTo(ex + s * 18, ay + 15);
        tri.close();
        c.drawPath(tri.build(), fill('#FF5A4D'));
      }
    }

    // the hero (blinks while protected after a hit)
    const blink = w.player.iframes > 0 && Math.floor(w.t * 16) % 2 === 0;
    const PR = heroR(w);
    // unstoppable: the hero shimmers through every colour
    const hero = w.star > 0 ? RAINBOW[Math.floor(w.t * 12) % RAINBOW.length] : (v.glow ?? C.hero);
    if (w.star > 0) {
      c.drawCircle(X(px), Y(py), PR * 3 * k, fill(hero, 0.3));
      c.drawCircle(X(px), Y(py), PR * (2.4 + 0.3 * Math.sin(w.t * 20)) * k, stroke('#FFFFFF', 3, w.star < 1.5 ? 0.35 : 0.9));
    }
    if (w.flipped) for (let i = 0; i < 6; i++) c.drawCircle(X(px) + Math.cos(-w.t * 5 + i) * PR * 3 * k, Y(py) + Math.sin(-w.t * 5 + i) * PR * 3 * k, 3 * k, fill('#C98CFF')); // the spell swirls round you
    if (!blink) {
      const pulse = 1 + Math.sin(w.t * 5) * 0.08;
      c.drawCircle(X(px), Y(py), PR * 2.6 * k * pulse, fill(hero, 0.12));
      c.drawCircle(X(px), Y(py), PR * 1.6 * k, fill(hero, 0.3));
      c.drawCircle(X(px), Y(py), PR * 1.9 * k * pulse, stroke(hero, 1.5, 0.5));
      c.drawCircle(X(px), Y(py), PR * k, fill('#FFFFFF'));
      c.drawCircle(X(px), Y(py), PR * 0.72 * k, fill(hero));
      c.drawCircle(X(px) - PR * 0.3 * k, Y(py) - PR * 0.32 * k, PR * 0.2 * k, fill('#FFFFFF', 0.8));
      c.drawCircle(X(px + Math.cos(w.player.face) * PR * 0.4), Y(py + Math.sin(w.player.face) * PR * 0.4), PR * 0.28 * k, fill('#0B0A1F'));
    }

    // low health: the screen edges glow red and pulse
    const hpf = w.player.hp / w.player.maxHp;
    if (hpf < 0.3 && w.state === 'play') {
      const a = (0.3 - hpf) * 1.6 * (0.6 + 0.4 * Math.sin(w.t * 8));
      for (let i = 0; i < 4; i++) c.drawRect(Skia.XYWHRect(i * 6, i * 6, v.w - i * 12, v.h - i * 12), stroke(C.bad, 12, a * (1 - i * 0.22)));
    }
  }, Skia.XYWHRect(0, 0, v.w, v.h));
}

