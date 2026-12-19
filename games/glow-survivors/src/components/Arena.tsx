import { StyleSheet } from 'react-native';
import { Canvas, createPicture, Picture, PaintStyle, Skia, type SkCanvas, type SkPaint, type SkPath, type SkPicture } from '@shopify/react-native-skia';
import { type SharedValue } from 'react-native-reanimated';
import { ORBIT, PLAYER_R, lvlOf, type Enemy, type World } from '../engine/glow';
import { C, ENEMY } from '../theme';

/** The playing field. The engine runs in world units; this draws them with Skia, one picture per frame. */
export type View2 = { w: number; h: number; scale: number; lowFx: boolean };

// Paints and paths are made once and reused every frame (making them 60 times a second would be slow)
let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
let diamond: SkPath | null = null;
const colors = new Map<string, Float32Array>();
const col = (hex: string) => {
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

function drawEnemy(c: SkCanvas, e: Enemy, sx: number, sy: number, k: number, lowFx: boolean) {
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
      c.drawCircle(sx, sy, r * 0.5, fill('#2A1500', 0.6));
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
      c.drawCircle(sx - r * 0.3, sy - r * 0.12, r * 0.16, fill('#1A0010'));
      c.drawCircle(sx + r * 0.3, sy - r * 0.12, r * 0.16, fill('#1A0010'));
      break;
    }
    default: {
      c.drawCircle(sx, sy, r, fill(color));
      c.drawCircle(sx, sy, r * 0.38, fill('#1A0010', 0.55));
    }
  }
  if (e.kind === 'tank' || e.kind === 'boss') {
    const f = Math.max(0, e.hp / e.maxHp);
    c.drawRect(Skia.XYWHRect(sx - r, sy - r - 8, r * 2, 4), fill('#000000', 0.5));
    c.drawRect(Skia.XYWHRect(sx - r, sy - r - 8, r * 2 * f, 4), fill(e.kind === 'boss' ? '#FF2E63' : '#B04FFF'));
  }
}

/** Draw one frame of the world into a picture. */
export function drawWorld(w: World, v: View2): SkPicture {
  setup();
  return createPicture((c) => {
    const k = v.scale;
    const px = w.player.x;
    const py = w.player.y;
    const ox = v.w / 2 - px * k;
    const oy = v.h / 2 - py * k;
    const X = (x: number) => x * k + ox;
    const Y = (y: number) => y * k + oy;

    // background: a field of dots that scrolls with the hero, so movement is always visible
    const gap = 46;
    const startX = Math.floor((px - v.w / 2 / k) / gap) * gap;
    const startY = Math.floor((py - v.h / 2 / k) / gap) * gap;
    const dot = fill(C.grid, 1);
    for (let gx = startX; gx < px + v.w / 2 / k + gap; gx += gap) for (let gy = startY; gy < py + v.h / 2 / k + gap; gy += gap) c.drawCircle(X(gx), Y(gy), 2 * k, dot);

    // gems
    for (const g of w.gems) {
      const big = g.v >= 10 ? 1.9 : g.v >= 3 ? 1.4 : 1;
      c.drawCircle(X(g.x), Y(g.y), 4.2 * k * big, fill('#3DFFB0', 0.9));
      if (!v.lowFx) c.drawCircle(X(g.x), Y(g.y), 8 * k * big, fill('#3DFFB0', 0.14));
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
      drawEnemy(c, e, sx, sy, k, v.lowFx);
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
    if (!blink) {
      c.drawCircle(X(px), Y(py), PLAYER_R * 2.4 * k, fill(C.hero, 0.14));
      c.drawCircle(X(px), Y(py), PLAYER_R * 1.5 * k, fill(C.hero, 0.3));
      c.drawCircle(X(px), Y(py), PLAYER_R * k, fill('#FFFFFF'));
      c.drawCircle(X(px), Y(py), PLAYER_R * 0.72 * k, fill(C.hero));
      c.drawCircle(X(px + Math.cos(w.player.face) * 3.2), Y(py + Math.sin(w.player.face) * 3.2), 2.2 * k, fill('#0B0A1F'));
    }
  }, Skia.XYWHRect(0, 0, v.w, v.h));
}

/** The canvas on screen: it shows whatever picture the game loop puts into `picture`. */
export function Arena({ picture }: { picture: SharedValue<SkPicture> }) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

