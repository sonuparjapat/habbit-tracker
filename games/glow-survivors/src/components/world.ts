/**
 * Draws one frame of the night into a Skia picture: the ground (ground.ts), the monsters and the
 * hero (monsters.ts), and here the gems, shots, orbs, effects and the light.
 * Plain TypeScript (no JSX), so tests/world.test.mjs can draw it with a strict fake Skia.
 */
import { createPicture, Skia, TileMode, type SkCanvas, type SkPaint, type SkPicture } from '@shopify/react-native-skia';
import { METEOR, ORBIT, has, heroR, lvlOf, worldOf, type PowerKind, type World } from '../engine/glow.ts';
import { C, WORLDS } from '../theme.ts';
import { drawGround, spot } from './ground.ts';
import { ball, darker, fill, glow, lighter, linePaint, mix, outline, rock, setLight, setup, stamp, stroke, unit, ballPaint } from './light.ts';
import { darkEyes, drawHero, drawMonster } from './monsters.ts';

/** The playing field. The engine runs in world units; this draws them with Skia, one picture per frame. */
export type View2 = { w: number; h: number; scale: number; lowFx: boolean; glow?: string };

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


/** A cut gem. Bigger ones have their own colour. */
function gem(c: SkCanvas, hex: string) {
  c.drawPath(outline([0, -100, -74, -20, -26, -20]), fill(lighter(hex, 0.75)));
  c.drawPath(outline([0, -100, -26, -20, 26, -20]), fill(mix(hex, '#FFFFFF', 0.55)));
  c.drawPath(outline([0, -100, 26, -20, 74, -20]), fill(hex));
  c.drawPath(outline([-74, -20, -26, -20, 0, 100]), fill(hex));
  c.drawPath(outline([-26, -20, 26, -20, 0, 100]), linePaint(0, -20, 0, 100, [lighter(hex, 0.4), darker(hex, 0.2)]));
  c.drawPath(outline([26, -20, 74, -20, 0, 100]), fill(darker(hex, 0.45)));
}
const SMALL = { box: [-130, -130, 260, 260] };

/** Darkness with a soft hole of light around the hero (radius 1 = where it is fully dark). */
let nightP: SkPaint | null = null;
function lightsOut(c: SkCanvas, x: number, y: number, r: number, far: number) {
  if (!nightP) {
    nightP = Skia.Paint();
    nightP.setAntiAlias(true);
    const at = ['#04030F00', '#04030F00', '#04030F60', '#04030FC8', '#04030FEE'].map((h) => Skia.Color(h));
    nightP.setShader(Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, at, [0, 0.55, 0.7, 0.86, 1], TileMode.Clamp));
  }
  const big = far / r + 2, p = nightP;
  unit(c, x, y, r, r, () => c.drawRect(Skia.XYWHRect(-big, -big, big * 2, big * 2), p));
}
/** A lightning bolt from one point to another, with a new shape every moment. */
function bolt(c: SkCanvas, x0: number, y0: number, x1: number, y1: number, seed: number, a: number, k: number) {
  const pb = Skia.PathBuilder.Make(), n = 6, len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  pb.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const off = (spot(seed + i * 3.3) - 0.5) * Math.min(26 * k, len * 0.3);
    pb.lineTo(x0 + ((x1 - x0) * i) / n + nx * off, y0 + ((y1 - y0) * i) / n + ny * off);
  }
  pb.lineTo(x1, y1);
  const p = pb.build();
  c.drawPath(p, stroke('#FFE45A', 9 * k, 0.22 * a));
  c.drawPath(p, stroke('#FFF27A', 3.4 * k, 0.8 * a));
  c.drawPath(p, stroke('#FFFFFF', 1.4 * k, a));
  glow(c, x1, y1, 15 * k, '#FFF27A', 0.8 * a);
}

export function drawWorld(w: World, v: View2): SkPicture {
  setup();
  setLight(true);
  return createPicture((c) => paint(c, w, v), Skia.XYWHRect(0, 0, v.w, v.h));
}

function paint(c: SkCanvas, w: World, v: View2) {
  const k = v.scale, px = w.player.x, py = w.player.y;
  // a short shake right after the hero is hit
  const kick = Math.max(0, w.player.iframes - 0.5) * 40;
  const ox = v.w / 2 - px * k + (kick > 0 ? Math.sin(w.t * 90) * kick : 0), oy = v.h / 2 - py * k + (kick > 0 ? Math.cos(w.t * 77) * kick : 0);
  const X = (x: number) => x * k + ox, Y = (y: number) => y * k + oy;
  const hx = X(px), hy = Y(py), far = Math.hypot(v.w, v.h);
  const world = (w.cfg.mode === 'night' ? worldOf(w.cfg.night) : w.cfg.mode === 'daily' ? 2 : 7) % WORLDS.length;
  const PR = heroR(w), own = v.glow ?? C.hero;
  // unstoppable: the hero shimmers through every colour
  const hero = w.star > 0 ? RAINBOW[Math.floor(w.t * 12) % RAINBOW.length] : own;
  const inView = (x: number, y: number, room: number) => x > -room && y > -room && x < v.w + room && y < v.h + room;

  drawGround(c, world, v.w, v.h, k, px, py, X, Y, v.lowFx);
  // his light on the ground, and the night around it
  glow(c, hx, hy, 190 * k, mix(hero, '#FFFFFF', 0.25), 0.3);
  glow(c, hx, hy, 80 * k, mix(hero, '#FFFFFF', 0.4), 0.26);
  stamp(c, `corner${Math.round(v.w)}x${Math.round(v.h)}`, v.w / 2, v.h / 2, 100, (s) => {
    const r = far / 2;
    s.scale(v.w / far, v.h / far);
    s.drawRect(Skia.XYWHRect(-r, -r, far, far), cornerPaint(r));
  }, { box: [-v.w / 2, -v.h / 2, v.w, v.h] });

  // a cold sheen when the floor is ice
  if (has(w, 'ice')) {
    c.drawRect(Skia.XYWHRect(0, 0, v.w, v.h), fill('#7FD3FF', 0.16));
    for (let i = 0; i < 12; i++) {
      const sx = ((((spot(i * 4.3) * v.w * 1.4 - px * k) % (v.w * 1.4)) + v.w * 1.4) % (v.w * 1.4)) - v.w * 0.2, sy = ((((spot(i * 9.1) * v.h * 1.4 - py * k) % (v.h * 1.4)) + v.h * 1.4) % (v.h * 1.4)) - v.h * 0.2;
      c.drawPath(outline([sx, sy, sx + 60 * k, sy - 26 * k, sx + 70 * k, sy - 26 * k, sx + 10 * k, sy]), fill('#E4F8FF', 0.2));
      c.drawLine(sx + 18 * k, sy + 2 * k, sx + 62 * k, sy - 18 * k, stroke('#F2FCFF', 1.5, 0.4));
    }
  }

  // meteor targets: a red circle that fills up as the fire falls
  for (const m of w.meteors) {
    const p = 1 - m.t / METEOR.warn, mx = X(m.x), my = Y(m.y), R = METEOR.r * k;
    c.drawCircle(mx, my, R, fill('#FF2E1E', 0.2));
    glow(c, mx, my, R * Math.max(0.1, p), '#FF5A2E', 0.7);
    c.drawCircle(mx, my, R, stroke('#FF7A5A', 2.5, 0.95));
    for (let i = 0; i < 4; i++) c.drawLine(mx + Math.cos(i * 1.571 + w.t) * R * 0.86, my + Math.sin(i * 1.571 + w.t) * R * 0.86, mx + Math.cos(i * 1.571 + w.t) * R * 1.14, my + Math.sin(i * 1.571 + w.t) * R * 1.14, stroke('#FFD0B0', 3, 0.9));
  }

  // gems
  for (const g of w.gems) {
    const big = g.v >= 10 ? 1.9 : g.v >= 3 ? 1.4 : 1, hex = g.v >= 10 ? '#FFC83D' : g.v >= 3 ? '#4FE3FF' : '#3DFFB0';
    const gx = X(g.x), gy = Y(g.y) + Math.sin(w.t * 4 + g.x) * 1.5 * k; // a gentle bob
    if (!inView(gx, gy, 20)) continue;
    if (!v.lowFx) glow(c, gx, gy, 13 * k * big, hex, 0.42);
    stamp(c, `gem${hex}`, gx, gy, 5.6 * k * big, (s) => gem(s, hex), SMALL);
  }

  // power orbs: glass balls, each with its own sign; they blink before they go
  for (const o of w.drops) {
    if (o.life < 3 && Math.floor(o.life * 6) % 2 === 0) continue;
    const dx = X(o.x), dy = Y(o.y) + Math.sin(w.t * 5) * 3 * k, hex = POWER[o.kind], r = 13 * k;
    glow(c, dx, Y(o.y) + r * 1.2, r, '#020108', 0.6, r * 0.34);
    glow(c, dx, dy, r * (2.2 + 0.25 * Math.sin(w.t * 6)), hex, 0.55);
    stamp(c, `power${o.kind}`, dx, dy, r, (s) => {
      ball(s, 0, 0, 100, hex);
      glow(s, 14, 46, 62, lighter(hex, 0.8), 0.6, 40);
      powerSign(s, o.kind, 0, 0, 100);
      s.drawCircle(0, 0, 96, stroke('#FFFFFF', 9, 0.85));
      s.drawOval(Skia.XYWHRect(-66, -78, 62, 30), fill('#FFFFFF', 0.55));
    }, SMALL);
  }

  // monsters
  for (const e of w.enemies) {
    const sx = X(e.x), sy = Y(e.y);
    if (!inView(sx, sy, e.r * 2 * k + 10)) continue; // off screen: skip
    drawMonster(c, e, sx, sy, k, v.lowFx, Math.atan2(py - e.y, px - e.x), w.freeze > 0, own, Math.min(1, 1.25 - Math.hypot(e.x - px, e.y - py) / 200), w.t);
  }

  // their shots: balls of fire, always drawn above the monsters so they are easy to see
  for (const s of w.eshots) {
    const sx = X(s.x), sy = Y(s.y);
    if (!inView(sx, sy, 20)) continue;
    if (!v.lowFx) glow(c, sx, sy, 13 * k, '#FF7A2E', 0.6);
    stamp(c, 'eshot', sx, sy, 5 * k, (p) => {
      p.drawCircle(0, 0, 100, linePaint(-60, -70, 60, 80, ['#FFF6D0', '#FFB04A', '#FF6A1E', '#B8300E']));
      glow(p, -12, -14, 58, '#FFFFFF', 0.85);
    }, SMALL);
  }

  // effects
  for (const f of w.fx) {
    const p = f.t / f.max, fx = X(f.x), fy = Y(f.y), R = f.r * k;
    if (f.kind === 'ring') {
      const q = R * (0.25 + 0.75 * p);
      c.drawCircle(fx, fy, q, stroke('#4FE3FF', 14 * k * (1 - p) + 2, 0.24 * (1 - p)));
      c.drawCircle(fx, fy, q, stroke('#C9F8FF', 2.6 * k, 0.9 * (1 - p)));
      c.drawCircle(fx, fy, q * 0.86, stroke('#9CF3FF', 1.4 * k, 0.4 * (1 - p)));
    } else if (f.kind === 'pop') {
      glow(c, fx, fy, R * (1 + p), '#FFFFFF', 0.8 * (1 - p));
      if (!v.lowFx) for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + f.x, d = R * (0.5 + 1.5 * p);
        c.drawLine(fx + Math.cos(a) * d, fy + Math.sin(a) * d, fx + Math.cos(a) * (d + R * 0.5 * (1 - p)), fy + Math.sin(a) * (d + R * 0.5 * (1 - p)), stroke('#FFF2C2', 2 * k, 0.9 * (1 - p)));
      }
    } else if (f.kind === 'boom') {
      glow(c, fx, fy, R * (1.2 + 0.6 * p), '#FF5A1E', 0.95 * (1 - p));
      for (let i = 0; i < 6; i++) glow(c, fx + Math.cos(i * 1.047 + f.x) * R * (0.25 + 0.6 * p), fy + Math.sin(i * 1.047 + f.x) * R * (0.25 + 0.6 * p), R * 0.5, i % 2 ? '#FFB04A' : '#FF7A2E', 0.8 * (1 - p));
      glow(c, fx, fy, R * (0.6 + 0.3 * p), '#FFF6D0', 1 - p);
      c.drawCircle(fx, fy, R * (0.7 + 0.5 * p), stroke('#FFE0A0', 2.5 * k, 0.7 * (1 - p)));
    } else if (f.kind === 'bolt') bolt(c, fx, fy, X(f.x2 ?? f.x), Y(f.y2 ?? f.y), Math.floor(w.t * 30) + f.x, 1 - p, k);
  }

  // hero shots: sparks with a tail
  for (const s of w.shots) {
    const sx = X(s.x), sy = Y(s.y);
    if (!inView(sx, sy, 30)) continue;
    stamp(c, 'spark', sx, sy, 5 * k, (p) => {
      p.drawPath(outline([0, -70, -330, 0, 0, 70]), linePaint(-330, 0, 0, 0, ['#FFE45A00', '#FFE45AA0', '#FFF6C0']));
      glow(p, 0, 0, 190, '#FFE45A', 0.6);
      p.drawCircle(0, 0, 70, fill('#FFFFFF'));
    }, { turn: Math.atan2(s.vy, s.vx), box: [-340, -200, 560, 400] });
  }

  // the orbs that circle the hero, each with a tail of light
  if (w.weapons.orbit > 0) {
    const n = ORBIT.count[lvlOf(w, 'orbit')], R = ORBIT.radius;
    for (let i = 0; i < n; i++) {
      const a = w.orbit + (i * Math.PI * 2) / n;
      if (!v.lowFx) for (let j = 5; j >= 1; j--) glow(c, X(px + Math.cos(a - j * 0.1) * R), Y(py + Math.sin(a - j * 0.1) * R), (9 - j) * k, '#4FE3FF', 0.5 - j * 0.07);
      const sx = X(px + Math.cos(a) * R), sy = Y(py + Math.sin(a) * R);
      glow(c, sx, sy, 17 * k, '#4FE3FF', 0.5);
      stamp(c, 'orb', sx, sy, 7 * k, (p) => {
        ball(p, 0, 0, 100, '#4FD8FF');
        glow(p, 12, 30, 66, '#FFFFFF', 0.7);
        p.drawOval(Skia.XYWHRect(-60, -72, 56, 30), fill('#FFFFFF', 0.85));
      }, SMALL);
    }
  }

  // outside the ring of light the night burns: one very thick ring covers everything beyond its edge
  if (has(w, 'ring')) {
    const R = w.ring.r * k, wide = far + Math.hypot(w.ring.x - px, w.ring.y - py) * k, rx = X(w.ring.x), ry = Y(w.ring.y), beat = 0.75 + 0.25 * Math.sin(w.t * 5);
    c.drawCircle(rx, ry, R + wide / 2, stroke('#FF2E3D', wide, 0.27));
    c.drawCircle(rx, ry, R + 9, stroke('#FF6A2E', 18, 0.3 * beat));
    c.drawCircle(rx, ry, R - 6, stroke('#FFE9A8', 14, 0.16 * beat));
    c.drawCircle(rx, ry, R, stroke('#FFF3C8', 3.5, beat));
  }

  // falling fire, above everything on the ground
  for (const m of w.meteors) {
    const fall = (m.t / METEOR.warn) * 260 * k, fx = X(m.x) + fall * 0.4, fy = Y(m.y) - fall;
    glow(c, fx, fy, 30 * k, '#FF7A2E', 0.6);
    stamp(c, 'meteor', fx, fy, 10 * k, (s) => {
      s.drawPath(outline([-84, 10, 100, -420, 84, 30]), linePaint(-10, 0, 130, -400, ['#FFC46A', '#FF6A1EB0', '#FF3A0E00']));
      s.drawPath(outline([-46, 0, 70, -290, 50, 10]), linePaint(0, 0, 90, -280, ['#FFF6D0', '#FFB04A00']));
      unit(s, 0, 0, 100, 96, () => s.drawPath(rock(1), ballPaint('#7A4030')));
      for (const l of [[-60, -10, -20, 20], [-20, 20, 10, 66], [30, -50, 50, -4]]) s.drawLine(l[0], l[1], l[2], l[3], stroke('#FFC46A', 11));
    }, { box: [-140, -440, 340, 580] });
  }

  // lights out: only his own glow, and eyes in the dark beyond it
  if (has(w, 'dark')) {
    lightsOut(c, hx, hy, 160 * k, far + kick);
    for (const e of w.enemies) {
      const d = Math.hypot(e.x - px, e.y - py);
      if (d > 128 && d < 420) darkEyes(c, X(e.x), Y(e.y), e.r * k, e.kind === 'imp');
    }
    for (const o of w.drops)
      if (Math.hypot(o.x - px, o.y - py) > 110) {
        glow(c, X(o.x), Y(o.y), 17 * k, POWER[o.kind], 0.7);
        c.drawCircle(X(o.x), Y(o.y), 5 * k, fill(lighter(POWER[o.kind], 0.4)));
      }
  }

  // the stampede is coming: red arrows down the side it comes from
  if (w.herd.warn > 0 && Math.floor(w.herd.warn * 6) % 2 === 0) {
    const right = w.herd.side > 0, ex = right ? v.w : 0, s = -w.herd.side; // the way the arrows point
    c.drawRect(Skia.XYWHRect(right ? v.w - 70 : 0, 0, 70, v.h), linePaint(ex, 0, ex + s * 70, 0, ['#FF3B2EC0', '#FF3B2E00']));
    for (let j = 1; j <= 5; j++) {
      const ay = (v.h * j) / 6;
      c.drawPath(outline([ex + s * 16, ay - 17, ex + s * 46, ay, ex + s * 16, ay + 17, ex + s * 25, ay]), fill('#3A0A08', 0.7));
      c.drawPath(outline([ex + s * 18, ay - 15, ex + s * 43, ay, ex + s * 18, ay + 15, ex + s * 26, ay]), linePaint(0, ay - 15, 0, ay + 15, ['#FFC0B0', '#FF4A3A']));
    }
  }

  // the hero (blinks while protected after a hit)
  if (w.star > 0) {
    glow(c, hx, hy, PR * 5 * k, hero, 0.6);
    c.drawCircle(hx, hy, PR * (2.6 + 0.3 * Math.sin(w.t * 20)) * k, stroke('#FFFFFF', 3, w.star < 1.5 ? 0.35 : 0.9));
  }
  if (w.flipped)
    for (let i = 0; i < 6; i++) {
      const a = -w.t * 5 + i * 1.047;
      glow(c, hx + Math.cos(a) * PR * 3 * k, hy + Math.sin(a) * PR * 3 * k, 8 * k, '#C98CFF', 0.8); // the spell swirls round you
      c.drawCircle(hx + Math.cos(a) * PR * 3 * k, hy + Math.sin(a) * PR * 3 * k, 2.2 * k, fill('#F4E4FF'));
    }
  if (!(w.player.iframes > 0 && Math.floor(w.t * 16) % 2 === 0)) drawHero(c, hx, hy, PR * k, hero, w.player.face, w.t);

  // low health: the screen edges glow red and pulse
  const hpf = w.player.hp / w.player.maxHp;
  if (hpf < 0.3 && w.state === 'play') {
    const a = (0.3 - hpf) * 1.6 * (0.6 + 0.4 * Math.sin(w.t * 8));
    for (let i = 0; i < 4; i++) c.drawRect(Skia.XYWHRect(i * 6, i * 6, v.w - i * 12, v.h - i * 12), stroke(C.bad, 12, a * (1 - i * 0.22)));
  }
}
/** The edges of the screen lie in the dark. */
function cornerPaint(r: number) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setShader(Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, r, ['#05031200', '#05031250', '#050312B0'].map((h) => Skia.Color(h)), [0.36, 0.7, 1], TileMode.Clamp));
  return p;
}
