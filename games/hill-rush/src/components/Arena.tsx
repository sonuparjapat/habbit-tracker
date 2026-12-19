import { StyleSheet } from 'react-native';
import { Canvas, createPicture, Picture, PaintStyle, Skia, TileMode, type SkCanvas, type SkPaint, type SkPicture, type SkShader } from '@shopify/react-native-skia';
import { type SharedValue } from 'react-native-reanimated';
import { obstacleShape, type Run, type StageDef } from '../engine/hill';
import { birds, midProps, mountains, nearProps, planet } from './scenery';

/** What the camera sees: screen size in pixels, pixels per metre, the world point at the screen centre, and the clock. */
export type View2 = { w: number; h: number; k: number; camX: number; camY: number; lowFx: boolean };

// Paints are made once and reused every frame (making them 60 times a second would be slow)
let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
let skyP: SkPaint | null = null;
const skyCache = new Map<string, SkShader>();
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
  strokeP.setStrokeCap(1); // round
  skyP = Skia.Paint();
}
const fill = (hex: string, a = 1) => {
  fillP!.setShader(null);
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
function sky(stage: StageDef, h: number) {
  const key = stage.sky1 + h;
  let sh = skyCache.get(key);
  if (!sh) {
    sh = Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: h }, [col(stage.sky1), col(stage.sky2)], null, TileMode.Clamp);
    skyCache.set(key, sh);
  }
  skyP!.setShader(sh);
  return skyP!;
}

/** A hill silhouette: a polygon along a sine curve, scrolling slower than the ground to give depth. */
const hillY = (v: View2, parallax: number, amp: number, base: number, wave: number, sx: number) => {
  const wx = (sx - v.w / 2) / v.k + v.camX * parallax;
  return base + Math.sin(wx * wave) * amp + Math.sin(wx * wave * 2.3 + 1.7) * amp * 0.4;
};
function hills(c: SkCanvas, v: View2, parallax: number, amp: number, base: number, wave: number, hex: string, alpha: number) {
  const pb = Skia.PathBuilder.Make();
  pb.moveTo(0, v.h);
  for (let sx = 0; sx <= v.w + 16; sx += 16) pb.lineTo(sx, hillY(v, parallax, amp, base, wave, sx));
  pb.lineTo(v.w + 16, v.h);
  pb.close();
  c.drawPath(pb.build(), fill(hex, alpha));
}

export function drawWorld(run: Run, v: View2): SkPicture {
  setup();
  const st = run.stage;
  return createPicture((c) => {
    const k = v.k;
    const X = (x: number) => (x - v.camX) * k + v.w / 2;
    const Y = (y: number) => (v.camY - y) * k + v.h / 2;
    // sky
    c.drawRect(Skia.XYWHRect(0, 0, v.w, v.h), sky(st, v.h));
    const moon = st.night;
    // sun, moon and stars
    if (moon) {
      for (let i = 0; i < 40; i++) {
        const sx = (i * 97.3) % v.w;
        const sy = (i * 61.7 + (i % 5) * 20) % (v.h * 0.55);
        c.drawCircle(sx, sy, 1 + (i % 3) * 0.5, fill('#FFFFFF', 0.4 + (i % 4) * 0.15));
      }
      c.drawCircle(v.w * 0.78, v.h * 0.14, 26, fill('#EDEAFF', 0.95));
      c.drawCircle(v.w * 0.78 - 8, v.h * 0.14 - 6, 6, fill('#CFC9EE', 0.9));
    } else {
      c.drawCircle(v.w * 0.8, v.h * 0.13, 40, fill('#FFF6C7', 0.35));
      c.drawCircle(v.w * 0.8, v.h * 0.13, 26, fill('#FFF1A8', 0.95));
    }
    // clouds
    if (!moon && !v.lowFx) {
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 190 - v.camX * k * 0.08) % (v.w + 200) + v.w + 200) % (v.w + 200) - 100;
        const cy = v.h * (0.1 + (i % 3) * 0.07);
        c.drawCircle(cx, cy, 20, fill('#FFFFFF', 0.7));
        c.drawCircle(cx + 22, cy + 4, 16, fill('#FFFFFF', 0.7));
        c.drawCircle(cx - 22, cy + 6, 14, fill('#FFFFFF', 0.7));
      }
    }
    // scenery far away: planet, birds, mountains, then two hill lines with houses (or pyramids, domes…) between them
    const key = run.cfg.stage;
    const look = { ...v, t: run.t };
    planet(c, look, key, fill);
    birds(c, look, key, fill);
    mountains(c, look, key, fill);
    hills(c, v, 0.25, 22, v.h * 0.55 + v.camY * k * 0.05, 0.05, st.hill, 0.5);
    const nearBase = v.h * 0.64 + v.camY * k * 0.1;
    if (!v.lowFx) midProps(c, look, key, fill, 0.5, (sx) => hillY(v, 0.5, 30, nearBase, 0.08, sx));
    hills(c, v, 0.5, 30, nearBase, 0.08, st.hill, 0.85);

    // trees and props beside the road (behind the car)
    const t = run.terrain;
    const groundAt = (wx: number) => {
      const i = Math.floor(wx / 0.8);
      if (i < 0 || i + 1 >= t.ys.length) return null;
      const f = wx / 0.8 - i;
      return t.ys[i] * (1 - f) + t.ys[i + 1] * f;
    };
    const slopeAt = (wx: number) => {
      const i = Math.floor(wx / 0.8);
      return i < 0 || i + 1 >= t.ys.length ? 9 : (t.ys[i + 1] - t.ys[i]) / 0.8;
    };
    nearProps(c, look, key, fill, groundAt, slopeAt);

    // terrain
    const x0 = v.camX - v.w / 2 / k - 2;
    const x1 = v.camX + v.w / 2 / k + 2;
    const i0 = Math.max(0, Math.floor(x0 / 0.8));
    const i1 = Math.min(t.ys.length - 1, Math.ceil(x1 / 0.8));
    if (i1 > i0 + 1) {
      const top = Skia.PathBuilder.Make();
      const body = Skia.PathBuilder.Make();
      top.moveTo(X(i0 * 0.8), v.h + 10);
      body.moveTo(X(i0 * 0.8), v.h + 10);
      for (let i = i0; i <= i1; i++) {
        top.lineTo(X(i * 0.8), Y(t.ys[i]));
        body.lineTo(X(i * 0.8), Y(t.ys[i] - 0.55));
      }
      top.lineTo(X(i1 * 0.8), v.h + 10);
      top.close();
      body.lineTo(X(i1 * 0.8), v.h + 10);
      body.close();
      c.drawPath(top.build(), fill(st.top));
      c.drawPath(body.build(), fill(st.ground));
    }

    // rocks and logs
    for (const o of t.obstacles) {
      if (!o.built || o.x < x0 - 3 || o.x > x1 + 3) continue;
      const sh = obstacleShape(t, o);
      if (!sh) continue;
      const pb = Skia.PathBuilder.Make();
      sh.forEach((q, i) => (i === 0 ? pb.moveTo(X(q.x), Y(q.y)) : pb.lineTo(X(q.x), Y(q.y))));
      pb.close();
      const path = pb.build();
      c.drawPath(path, fill(o.kind === 'rock' ? st.rock : '#7A4A1F'));
      c.drawPath(path, stroke(o.kind === 'rock' ? '#FFFFFF' : '#C98A4B', Math.max(1.5, 0.05 * k), 0.35));
      if (o.kind === 'log') c.drawCircle(X(sh[1].x + 0.15), Y(sh[1].y - 0.08), 0.1 * k, stroke('#C98A4B', Math.max(1.2, 0.04 * k), 0.8));
    }

    // pickups
    for (const p of t.pickups) {
      if (p.taken || p.y === 0 || p.x < x0 || p.x > x1) continue;
      const bob = Math.sin(run.t * 4 + p.x) * 0.12;
      const sx = X(p.x);
      const sy = Y(p.y + bob);
      if (p.kind === 'boost') {
        // a green boost pad lying on the road, with three arrows
        const pulse = 0.65 + 0.35 * Math.sin(run.t * 8);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(sx - 0.9 * k, sy - 0.08 * k, 1.8 * k, 0.16 * k), 0.08 * k, 0.08 * k), fill('#2BD67B', 0.55 + 0.35 * pulse));
        for (let i = -1; i <= 1; i++) {
          const ax = sx + i * 0.5 * k;
          c.drawLine(ax - 0.12 * k, sy - 0.5 * k, ax + 0.12 * k, sy - 0.3 * k, stroke('#FFFFFF', Math.max(2, 0.09 * k), pulse));
          c.drawLine(ax + 0.12 * k, sy - 0.3 * k, ax - 0.12 * k, sy - 0.1 * k, stroke('#FFFFFF', Math.max(2, 0.09 * k), pulse));
        }
      } else if (p.kind === 'fuel') {
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(sx - 0.42 * k, sy - 0.5 * k, 0.84 * k, 1.0 * k), 0.14 * k, 0.14 * k), fill('#E8402F'));
        c.drawRect(Skia.XYWHRect(sx - 0.12 * k, sy - 0.66 * k, 0.3 * k, 0.2 * k), fill('#B8281B'));
        c.drawCircle(sx, sy + 0.05 * k, 0.2 * k, fill('#FFFFFF'));
      } else {
        const r = (p.kind === 'gold' ? 0.42 : 0.3) * k;
        c.drawCircle(sx, sy, r, fill(p.kind === 'gold' ? '#FF9F1C' : '#FFD23D'));
        c.drawCircle(sx, sy, r * 0.62, stroke('#FFF3B0', Math.max(1.5, r * 0.18), 0.9));
      }
    }

    // the car
    const ch = run.chassis;
    const def = run.def;
    const cp = ch.getPosition();
    const ang = ch.getAngle();
    // wheels and suspension first (they sit behind the body)
    for (const w of run.wheels) {
      const wp = w.getPosition();
      const wx = X(wp.x);
      const wy = Y(wp.y);
      const r = def.wheelR * k;
      const wa = w.getAngle();
      // suspension arm from the body to the wheel
      c.drawLine(X(cp.x + Math.cos(ang) * (wp.x < cp.x ? -def.wheelX : def.wheelX)), Y(cp.y + Math.sin(ang) * (wp.x < cp.x ? -def.wheelX : def.wheelX) - def.hh * 0.6), wx, wy, stroke('#3A3A44', Math.max(2, 0.12 * k)));
      c.drawCircle(wx, wy, r, fill('#1B1B22'));
      c.drawCircle(wx, wy, r * 0.62, fill('#C9CEDA'));
      c.drawCircle(wx, wy, r * 0.22, fill('#55596A'));
      // spokes, so you can see the wheel turn
      for (let s = 0; s < 3; s++) {
        const a = -wa + (s * Math.PI) / 3;
        c.drawLine(wx - Math.cos(a) * r * 0.6, wy - Math.sin(a) * r * 0.6, wx + Math.cos(a) * r * 0.6, wy + Math.sin(a) * r * 0.6, stroke('#55596A', Math.max(1.5, r * 0.1)));
      }
      // tyre tread
      for (let s = 0; s < 8; s++) {
        const a = -wa + (s * Math.PI) / 4;
        c.drawCircle(wx + Math.cos(a) * r * 0.93, wy + Math.sin(a) * r * 0.93, Math.max(1.2, r * 0.07), fill('#3C3C47'));
      }
    }
    // body (drawn in its own rotated space)
    c.save();
    c.rotate((-ang * 180) / Math.PI, X(cp.x), Y(cp.y));
    const bx0 = X(cp.x) - def.hw * k;
    const by0 = Y(cp.y) - def.hh * k;
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(bx0, by0, def.hw * 2 * k, def.hh * 2 * k), def.hh * 0.7 * k, def.hh * 0.7 * k), fill(def.color));
    c.drawRect(Skia.XYWHRect(bx0 + def.hw * 0.2 * k, by0 + def.hh * 1.45 * k, def.hw * 1.6 * k, def.hh * 0.28 * k), fill('#000000', 0.18)); // underside shadow
    if (run.cfg.vehicle === 'buggy') {
      // roll cage
      c.drawLine(X(cp.x) - 0.25 * k, by0, X(cp.x) - 0.35 * k, by0 - 0.55 * k, stroke('#3A3A44', 0.07 * k));
      c.drawLine(X(cp.x) - 0.35 * k, by0 - 0.55 * k, X(cp.x) + 0.35 * k, by0 - 0.55 * k, stroke('#3A3A44', 0.07 * k));
      c.drawLine(X(cp.x) + 0.35 * k, by0 - 0.55 * k, X(cp.x) + 0.4 * k, by0, stroke('#3A3A44', 0.07 * k));
    } else if (run.cfg.vehicle === 'rover') {
      c.drawRect(Skia.XYWHRect(X(cp.x) - 0.5 * k, by0 - 0.12 * k, 1.0 * k, 0.1 * k), fill('#2B6BFF'));
      c.drawLine(X(cp.x), by0 - 0.1 * k, X(cp.x) + 0.25 * k, by0 - 0.5 * k, stroke('#D5F6FF', 0.05 * k));
      c.drawCircle(X(cp.x) + 0.28 * k, by0 - 0.54 * k, 0.1 * k, fill('#FFFFFF'));
    } else {
      // cabin
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(X(cp.x) - 0.55 * k, by0 - 0.34 * k, 0.95 * k, 0.4 * k), 0.12 * k, 0.12 * k), fill(def.trim));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(X(cp.x) - 0.45 * k, by0 - 0.28 * k, 0.75 * k, 0.28 * k), 0.08 * k, 0.08 * k), fill('#5B7FA8', 0.7));
    }
    // headlight and tail light
    c.drawCircle(X(cp.x) + def.hw * k - 0.05 * k, Y(cp.y) - 0.02 * k, 0.1 * k, fill('#FFF8C0'));
    c.drawCircle(X(cp.x) - def.hw * k + 0.05 * k, Y(cp.y), 0.07 * k, fill('#FF3B3B'));
    // driver: the head is the part that must not touch the ground
    c.drawCircle(X(cp.x) - 0.05 * k, Y(cp.y) - (def.hh + 0.26) * k, 0.24 * k, fill('#FFD3A6'));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(X(cp.x) - 0.3 * k, Y(cp.y) - (def.hh + 0.55) * k, 0.5 * k, 0.22 * k), 0.1 * k, 0.1 * k), fill(run.over === 'crash' ? '#FF4F4F' : '#2B3A67'));
    c.restore();

    // falling snow, drifting leaves or rising embers
    if (st.fx === 'snow' && !v.lowFx) {
      for (let i = 0; i < 30; i++) {
        const fx = (((i * 53 + run.t * (20 + (i % 5) * 6) - v.camX * k * 0.4) % v.w) + v.w) % v.w;
        const fy = (((i * 91 + run.t * (50 + (i % 4) * 14)) % v.h) + v.h) % v.h;
        c.drawCircle(fx, fy, 1.5 + (i % 3) * 0.6, fill('#FFFFFF', 0.8));
      }
    }
    if ((st.fx === 'ember' || st.fx === 'leaf') && !v.lowFx) {
      const up = st.fx === 'ember';
      for (let i = 0; i < 26; i++) {
        const fx = (((i * 67 + run.t * 14 * (i % 3 + 1) - v.camX * k * 0.5) % v.w) + v.w) % v.w;
        const base = (((i * 83 + run.t * (up ? -40 - (i % 4) * 12 : 34 + (i % 4) * 10)) % v.h) + v.h) % v.h;
        c.drawCircle(fx + Math.sin(run.t * 2 + i) * 6, base, up ? 2 + (i % 3) : 3 + (i % 2), fill(up ? '#FFB347' : '#7BD389', up ? 0.85 : 0.7));
      }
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
