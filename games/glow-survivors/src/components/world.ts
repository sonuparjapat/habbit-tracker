/**
 * Draws one frame of the night (ground, enemies, gems, shots and the hero) into a Skia picture.
 * Plain TypeScript (no JSX), so tests/world.test.mjs can draw it with a strict fake Skia.
 */
import { createPicture, PaintStyle, Skia, type SkCanvas, type SkPaint, type SkPath, type SkPicture } from '@shopify/react-native-skia';
import { ORBIT, PLAYER_R, lvlOf, worldOf, type Enemy, type World } from '../engine/glow.ts';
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

function drawEnemy(c: SkCanvas, e: Enemy, sx: number, sy: number, k: number, lowFx: boolean, look: number) {
  const r = e.r * k;
  const color = e.hurt > 0 ? '#FFFFFF' : ENEMY[e.kind];
  if (!lowFx && e.kind !== 'mini') c.drawCircle(sx, sy, r * 1.6, fill(ENEMY[e.kind], 0.16)); // soft glow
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
    c.drawRect(Skia.XYWHRect(sx - r, sy - r - 8, r * 2 * f, 4), fill(e.kind === 'boss' ? '#FF2E63' : '#B04FFF'));
  }
}

/** Draw one frame of the world into a picture. */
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
      drawEnemy(c, e, sx, sy, k, v.lowFx, Math.atan2(py - e.y, px - e.x));
    }

    // effects
    for (const f of w.fx) {
      const p = f.t / f.max;
      if (f.kind === 'ring') c.drawCircle(X(f.x), Y(f.y), f.r * k * (0.25 + 0.75 * p), stroke('#9CF3FF', 3, 0.7 * (1 - p)));
      else if (f.kind === 'pop') c.drawCircle(X(f.x), Y(f.y), f.r * k * (0.6 + p), fill('#FFFFFF', 0.5 * (1 - p)));
      else if (f.kind === 'bolt') c.drawLine(X(f.x), Y(f.y), X(f.x2 ?? f.x), Y(f.y2 ?? f.y), stroke('#FFF27A', 3, 1 - p));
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

    // the hero (blinks while protected after a hit)
    const blink = w.player.iframes > 0 && Math.floor(w.t * 16) % 2 === 0;
    const hero = v.glow ?? C.hero;
    if (!blink) {
      const pulse = 1 + Math.sin(w.t * 5) * 0.08;
      c.drawCircle(X(px), Y(py), PLAYER_R * 2.6 * k * pulse, fill(hero, 0.12));
      c.drawCircle(X(px), Y(py), PLAYER_R * 1.6 * k, fill(hero, 0.3));
      c.drawCircle(X(px), Y(py), PLAYER_R * 1.9 * k * pulse, stroke(hero, 1.5, 0.5));
      c.drawCircle(X(px), Y(py), PLAYER_R * k, fill('#FFFFFF'));
      c.drawCircle(X(px), Y(py), PLAYER_R * 0.72 * k, fill(hero));
      c.drawCircle(X(px) - PLAYER_R * 0.3 * k, Y(py) - PLAYER_R * 0.32 * k, PLAYER_R * 0.2 * k, fill('#FFFFFF', 0.8));
      c.drawCircle(X(px + Math.cos(w.player.face) * 3.2), Y(py + Math.sin(w.player.face) * 3.2), 2.2 * k, fill('#0B0A1F'));
    }

    // low health: the screen edges glow red and pulse
    const hpf = w.player.hp / w.player.maxHp;
    if (hpf < 0.3 && w.state === 'play') {
      const a = (0.3 - hpf) * 1.6 * (0.6 + 0.4 * Math.sin(w.t * 8));
      for (let i = 0; i < 4; i++) c.drawRect(Skia.XYWHRect(i * 6, i * 6, v.w - i * 12, v.h - i * 12), stroke(C.bad, 12, a * (1 - i * 0.22)));
    }
  }, Skia.XYWHRect(0, 0, v.w, v.h));
}

