/**
 * The cars, drawn with real light: paint that reflects the sky, glass, chrome, rubber tyres and a driver
 * who holds the wheel. Every car is drawn once in centimetres (x forward, y down, 0,0 = middle of the
 * physics body) and kept as a stamp. The wheels are separate, because they turn and move on springs.
 */
import { type SkCanvas } from '@shopify/react-native-skia';
import type { VehicleDef, VehicleKey } from '../engine/hill';
import { ball, ballPaint, block, darker, fill, glow, lighter, linePaint, rect, shape, stamp, stroke, tube, unit } from './light.ts';

type C = SkCanvas;
const STEEL = '#A9B2C0', BLACK = '#23262F', GLASS = '#8FD0F2';

/** Shiny car paint: sky on top, the colour, a dark horizon line, and light from the ground at the bottom. */
const paint = (hex: string, top: number, bottom: number) =>
  linePaint(0, top, 0, bottom, [lighter(hex, 0.7), lighter(hex, 0.3), hex, darker(hex, 0.12), darker(hex, 0.45), darker(hex, 0.3)], 1, [0, 0.14, 0.42, 0.6, 0.72, 1]);
const poly = (c: C, name: string, pts: number[], p: ReturnType<typeof fill>, sharp = false) => c.drawPath(shape(name, () => pts, sharp), p);
const seam = (c: C, x0: number, y0: number, x1: number, y1: number, hex: string) => {
  c.drawLine(x0, y0, x1, y1, stroke(darker(hex, 0.6), 1.3, 0.8));
  c.drawLine(x0 + 1.2, y0 + 0.4, x1 + 1.2, y1 + 0.4, stroke(lighter(hex, 0.6), 0.7, 0.6));
};
const star = (x: number, y: number, R: number, r: number) =>
  Array.from({ length: 20 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.floor(i / 2) * Math.PI) / 5;
    const d = Math.floor(i / 2) % 2 ? r : R;
    return i % 2 ? y + Math.sin(a) * d : x + Math.cos(a) * d;
  });

/** The dark space above a wheel, with a rubber lip. The dark part never reaches past the ends of the car (`end`). */
function arch(c: C, key: string, x: number, y: number, r: number, end: number, lip: string) {
  const dark: number[] = [], ring: number[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI + (i * Math.PI) / 20;
    dark.push(Math.max(-end, Math.min(end, x + Math.cos(a) * r)), y + Math.sin(a) * r);
  }
  const edge = (i: number, d: number) => ring.push(x + Math.cos(Math.PI * (1.02 + i * 0.048)) * d, y + Math.sin(Math.PI * (1.02 + i * 0.048)) * d);
  for (let i = 0; i <= 20; i++) edge(i, r);
  for (let i = 20; i >= 0; i--) edge(i, r + 7);
  poly(c, `arch${key}${x}`, dark, fill('#0C0D12'), true);
  poly(c, `lip${key}${x}`, ring, linePaint(x - r * 0.5, y - r - 7, x + r * 0.6, y, [lighter(lip, 0.5), lip, darker(lip, 0.5)]), true);
}
function lamp(c: C, x: number, y: number, r: number, hex: string) {
  ball(c, x, y, r * 1.25, STEEL);
  ball(c, x, y, r, hex);
  c.drawCircle(x - r * 0.3, y - r * 0.35, r * 0.28, fill('#FFFFFF', 0.95));
}

/** Head and shoulders: suit, gloves on the steering wheel, a glossy helmet and visor. `y` is the middle of the head. */
function driver(c: C, y: number, suit: string, wheelX: number, crashed: boolean) {
  const x = -5;
  tube(c, x - 5, y + 44, x - 2, y + 25, 17, 13, suit);
  tube(c, x + 1, y + 28, x + 17, y + 38, 6, 5, lighter(suit, 0.1));
  tube(c, x + 17, y + 38, wheelX - 2, y + 30, 5, 4.5, lighter(suit, 0.1));
  tube(c, wheelX + 4, y + 38, wheelX - 4, y + 22, 2.2, 2.2, BLACK);
  ball(c, wheelX - 1, y + 29, 5, '#2B2F3A');
  const hat = crashed ? '#FF5A4F' : '#F4F6FA';
  unit(c, x, y, 23, 23.5, () => c.drawPath(shape('helmet', () => [-0.1, -1, 0.5, -0.86, 0.92, -0.42, 1, 0.1, 0.86, 0.6, 0.5, 0.9, -0.35, 0.96, -0.82, 0.62, -1, 0.05, -0.8, -0.62]), ballPaint(hat)));
  // stripe over the top, and a visor with the sky in it. The shapes are named by height: each car's driver sits differently
  poly(c, `hstripe${y}`, [x - 15, y - 17.5, x - 7, y - 22, x + 2, y - 23, x + 10, y - 21, x + 7, y - 15, x - 1, y - 16, x - 11, y - 11], linePaint(0, y - 23, 0, y - 10, [lighter(suit, 0.4), suit]));
  poly(c, `visor${y}`, [x + 1, y - 9, x + 12, y - 10.5, x + 21.5, y - 7, x + 23.6, y + 1, x + 20.5, y + 7.5, x + 9, y + 8, x + 1.5, y + 5], linePaint(0, y - 11, 0, y + 8, ['#7FD6FF', '#2B5E96', '#0F1A33', '#24406E'], 1, [0, 0.35, 0.55, 1]));
  poly(c, `visorglint${y}`, [x + 5, y - 7, x + 11, y - 8.2, x + 8, y + 4, x + 4, y + 3], fill('#FFFFFF', 0.45));
  c.drawLine(x - 12, y + 14, x + 13, y + 16, stroke('#4A5060', 1.6, 0.7));
}

function jeep(c: C, hex: string, trim: string, crashed: boolean) {
  // frame underneath, spare wheel, far side of the roll bar
  block(c, -92, 8, 186, 20, 6, '#20232B');
  tube(c, -60, -30, -52, -84, 3, 3, '#14161C');
  unit(c, -109, -12, 9, 26, () => c.drawCircle(0, 0, 1, ballPaint('#24262E')));
  block(c, -44, -58, 15, 34, 6, '#5B3A26');
  driver(c, -55, '#2F6FD6', 32, crashed);
  // the tub: a low door, the bonnet in front
  poly(c, 'jeepTub', [-103, -33, -101, -36, -44, -36, -38, -34, -31, -21, -26, -19, 14, -19, 20, -22, 27, -37, 33, -40, 62, -39, 92, -34, 101, -29, 105, -16, 105, 12, 101, 18, -99, 18, -105, 12, -106, -16], paint(hex, -40, 18));
  poly(c, 'jeepHood', [36, -38.5, 64, -37.5, 92, -32.5, 99, -28, 60, -31, 36, -32], fill('#FFFFFF', 0.4));
  poly(c, 'jeepSide', [-98, -10, 100, -7, 100, 1, -98, 0], fill(trim, 0.9), true);
  poly(c, 'jeepShine', [-90, -32, -52, -32, -70, -11, -96, -11], fill('#FFFFFF', 0.16), true);
  seam(c, -30, -19, -31, 17, hex);
  seam(c, 22, -22, 21, 17, hex);
  seam(c, 34, -39, 31, -10, hex);
  block(c, 6, -13, 11, 4, 2, STEEL);
  for (let i = 0; i < 3; i++) c.drawLine(52 + i * 7, -29, 50 + i * 7, -13, stroke(darker(hex, 0.6), 2.2, 0.75));
  // dust along the sill
  c.drawRect(rect(-104, 6, 208, 12), linePaint(0, 6, 0, 18, ['#8A6A4200', '#8A6A42B0']));
  arch(c, 'jeep', -78, 26, 48, 104, '#2A2D36');
  arch(c, 'jeep', 78, 26, 48, 104, '#2A2D36');
  // windscreen and roll bar
  poly(c, 'jeepGlass', [31, -39, 17, -82, 22, -84, 39, -40], linePaint(20, -84, 36, -38, ['#E8F8FF', GLASS, '#4C86B0'], 0.62), true);
  tube(c, 33, -38, 18, -84, 2.8, 2.6, BLACK);
  tube(c, -48, -34, -42, -83, 3.6, 3.6, '#3A3E4A');
  tube(c, -42, -84, 18, -84, 3.4, 3.4, '#3A3E4A');
  tube(c, 25, -39, 26, -47, 1.4, 1.4, BLACK);
  block(c, 21, -56, 11, 9, 3, hex);
  // bumpers, winch and lamps
  block(c, 96, 3, 21, 12, 4, '#343843');
  block(c, -115, 4, 17, 10, 4, '#343843');
  tube(c, 112, -3, 112, 8, 2.4, 2.4, STEEL);
  lamp(c, 98, -17, 8, '#FFF3B8');
  block(c, -107, -26, 6, 14, 2.5, '#FF3B34');
  tube(c, -118, 20, -90, 21, 3, 3, STEEL);
}

function buggy(c: C, hex: string, cage: string, crashed: boolean) {
  // engine at the back, with chrome pipes
  tube(c, -40, 10, 62, 12, 7, 6, '#20232B');
  block(c, -82, -26, 34, 30, 5, '#4A4F5C');
  for (let i = 0; i < 4; i++) block(c, -80 + i * 8, -34, 6, 14, 2, i % 2 ? '#C9CFDA' : '#98A0AE');
  ball(c, -57, -8, 10, '#6A7080');
  tube(c, -72, -12, -88, -20, 4, 4, '#DDE2EA');
  tube(c, -88, -20, -101, -42, 4, 5.5, '#DDE2EA');
  tube(c, -70, -2, -96, -6, 3.4, 4.4, '#C3CAD6');
  // whip flag
  tube(c, -60, -16, -72, -112, 1.2, 0.8, '#D9DDE6');
  poly(c, 'whip', [-72, -112, -98, -108, -94, -101, -100, -94, -70, -96], linePaint(-100, 0, -70, 0, ['#D93A1E', '#FF8A3D']));
  tube(c, -54, -16, -22, -72, 2.4, 2.4, '#1A1C23');
  block(c, -38, -50, 13, 36, 6, '#C2382E');
  driver(c, -49, '#2F6FD6', 30, crashed);
  // a low, pointed body
  poly(c, 'bugTub', [-70, -2, -58, -20, -48, -24, -34, -18, 12, -17, 24, -26, 42, -28, 78, -18, 100, -5, 106, 4, 98, 13, 60, 19, -56, 20, -70, 12], paint(hex, -28, 20));
  poly(c, 'bugHood', [28, -25.5, 44, -26, 76, -16.5, 96, -5, 62, -13, 30, -18], fill('#FFFFFF', 0.45));
  poly(c, 'bugStripe', [-66, 2, 20, -4, 64, -3, 101, 4, 64, 6, -64, 11], linePaint(-66, 0, 100, 0, ['#E5482A', '#FF7A2E']));
  ball(c, -14, 1, 11, '#FFFFFF');
  c.drawPath(shape('bugStar', () => star(-14, 1, 8.5, 3.6), true), fill('#E5482A'));
  seam(c, 24, -25, 26, 14, hex);
  c.drawRect(rect(-68, 11, 160, 8), linePaint(0, 11, 0, 19, ['#8A6A4200', '#8A6A42A0']));
  // the cage
  tube(c, -56, -14, -27, -74, 3.4, 3.4, cage);
  tube(c, -27, -75, 13, -73, 3.4, 3.4, cage);
  tube(c, 13, -73, 46, -24, 3.4, 3.2, cage);
  tube(c, -27, -74, -34, -20, 2.4, 2.4, cage);
  tube(c, 34, -42, 62, -20, 2.2, 2.2, cage);
  // nose bar, lamps
  tube(c, 88, -10, 112, -12, 2.4, 2.4, BLACK);
  tube(c, 112, -12, 113, 8, 2.4, 2.4, BLACK);
  lamp(c, 57, -33, 7.5, '#FFF3B8');
  lamp(c, 71, -29, 7.5, '#FFF3B8');
  block(c, -75, -20, 6, 9, 2, '#FF3B34');
}

/** The monster truck; with `king` it is the rival's: dark purple with a gold crown. */
function monster(c: C, hex: string, trim: string, crashed: boolean, king: boolean) {
  // frame and arms down to the axles
  tube(c, -20, 12, -95, 40, 6, 5, STEEL);
  tube(c, 20, 12, 95, 40, 6, 5, STEEL);
  block(c, -84, 8, 168, 16, 5, '#2A2D36');
  block(c, -22, 14, 44, 18, 7, '#4A4F5C');
  // chrome exhaust stacks behind the cab
  tube(c, -66, -30, -66, -106, 5, 5, '#DDE2EA');
  tube(c, -66, -106, -72, -114, 5, 5.5, '#DDE2EA');
  // inside of the cab, driver, then the cab around the open window
  poly(c, 'cabIn', [-52, -36, -48, -92, 22, -94, 46, -36], linePaint(0, -94, 0, -36, ['#0D1322', '#24304E']), true);
  block(c, -42, -72, 14, 40, 6, '#5B3A26');
  driver(c, -62, king ? '#FFD23D' : '#FF7A3D', 30, crashed);
  poly(c, 'cabBack', [-60, -34, -54, -90, -48, -98, -38, -101, -34, -101, -38, -90, -40, -34], paint(hex, -101, -34));
  poly(c, 'cabRoof', [-52, -94, -44, -100, -34, -102, 14, -102, 26, -97, 30, -90, 22, -91, 12, -93, -36, -93], paint(hex, -102, -86));
  tube(c, 24, -92, 48, -37, 4, 4, darker(hex, 0.1));
  poly(c, 'cabGlass', [16, -91, 23, -91, 45, -39, 38, -39], linePaint(20, -91, 42, -39, ['#E8F8FF', GLASS, '#4C86B0'], 0.45), true);
  // the long body
  poly(c, 'monBody', [-126, -34, -122, -38, -62, -38, -56, -36, 44, -38, 60, -41, 104, -35, 120, -28, 127, -14, 127, 6, 121, 13, -121, 13, -128, 6, -129, -18], paint(hex, -41, 13));
  poly(c, 'monHood', [50, -38, 62, -39.5, 102, -33.5, 117, -27, 66, -32, 50, -32], fill('#FFFFFF', 0.42));
  poly(c, 'monShine', [-118, -34, -78, -34, -100, -14, -124, -14], fill('#FFFFFF', 0.16), true);
  // painted flames
  poly(c, 'flames', [124, -14, 96, -22, 70, -20, 40, -28, 54, -17, 20, -20, -14, -27, 4, -14, -34, -14, -60, -20, -40, -7, 0, -3, 60, 2, 124, 4], linePaint(-60, 0, 124, 0, king ? ['#B06A00', '#FFD23D', '#FFF3B0'] : ['#FF4F2B', '#FF9F1C', '#FFE45C']));
  seam(c, -54, -36, -53, 12, hex);
  seam(c, 44, -37, 42, 12, hex);
  block(c, 24, -30, 13, 4.5, 2, STEEL);
  arch(c, 'mon', -95, 16, 54, 127, trim);
  arch(c, 'mon', 95, 16, 54, 127, trim);
  // bumpers, grille, lamps, roof lights
  block(c, 118, -10, 18, 20, 5, '#3A3E4A');
  block(c, -138, -8, 16, 16, 5, '#3A3E4A');
  for (let i = 0; i < 3; i++) c.drawLine(120, -25 + i * 4.5, 126, -24 + i * 4.5, stroke('#14161C', 1.8, 0.9));
  lamp(c, 114, -20, 7, '#FFF3B8');
  block(c, -130, -30, 6, 16, 2.5, '#FF3B34');
  tube(c, -40, -106, 20, -106, 2.6, 2.6, BLACK);
  for (let i = 0; i < 4; i++) lamp(c, -34 + i * 16, -110, 5.6, '#FFE45C');
  if (king) {
    glow(c, -10, -128, 44, '#FFD23D', 0.45);
    poly(c, 'kingCrown', [-34, -116, -40, -146, -24, -130, -10, -152, 4, -130, 20, -146, 14, -116], linePaint(-40, 0, 20, 0, ['#FFF3B0', '#FFC83D', '#B87400']), true);
    ball(c, -26, -122, 3.6, '#E5383B');
    ball(c, -10, -122, 3.6, '#33B6E8');
    ball(c, 6, -122, 3.6, '#E5383B');
  }
}

function rover(c: C, hex: string, trim: string, crashed: boolean) {
  // gold foil underneath, arms to the wheels
  tube(c, -30, 10, -90, 31, 5, 4, STEEL);
  tube(c, 30, 10, 90, 31, 5, 4, STEEL);
  poly(c, 'foil', [-94, 4, 94, 4, 88, 26, 70, 23, 50, 28, 26, 23, 2, 28, -22, 23, -46, 28, -70, 23, -88, 26], linePaint(0, 4, 0, 28, ['#FFE9A0', '#D99A2B', '#8A5410']), true);
  for (let i = 0; i < 12; i++) poly(c, `foil${i}`, [-88 + i * 15, 6, -80 + i * 15, 6, -86 + i * 15, 22], fill(i % 2 ? '#FFFFFF' : '#5A3408', 0.28), true);
  // solar panel on its post
  tube(c, -78, -24, -78, -50, 3, 2.4, STEEL);
  poly(c, 'solar', [-124, -44, -44, -62, -42, -55, -122, -37], linePaint(-124, -40, -42, -60, ['#0F2A66', '#2B6BFF', '#9CC8FF', '#1B47A8'], 1, [0, 0.4, 0.55, 1]), true);
  for (let i = 1; i < 6; i++) c.drawLine(-124 + i * 13.4, -44 - i * 3, -122 + i * 13.4, -37 - i * 3, stroke('#DCEBFF', 1, 0.7));
  // seat and driver under a glass bubble
  block(c, -40, -52, 14, 32, 6, '#C9CFDA');
  driver(c, -52, '#FF8A3D', 28, crashed);
  poly(c, 'rovBody', [-104, -14, -100, -24, -90, -28, 48, -28, 66, -26, 96, -14, 106, 0, 104, 10, -102, 10, -108, 2], paint('#EEF3FA', -28, 14));
  poly(c, 'rovBand', [-105, -9, 99, -9, 106, 1, -108, 1], paint(hex, -10, 4), true);
  poly(c, 'rovTrim', [-104, 2.4, 105, 2.4, 105, 4, -104, 4], fill(trim, 0.8), true);
  poly(c, 'rovShine', [44, -26, 66, -24, 92, -13, 60, -17, 44, -20], fill('#FFFFFF', 0.75));
  for (const x of [-72, -48]) {
    ball(c, x, -18, 6.5, STEEL);
    ball(c, x, -18, 4.8, '#2A5E9A');
    c.drawCircle(x - 1.5, -19.6, 1.3, fill('#FFFFFF', 0.9));
  }
  seam(c, -32, -27, -32, 9, '#C9CFDA');
  seam(c, 40, -27, 41, 9, '#C9CFDA');
  for (let i = 0; i < 5; i++) poly(c, `haz${i}`, [48 + i * 9, 3, 53 + i * 9, 3, 50 + i * 9, 9, 45 + i * 9, 9], fill(i % 2 ? '#22252E' : '#FFC83D'), true);
  // the bubble
  const dome: number[] = [];
  for (let i = 0; i <= 24; i++) dome.push(-5 + Math.cos(Math.PI * (1 + i / 24)) * 46, -30 + Math.sin(Math.PI * (1 + i / 24)) * 56);
  poly(c, 'dome', dome, linePaint(-50, -86, 40, -30, ['#FFFFFF', '#BFEFFF', '#6FB8E0'], 0.24), true);
  poly(c, 'dome', dome, stroke('#E9FAFF', 1.8, 0.75), true);
  poly(c, 'domeGlint', [-40, -48, -34, -66, -20, -78, -16, -74, -27, -62, -33, -46], fill('#FFFFFF', 0.6));
  tube(c, -51, -29, 41, -29, 2.6, 2.6, STEEL);
  // dish, lamps, bumper
  tube(c, 68, -24, 72, -50, 2, 1.6, STEEL);
  unit(c, 74, -55, 9, 16, () => c.drawCircle(0, 0, 1, ballPaint('#F4F6FA')));
  tube(c, 76, -55, 90, -58, 1.2, 1, STEEL);
  ball(c, 91, -58, 3, '#FF5A4F');
  block(c, 100, -2, 14, 10, 4, STEEL);
  lamp(c, 97, -9, 6.5, '#E8FBFF');
  block(c, -112, -12, 6, 10, 2, '#FF3B34');
}

/** The whole car without its wheels. `k` = pixels per metre, `turn` in radians. */
export function drawBody(c: C, veh: VehicleKey, def: VehicleDef, x: number, y: number, k: number, turn: number, crashed = false, king = false) {
  const hex = king ? '#4A1C9E' : def.color, trim = king ? '#FFC83D' : def.trim;
  stamp(c, `car-${veh}${crashed}${king}`, x, y, k, (p) => {
    if (veh === 'jeep') jeep(p, hex, trim, crashed);
    else if (veh === 'buggy') buggy(p, hex, '#E9EDF4', crashed);
    else if (veh === 'monster') monster(p, hex, trim, crashed, king);
    else rover(p, hex, trim, crashed);
  }, { turn, box: [-160, -170, 320, 220] });
}

/** Rubber, rim and spokes (radius 100): it looks the same from every side, so it can turn freely. */
function wheelArt(c: C, veh: VehicleKey, king: boolean) {
  const n = veh === 'monster' ? 18 : veh === 'rover' ? 26 : 22;
  const deep = veh === 'monster' ? 0.09 : 0.055;
  const cog: number[] = [];
  for (let i = 0; i < n; i++)
    for (const [t, r] of [[0.02, 1 - deep], [0.12, 1], [0.56, 1], [0.66, 1 - deep]]) {
      const a = ((i + t) / n) * Math.PI * 2;
      cog.push(Math.cos(a) * r * 100, Math.sin(a) * r * 100);
    }
  const around = (i: number, of: number, draw: (co: number, si: number, a: number) => void) => {
    const a = (i / of) * Math.PI * 2;
    draw(Math.cos(a), Math.sin(a), a);
  };
  const moonWheel = veh === 'rover';
  poly(c, `cog${veh}`, cog, fill(moonWheel ? '#8D97A8' : '#15161B'), true);
  if (moonWheel) {
    // woven metal with chevrons
    c.drawCircle(0, 0, 90, fill('#5E6778'));
    for (let i = 0; i < 26; i++)
      around(i, 26, (co, si, a) => {
        for (const d of [-0.16, 0.16]) c.drawLine(co * 58, si * 58, Math.cos(a + d) * 90, Math.sin(a + d) * 90, stroke('#D5DCE8', 2.4, 0.8));
      });
    c.drawCircle(0, 0, 91, stroke('#C3CCDA', 5));
  } else {
    c.drawCircle(0, 0, 92, fill('#24262D'));
    c.drawCircle(0, 0, 86, stroke('#3C3F4A', 5));
    c.drawCircle(0, 0, 74, stroke('#17181D', 6));
    for (let i = 0; i < n; i++) around(i + 0.34, n, (co, si) => c.drawLine(co * 82, si * 82, co * 95, si * 95, stroke('#0E0F13', 5)));
  }
  const rim = king ? '#FFC83D' : veh === 'buggy' ? '#F0F2F6' : veh === 'rover' ? '#4FD8FF' : '#C9D0DB';
  c.drawCircle(0, 0, 66, fill(darker(rim, 0.45)));
  c.drawCircle(0, 0, 57, fill('#14161C'));
  const spokes = veh === 'monster' ? 8 : veh === 'buggy' ? 6 : 5;
  for (let i = 0; i < spokes; i++)
    around(i, spokes, (co, si) => {
      const P = (d: number, w: number) => [co * d - si * w, si * d + co * w];
      const w0 = veh === 'jeep' ? 15 : 10, w1 = veh === 'jeep' ? 19 : 9;
      poly(c, `sp${veh}${i}`, [...P(8, -w0), ...P(61, -w1), ...P(61, w1), ...P(8, w0)], fill(rim), true);
      poly(c, `sq${veh}${i}`, [...P(10, -w0 * 0.2), ...P(60, -w1 * 0.2), ...P(60, w1), ...P(10, w0)], fill(darker(rim, 0.3)), true);
    });
  c.drawCircle(0, 0, 62, stroke(rim, 7));
  if (veh === 'buggy' || veh === 'monster') for (let i = 0; i < 12; i++) around(i, 12, (co, si) => c.drawCircle(co * 62, si * 62, 2.8, fill('#3A3E4A')));
  c.drawCircle(0, 0, 18, fill(darker(rim, 0.35)));
  c.drawCircle(0, 0, 13, fill(lighter(rim, 0.3)));
  for (let i = 0; i < 5; i++) around(i, 5, (co, si) => c.drawCircle(co * 9, si * 9, 2, fill('#3A3E4A')));
}
/** The light on a wheel stays where it is while the wheel turns under it. */
export function wheelLight(c: C) {
  c.drawCircle(0, 0, 95, linePaint(-70, -76, 70, 76, ['#FFFFFF52', '#FFFFFF14', '#00000000', '#00000060', '#00000096'], 1, [0, 0.28, 0.48, 0.78, 1]));
  const pts: number[] = [];
  for (let i = 0; i <= 10; i++) pts.push(Math.cos(3.5 + i * 0.13) * 90, Math.sin(3.5 + i * 0.13) * 90);
  for (let i = 10; i >= 0; i--) pts.push(Math.cos(3.5 + i * 0.13) * 80, Math.sin(3.5 + i * 0.13) * 80);
  poly(c, 'tyreGlint', pts, fill('#FFFFFF', 0.24), true);
}
const WHEEL_BOX = [-110, -110, 220, 220];
export function drawWheel(c: C, veh: VehicleKey, x: number, y: number, r: number, turn: number, far = false, king = false, light = true) {
  stamp(c, `wheel-${veh}${king}`, x, y, r, (p) => wheelArt(p, veh, king), { turn, box: WHEEL_BOX });
  if (far) c.drawCircle(x, y, r, fill('#05060C', 0.58));
  else if (light) stamp(c, 'wheel-light', x, y, r, wheelLight, { box: WHEEL_BOX });
}

/** A spring with a shiny shaft, from the body to the wheel (drawn 1 metre long and stretched). */
export function drawSpring(c: C, x0: number, y0: number, x1: number, y1: number, k: number, hex: string) {
  const len = Math.hypot(x1 - x0, y1 - y0) / k;
  stamp(c, `spring${hex}`, x0, y0, k, (p) => {
    tube(p, 0, 0, 0, 100, 4, 4, STEEL);
    for (let i = 0; i < 7; i++) tube(p, -9, 10 + i * 12, 9, 15 + i * 12, 3, 3, hex);
  }, { turn: Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2, sy: Math.max(0.05, len), box: [-20, -10, 40, 120] });
}
