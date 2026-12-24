/**
 * Draws one frame of a run (sky, scenery, the ground with its gaps, obstacles, coins, the runner,
 * dust and sparkles) into a Skia picture. Plain TypeScript (no JSX), so tests/world.test.mjs can
 * draw every place with a strict fake Skia that fails on any bad value, like native Skia does.
 */
import { createPicture, PaintStyle, Skia, TileMode, type SkCanvas, type SkPaint, type SkPicture, type SkShader } from '@shopify/react-native-skia';
import { placeOf, swingY, timeOf, type Ev, type Run } from '../engine/run.ts';
import { HAIR, OUTFITS, SKINS, TRAILS, type Outfit } from '../theme.ts';

/** What the camera sees: screen size, pixels per metre, the world x at the left edge, the screen y of the ground. */
export type View2 = { w: number; h: number; k: number; camX: number; groundY: number; lowFx: boolean; shake: number; flagX?: number };
export type Look = { outfit: number; trail: number; skin: number };

// ---------- paints (made once, reused every frame) ----------
let fillP: SkPaint | null = null;
let strokeP: SkPaint | null = null;
let gradP: SkPaint | null = null;
const colors = new Map<string, Float32Array>();
const col = (hex: string) => {
  // a missing colour must never reach native Skia (it crashes the app there)
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) hex = '#FF00FF';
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
  gradP = Skia.Paint();
  gradP.setAntiAlias(true);
}
const a01 = (a: number) => (Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1);
const fill = (hex: string, a = 1) => {
  fillP!.setShader(null);
  fillP!.setColor(col(hex));
  fillP!.setAlphaf(a01(a));
  return fillP!;
};
const stroke = (hex: string, width: number, a = 1) => {
  strokeP!.setColor(col(hex));
  strokeP!.setStrokeWidth(Number.isFinite(width) ? Math.max(0.5, width) : 1);
  strokeP!.setAlphaf(a01(a));
  return strokeP!;
};
const gradCache = new Map<string, SkShader>();
function grad(key: string, x0: number, y0: number, x1: number, y1: number, cols: string[], a = 1) {
  let sh = gradCache.get(key);
  if (!sh) {
    if (gradCache.size > 300) gradCache.clear();
    sh = Skia.Shader.MakeLinearGradient({ x: x0, y: y0 }, { x: x1, y: y1 }, cols.map(col), null, TileMode.Clamp);
    gradCache.set(key, sh);
  }
  gradP!.setShader(sh);
  gradP!.setAlphaf(a01(a));
  return gradP!;
}
/** Mix two colours (t = 0 gives a, 1 gives b). Always a valid #RRGGBB. */
const mixCache = new Map<string, string>();
export function mix(a: string, b: string, t: number) {
  const key = a + b + t.toFixed(2);
  let out = mixCache.get(key);
  if (!out) {
    const pa = parseInt(a.slice(1, 7), 16), pb = parseInt(b.slice(1, 7), 16);
    const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
    out = '#' + [16, 8, 0].map((sh) => Math.max(0, Math.min(255, ch(sh))).toString(16).padStart(2, '0')).join('');
    if (!/^#[0-9a-f]{6}$/i.test(out)) out = a;
    if (mixCache.size > 4000) mixCache.clear();
    mixCache.set(key, out);
  }
  return out;
}
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, Math.max(0.01, w), Math.max(0.01, h));
const rrect = (x: number, y: number, w: number, h: number, r: number) => Skia.RRectXY(rect(x, y, w, h), r, r);

/* ====================================================================================== */
/*                                         places                                         */
/* ====================================================================================== */
type Place = { sky: [string, string]; far: string; mid: string; top: string; body: string; line: string; pit: string; bird: string; decor: string };
const PLACES: Place[] = [
  // rooftops
  { sky: ['#6FB7FF', '#CFE9FF'], far: '#8FA7C9', mid: '#5E6F8E', top: '#9AA3B5', body: '#5B6478', line: '#7E879B', pit: '#2A3150', bird: '#3B3F4A', decor: '#C9D2E3' },
  // park
  { sky: ['#5EC2FF', '#D9F4FF'], far: '#8FD18A', mid: '#4FA35A', top: '#6CC24A', body: '#9A6A3E', line: '#C99A62', pit: '#3E2A1A', bird: '#2F3A4A', decor: '#2E7D3A' },
  // stadium
  { sky: ['#4AA8FF', '#BFE4FF'], far: '#3D4F86', mid: '#E4E8F2', top: '#D8452F', body: '#B8382A', line: '#F5F0EA', pit: '#30211E', bird: '#2E2E38', decor: '#2C3A66' },
  // forest
  { sky: ['#7CC6E8', '#E2F3E1'], far: '#4E8C64', mid: '#2F6A45', top: '#7A5A36', body: '#5A3F24', line: '#8D6C44', pit: '#24170E', bird: '#232323', decor: '#3F7A3A' },
  // canyon
  { sky: ['#5DB0F0', '#FFE3B8'], far: '#D98B55', mid: '#B8643A', top: '#E8B070', body: '#C27A45', line: '#F2C890', pit: '#5A2A14', bird: '#3A2A20', decor: '#4E8A4E' },
  // snow
  { sky: ['#7FB8F0', '#E9F4FF'], far: '#C7D9EE', mid: '#3F6E6A', top: '#F4F8FF', body: '#B9CCE6', line: '#DCE8F7', pit: '#4A6A9A', bird: '#2C3440', decor: '#FFFFFF' },
  // beach
  { sky: ['#43B6F5', '#D6F3FF'], far: '#2E9BD6', mid: '#3D8A4A', top: '#C99860', body: '#8E6438', line: '#E0B57C', pit: '#1F78B8', bird: '#F2F2F2', decor: '#F2D9A0' },
  // neon city
  { sky: ['#3A2A8C', '#C05AB8'], far: '#4B3A9E', mid: '#2A1F5E', top: '#3C3A5A', body: '#242238', line: '#FF3DF0', pit: '#100C24', bird: '#1A1A2A', decor: '#4FF0FF' },
];
type Pal = Place & { night: boolean; dusk: boolean; sun: string };
const palCache = new Map<number, Pal>();
/** A place's colours at its time of day: day as drawn, dusk warmer, night darker with stars. */
export function palette(world: number): Pal {
  const hit = palCache.get(world);
  if (hit) return hit;
  const p = PLACES[placeOf(world)];
  const t = timeOf(world);
  const shade = (c: string, to: string, k: number) => mix(c, to, k);
  let out: Pal;
  if (t === 0) out = { ...p, night: false, dusk: false, sun: '#FFF1A8' };
  else if (t === 1)
    out = {
      ...p,
      sky: [shade(p.sky[0], '#3E2C7A', 0.55), shade(p.sky[1], '#FF9A5A', 0.6)],
      far: shade(p.far, '#7A3E6A', 0.35),
      mid: shade(p.mid, '#3A1E3E', 0.3),
      top: shade(p.top, '#FF8A5A', 0.12),
      body: shade(p.body, '#2A1430', 0.2),
      night: false,
      dusk: true,
      sun: '#FFB35C',
    };
  else
    out = {
      ...p,
      sky: [shade(p.sky[0], '#05081E', 0.82), shade(p.sky[1], '#1A2050', 0.72)],
      far: shade(p.far, '#0A0F2E', 0.62),
      mid: shade(p.mid, '#070A20', 0.55),
      top: shade(p.top, '#1A2050', 0.35),
      body: shade(p.body, '#0A0F2E', 0.45),
      line: shade(p.line, '#1A2050', 0.25),
      night: true,
      dusk: false,
      sun: '#EDEAFF',
    };
  palCache.set(world, out);
  return out;
}

/* ---------- a scrolling layer of scenery items, one every `gap` metres ---------- */
function layer(c: SkCanvas, v: View2, par: number, gap: number, seed: number, item: (sx: number, j: number) => void) {
  const off = v.camX * par * v.k;
  const step = gap * v.k;
  const j0 = Math.floor((off - step * 2) / step);
  const j1 = Math.ceil((off + v.w + step) / step);
  for (let j = j0; j <= j1; j++) item(j * step - off + hash(j + seed) * step * 0.4, j);
}

function farLayer(c: SkCanvas, v: View2, place: number, p: Pal) {
  const k = v.k, base = v.groundY - 0.9 * k;
  switch (place) {
    case 0: // rooftops: a city skyline
    case 7: // neon city
      layer(c, v, 0.12, 2.4, 3, (sx, j) => {
        const hh = (2.5 + hash(j) * 5) * k * 0.75, ww = (1.4 + hash(j + 9) * 1.4) * k * 0.75;
        c.drawRect(rect(sx, base - hh, ww, hh + 2), fill(p.far));
        if (p.night || place === 7) {
          for (let r = 0; r < hh / (0.5 * k) - 1; r++)
            for (let q = 0; q < 3; q++) if (hash(j * 31 + r * 7 + q) > 0.55) c.drawRect(rect(sx + ww * (0.15 + q * 0.28), base - hh + (r + 0.6) * 0.5 * k, ww * 0.14, 0.18 * k), fill(place === 7 ? (hash(j + r) > 0.5 ? '#4FF0FF' : '#FF7AF0') : '#FFE08A', 0.65));
        }
      });
      break;
    case 2: // stadium: the stands full of fans, and the roof
      {
        const top = v.groundY - 3.6 * k;
        c.drawRect(rect(0, top, v.w, 2.9 * k), fill(p.far));
        if (!v.lowFx)
          layer(c, v, 0.2, 0.32, 1, (sx, j) => {
            for (let r = 0; r < 6; r++) {
              const hx = hash(j * 13 + r);
              c.drawCircle(sx, top + (0.35 + r * 0.42) * k, 0.09 * k, fill(hx > 0.7 ? '#FFD23F' : hx > 0.45 ? '#FF5A3C' : hx > 0.25 ? '#FFFFFF' : '#4FA8FF', 0.7));
            }
          });
        c.drawRect(rect(0, top - 0.5 * k, v.w, 0.5 * k), fill(mix(p.far, '#000000', 0.3)));
        c.drawRect(rect(0, top + 2.9 * k, v.w, 0.25 * k), fill(mix(p.far, '#FFFFFF', 0.25)));
      }
      break;
    case 4: // canyon: flat-topped mesas
      layer(c, v, 0.1, 6, 5, (sx, j) => {
        const hh = (2 + hash(j) * 3.5) * k * 0.8, ww = (3 + hash(j + 2) * 3) * k * 0.8;
        const pb = Skia.PathBuilder.Make();
        pb.moveTo(sx - ww * 0.15, base + 2).lineTo(sx + ww * 0.1, base - hh).lineTo(sx + ww * 0.9, base - hh).lineTo(sx + ww * 1.15, base + 2).close();
        c.drawPath(pb.build(), fill(p.far));
        c.drawRect(rect(sx + ww * 0.1, base - hh, ww * 0.8, 0.18 * k), fill(mix(p.far, '#FFFFFF', 0.2)));
      });
      break;
    case 6: // beach: the sea to the horizon, and little sails
      {
        const sea = v.groundY - 2.3 * k;
        c.drawRect(rect(0, sea, v.w, 2.4 * k), grad(`sea${world0(p)}${Math.round(v.h)}`, 0, sea, 0, sea + 2.4 * k, [p.far, mix(p.far, '#0A3A6A', 0.4)]));
        for (let i = 0; i < 6; i++) c.drawRect(rect(((i * 173 - v.camX * k * 0.05) % (v.w + 60) + v.w + 60) % (v.w + 60) - 30, sea + (0.3 + (i % 3) * 0.5) * k, 0.9 * k, 2), fill('#FFFFFF', 0.35));
        layer(c, v, 0.06, 14, 8, (sx) => {
          const pb = Skia.PathBuilder.Make();
          pb.moveTo(sx, sea - 0.05 * k).lineTo(sx + 0.35 * k, sea - 0.75 * k).lineTo(sx + 0.42 * k, sea - 0.05 * k).close();
          c.drawPath(pb.build(), fill(p.night ? '#8A90B0' : '#FFFFFF', 0.85));
          c.drawRect(rect(sx - 0.1 * k, sea - 0.05 * k, 0.65 * k, 0.1 * k), fill('#7A4A2A'));
        });
      }
      break;
    default: {
      // park, forest, snow: rolling hills, then mountains for the snow
      if (place === 5)
        layer(c, v, 0.06, 7, 4, (sx, j) => {
          const hh = (3 + hash(j) * 3) * k, ww = (4 + hash(j + 1) * 3) * k;
          const pb = Skia.PathBuilder.Make();
          pb.moveTo(sx - ww / 2, base + 2).lineTo(sx, base - hh).lineTo(sx + ww / 2, base + 2).close();
          c.drawPath(pb.build(), fill(mix(p.far, '#5A7AA8', 0.3)));
          const cap = Skia.PathBuilder.Make();
          cap.moveTo(sx - ww * 0.14, base - hh * 0.72).lineTo(sx, base - hh).lineTo(sx + ww * 0.14, base - hh * 0.72).close();
          c.drawPath(cap.build(), fill('#FFFFFF', p.night ? 0.5 : 0.95));
        });
      const pb = Skia.PathBuilder.Make();
      pb.moveTo(0, v.groundY);
      for (let sx = 0; sx <= v.w + 20; sx += 20) {
        const wx = sx / k + v.camX * 0.15;
        pb.lineTo(sx, base - (1.2 + Math.sin(wx * 0.35) * 0.8 + Math.sin(wx * 0.9 + 2) * 0.3) * k);
      }
      pb.lineTo(v.w + 20, v.groundY).close();
      c.drawPath(pb.build(), fill(p.far));
      if (place === 3)
        layer(c, v, 0.15, 0.9, 2, (sx, j) => {
          const hh = (1.6 + hash(j) * 1.6) * k;
          const tri = Skia.PathBuilder.Make();
          tri.moveTo(sx - 0.45 * k, base + 0.2 * k).lineTo(sx, base - hh).lineTo(sx + 0.45 * k, base + 0.2 * k).close();
          c.drawPath(tri.build(), fill(mix(p.far, '#000000', 0.18)));
        });
    }
  }
}
// a key for cached gradients that depend on the palette
const world0 = (p: Pal) => p.sky[0] + p.far;

function midLayer(c: SkCanvas, v: View2, place: number, p: Pal, t: number) {
  const k = v.k, g = v.groundY;
  switch (place) {
    case 0: // rooftops: water tanks, chimneys and aerials on lower roofs
      layer(c, v, 0.4, 4.5, 11, (sx, j) => {
        const kind = Math.floor(hash(j) * 3);
        c.drawRect(rect(sx - 1.2 * k, g - 0.9 * k, 3.6 * k, 0.9 * k), fill(p.mid));
        if (kind === 0) {
          c.drawRect(rect(sx, g - 2.2 * k, 0.9 * k, 1.0 * k), fill(mix(p.mid, '#8A5A3A', 0.4)));
          c.drawLine(sx + 0.15 * k, g - 1.2 * k, sx + 0.1 * k, g - 0.9 * k, stroke(p.mid, 0.08 * k));
          c.drawLine(sx + 0.75 * k, g - 1.2 * k, sx + 0.8 * k, g - 0.9 * k, stroke(p.mid, 0.08 * k));
          const roof = Skia.PathBuilder.Make();
          roof.moveTo(sx - 0.05 * k, g - 2.2 * k).lineTo(sx + 0.45 * k, g - 2.55 * k).lineTo(sx + 0.95 * k, g - 2.2 * k).close();
          c.drawPath(roof.build(), fill(mix(p.mid, '#000000', 0.2)));
        } else if (kind === 1) {
          c.drawRect(rect(sx + 0.2 * k, g - 1.6 * k, 0.35 * k, 0.7 * k), fill(mix(p.mid, '#A04A3A', 0.35)));
          if (!v.lowFx) for (let q = 0; q < 3; q++) c.drawCircle(sx + (0.4 + q * 0.25) * k, g - (1.8 + q * 0.3 + ((t * 0.4 + q * 0.3) % 1) * 0.4) * k, (0.12 + q * 0.05) * k, fill('#FFFFFF', 0.25 - q * 0.06));
        } else {
          c.drawLine(sx + 0.4 * k, g - 0.9 * k, sx + 0.4 * k, g - 2.6 * k, stroke(mix(p.mid, '#000000', 0.25), 0.05 * k));
          c.drawLine(sx + 0.15 * k, g - 2.3 * k, sx + 0.65 * k, g - 2.3 * k, stroke(mix(p.mid, '#000000', 0.25), 0.04 * k));
          c.drawCircle(sx + 0.4 * k, g - 2.65 * k, 0.06 * k, fill('#FF4F4F', 0.6 + 0.4 * Math.sin(t * 4)));
        }
      });
      break;
    case 1: // park: round trees and lamp posts
    case 3: // forest: tall trunks
      layer(c, v, 0.45, place === 3 ? 2.6 : 3.6, 12, (sx, j) => {
        if (place === 1 && hash(j + 5) < 0.3) {
          c.drawLine(sx, g, sx, g - 2.4 * k, stroke('#3A4050', 0.08 * k));
          c.drawCircle(sx, g - 2.45 * k, 0.16 * k, fill(p.night ? '#FFE08A' : '#F2F2E0'));
          if (p.night) c.drawCircle(sx, g - 2.45 * k, 0.6 * k, fill('#FFE08A', 0.18));
          return;
        }
        const hh = (place === 3 ? 3.4 : 1.6) + hash(j) * 1.2;
        c.drawLine(sx, g, sx, g - hh * k, stroke(mix(p.body, '#000000', 0.25), (place === 3 ? 0.35 : 0.22) * k));
        const r = (place === 3 ? 1.1 : 0.9) + hash(j + 3) * 0.5;
        c.drawCircle(sx, g - (hh + r * 0.4) * k, r * k, fill(p.mid));
        c.drawCircle(sx - r * 0.55 * k, g - (hh - r * 0.1) * k, r * 0.7 * k, fill(p.mid));
        c.drawCircle(sx + r * 0.55 * k, g - (hh - r * 0.05) * k, r * 0.72 * k, fill(mix(p.mid, '#000000', 0.12)));
        c.drawCircle(sx - r * 0.25 * k, g - (hh + r * 0.75) * k, r * 0.45 * k, fill(mix(p.mid, '#FFFFFF', 0.15)));
      });
      break;
    case 2: // stadium: floodlights and plain advertising boards
      layer(c, v, 0.5, 9, 13, (sx, j) => {
        c.drawLine(sx, g - 0.6 * k, sx, g - 4.4 * k, stroke('#5A6070', 0.12 * k));
        c.drawRRect(rrect(sx - 0.55 * k, g - 4.9 * k, 1.1 * k, 0.55 * k, 0.08 * k), fill('#3A4050'));
        for (let q = 0; q < 3; q++) c.drawCircle(sx + (q - 1) * 0.33 * k, g - 4.62 * k, 0.12 * k, fill('#FFFDE0', p.night ? 1 : 0.8));
        if (p.night) c.drawCircle(sx, g - 4.6 * k, 1.1 * k, fill('#FFFDE0', 0.12));
        const board = ['#FFD23F', '#4FA8FF', '#5CF2A6', '#FF8A5C'][j & 3];
        c.drawRect(rect(sx + 1.5 * k, g - 0.75 * k, 3.5 * k, 0.75 * k), fill(mix(board, '#000000', p.night ? 0.4 : 0)));
        c.drawRect(rect(sx + 1.7 * k, g - 0.55 * k, 1.4 * k, 0.12 * k), fill('#FFFFFF', 0.7));
        c.drawRect(rect(sx + 1.7 * k, g - 0.35 * k, 2.4 * k, 0.1 * k), fill('#FFFFFF', 0.45));
      });
      break;
    case 4: // canyon: cacti and boulders
      layer(c, v, 0.5, 3.8, 14, (sx, j) => {
        if (hash(j) < 0.45) {
          c.drawCircle(sx, g - 0.25 * k, 0.45 * k, fill(mix(p.mid, '#000000', 0.1)));
          c.drawCircle(sx + 0.4 * k, g - 0.15 * k, 0.3 * k, fill(p.mid));
          return;
        }
        const cc = mix(p.decor, '#000000', p.night ? 0.5 : 0);
        c.drawLine(sx, g, sx, g - 1.8 * k, stroke(cc, 0.3 * k));
        c.drawLine(sx - 0.4 * k, g - 0.9 * k, sx - 0.4 * k, g - 1.4 * k, stroke(cc, 0.2 * k));
        c.drawLine(sx - 0.4 * k, g - 0.9 * k, sx, g - 0.9 * k, stroke(cc, 0.2 * k));
        c.drawLine(sx + 0.38 * k, g - 1.1 * k, sx + 0.38 * k, g - 1.55 * k, stroke(cc, 0.18 * k));
        c.drawLine(sx + 0.38 * k, g - 1.1 * k, sx, g - 1.1 * k, stroke(cc, 0.18 * k));
      });
      break;
    case 5: // snow: snowy pines
      layer(c, v, 0.45, 2.4, 15, (sx, j) => {
        const hh = (2.0 + hash(j) * 1.6) * k;
        for (let q = 0; q < 3; q++) {
          const tri = Skia.PathBuilder.Make();
          const ty = g - hh * (0.35 + q * 0.3), w2 = (0.85 - q * 0.22) * k;
          tri.moveTo(sx - w2, ty + 0.5 * k).lineTo(sx, ty - 0.55 * k).lineTo(sx + w2, ty + 0.5 * k).close();
          c.drawPath(tri.build(), fill(p.mid));
          const cap = Skia.PathBuilder.Make();
          cap.moveTo(sx - w2 * 0.45, ty - 0.05 * k).lineTo(sx, ty - 0.55 * k).lineTo(sx + w2 * 0.45, ty - 0.05 * k).close();
          c.drawPath(cap.build(), fill('#FFFFFF', p.night ? 0.6 : 0.95));
        }
        c.drawRect(rect(sx - 0.1 * k, g - hh * 0.3, 0.2 * k, hh * 0.3), fill('#5A3F2A'));
      });
      break;
    case 6: // beach: palm trees
      layer(c, v, 0.45, 5, 16, (sx, j) => {
        const hh = (2.6 + hash(j) * 1.2) * k, lean = (hash(j + 1) - 0.4) * 0.8 * k;
        const pb = Skia.PathBuilder.Make();
        pb.moveTo(sx, g);
        for (let q = 1; q <= 6; q++) pb.lineTo(sx + lean * (q / 6) ** 2, g - (hh * q) / 6);
        c.drawPath(pb.build(), stroke('#8A6A44', 0.2 * k));
        const tx = sx + lean, ty = g - hh;
        for (let q = 0; q < 6; q++) {
          const a = -Math.PI / 2 + (q - 2.5) * 0.55 + Math.sin(t * 1.5 + j) * 0.05;
          const leaf = Skia.PathBuilder.Make();
          leaf.moveTo(tx, ty);
          leaf.lineTo(tx + Math.cos(a - 0.3) * 0.8 * k, ty + Math.sin(a - 0.3) * 0.8 * k + 0.3 * k);
          leaf.lineTo(tx + Math.cos(a) * 1.3 * k, ty + Math.sin(a) * 1.3 * k + 0.55 * k);
          leaf.close();
          c.drawPath(leaf.build(), fill(q % 2 ? p.mid : mix(p.mid, '#000000', 0.15)));
        }
        c.drawCircle(tx, ty + 0.1 * k, 0.14 * k, fill('#6A4A2A'));
      });
      break;
    case 7: // neon city: buildings with glowing stripes
      layer(c, v, 0.42, 3.2, 17, (sx, j) => {
        const hh = (2.5 + hash(j) * 2.5) * k, ww = (1.8 + hash(j + 4) * 1.2) * k;
        c.drawRect(rect(sx, g - hh, ww, hh), fill(p.mid));
        const glow = ['#FF3DF0', '#4FF0FF', '#B8F23F', '#FFD23F'][j & 3];
        const pulse = 0.65 + 0.35 * Math.sin(t * 3 + j);
        c.drawRect(rect(sx, g - hh, ww, 0.08 * k), fill(glow, pulse));
        c.drawRRect(rrect(sx + ww * 0.2, g - hh * 0.7, ww * 0.6, 0.4 * k, 0.1 * k), stroke(glow, 0.06 * k, pulse));
        if (!v.lowFx) c.drawRRect(rrect(sx + ww * 0.2, g - hh * 0.7, ww * 0.6, 0.4 * k, 0.1 * k), stroke(glow, 0.22 * k, pulse * 0.18));
      });
      break;
  }
}

/* ====================================================================================== */
/*                                        the runner                                      */
/* ====================================================================================== */
type Pt = { x: number; y: number };
type Pose = { hip: Pt; sh: Pt; head: Pt; legs: [Pt, Pt, Pt][]; arms: [Pt, Pt, Pt][]; spin: number; lean: number };
const at = (p: Pt, ang: number, len: number): Pt => ({ x: p.x + Math.sin(ang) * len, y: p.y - Math.cos(ang) * len });

/** Where every joint is (metres, feet at y = 0, y up) for what the runner is doing now. */
export function poseOf(r: Pick<Run, 'mode' | 'vy' | 'x' | 'stumble' | 'flipT' | 'done' | 'over' | 't' | 'landT' | 'y'>): Pose {
  const phase = (r.x / 1.9) * Math.PI * 2;
  let lean = 0.2;
  let hipY = 0.93;
  let legA: [number, number][] = [];
  let armA: [number, number][] = [];
  if (r.over) {
    lean = 1.25;
    hipY = 0.3;
    legA = [[1.6, 0.4], [1.3, 1.2]];
    armA = [[2.2, 0.3], [1.6, 0.6]];
  } else if (r.mode === 'slide') {
    lean = -1.15;
    hipY = 0.3;
    legA = [[1.45, 0.05], [1.0, 1.7]];
    armA = [[-1.7, 0.2], [0.9, 0.6]];
  } else if (r.mode === 'air') {
    const up = Math.max(-1, Math.min(1, r.vy / 9));
    lean = 0.12;
    legA = [[0.95 + up * 0.25, 1.5], [-0.35, 0.7 + up * 0.2]];
    armA = [[2.3 + up * 0.3, 0.6], [-0.9, 0.9]];
    hipY = 0.93;
  } else {
    for (let i = 0; i < 2; i++) {
      const s = Math.sin(phase + i * Math.PI);
      legA.push([0.62 * s, 0.25 + 0.95 * Math.max(0, -Math.cos(phase + i * Math.PI))]);
      armA.push([-0.8 * s, 1.45]);
    }
    hipY = 0.93 + 0.04 * Math.abs(Math.cos(phase));
    if (r.stumble > 0) {
      lean = 0.75;
      armA = [[1.6 + Math.sin(r.t * 22) * 0.5, 0.3], [1.9 + Math.cos(r.t * 20) * 0.5, 0.2]];
    }
    if (r.done) armA = [[2.85, 0.15], [2.6, 0.15]];
    // a quick squash just after landing
    if (r.landT < 0.12) hipY -= 0.12 * (1 - r.landT / 0.12);
  }
  const hip = { x: 0, y: hipY };
  const sh = at(hip, Math.PI + lean, 0.55); // the torso goes up from the hip
  const head = at(sh, Math.PI + lean * 0.8, 0.22);
  const legs = legA.map(([a, b]) => {
    const knee = at(hip, a, 0.46);
    return [hip, knee, at(knee, a - b, 0.46)] as [Pt, Pt, Pt];
  });
  const arms = armA.map(([a, b]) => {
    const el = at(sh, a, 0.3);
    return [sh, el, at(el, a + b, 0.28)] as [Pt, Pt, Pt];
  });
  // lift or drop the whole body so the lowest foot touches y = 0 (keeps the drawing true to the hit box)
  let low = 9;
  for (const l of legs) low = Math.min(low, l[2].y - 0.05);
  if (r.mode === 'slide' || r.over) low = Math.min(low, hip.y - 0.16);
  const dy = r.mode === 'run' && !r.over ? Math.min(0, -low) : -low;
  const lift = (p: Pt) => ({ x: p.x, y: p.y + dy });
  const spin = r.flipT > 0 ? (1 - r.flipT / 0.42) * Math.PI * 2 : 0;
  return { hip: lift(hip), sh: lift(sh), head: lift(head), legs: legs.map((l) => l.map(lift) as [Pt, Pt, Pt]), arms: arms.map((l) => l.map(lift) as [Pt, Pt, Pt]), spin, lean };
}

/** Draw the runner with his feet at screen point (sx, sy), `k` pixels per metre. */
export function drawRunner(c: SkCanvas, pose: Pose, sx: number, sy: number, k: number, o: Outfit, skinHex: string, alpha = 1, t = 0) {
  const P = (p: Pt) => ({ x: sx + p.x * k, y: sy - p.y * k });
  if (pose.spin) {
    const cpt = P({ x: 0, y: 0.8 });
    c.save();
    c.translate(cpt.x, cpt.y);
    c.rotate((pose.spin * 180) / Math.PI, 0, 0);
    c.translate(-cpt.x, -cpt.y);
  }
  const limb = (a: Pt, b: Pt, hex: string, w: number) => {
    const p = P(a), q = P(b);
    c.drawLine(p.x, p.y, q.x, q.y, stroke(hex, w * k, alpha));
  };
  const dark = (hex: string) => mix(hex, '#000000', 0.3);
  const leg = (l: [Pt, Pt, Pt], far: boolean) => {
    const sk = far ? dark(skinHex) : skinHex, sh = far ? dark(o.shorts) : o.shorts, shoe = far ? dark(o.shoes) : o.shoes;
    limb(l[1], l[2], sk, 0.13);
    limb(l[0], l[1], sk, 0.16);
    // shorts over the top of the thigh
    limb(l[0], { x: l[0].x + (l[1].x - l[0].x) * 0.55, y: l[0].y + (l[1].y - l[0].y) * 0.55 }, sh, 0.2);
    // the shoe points forward from the ankle, square to the shin
    const ang = Math.atan2(l[2].x - l[1].x, l[1].y - l[2].y);
    const toe = { x: l[2].x + Math.cos(ang) * 0.17, y: l[2].y + Math.sin(ang) * 0.17 };
    limb(l[2], toe, shoe, 0.11);
    const p = P(l[2]), q = P(toe);
    c.drawLine(p.x, p.y + 0.04 * k, q.x, q.y + 0.04 * k, stroke(mix(shoe, '#000000', 0.45), 0.04 * k, alpha));
  };
  const arm = (l: [Pt, Pt, Pt], far: boolean) => {
    limb(l[1], l[2], far ? dark(skinHex) : skinHex, 0.1);
    limb(l[0], l[1], far ? dark(o.shirt) : o.shirt, 0.12);
  };
  leg(pose.legs[1], true);
  arm(pose.arms[1], true);
  // torso: the shirt with a side stripe
  limb(pose.hip, pose.sh, o.shirt, 0.3);
  const mid = { x: (pose.hip.x + pose.sh.x) / 2, y: (pose.hip.y + pose.sh.y) / 2 };
  limb({ x: mid.x + (pose.hip.x - mid.x) * 0.6, y: mid.y + (pose.hip.y - mid.y) * 0.6 }, { x: mid.x + (pose.sh.x - mid.x) * 0.7, y: mid.y + (pose.sh.y - mid.y) * 0.7 }, o.stripe, 0.07);
  // a number bib
  const bib = P(mid);
  c.drawCircle(bib.x + 0.03 * k, bib.y, 0.07 * k, fill('#FFFFFF', 0.9 * alpha));
  leg(pose.legs[0], false);
  // head: hair behind, face, eye and a headband with tails that flap
  const hd = P(pose.head);
  const back = { x: hd.x - Math.cos(pose.lean) * 0.03 * k, y: hd.y - 0.02 * k };
  c.drawCircle(back.x, back.y, 0.155 * k, fill(HAIR, alpha));
  c.drawCircle(hd.x + 0.02 * k, hd.y + 0.01 * k, 0.135 * k, fill(skinHex, alpha));
  c.drawCircle(hd.x + 0.09 * k, hd.y - 0.005 * k, 0.022 * k, fill('#1A1420', alpha));
  c.drawLine(hd.x - 0.12 * k, hd.y - 0.07 * k, hd.x + 0.14 * k, hd.y - 0.06 * k, stroke(o.band, 0.06 * k, alpha));
  const flap = Math.sin(t * 18) * 0.06;
  c.drawLine(hd.x - 0.12 * k, hd.y - 0.07 * k, hd.x - 0.32 * k, hd.y + (-0.02 + flap) * k, stroke(o.band, 0.045 * k, alpha));
  c.drawLine(hd.x - 0.12 * k, hd.y - 0.07 * k, hd.x - 0.29 * k, hd.y + (0.06 - flap) * k, stroke(o.band, 0.04 * k, alpha));
  arm(pose.arms[0], false);
  if (pose.spin) c.restore();
}

/* ====================================================================================== */
/*                                  dust, sparkles and trails                             */
/* ====================================================================================== */
type Bit = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; hex: string; kind: 'dot' | 'star' | 'ring' | 'leaf' };
const bits = new WeakMap<Run, { list: Bit[]; t: number; n: number }>();
const fxOf = (r: Run) => {
  let f = bits.get(r);
  if (!f) {
    f = { list: [], t: r.t, n: 0 };
    bits.set(r, f);
  }
  return f;
};

/** Turn what just happened into dust, sparkles and rings. Call after every step. */
export function emit(r: Run, events: Ev[], look: Look, lowFx: boolean) {
  const f = fxOf(r);
  const L = f.list;
  const add = (b: Omit<Bit, 'life'>) => L.push({ ...b, life: 0 });
  const trail = TRAILS[look.trail] ?? TRAILS[0];
  for (const e of events) {
    if (e.type === 'land') for (let i = 0; i < (lowFx ? 4 : 10); i++) add({ x: r.x + (Math.random() - 0.5) * 0.6, y: 0.05, vx: (Math.random() - 0.5) * 3, vy: 0.5 + Math.random() * 1.5, max: 0.5, r: 0.08 + Math.random() * 0.08, hex: '#FFFFFF', kind: 'dot' });
    else if (e.type === 'coin') for (let i = 0; i < (lowFx ? 2 : 6); i++) add({ x: r.x + 0.3, y: r.y + 0.9, vx: (Math.random() - 0.3) * 4, vy: (Math.random() - 0.3) * 4, max: 0.4, r: 0.06, hex: '#FFE45C', kind: 'star' });
    else if (e.type === 'hit') for (let i = 0; i < 9; i++) add({ x: r.x + 0.3, y: r.y + 1.1, vx: (Math.random() - 0.2) * 5, vy: (Math.random() - 0.3) * 5, max: 0.5, r: 0.09, hex: i % 2 ? '#FFFFFF' : '#FFD23F', kind: 'star' });
    else if (e.type === 'double' || e.type === 'spring') add({ x: r.x, y: r.y + 0.1, vx: 0, vy: 0, max: 0.35, r: 0.25, hex: e.type === 'spring' ? '#B8F23F' : '#FFFFFF', kind: 'ring' });
    else if (e.type === 'heart') for (let i = 0; i < 8; i++) add({ x: r.x, y: r.y + 1, vx: Math.cos(i) * 3, vy: Math.sin(i) * 3, max: 0.5, r: 0.08, hex: '#FF4F7B', kind: 'star' });
    else if (e.type === 'clear' && e.close && !lowFx) for (let i = 0; i < 5; i++) add({ x: r.x - 0.2, y: r.y + 0.4, vx: -2 - Math.random() * 2, vy: Math.random() * 2, max: 0.35, r: 0.05, hex: '#B8F23F', kind: 'star' });
  }
  // a little trail while running (and in the air for the fancy trails)
  f.n++;
  if (!r.over && (!r.done || r.v > r.vBase * 0.5)) {
    const every = lowFx ? 6 : trail.kind === 'dust' ? 4 : 2;
    if (f.n % every === 0 && (r.mode !== 'air' || trail.kind !== 'dust')) {
      const hex = trail.colors[Math.floor(Math.random() * trail.colors.length)];
      const onGround = r.mode !== 'air';
      add({
        x: r.x - 0.25,
        y: onGround && trail.kind === 'dust' ? 0.05 : r.y + 0.3 + Math.random() * 0.7,
        vx: -1 - Math.random(),
        vy: trail.kind === 'flame' ? 1.2 : trail.kind === 'leaf' ? -0.4 : 0.4 + Math.random() * 0.5,
        max: trail.kind === 'rainbow' ? 0.5 : 0.45,
        r: trail.kind === 'dust' ? 0.09 : 0.07,
        hex,
        kind: trail.kind === 'star' || trail.kind === 'spark' ? 'star' : trail.kind === 'leaf' ? 'leaf' : 'dot',
      });
    }
  }
}

function drawBits(c: SkCanvas, r: Run, X: (x: number) => number, Y: (y: number) => number, k: number) {
  const f = fxOf(r);
  const dt = Math.max(0, Math.min(0.1, r.t - f.t));
  f.t = r.t;
  const L = f.list;
  for (const b of L) {
    b.life += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= (b.kind === 'dot' ? 2 : 5) * dt;
  }
  for (let i = L.length - 1; i >= 0; i--) if (L[i].life >= L[i].max) L.splice(i, 1);
  if (L.length > 140) L.splice(0, L.length - 140);
  for (const b of L) {
    const a = 1 - b.life / b.max;
    const sx = X(b.x), sy = Y(b.y);
    if (b.kind === 'ring') c.drawCircle(sx, sy, (b.r + b.life * 3) * k, stroke(b.hex, 0.06 * k, a * 0.9));
    else if (b.kind === 'star') {
      const s = b.r * k * (0.6 + a);
      c.drawLine(sx - s, sy, sx + s, sy, stroke(b.hex, s * 0.45, a));
      c.drawLine(sx, sy - s, sx, sy + s, stroke(b.hex, s * 0.45, a));
    } else if (b.kind === 'leaf') c.drawOval(rect(sx - b.r * k, sy - b.r * k * 0.5, b.r * k * 2, b.r * k), fill(b.hex, a));
    else c.drawCircle(sx, sy, b.r * k * (1 + b.life * 2), fill(b.hex, a * 0.55));
  }
}

/* ====================================================================================== */
/*                                         the frame                                      */
/* ====================================================================================== */
export function drawWorld(r: Run, v: View2, look: Look): SkPicture {
  setup();
  return createPicture((c) => paint(c, r, v, look), rect(0, 0, v.w, v.h));
}

function paint(c: SkCanvas, r: Run, v: View2, look: Look) {
  const lv = r.lv;
  const p = palette(lv.world);
  const place = placeOf(lv.world);
  const k = v.k;
  const sh = v.shake > 0 ? Math.sin(r.t * 90) * v.shake * 6 : 0;
  const X = (x: number) => (x - v.camX) * k + sh;
  const Y = (y: number) => v.groundY - y * k;
  const x0 = v.camX - 2, x1 = v.camX + v.w / k + 2;

  // ---- sky, sun or moon, stars ----
  c.drawRect(rect(0, 0, v.w, v.h), grad(`sky${world0(p)}${Math.round(v.h)}`, 0, 0, 0, v.groundY, p.sky));
  if (p.night) {
    for (let i = 0; i < 46; i++) {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(r.t * (0.8 + (i % 5) * 0.3) + i));
      c.drawCircle((i * 97.3) % v.w, (i * 61.7 + (i % 7) * 13) % (v.groundY * 0.55), 0.6 + (i % 3) * 0.5, fill('#FFFFFF', tw * 0.8));
    }
    c.drawCircle(v.w * 0.82, v.h * 0.16, 0.55 * k, fill(p.sun, 0.95));
    c.drawCircle(v.w * 0.82 - 0.16 * k, v.h * 0.16 - 0.1 * k, 0.13 * k, fill('#CFC9EE', 0.8));
  } else {
    for (let i = 4; i >= 1; i--) c.drawCircle(v.w * 0.8, v.h * (p.dusk ? 0.3 : 0.14), (0.6 + i * 0.3) * k, fill(p.sun, 0.06 * (5 - i)));
    c.drawCircle(v.w * 0.8, v.h * (p.dusk ? 0.3 : 0.14), 0.6 * k, fill(p.sun, 0.95));
    if (!v.lowFx && place !== 7)
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 210 - v.camX * k * 0.05) % (v.w + 220) + v.w + 220) % (v.w + 220) - 110;
        const cy = v.h * (0.08 + (i % 3) * 0.07);
        const cc = p.dusk ? '#FFD2B8' : '#FFFFFF';
        c.drawCircle(cx, cy, 0.45 * k, fill(cc, 0.8));
        c.drawCircle(cx + 0.5 * k, cy + 0.08 * k, 0.35 * k, fill(cc, 0.8));
        c.drawCircle(cx - 0.48 * k, cy + 0.12 * k, 0.3 * k, fill(cc, 0.8));
      }
  }
  // speed lines high in the sky when the track is fast
  if (!v.lowFx && r.v > 9.4 && !r.done)
    for (let i = 0; i < 6; i++) {
      const ly = v.h * (0.12 + i * 0.07);
      const lx = ((i * 337 - r.t * 900) % (v.w + 300) + v.w + 300) % (v.w + 300) - 150;
      c.drawLine(lx, ly, lx + 1.6 * k, ly, stroke('#FFFFFF', 2, 0.22));
    }

  // ---- scenery far and near ----
  farLayer(c, v, place, p);
  if (!v.lowFx || place === 2) midLayer(c, v, place, p, r.t);

  // ---- the ground, broken by the gaps ----
  const gaps = lv.obs.filter((o, i) => o.k === 'gap' && o.x + o.w > x0 && o.x < x1 && i >= r.firstOb - 4);
  const edges: [number, number][] = [];
  let from = x0;
  for (const g of gaps) {
    if (g.x > from) edges.push([from, g.x]);
    from = Math.max(from, g.x + g.w);
  }
  if (from < x1) edges.push([from, x1]);
  // the pits first (behind the ground's edges)
  for (const g of gaps) {
    const gx = X(g.x), gw = g.w * k;
    c.drawRect(rect(gx, Y(0), gw, v.h - Y(0)), grad(`pit${world0(p)}${Math.round(v.h)}`, 0, Y(0), 0, v.h, [mix(p.pit, '#000000', 0.2), mix(p.pit, '#000000', 0.6)]));
    if (place === 6) for (let q = 0; q < 3; q++) c.drawLine(gx + 4, Y(-0.7 - q * 0.5) + Math.sin(r.t * 3 + q) * 3, gx + gw - 4, Y(-0.7 - q * 0.5) + Math.sin(r.t * 3 + q + 1) * 3, stroke('#BFE8FF', 2, 0.5));
    if (place === 0 || place === 7) for (let q = 0; q < Math.floor(g.w * 2); q++) c.drawRect(rect(gx + (q + 0.3) * 0.5 * k, Y(-1.6 - hash(q + g.x) * 1.5), 0.12 * k, 0.12 * k), fill(place === 7 ? '#FF7AF0' : '#FFE08A', 0.5));
  }
  const top = 0.22;
  for (const [a, b] of edges) {
    const ex = X(a), ew = (b - a) * k;
    c.drawRect(rect(ex, Y(0), ew, v.h - Y(0)), grad(`body${world0(p)}${Math.round(v.h)}`, 0, Y(0), 0, v.h, [p.body, mix(p.body, '#000000', 0.35)]));
    c.drawRect(rect(ex, Y(0), ew, top * k), grad(`top${world0(p)}${Math.round(v.h)}`, 0, Y(0), 0, Y(-top), [mix(p.top, '#FFFFFF', 0.2), p.top]));
    c.drawLine(ex, Y(0) + 1, ex + ew, Y(0) + 1, stroke(mix(p.top, '#FFFFFF', 0.45), 2, 0.9));
    // edges of a gap: a darker lip
    if (a > x0 + 0.01) c.drawRect(rect(ex, Y(0), 0.12 * k, v.h - Y(0)), fill('#000000', 0.25));
    if (b < x1 - 0.01) c.drawRect(rect(ex + ew - 0.12 * k, Y(0), 0.12 * k, v.h - Y(0)), fill('#000000', 0.25));
    // place details fixed to the world, so they scroll with the ground
    const i0 = Math.ceil(a), i1 = Math.floor(b);
    if (place === 2) {
      for (let q = 1; q <= 3; q++) c.drawLine(ex, Y(-top - q * 0.45), ex + ew, Y(-top - q * 0.45), stroke(p.line, 2, 0.75));
    } else if (place === 6 || place === 0) {
      for (let q = i0; q <= i1; q++) c.drawLine(X(q), Y(-top), X(q), v.h, stroke(mix(p.body, '#000000', 0.25), 1.5, 0.6));
    } else if (place === 7) {
      c.drawLine(ex, Y(-top), ex + ew, Y(-top), stroke(p.line, 2.5, 0.6 + 0.3 * Math.sin(r.t * 4)));
    } else if (!v.lowFx) {
      for (let q = i0; q <= i1; q++) {
        if (hash(q) > 0.5) continue;
        const gx = X(q + hash(q + 1) * 0.6);
        if (place === 1 || place === 3) {
          const gc = mix(place === 1 ? p.top : '#5E8A3A', '#000000', 0.15);
          c.drawLine(gx, Y(0), gx - 0.07 * k, Y(0.16), stroke(gc, 1.6));
          c.drawLine(gx, Y(0), gx + 0.03 * k, Y(0.2), stroke(gc, 1.6));
        }
        c.drawCircle(gx, Y(-0.6 - hash(q + 2) * 1.6), (0.05 + hash(q + 3) * 0.07) * k, fill(mix(p.body, hash(q) < 0.2 ? '#000000' : '#FFFFFF', 0.2), 0.7));
      }
    }
  }
  // the start line
  if (x0 < 3) c.drawRect(rect(X(1.5), Y(0), 0.25 * k, top * k), fill('#FFFFFF', 0.9));

  // ---- finish line: poles, a chequered banner, and the tape ----
  if (lv.finish < x1 + 2) {
    const fx = X(lv.finish);
    c.drawLine(fx, Y(0), fx, Y(3.1), stroke('#E8E8F0', 0.12 * k));
    const bw = 1.6 * k, bh = 0.5 * k;
    for (let q = 0; q < 8; q++) for (let w = 0; w < 2; w++) c.drawRect(rect(fx - bw / 2 + (q * bw) / 8, Y(3.1) + (w * bh) / 2, bw / 8, bh / 2), fill((q + w) % 2 ? '#1A1A24' : '#FFFFFF'));
    if (!r.done) c.drawLine(fx, Y(1.1), fx + 0.02 * k, Y(1.1), stroke('#FF3B3B', 0.08 * k));
    else {
      const sw = Math.min(1, r.endT * 3);
      c.drawLine(fx, Y(1.1), fx - 0.9 * k * sw, Y(1.1 - 0.9 * sw), stroke('#FF3B3B', 0.07 * k));
    }
  }

  // ---- endless: a gold flag where the best run ended ----
  if (v.flagX && v.flagX > x0 && v.flagX < x1) {
    const fx = X(v.flagX);
    c.drawLine(fx, Y(0), fx, Y(2.6), stroke('#E8E8F0', 0.08 * k));
    const fp = Skia.PathBuilder.Make();
    fp.moveTo(fx, Y(2.6)).lineTo(fx + 0.9 * k, Y(2.35) + Math.sin(r.t * 5) * 2).lineTo(fx, Y(2.1)).close();
    c.drawPath(fp.build(), fill('#FFC83D'));
    c.drawCircle(fx + 0.3 * k, Y(2.35), 0.08 * k, fill('#FFFFFF', 0.9));
  }

  // ---- obstacles ----
  for (let i = Math.max(0, r.firstOb - 2); i < lv.obs.length; i++) {
    const o = lv.obs[i];
    const cx = r.cx[i];
    if (o.x > x1 + 30) break;
    if (cx > x1 + 1 || cx + Math.max(o.w, 1) < x0) continue;
    const knocked = r.hit[i];
    const sx = X(cx), gy = Y(0);
    switch (o.k) {
      case 'hurdle': {
        const tilt = knocked ? 1 : 0;
        c.save();
        c.translate(sx + 0.08 * k, gy);
        c.rotate(tilt * 70, 0, 0);
        c.drawLine(0, 0, 0, -0.62 * k, stroke('#5A6070', 0.06 * k));
        c.drawLine(-0.2 * k, 0, 0.2 * k, 0, stroke('#5A6070', 0.06 * k));
        c.drawRRect(rrect(-0.12 * k, -0.84 * k, 0.24 * k, 0.24 * k, 0.04 * k), fill('#FFFFFF'));
        c.drawRect(rect(-0.12 * k, -0.78 * k, 0.24 * k, 0.1 * k), fill('#FF3B3B'));
        c.restore();
        break;
      }
      case 'tall': {
        for (let q = 0; q < 2; q++) {
          const by = gy - (q + 1) * 0.75 * k;
          c.drawRRect(rrect(sx, by, 0.5 * k, 0.75 * k, 0.04 * k), fill(q ? '#C98A4B' : '#B8773A'));
          c.drawRect(rect(sx, by, 0.5 * k, 0.75 * k), stroke('#7A4A1F', 0.05 * k));
          c.drawLine(sx + 0.05 * k, by + 0.05 * k, sx + 0.45 * k, by + 0.7 * k, stroke('#8A5A2A', 0.05 * k));
          c.drawLine(sx + 0.45 * k, by + 0.05 * k, sx + 0.05 * k, by + 0.7 * k, stroke('#8A5A2A', 0.05 * k));
        }
        break;
      }
      case 'wall': {
        const ww = 0.7 * k, hh = 2.15 * k;
        c.drawRRect(rrect(sx, gy - hh, ww, hh, 0.05 * k), grad('wall' + Math.round(k), 0, gy - hh, 0, gy, ['#B8B0A8', '#7E766E']));
        for (let q = 0; q < 8; q++) {
          const by = gy - hh + (q + 1) * (hh / 8);
          c.drawLine(sx, by, sx + ww, by, stroke('#5E5750', 1.5, 0.7));
          const off = q % 2 ? 0.5 : 0.25;
          c.drawLine(sx + ww * off, by - hh / 8, sx + ww * off, by, stroke('#5E5750', 1.5, 0.6));
        }
        c.drawRRect(rrect(sx - 0.06 * k, gy - hh - 0.12 * k, ww + 0.12 * k, 0.16 * k, 0.04 * k), fill('#D8D0C8'));
        break;
      }
      case 'bar': {
        const bw = o.w * k;
        // posts behind (on the far side of the track), then the barrier and a warning board above it
        c.drawLine(sx + 0.05 * k, gy - 0.3 * k, sx + 0.05 * k, gy - 2.7 * k, stroke('#4A5060', 0.08 * k, 0.55));
        c.drawLine(sx + bw - 0.05 * k, gy - 0.3 * k, sx + bw - 0.05 * k, gy - 2.7 * k, stroke('#4A5060', 0.08 * k, 0.55));
        c.drawRRect(rrect(sx - 0.1 * k, gy - 2.55 * k, bw + 0.2 * k, 1.3 * k, 0.1 * k), fill('#FFC83D'));
        c.drawRRect(rrect(sx - 0.1 * k, gy - 2.55 * k, bw + 0.2 * k, 1.3 * k, 0.1 * k), stroke('#3A3020', 0.05 * k));
        // a down arrow (no words, so it works in every language)
        const ax = sx + bw / 2, ay = gy - 1.9 * k;
        c.drawLine(ax, ay - 0.35 * k, ax, ay + 0.3 * k, stroke('#3A3020', 0.1 * k));
        c.drawLine(ax - 0.22 * k, ay + 0.08 * k, ax, ay + 0.32 * k, stroke('#3A3020', 0.1 * k));
        c.drawLine(ax + 0.22 * k, ay + 0.08 * k, ax, ay + 0.32 * k, stroke('#3A3020', 0.1 * k));
        c.drawRect(rect(sx - 0.1 * k, gy - 1.24 * k, bw + 0.2 * k, 0.24 * k), fill('#FFFFFF'));
        for (let q = 0; q < Math.ceil((o.w + 0.2) / 0.25); q++) c.drawRect(rect(sx - 0.1 * k + q * 0.25 * k, gy - 1.24 * k, 0.12 * k, 0.24 * k), fill('#FF3B3B'));
        break;
      }
      case 'barrel': {
        if (cx < r.x - 2.5) break; // rolled away behind the runner
        const rr = 0.31 * k, by = gy - rr;
        c.drawCircle(sx, by, rr, fill('#9A5A2A'));
        c.drawCircle(sx, by, rr * 0.82, fill('#B8773A'));
        const ang = -(o.x - cx) / 0.31;
        for (let q = 0; q < 4; q++) {
          const a = ang + (q * Math.PI) / 2;
          c.drawLine(sx, by, sx + Math.cos(a) * rr * 0.8, by + Math.sin(a) * rr * 0.8, stroke('#7A4A1F', 0.05 * k));
        }
        c.drawCircle(sx, by, rr * 0.25, fill('#5A3A1A'));
        c.drawCircle(sx, by, rr, stroke('#4A4A55', 0.06 * k));
        // a puff of dust where it rolls
        if (r.on[i] && !v.lowFx) c.drawCircle(sx + rr, gy - 0.05 * k, 0.1 * k + Math.abs(Math.sin(r.t * 12)) * 0.06 * k, fill('#FFFFFF', 0.35));
        break;
      }
      case 'bird':
      case 'high': {
        const by = Y(o.k === 'bird' ? 1.25 : 2.35) + Math.sin(r.t * 6 + i) * 0.05 * k;
        const flap = Math.sin(r.t * 18 + i) * 0.35;
        const bc = place === 6 ? '#F2F2F2' : p.bird;
        c.drawOval(rect(sx - 0.3 * k, by - 0.14 * k, 0.6 * k, 0.28 * k), fill(bc));
        c.drawCircle(sx - 0.28 * k, by - 0.06 * k, 0.13 * k, fill(bc));
        c.drawCircle(sx - 0.32 * k, by - 0.09 * k, 0.03 * k, fill(place === 6 ? '#1A1A24' : '#FFFFFF'));
        const beak = Skia.PathBuilder.Make();
        beak.moveTo(sx - 0.38 * k, by - 0.08 * k).lineTo(sx - 0.55 * k, by - 0.02 * k).lineTo(sx - 0.38 * k, by + 0.02 * k).close();
        c.drawPath(beak.build(), fill('#FFB020'));
        const wing = Skia.PathBuilder.Make();
        wing.moveTo(sx - 0.1 * k, by - 0.05 * k).lineTo(sx + 0.15 * k, by - (0.05 + flap * 1.4) * k - 0.35 * k).lineTo(sx + 0.3 * k, by - 0.02 * k).close();
        c.drawPath(wing.build(), fill(mix(bc, '#000000', 0.2)));
        c.drawLine(sx + 0.28 * k, by, sx + 0.45 * k, by - 0.06 * k, stroke(bc, 0.1 * k));
        break;
      }
      case 'swing': {
        // a frame over the track, a rope, and a striped sandbag that swings up and down
        const bot = swingY(o, r.tOn[i]);
        const sway = Math.sin(o.u * r.tOn[i] + o.w) * 0.25;
        const top = 3.0;
        c.drawLine(sx - 0.55 * k, gy, sx - 0.55 * k, Y(top), stroke('#4A5060', 0.09 * k, 0.8));
        c.drawLine(sx + 0.55 * k, gy, sx + 0.55 * k, Y(top), stroke('#4A5060', 0.09 * k, 0.8));
        c.drawLine(sx - 0.65 * k, Y(top), sx + 0.65 * k, Y(top), stroke('#5A6272', 0.12 * k));
        const bx = sx + sway * k;
        c.drawLine(sx, Y(top), bx, Y(bot + 0.7), stroke('#C9B48A', 0.04 * k));
        c.drawRRect(rrect(bx - 0.3 * k, Y(bot + 0.7), 0.6 * k, 0.7 * k, 0.18 * k), fill(knocked ? '#8A6A4A' : '#C0532E'));
        c.drawRect(rect(bx - 0.3 * k, Y(bot + 0.45), 0.6 * k, 0.12 * k), fill('#FFC83D'));
        c.drawRect(rect(bx - 0.3 * k, Y(bot + 0.25), 0.6 * k, 0.08 * k), fill('#FFC83D', 0.8));
        c.drawRRect(rrect(bx - 0.3 * k, Y(bot + 0.7), 0.6 * k, 0.7 * k, 0.18 * k), stroke('#5A2A12', 0.05 * k));
        // its shadow on the track shows how low it is
        if (!v.lowFx) c.drawOval(rect(bx - 0.35 * k, gy - 0.05 * k, 0.7 * k, 0.1 * k), fill('#000000', 0.12 + 0.18 * (1 - (bot - 0.1) / 1.8)));
        break;
      }
      case 'cart': {
        if (cx < r.x - 3) break; // rolled away behind the runner
        const cw = 1.6 * k, ch = 0.5 * k, cy = gy - 0.22 * k;
        c.drawRRect(rrect(sx - cw / 2, cy - ch, cw, ch, 0.08 * k), fill('#3D7BD8'));
        c.drawRect(rect(sx - cw / 2, cy - ch * 0.62, cw, ch * 0.18), fill('#FFFFFF', 0.85));
        c.drawRRect(rrect(sx - cw / 2, cy - ch, cw, ch, 0.08 * k), stroke('#1E3D70', 0.05 * k));
        const ang = -(o.x - cx) / 0.16;
        for (const wx of [-0.55, 0.55]) {
          const wcx = sx + wx * k, wcy = gy - 0.16 * k;
          c.drawCircle(wcx, wcy, 0.16 * k, fill('#2A2A34'));
          c.drawCircle(wcx, wcy, 0.07 * k, fill('#B8BCC8'));
          c.drawLine(wcx, wcy, wcx + Math.cos(ang) * 0.14 * k, wcy + Math.sin(ang) * 0.14 * k, stroke('#B8BCC8', 0.03 * k));
        }
        if (r.on[i] && !v.lowFx) c.drawCircle(sx + cw / 2 + 0.1 * k, gy - 0.06 * k, 0.1 * k + Math.abs(Math.sin(r.t * 12)) * 0.06 * k, fill('#FFFFFF', 0.35));
        break;
      }
      case 'spring': {
        const sq = knocked ? 0.6 : 1;
        c.drawRRect(rrect(sx, gy - 0.06 * k, 0.9 * k, 0.06 * k, 0.03 * k), fill('#3A4050'));
        const pb = Skia.PathBuilder.Make();
        pb.moveTo(sx + 0.15 * k, gy - 0.06 * k);
        for (let q = 1; q <= 6; q++) pb.lineTo(sx + (q % 2 ? 0.75 : 0.15) * k, gy - (0.06 + (q * 0.03 + 0.0) * sq * 1.2) * k);
        c.drawPath(pb.build(), stroke('#C0C6D0', 0.04 * k));
        c.drawRRect(rrect(sx - 0.02 * k, gy - (0.32 * sq + 0.06) * k, 0.94 * k, 0.1 * k, 0.04 * k), fill('#B8F23F'));
        break;
      }
      case 'gap':
        break;
    }
  }

  // ---- coins and hearts ----
  for (let i = Math.max(0, r.firstPick - 2); i < lv.picks.length; i++) {
    const q = lv.picks[i];
    if (q.x > x1 + 1) break;
    if (r.got[i] || q.x < x0) continue;
    const px = X(q.x), py = Y(q.y + Math.sin(r.t * 4 + q.x) * 0.05);
    if (q.heart) {
      const s = (0.26 + Math.sin(r.t * 6) * 0.03) * k;
      c.drawCircle(px - s * 0.45, py - s * 0.2, s * 0.55, fill('#FF4F7B'));
      c.drawCircle(px + s * 0.45, py - s * 0.2, s * 0.55, fill('#FF4F7B'));
      const hp = Skia.PathBuilder.Make();
      hp.moveTo(px - s, py - 0.05 * s).lineTo(px, py + s).lineTo(px + s, py - 0.05 * s).close();
      c.drawPath(hp.build(), fill('#FF4F7B'));
      c.drawCircle(px - s * 0.5, py - s * 0.35, s * 0.18, fill('#FFFFFF', 0.7));
      continue;
    }
    const spin = Math.abs(Math.cos(r.t * 3.5 + q.x * 0.7));
    const rr = 0.19 * k, rw = Math.max(1.5, rr * spin);
    c.drawOval(rect(px - rw, py - rr, rw * 2, rr * 2), fill('#E8A21C'));
    c.drawOval(rect(px - rw * 0.78, py - rr * 0.78, rw * 1.56, rr * 1.56), fill('#FFD23F'));
    if (spin > 0.4) c.drawLine(px - rw * 0.25, py - rr * 0.45, px - rw * 0.25, py + rr * 0.45, stroke('#FFF3B0', Math.max(1, rw * 0.22), 0.9));
  }

  // ---- the runner, his shadow, and his dust ----
  const out = OUTFITS[look.outfit] ?? OUTFITS[0];
  const skin = SKINS[look.skin] ?? SKINS[1];
  const rx = X(r.x);
  if (r.y >= -0.2) {
    const lift = Math.max(0, r.y);
    const sw = Math.max(0.2, 0.75 - lift * 0.12) * k;
    c.drawOval(rect(rx - sw / 2, Y(0) - 0.08 * k, sw, 0.16 * k), fill('#000000', Math.max(0.06, 0.28 - lift * 0.06)));
  }
  drawBits(c, r, X, Y, k);
  const blink = r.invuln > 0 && !r.done && Math.floor(r.t * 14) % 2 === 0;
  drawRunner(c, poseOf(r), rx, Y(r.y), k, out, skin, blink ? 0.35 : 1, r.t);
  if (r.mode === 'slide' && !v.lowFx) for (let q = 0; q < 3; q++) c.drawCircle(rx - (0.4 + q * 0.3) * k, Y(0.05), (0.1 + q * 0.04) * k, fill('#FFFFFF', 0.35 - q * 0.1));
}

/**
 * The camera: the runner stays a little left of the centre with the track ahead in view,
 * and the view rises gently when the runner flies high off a spring. `cam` keeps the smooth rise between frames.
 */
export function cameraFor(r: Run, w: number, h: number, cam: { lift: number }, dt: number, lowFx: boolean, shake: number, flagX?: number): View2 {
  const k = Math.min(h / 8.4, w / 16);
  const want = Math.max(0, r.y - 1.7) * k * 0.85;
  cam.lift += (want - cam.lift) * Math.min(1, dt * 6);
  return { w, h, k, camX: r.x - (0.27 * w) / k, groundY: h * 0.76 + cam.lift, lowFx, shake, flagX };
}
