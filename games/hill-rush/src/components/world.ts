/**
 * Draws one frame of the drive (sky, scenery, road, rocks, pickups and the car) into a Skia picture.
 * Plain TypeScript (no JSX), so tests/world.test.mjs can draw every place with a strict fake Skia.
 */
import { createPicture, Skia, TileMode, type SkCanvas, type SkPaint, type SkPicture } from '@shopify/react-native-skia';
import { EVENT_COLOR, EVENT_FROM, zoneNo } from '../engine/events.ts';
import { BOULDER_R, inZone, obstacleShape, STAGES, startX, VEHICLES, type Run, type StageKey } from '../engine/hill.ts';
import { drawBody, drawSpring, drawWheel } from './car.ts';
import { cornerPaint, fill, glow, linePaint, mix, rect, setLight, setup, shape, stroke, unit } from './light.ts';
import { hash } from './props.ts';
import { road } from './road.ts';
import { birds, farAway, nearProps, sky } from './scenery.ts';
import { bestFlag, chaser, gate, obstacle, pickup } from './things.ts';

/** What the camera sees: screen size in pixels, pixels per metre, the world point at the screen centre, and the clock. */
export type View2 = { w: number; h: number; k: number; camX: number; camY: number; lowFx: boolean; best?: number };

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
    const n = Math.random() < Math.min(0.9, 0.25 + speed / 14) ? 1 : 0;
    for (let k = 0; k < n; k++) puffs.push({ x: p.x - 0.2, y: p.y - run.def.wheelR * 0.8, vx: -vel.x * 0.15 - Math.random() * 1.2, vy: 0.6 + Math.random() * 1.4, life: 0, max: 0.5 + Math.random() * 0.4, r: 0.26 + Math.random() * 0.2, hex: dust });
  });
  // a burst of dust on landing after a jump
  const onGround = run.contacts.some((c) => c > 0);
  if (onGround && wasAir > 0.35) {
    const p = run.chassis.getPosition();
    for (let k = 0; k < 12; k++) puffs.push({ x: p.x + (Math.random() - 0.5) * 2, y: p.y - 0.5, vx: (Math.random() - 0.5) * 5, vy: 0.5 + Math.random() * 2.5, life: 0, max: 0.6 + Math.random() * 0.4, r: 0.35 + Math.random() * 0.35, hex: dust });
  }
  wasAir = onGround ? 0 : wasAir + dt;
  // exhaust: little grey puffs from the back of the car
  if (!run.over && Math.random() < 0.2) {
    const c = run.chassis.getPosition();
    const a = run.chassis.getAngle();
    const bx = c.x - Math.cos(a) * run.def.hw, by = c.y - Math.sin(a) * run.def.hw - 0.05;
    puffs.push({ x: bx, y: by, vx: -Math.cos(a) * 1.2 + vel.x * 0.3, vy: 0.5, life: 0, max: 0.7, r: 0.16, hex: '#B9BEC8' });
  }
  for (const q of puffs) {
    q.life += dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vy -= 1.5 * dt;
    q.r += 0.8 * dt;
  }
  for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].life >= puffs[i].max) puffs.splice(i, 1);
  if (puffs.length > 60) puffs.splice(0, puffs.length - 60);
}
/** Blackout: everything goes dark except a soft pool of light around the car and ahead of it, plus the headlight beam. */
let darkP: SkPaint | null = null;
let darkFor = 0;
function blackout(c: SkCanvas, v: View2, x: number, y: number, ang: number, a: number) {
  const k = v.k;
  const r = 4.2 * k; // pool radius before it is stretched forward
  if (!darkP || darkFor !== r) {
    darkP = Skia.Paint();
    darkFor = r;
    // made once per screen size; the pool is moved by moving the canvas, never by building a new shader
    darkP.setShader(Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, r, ['#03040E00', '#03040E22', '#03040EB0', '#03040EFF'].map((x) => Skia.Color(x)), [0, 0.45, 0.8, 1], TileMode.Clamp));
  }
  darkP.setAlphaf(a);
  c.save();
  c.translate(x + 3 * k, y);
  c.scale(1.7, 1);
  const far = v.w + v.h;
  c.drawRect(Skia.XYWHRect(-far, -far, 2 * far, 2 * far), darkP);
  c.restore();
  // the headlight beam fades out with the distance
  c.save();
  c.translate(x, y);
  c.rotate((-ang * 180) / Math.PI, 0, 0);
  for (const [len, wide, al] of [[9, 2.6, 0.3], [7, 1.5, 0.34]]) unit(c, k, -0.1 * k, len * k, wide * k, () => c.drawPath(beam(), linePaint(0, 0, 1, 0, ['#FFF3B0', '#FFF3B000'], al * a)));
  c.restore();
}
/** A beam of light one unit long, wide at the far end. */
const beam = () => shape('beam', () => [0, -0.05, 1, -0.75, 1, 0.75, 0, 0.05], true);

/** The rival: a dark monster truck with a gold crown. */
function rivalTruck(c: SkCanvas, x: number, g: number | null, slope: number, k: number, X: (x: number) => number, Y: (y: number) => number) {
  if (g === null) return;
  const def = VEHICLES.monster, turn = -Math.atan(slope), r = def.wheelR;
  // the truck stands on the slope: everything is placed from the point on the road under it
  const at = (dx: number, up: number) => [X(x) + (dx * Math.cos(turn) + up * Math.sin(turn)) * k, Y(g) + (dx * Math.sin(turn) - up * Math.cos(turn)) * k];
  const wheel = (dx: number, up: number, far: boolean) => {
    const [px, py] = at(dx, up);
    drawWheel(c, 'monster', px, py, r * k, x / r, far, true);
  };
  for (const s of [-1, 1]) wheel(s * def.wheelX + 0.12, r + 0.07, true);
  const [bx, by] = at(0, r + def.hh + 0.05);
  drawBody(c, 'monster', def, bx, by, k, turn, false, true);
  for (const s of [-1, 1]) wheel(s * def.wheelX, r, false);
}

/** A place without any car: sky, mountains, props and road. Used by scripts/make-art.mjs for the postcards. */
export function drawScenery(c: SkCanvas, stage: StageKey, ys: number[], v: View2, t: number) {
  setLight(STAGES[stage].night);
  const X = (x: number) => (x - v.camX) * v.k + v.w / 2;
  const Y = (y: number) => (v.camY - y) * v.k + v.h / 2;
  const look = { ...v, t };
  // the hill under a world x, and how steep it is there
  const groundAt = (wx: number) => {
    const i = Math.floor(wx / 0.8);
    if (i < 0 || i + 1 >= ys.length) return null;
    const f = wx / 0.8 - i;
    return ys[i] * (1 - f) + ys[i + 1] * f;
  };
  const slopeAt = (wx: number) => {
    const i = Math.floor(wx / 0.8);
    return i < 0 || i + 1 >= ys.length ? 9 : (ys[i + 1] - ys[i]) / 0.8;
  };
  sky(c, look, stage, STAGES[stage]);
  birds(c, look, stage);
  farAway(c, look, stage);
  nearProps(c, look, stage, groundAt, slopeAt);
  const x0 = v.camX - v.w / 2 / v.k - 2, x1 = v.camX + v.w / 2 / v.k + 2;
  road(c, stage, ys, Math.floor(x0 / 0.8), Math.min(ys.length - 1, Math.ceil(x1 / 0.8)), v.k, X, Y, v.h, v.lowFx);
  return { X, Y, x0, x1, groundAt, slopeAt };
}

export function drawWorld(run: Run, v: View2): SkPicture {
  setup();
  const st = run.stage;
  return createPicture((c) => {
    const k = v.k;
    const key = run.cfg.stage;
    const t = run.terrain;
    const { X, Y, x0, x1, groundAt, slopeAt } = drawScenery(c, key, t.ys, v, run.t);

    // rocks and logs
    for (const o of t.obstacles) {
      if (!o.built || o.x < x0 - 3 || o.x > x1 + 3) continue;
      const sh = obstacleShape(t, o), by = groundAt(o.x);
      if (sh && by !== null) obstacle(c, o, key, X(o.x), Y(by), k, sh.map((q) => ({ x: q.x - o.x, y: q.y - by })));
    }
    // your best distance so far: a flag to chase
    if (v.best && v.best > 40) {
      const bx = v.best + startX, by = groundAt(bx);
      if (by !== null && bx > x0 && bx < x1) bestFlag(c, X(bx), Y(by), k, run.t);
    }
    // gates where the road events begin (and the flag of a race)
    if (run.order.length) {
      const near = Math.max(0, Math.floor((v.camX - startX - EVENT_FROM) / 105) - 1);
      for (let i = near; i < near + 4; i++) {
        const z = zoneNo(run.order, i);
        const gx = z.from + startX, g0 = groundAt(gx);
        if (g0 !== null && gx > x0 && gx < x1) gate(c, X(gx), Y(g0), k, EVENT_COLOR[z.key], run.t, false);
        const fx = z.to + startX, f0 = z.key === 'rival' ? groundAt(fx) : null;
        if (f0 !== null && fx > x0 && fx < x1) gate(c, X(fx), Y(f0), k, '#FFFFFF', run.t, true);
      }
    }
    if (run.boulder !== null) {
      const b0 = groundAt(run.boulder);
      if (b0 !== null) chaser(c, X(run.boulder), Y(b0 + BOULDER_R * 0.95 + Math.abs(Math.sin(run.t * 5)) * 0.25), k, run.boulder / BOULDER_R, key, run.t);
    }
    if (run.rival) rivalTruck(c, run.rival.x, groundAt(run.rival.x), slopeAt(run.rival.x), k, X, Y);

    for (const p of t.pickups) {
      if (p.taken || p.y === 0 || p.x < x0 || p.x > x1) continue;
      const pad = p.kind === 'boost';
      pickup(c, p, X(p.x), Y(p.y + (pad ? 0 : Math.sin(run.t * 4 + p.x) * 0.12)), k, run.t, pad ? -Math.atan(slopeAt(p.x)) : 0);
    }

    // the car: a soft shadow on the hill below it (fainter and smaller the higher it flies)
    const ch = run.chassis;
    const def = run.def;
    const cp = ch.getPosition();
    const ang = ch.getAngle();
    const veh = run.cfg.vehicle;
    const gy = groundAt(cp.x);
    if (gy !== null) {
      const lift = Math.max(0, cp.y - gy - def.wheelR - def.hh);
      c.save();
      c.translate(X(cp.x), Y(gy) + 0.04 * k);
      c.rotate((-Math.atan(slopeAt(cp.x)) * 180) / Math.PI, 0, 0);
      glow(c, 0, 0, (def.wheelX + def.wheelR + 0.35) * k * Math.max(0.45, 1 - lift * 0.1), '#04060F', Math.max(0.12, 0.85 - lift * 0.14), 0.2 * k);
      c.restore();
    }
    if (!v.lowFx) {
      updatePuffs(run, st.night ? '#9A93B8' : st.ground);
      for (const q of puffs) glow(c, X(q.x), Y(q.y), Math.max(1, q.r * k), q.hex, Math.max(0, 0.75 * (1 - q.life / q.max)));
    }
    // turbo: flames out of the back
    if (inZone(run, 'turbo') && !run.over) {
      const bx = cp.x - Math.cos(ang) * def.hw, by = cp.y - Math.sin(ang) * def.hw;
      for (let i = 5; i >= 0; i--) {
        const d = i * 0.3 + 0.1 * Math.sin(run.t * 40 + i);
        glow(c, X(bx - Math.cos(ang) * d), Y(by - Math.sin(ang) * d), (0.62 - i * 0.05) * k, i < 2 ? '#FFF3B0' : i < 4 ? '#FF9F1C' : '#FF4F2B', 1 - i * 0.1);
      }
    }
    // the wheels on the far side, the body, then springs and wheels on our side
    const r = def.wheelR * k;
    const up = { x: Math.sin(ang), y: Math.cos(ang) };
    if (!v.lowFx) for (const w of run.wheels) drawWheel(c, veh, X(w.getPosition().x) + (0.12 * Math.cos(ang) - 0.07 * up.x) * k, Y(w.getPosition().y) - (0.12 * Math.sin(ang) + 0.07 * up.y) * k, r, -w.getAngle(), true);
    run.wheels.forEach((w, i) => {
      const s = (i ? 1 : -1) * def.wheelX, wp = w.getPosition();
      const ax = cp.x + Math.cos(ang) * s * 0.72 - up.x * def.hh * -0.2, ay = cp.y + Math.sin(ang) * s * 0.72 + up.y * def.hh * -0.2;
      drawSpring(c, X(ax), Y(ay), X(wp.x), Y(wp.y), k, '#E0A81A');
    });
    drawBody(c, veh, def, X(cp.x), Y(cp.y), k, -ang, run.over === 'crash');
    for (const w of run.wheels) drawWheel(c, veh, X(w.getPosition().x), Y(w.getPosition().y), r, -w.getAngle());
    // headlights: a light glow by day, a beam in the dark
    c.save();
    c.translate(X(cp.x), Y(cp.y));
    c.rotate((-ang * 180) / Math.PI, 0, 0);
    if (st.night || key === 'volcano') unit(c, def.hw * k, -0.1 * k, 4.6 * k, 1.3 * k, () => c.drawPath(beam(), linePaint(0, 0, 1, 0, ['#FFF3B0', '#FFF3B000'], 0.22)));
    glow(c, def.hw * k, -0.14 * k, 0.5 * k, '#FFF3B0', 0.75);
    c.restore();

    // speed streaks when the car is really flying along
    if (!v.lowFx) {
      const vel = ch.getLinearVelocity();
      const sp = Math.hypot(vel.x, vel.y);
      if (sp > 13) {
        const a = Math.min(0.3, (sp - 13) * 0.035);
        for (let i = 0; i < 7; i++) {
          const ly = v.h * (0.15 + hash(i) * 0.6);
          const lx = ((((i * 211 - run.t * 900) % (v.w + 300)) + v.w + 300) % (v.w + 300)) - 150;
          unit(c, lx, ly, 70 + hash(i + 2) * 80, 1.4, () => c.drawCircle(0, 0, 1, linePaint(-1, 0, 1, 0, ['#FFFFFF00', '#FFFFFF', '#FFFFFF00'], a)));
        }
      }
      unit(c, v.w / 2, v.h / 2, v.w * 0.72, v.h * 0.92, () => c.drawRect(rect(-1, -1, 2, 2), cornerPaint()));
    }

    // the mood of the road event, fading in and out
    if (run.zone && !run.over) {
      const ease = Math.min(1, run.zoneT * 2);
      const full = Skia.XYWHRect(0, 0, v.w, v.h);
      if (run.zone.key === 'moon') {
        c.drawRect(full, fill('#5A2BD0', 0.2 * ease));
        for (let i = 0; i < 18; i++) c.drawCircle((hash(i) * v.w + Math.sin(run.t + i) * 10 + v.w) % v.w, v.h - ((hash(i + 5) * v.h + run.t * (18 + (i % 4) * 9)) % v.h), 1.5 + (i % 3), fill('#E9DDFF', 0.75 * ease));
      } else if (run.zone.key === 'wind') {
        const dir = run.gust >= 0 ? 1 : -1;
        const a = Math.min(1, Math.abs(run.gust)) * 0.55 * ease;
        for (let i = 0; i < 12; i++) {
          const wx = ((((hash(i) * (v.w + 200) + dir * run.t * (420 + (i % 4) * 90)) % (v.w + 200)) + v.w + 200) % (v.w + 200)) - 100;
          const wy = v.h * (0.12 + hash(i + 9) * 0.75);
          c.drawLine(wx, wy, wx + 70 + (i % 3) * 30, wy + 4, stroke('#FFFFFF', 2 + (i % 2), a));
        }
      } else if (run.zone.key === 'frenzy') {
        for (let i = 0; i < 14; i++) c.drawCircle(hash(i) * v.w, (hash(i + 3) * v.h + run.t * (40 + (i % 5) * 14)) % v.h, 3 + (i % 3), fill(['#FF4F7B', '#FFC83D', '#4FE3FF', '#5CF2A6'][i % 4], 0.6 * ease));
      } else if (run.zone.key === 'night') {
        blackout(c, v, X(cp.x), Y(cp.y), ang, 0.93 * ease);
      } else if (run.zone.key === 'chase' && run.boulder !== null) {
        // red edges that beat faster the closer it is
        const near = Math.max(0, Math.min(1, 1 - (cp.x - run.boulder - 2) / 10));
        const a = Math.max(0, near * (0.3 + 0.2 * Math.sin(run.t * (6 + near * 10))));
        glow(c, 0, v.h / 2, v.w * 0.14, '#FF1F3D', a * 1.6, v.h * 0.75);
        glow(c, v.w, v.h / 2, v.w * 0.14, '#FF1F3D', a * 1.6, v.h * 0.75);
      }
    }

    // falling snow, drifting leaves or rising embers
    if (st.fx === 'snow' && !v.lowFx) {
      for (let i = 0; i < 30; i++) {
        const fx = (((i * 53 + run.t * (20 + (i % 5) * 6) - v.camX * k * 0.4) % v.w) + v.w) % v.w;
        const fy = (((i * 91 + run.t * (50 + (i % 4) * 14)) % v.h) + v.h) % v.h;
        if (i % 6 === 0) glow(c, fx, fy, 6, '#FFFFFF', 0.95); // a few flakes close to the camera
        else c.drawCircle(fx, fy, 1.2 + (i % 3) * 0.6, fill('#FFFFFF', 0.85));
      }
    }
    if ((st.fx === 'ember' || st.fx === 'leaf') && !v.lowFx) {
      const up = st.fx === 'ember';
      for (let i = 0; i < 26; i++) {
        const fx = (((i * 67 + run.t * 14 * (i % 3 + 1) - v.camX * k * 0.5) % v.w) + v.w) % v.w;
        const base = (((i * 83 + run.t * (up ? -40 - (i % 4) * 12 : 34 + (i % 4) * 10)) % v.h) + v.h) % v.h;
        const px = fx + Math.sin(run.t * 2 + i) * 6;
        if (up) {
          // sparks: a hot dot in a soft glow
          if (i % 2) glow(c, px, base, 7, '#FF7A2E', 0.8);
          c.drawCircle(px, base, 0.9 + (i % 3) * 0.4, fill('#FFE3A0'));
        } else if (i % 2) {
          // leaves that turn as they fall
          c.save();
          c.translate(px, base);
          c.rotate((run.t * 90 + i * 50) % 360, 0, 0);
          c.scale(6, 6 * (0.3 + 0.7 * Math.abs(Math.sin(run.t * 3 + i))));
          c.drawPath(shape('leafy', () => [-1, 0, -0.3, -0.5, 0.5, -0.4, 1, 0, 0.5, 0.4, -0.3, 0.5]), fill(i % 4 === 1 ? '#8FCB5A' : '#D9B84A', 0.9));
          c.restore();
        }
      }
    }
  }, Skia.XYWHRect(0, 0, v.w, v.h));
}

