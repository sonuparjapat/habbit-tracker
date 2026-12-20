/**
 * Draws one frame of the drive (sky, scenery, road, rocks, pickups and the car) into a Skia picture.
 * Plain TypeScript (no JSX), so tests/world.test.mjs can draw every place with a strict fake Skia.
 */
import { createPicture, PaintStyle, Skia, TileMode, type SkCanvas, type SkPaint, type SkPicture, type SkShader } from '@shopify/react-native-skia';
import { obstacleShape, type Run, type StageDef } from '../engine/hill.ts';
import { birds, midProps, mountains, nearProps, planet } from './scenery.ts';

/** What the camera sees: screen size in pixels, pixels per metre, the world point at the screen centre, and the clock. */
export type View2 = { w: number; h: number; k: number; camX: number; camY: number; lowFx: boolean };

// Paints are made once and reused every frame (making them 60 times a second would be slow)
let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
let skyP: SkPaint | null = null;
const skyCache = new Map<string, SkShader>();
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
/** Mix two colours (t = 0 gives a, 1 gives b). Always returns a valid #RRGGBB, so native Skia never sees a bad colour. */
const mixCache = new Map<string, string>();
export function mix(a: string, b: string, t: number) {
  const key = a + b + t.toFixed(2);
  let out = mixCache.get(key);
  if (!out) {
    const pa = parseInt(a.slice(1, 7), 16), pb = parseInt(b.slice(1, 7), 16);
    const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
    out = '#' + [16, 8, 0].map((sh) => Math.max(0, Math.min(255, ch(sh))).toString(16).padStart(2, '0')).join('');
    if (!/^#[0-9a-f]{6}$/i.test(out)) out = a;
    mixCache.set(key, out);
  }
  return out;
}
/** A paint with a straight colour gradient. Gradients are cached by key, so a frame never builds a new one it has drawn before. */
let gradP: SkPaint | null = null;
const gradCache = new Map<string, SkShader>();
function grad(key: string, x0: number, y0: number, x1: number, y1: number, cols: string[], a = 1) {
  if (!gradP) {
    gradP = Skia.Paint();
    gradP.setAntiAlias(true);
  }
  let sh = gradCache.get(key);
  if (!sh) {
    if (gradCache.size > 400) gradCache.clear(); // never let the cache grow without end
    sh = Skia.Shader.MakeLinearGradient({ x: x0, y: y0 }, { x: x1, y: y1 }, cols.map(col), null, TileMode.Clamp);
    gradCache.set(key, sh);
  }
  gradP.setShader(sh);
  gradP.setAlphaf(a);
  return gradP;
}

/* ---------- dust, smoke and sparkle: small puffs that live for a moment ---------- */
type Puff = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; hex: string };
const puffs: Puff[] = [];
let puffRun: Run | null = null;
let puffT = 0;
let wasAir = 0;
function updatePuffs(run: Run, groundHex: string) {
  if (puffRun !== run) {
    puffRun = run;
    puffs.length = 0;
    puffT = run.t;
    wasAir = 0;
  }
  const dt = Math.max(0, Math.min(0.1, run.t - puffT));
  puffT = run.t;
  if (dt <= 0) return;
  const vel = run.chassis.getLinearVelocity();
  const speed = Math.hypot(vel.x, vel.y);
  const dust = mix(groundHex, '#FFFFFF', 0.45);
  // dust kicked up behind wheels that touch the ground
  run.wheels.forEach((w, i) => {
    if (!run.contacts[i] || speed < 1.5 || run.over) return;
    const p = w.getPosition();
    const n = Math.min(3, Math.floor(speed / 5) + (Math.random() < 0.6 ? 1 : 0));
    for (let k = 0; k < n; k++) puffs.push({ x: p.x - 0.2, y: p.y - run.def.wheelR * 0.8, vx: -vel.x * 0.15 - Math.random() * 1.2, vy: 0.6 + Math.random() * 1.4, life: 0, max: 0.5 + Math.random() * 0.4, r: 0.12 + Math.random() * 0.12, hex: dust });
  });
  // a burst of dust on landing after a jump
  const onGround = run.contacts.some((c) => c > 0);
  if (onGround && wasAir > 0.35) {
    const p = run.chassis.getPosition();
    for (let k = 0; k < 14; k++) puffs.push({ x: p.x + (Math.random() - 0.5) * 2, y: p.y - 0.5, vx: (Math.random() - 0.5) * 5, vy: 0.5 + Math.random() * 2.5, life: 0, max: 0.6 + Math.random() * 0.4, r: 0.15 + Math.random() * 0.2, hex: dust });
  }
  wasAir = onGround ? 0 : wasAir + dt;
  // exhaust: little grey puffs from the back of the car
  if (!run.over && Math.random() < 0.35) {
    const c = run.chassis.getPosition();
    const a = run.chassis.getAngle();
    const bx = c.x - Math.cos(a) * run.def.hw, by = c.y - Math.sin(a) * run.def.hw - 0.05;
    puffs.push({ x: bx, y: by, vx: -Math.cos(a) * 1.2 + vel.x * 0.3, vy: 0.5, life: 0, max: 0.7, r: 0.08, hex: '#B9BEC8' });
  }
  for (const q of puffs) {
    q.life += dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vy -= 1.5 * dt;
    q.r += 0.35 * dt;
  }
  for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].life >= puffs[i].max) puffs.splice(i, 1);
  if (puffs.length > 160) puffs.splice(0, puffs.length - 160);
}
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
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
  // lit from above: lighter along the ridge, darker at the foot
  c.drawPath(pb.build(), grad(`hill${hex}${Math.round(v.h)}`, 0, v.h * 0.35, 0, v.h, [mix(hex, '#FFFFFF', 0.18), hex, mix(hex, '#000000', 0.22)], alpha));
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
      // a soft glow round the sun
      for (let r = 4; r >= 1; r--) c.drawCircle(v.w * 0.8, v.h * 0.13, 26 + r * 14, fill('#FFF6C7', 0.07 * (5 - r)));
      c.drawCircle(v.w * 0.8, v.h * 0.13, 26, fill('#FFF1A8', 0.95));
      c.drawCircle(v.w * 0.8 - 7, v.h * 0.13 - 7, 9, fill('#FFFFFF', 0.45));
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
      // the surface layer (grass, sand, snow…) and the earth below, both shaded from top to bottom
      c.drawPath(top.build(), grad(`top${run.cfg.stage}${Math.round(v.h)}`, 0, 0, 0, v.h, [mix(st.top, '#FFFFFF', 0.15), st.top, mix(st.top, '#000000', 0.2)]));
      c.drawPath(body.build(), grad(`gnd${run.cfg.stage}${Math.round(v.h)}`, 0, v.h * 0.3, 0, v.h, [st.ground, mix(st.ground, '#000000', 0.38)]));
      // a bright lip along the very top, and a dark seam where the surface meets the earth
      const lip = Skia.PathBuilder.Make();
      const seam = Skia.PathBuilder.Make();
      for (let i = i0; i <= i1; i++) {
        if (i === i0) {
          lip.moveTo(X(i * 0.8), Y(t.ys[i]) + 1);
          seam.moveTo(X(i * 0.8), Y(t.ys[i] - 0.55));
        } else {
          lip.lineTo(X(i * 0.8), Y(t.ys[i]) + 1);
          seam.lineTo(X(i * 0.8), Y(t.ys[i] - 0.55));
        }
      }
      strokeP!.setStyle(PaintStyle.Stroke);
      c.drawPath(lip.build(), stroke(mix(st.top, '#FFFFFF', 0.45), Math.max(2, 0.07 * k), 0.9));
      c.drawPath(seam.build(), stroke(mix(st.top, '#000000', 0.3), Math.max(1.5, 0.05 * k), 0.5));
      // stones and specks buried in the earth, fixed to the world so they scroll with it
      if (!v.lowFx) {
        for (let i = i0; i <= i1; i++) {
          const hsh = hash(i);
          if (hsh > 0.45) continue;
          const depth = 0.9 + hash(i + 7) * 2.6;
          const r = (0.05 + hash(i + 3) * 0.09) * k;
          c.drawCircle(X(i * 0.8 + hsh), Y(t.ys[i] - depth), r, fill(mix(st.ground, hsh < 0.2 ? '#000000' : '#FFFFFF', 0.22), 0.7));
        }
        // grass tufts on green places
        if (run.cfg.stage === 'hills' || run.cfg.stage === 'jungle') {
          for (let i = i0; i <= i1; i++) {
            if (hash(i + 11) > 0.5) continue;
            const gx = X(i * 0.8 + 0.4), gy = Y(t.ys[i] * 0.5 + t.ys[i + 1 < t.ys.length ? i + 1 : i] * 0.5);
            const gc = mix(st.top, '#000000', 0.15);
            c.drawLine(gx, gy, gx - 0.08 * k, gy - 0.2 * k, stroke(gc, Math.max(1.2, 0.035 * k)));
            c.drawLine(gx, gy, gx + 0.02 * k, gy - 0.26 * k, stroke(gc, Math.max(1.2, 0.035 * k)));
            c.drawLine(gx, gy, gx + 0.1 * k, gy - 0.18 * k, stroke(gc, Math.max(1.2, 0.035 * k)));
          }
        }
      }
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
        // a coin spinning on the spot: its width follows a cosine, with a rim, a face and a glint
        const r = (p.kind === 'gold' ? 0.42 : 0.3) * k;
        const spin = Math.abs(Math.cos(run.t * 3 + p.x));
        const rw = Math.max(1.5, r * (0.25 + 0.75 * spin));
        const rim = p.kind === 'gold' ? '#C96A00' : '#C99A00';
        const face = p.kind === 'gold' ? '#FF9F1C' : '#FFD23D';
        c.drawOval(Skia.XYWHRect(sx - rw, sy - r, rw * 2, r * 2), fill(rim));
        c.drawOval(Skia.XYWHRect(sx - rw * 0.82, sy - r * 0.82, rw * 1.64, r * 1.64), fill(face));
        c.drawOval(Skia.XYWHRect(sx - rw * 0.5, sy - r * 0.5, rw, r), stroke('#FFF3B0', Math.max(1.2, r * 0.12), 0.9));
        if (spin > 0.6) c.drawCircle(sx - rw * 0.35, sy - r * 0.4, Math.max(1, r * 0.14), fill('#FFFFFF', 0.85));
        if (p.kind === 'gold') c.drawCircle(sx, sy, r * 1.35, fill('#FFD23D', 0.15 + 0.1 * Math.sin(run.t * 6)));
      }
    }

    // the car
    const ch = run.chassis;
    const def = run.def;
    const cp = ch.getPosition();
    const ang = ch.getAngle();
    const veh = run.cfg.vehicle;
    // a soft shadow on the ground below the car (fainter the higher it flies)
    const gy = groundAt(cp.x);
    if (gy !== null) {
      const lift = Math.max(0, cp.y - gy);
      const sw = def.hw * 2.3 * k * Math.max(0.4, 1 - lift * 0.12);
      c.drawOval(Skia.XYWHRect(X(cp.x) - sw / 2, Y(gy) - 0.12 * k, sw, 0.24 * k), fill('#000000', Math.max(0.05, 0.28 - lift * 0.04)));
    }
    // dust and smoke behind the car
    if (!v.lowFx) {
      updatePuffs(run, st.night ? '#9A93B8' : st.ground);
      for (const q of puffs) c.drawCircle(X(q.x), Y(q.y), Math.max(1, q.r * k), fill(q.hex, Math.max(0, 0.55 * (1 - q.life / q.max))));
    }
    // wheels and suspension first (they sit behind the body)
    for (const w of run.wheels) {
      const wp = w.getPosition();
      const wx = X(wp.x);
      const wy = Y(wp.y);
      const r = def.wheelR * k;
      const wa = w.getAngle();
      // suspension: a spring from the body to the wheel
      const ax = X(cp.x + Math.cos(ang) * (wp.x < cp.x ? -def.wheelX : def.wheelX));
      const ay = Y(cp.y + Math.sin(ang) * (wp.x < cp.x ? -def.wheelX : def.wheelX) - def.hh * 0.6);
      c.drawLine(ax, ay, wx, wy, stroke('#2E3038', Math.max(3, 0.16 * k)));
      c.drawLine(ax, ay, wx, wy, stroke('#E0B83A', Math.max(1.5, 0.06 * k), 0.9));
      // tyre with tread blocks, then the rim
      c.drawCircle(wx, wy, r, fill('#17171D'));
      for (let s2 = 0; s2 < 12; s2++) {
        const a = -wa + (s2 * Math.PI) / 6;
        c.drawCircle(wx + Math.cos(a) * r * 0.96, wy + Math.sin(a) * r * 0.96, Math.max(1.2, r * 0.09), fill('#2C2C36'));
      }
      c.drawCircle(wx, wy, r * 0.66, grad(`rim${veh}${Math.round(r)}`, 0, wy - r, 0, wy + r, ['#F2F4F8', '#9AA1AE']));
      c.drawCircle(wx, wy, r * 0.66, fill('#D5DAE3'));
      c.drawCircle(wx, wy, r * 0.5, stroke('#8D94A3', Math.max(1, r * 0.06)));
      for (let s2 = 0; s2 < 5; s2++) {
        const a = -wa + (s2 * Math.PI * 2) / 5;
        c.drawLine(wx, wy, wx + Math.cos(a) * r * 0.55, wy + Math.sin(a) * r * 0.55, stroke('#6B7282', Math.max(1.5, r * 0.11)));
      }
      c.drawCircle(wx, wy, r * 0.17, fill('#3B404C'));
      c.drawCircle(wx - r * 0.05, wy - r * 0.05, r * 0.07, fill('#FFFFFF', 0.7));
    }
    // body: drawn in its own space, centred on the car and turned with it
    c.save();
    c.translate(X(cp.x), Y(cp.y));
    c.rotate((-ang * 180) / Math.PI, 0, 0);
    const hw = def.hw * k, hh = def.hh * k;
    const lightC = mix(def.color, '#FFFFFF', 0.35), darkC = mix(def.color, '#000000', 0.3);
    // shaded body: light along the top, dark underneath, with a shine stripe
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-hw, -hh, hw * 2, hh * 2), hh * 0.7, hh * 0.7), grad(`body${veh}${Math.round(k)}`, 0, -hh, 0, hh, [lightC, def.color, darkC]));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-hw * 0.85, -hh * 0.72, hw * 1.7, hh * 0.28), hh * 0.14, hh * 0.14), fill('#FFFFFF', 0.28));
    // a racing stripe in the trim colour and a door line
    c.drawRect(Skia.XYWHRect(-hw * 0.95, hh * 0.05, hw * 1.9, hh * 0.22), fill(def.trim, 0.85));
    c.drawLine(-hw * 0.05, -hh * 0.6, -hw * 0.05, hh * 0.8, stroke(darkC, Math.max(1, 0.025 * k), 0.7));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-hw, hh * 0.55, hw * 2, hh * 0.45), hh * 0.3, hh * 0.3), fill('#000000', 0.18));
    if (veh === 'buggy') {
      // roll cage
      const cw = Math.max(2, 0.07 * k);
      c.drawLine(-0.25 * k, -hh, -0.35 * k, -hh - 0.55 * k, stroke('#2E3038', cw));
      c.drawLine(-0.35 * k, -hh - 0.55 * k, 0.35 * k, -hh - 0.55 * k, stroke('#2E3038', cw));
      c.drawLine(0.35 * k, -hh - 0.55 * k, 0.4 * k, -hh, stroke('#2E3038', cw));
      c.drawLine(-0.33 * k, -hh - 0.52 * k, 0.33 * k, -hh - 0.52 * k, stroke('#FFFFFF', Math.max(1, cw * 0.3), 0.4));
    } else if (veh === 'rover') {
      c.drawRect(Skia.XYWHRect(-0.5 * k, -hh - 0.12 * k, 1.0 * k, 0.1 * k), fill('#2B6BFF'));
      for (let i = 0; i < 4; i++) c.drawLine(-0.45 * k + i * 0.3 * k, -hh - 0.12 * k, -0.45 * k + i * 0.3 * k, -hh - 0.02 * k, stroke('#9CC2FF', Math.max(1, 0.02 * k)));
      c.drawLine(0, -hh - 0.1 * k, 0.25 * k, -hh - 0.5 * k, stroke('#D5F6FF', Math.max(1.5, 0.05 * k)));
      c.drawCircle(0.28 * k, -hh - 0.54 * k, 0.1 * k, fill('#FFFFFF'));
      c.drawCircle(0.28 * k, -hh - 0.54 * k, 0.16 * k, fill('#BDF0FF', 0.25 + 0.2 * Math.sin(run.t * 5)));
    } else {
      // cabin with a tinted windscreen and a glint
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-0.55 * k, -hh - 0.34 * k, 0.95 * k, 0.4 * k), 0.12 * k, 0.12 * k), grad(`cab${veh}${Math.round(k)}`, 0, -hh - 0.34 * k, 0, -hh + 0.06 * k, [mix(def.trim, '#FFFFFF', 0.3), def.trim]));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-0.45 * k, -hh - 0.28 * k, 0.75 * k, 0.28 * k), 0.08 * k, 0.08 * k), grad(`glass${Math.round(k)}`, 0, -hh - 0.28 * k, 0, -hh, ['#9FD3FF', '#3E6E9E']));
      c.drawLine(-0.1 * k, -hh - 0.25 * k, -0.2 * k, -hh - 0.04 * k, stroke('#FFFFFF', Math.max(1.5, 0.05 * k), 0.55));
    }
    if (veh === 'monster') {
      // chunky bumpers and a roof light bar
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(hw - 0.08 * k, -hh * 0.2, 0.18 * k, hh * 1.0), 0.05 * k, 0.05 * k), fill('#2E3038'));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-hw - 0.1 * k, -hh * 0.2, 0.18 * k, hh * 1.0), 0.05 * k, 0.05 * k), fill('#2E3038'));
      for (let i = 0; i < 3; i++) c.drawCircle(-0.3 * k + i * 0.2 * k, -hh - 0.4 * k, 0.06 * k, fill('#FFE45C'));
    }
    // headlight with a beam, tail light, exhaust pipe
    c.drawCircle(hw - 0.06 * k, -0.02 * k, 0.11 * k, fill('#FFF8C0'));
    c.drawCircle(hw - 0.06 * k, -0.02 * k, 0.22 * k, fill('#FFF8C0', 0.25));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-hw - 0.02 * k, -0.08 * k, 0.1 * k, 0.16 * k), 0.03 * k, 0.03 * k), fill('#FF3B3B'));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-hw - 0.14 * k, hh * 0.45, 0.2 * k, 0.07 * k), 0.03 * k, 0.03 * k), fill('#5A5F6B'));
    // driver: the head (in a helmet) is the part that must not touch the ground
    const head = run.over === 'crash' ? '#FF4F4F' : '#FFFFFF';
    c.drawCircle(-0.05 * k, -(def.hh + 0.26) * k, 0.25 * k, fill(head));
    c.drawCircle(-0.05 * k, -(def.hh + 0.26) * k, 0.25 * k, stroke('#20242C', Math.max(1, 0.03 * k), 0.5));
    c.drawRect(Skia.XYWHRect(-0.12 * k, -(def.hh + 0.5) * k, 0.07 * k, 0.48 * k), fill(def.color, 0.9)); // helmet stripe
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(0.02 * k, -(def.hh + 0.34) * k, 0.2 * k, 0.13 * k), 0.06 * k, 0.06 * k), fill('#1F2A44')); // visor
    c.drawCircle(0.12 * k, -(def.hh + 0.31) * k, 0.025 * k, fill('#FFFFFF', 0.7));
    c.restore();

    // speed streaks when the car is really flying along
    if (!v.lowFx) {
      const vel = ch.getLinearVelocity();
      const sp = Math.hypot(vel.x, vel.y);
      if (sp > 13) {
        const a = Math.min(0.35, (sp - 13) * 0.04);
        for (let i = 0; i < 7; i++) {
          const ly = v.h * (0.15 + hash(i) * 0.6);
          const lx = ((((i * 211 - run.t * 900) % (v.w + 300)) + v.w + 300) % (v.w + 300)) - 150;
          c.drawLine(lx, ly, lx + 60 + hash(i + 2) * 80, ly, stroke('#FFFFFF', 2, a));
        }
      }
    }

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

