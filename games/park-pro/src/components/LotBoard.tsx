import { LinearGradient } from 'expo-linear-gradient';
import type { Skin } from '../garage';
import { memo, useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { MAX_ANGLE, VEHICLES, type Lot, type Obstacle, type Pose, type Rect } from '../engine/park';
import { C, PAINTS } from '../theme';

/** The car's live state, moved every frame without re-drawing the lot. */
export type CarValues = {
  x: SharedValue<number>;
  y: SharedValue<number>;
  h: SharedValue<number>;
  steer: SharedValue<number>;
  hold: SharedValue<number>; // 0..1 while standing in the bay
  flash: SharedValue<number>; // 1 right after a scratch, fades to 0
  brake: SharedValue<number>; // 1 while braking (brake lights)
  reverse: SharedValue<number>; // 1 while reversing (white reversing lights)
};

type Props = {
  skin: Skin; // the player's car from the garage
  lot: Lot;
  px: number; // pixels per metre
  wide: boolean; // phone turned sideways: the lot is shown turned a quarter clockwise
  car: CarValues;
  trail: readonly Pose[] | null; // the glowing route of the coached level
  coinsTaken?: readonly boolean[]; // bonus coins already picked up
};

/** Metres of pavement drawn around the car park (scenery only: the car never drives there). */
export const MARGIN = 1.4;
/** Size in metres of everything drawn, pavement included. */
export const boardMetres = (lot: Lot) => ({ w: lot.w + MARGIN * 2, h: lot.h + MARGIN * 2 });
/** Size on screen of the board for a given scale. */
export const lotSize = (lot: Lot, px: number, wide: boolean) => {
  const b = boardMetres(lot);
  return wide ? { w: b.h * px, h: b.w * px } : { w: b.w * px, h: b.h * px };
};

/** A repeatable pseudo-random number 0..1 for scenery, from a level id and an index. */
function rnd(id: string, i: number) {
  let s = 2166136261;
  for (let k = 0; k < id.length; k++) s = Math.imul(s ^ id.charCodeAt(k), 16777619);
  s = Math.imul(s ^ (i * 2654435761), 16777619);
  s ^= s >>> 13;
  s = Math.imul(s, 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
}

/**
 * The car park seen from above: pavement and trees around it, textured asphalt, painted bays and arrows,
 * parked cars of all kinds, cones, pillars, planters and kerbs, the glowing target bay, and your car.
 * Turned sideways, the whole board is turned a quarter (not mirrored), so steering left still turns left on screen.
 */
export function LotBoard({ lot, px, wide, car, trail, skin, coinsTaken = [] }: Props) {
  const b = boardMetres(lot);
  const W = b.w * px, H = b.h * px;
  const outer = lotSize(lot, px, wide);
  return (
    <View style={{ width: outer.w, height: outer.h, borderRadius: 16, overflow: 'hidden', alignSelf: 'center', boxShadow: '0 6px 14px rgba(20,30,45,0.35)' }} accessibilityLabel="Car park">
      <View style={{ position: 'absolute', width: W, height: H, left: (outer.w - W) / 2, top: (outer.h - H) / 2, transform: wide ? [{ rotate: '90deg' }] : [] }}>
        <Surroundings lot={lot} px={px} />
        <View style={{ position: 'absolute', left: MARGIN * px, top: MARGIN * px, width: lot.w * px, height: lot.h * px }}>
          <Ground lot={lot} px={px} />
          {trail ? <Trail trail={trail} px={px} /> : null}
          <TargetBay lot={lot} px={px} />
          <Things lot={lot} px={px} />
          {lot.coins.map((c, i) => (coinsTaken[i] ? null : <Coin key={`coin${i}`} x={c.x} y={c.y} px={px} />))}
          {lot.night ? <Night lot={lot} px={px} car={car} /> : null}
          <HoldRing lot={lot} px={px} hold={car.hold} />
          <PlayerCar lot={lot} px={px} car={car} skin={skin} />
        </View>
      </View>
    </View>
  );
}

/** A bonus coin on the road: gold with a star. */
function Coin({ x, y, px }: { x: number; y: number; px: number }) {
  const d = Math.max(14, px * 1.1);
  return (
    <View style={{ position: 'absolute', left: x * px - d / 2, top: y * px - d / 2, width: d, height: d, borderRadius: d, backgroundColor: '#FFC83D', borderWidth: Math.max(2, d * 0.12), borderColor: '#C98A0B', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 8px rgba(255,200,61,0.9)' }} accessibilityLabel="Bonus coin">
      <Text style={{ fontSize: d * 0.5, color: '#8A5A0B', fontWeight: '900', marginTop: -d * 0.04 }}>★</Text>
    </View>
  );
}

/**
 * Night parking: darkness everywhere except a pool of headlight round your car and the lit target bay.
 * Drawn as one huge dark ring with a clear middle that follows the car.
 */
function Night({ lot, px, car }: { lot: Lot; px: number; car: CarValues }) {
  const light = 5 * px; // radius of what the headlights show
  const dark = Math.max(lot.w, lot.h) * px * 2;
  const size = (light + dark) * 2;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: car.x.value * px - size / 2 }, { translateY: car.y.value * px - size / 2 }] }));
  const b = lot.bay;
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size, borderWidth: dark, borderColor: 'rgba(8,12,28,0.9)' }, style]} />
      {/* the bay's own lights: a glowing frame in the dark */}
      <View pointerEvents="none" style={{ position: 'absolute', left: b.x * px, top: b.y * px, width: b.w * px, height: b.h * px, borderWidth: 3, borderColor: '#7CE3FF', borderRadius: 6, boxShadow: '0 0 14px rgba(124,227,255,0.9)' }} />
    </>
  );
}

/* ---------------- scenery around the lot ---------------- */
const Surroundings = memo(function Surroundings({ lot, px }: { lot: Lot; px: number }) {
  const b = boardMetres(lot);
  const W = b.w * px, H = b.h * px, m = MARGIN * px;
  // trees and lamps placed along the pavement, never in the car park
  const spots: { x: number; y: number; kind: 'tree' | 'lamp' }[] = [];
  const along = (len: number, at: (t: number) => { x: number; y: number }, seed: number) => {
    const n = Math.max(2, Math.floor(len / 5.5));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 + (rnd(lot.id, seed + i) - 0.5) * 0.4) / n;
      spots.push({ ...at(t), kind: rnd(lot.id, seed + 50 + i) < 0.62 ? 'tree' : 'lamp' });
    }
  };
  along(b.w, (t) => ({ x: t * b.w, y: MARGIN / 2 }), 1);
  along(b.w, (t) => ({ x: t * b.w, y: b.h - MARGIN / 2 }), 100);
  along(b.h - MARGIN * 2, (t) => ({ x: MARGIN / 2, y: MARGIN + t * (b.h - MARGIN * 2) }), 200);
  along(b.h - MARGIN * 2, (t) => ({ x: b.w - MARGIN / 2, y: MARGIN + t * (b.h - MARGIN * 2) }), 300);
  const tile = Math.max(6, px * 0.9);
  return (
    <>
      <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, backgroundColor: '#D6D1C6' }} />
      {/* paving joints */}
      {Array.from({ length: Math.ceil(W / tile) }, (_, i) => (
        <View key={`v${i}`} style={{ position: 'absolute', left: i * tile, top: 0, width: 1, height: H, backgroundColor: 'rgba(120,110,95,0.18)' }} />
      ))}
      {Array.from({ length: Math.ceil(H / tile) }, (_, i) => (
        <View key={`h${i}`} style={{ position: 'absolute', left: 0, top: i * tile, width: W, height: 1, backgroundColor: 'rgba(120,110,95,0.18)' }} />
      ))}
      {/* the kerb round the car park */}
      <View style={{ position: 'absolute', left: m - px * 0.22, top: m - px * 0.22, width: lot.w * px + px * 0.44, height: lot.h * px + px * 0.44, borderRadius: px * 0.3, backgroundColor: '#A9A49A' }} />
      {spots.map((s, i) =>
        s.kind === 'tree' ? <Tree key={i} x={s.x * px} y={s.y * px} d={px * (1.15 + rnd(lot.id, 400 + i) * 0.25)} tone={i % 3} /> : <Lamp key={i} x={s.x * px} y={s.y * px} px={px} />,
      )}
    </>
  );
});

function Tree({ x, y, d, tone }: { x: number; y: number; d: number; tone: number }) {
  const greens = [
    ['#3F7F3A', '#5FA24E', '#86C46A'],
    ['#356F45', '#4E9460', '#79B98A'],
    ['#4B7D2E', '#6C9F3F', '#98C863'],
  ][tone];
  return (
    <View style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d }}>
      <View style={{ position: 'absolute', left: d * 0.12, top: d * 0.16, width: d, height: d, borderRadius: d, backgroundColor: 'rgba(0,0,0,0.22)' }} />
      <View style={{ position: 'absolute', left: 0, top: 0, width: d, height: d, borderRadius: d, backgroundColor: greens[0] }} />
      <View style={{ position: 'absolute', left: d * 0.12, top: d * 0.1, width: d * 0.62, height: d * 0.62, borderRadius: d, backgroundColor: greens[1] }} />
      <View style={{ position: 'absolute', left: d * 0.22, top: d * 0.18, width: d * 0.3, height: d * 0.3, borderRadius: d, backgroundColor: greens[2], opacity: 0.8 }} />
    </View>
  );
}

function Lamp({ x, y, px }: { x: number; y: number; px: number }) {
  const g = px * 1.3, p = Math.max(4, px * 0.32);
  return (
    <>
      <View style={{ position: 'absolute', left: x - g / 2, top: y - g / 2, width: g, height: g, borderRadius: g, backgroundColor: 'rgba(255,236,160,0.35)' }} />
      <View style={{ position: 'absolute', left: x - p / 2, top: y - p / 2, width: p, height: p, borderRadius: p, backgroundColor: '#4A5059', borderWidth: Math.max(1, p * 0.2), borderColor: '#FFF4C2' }} />
    </>
  );
}

/* ---------------- the asphalt ---------------- */
/** Texture, oil stains, cracks, painted lines, numbers and arrows: drawn once per level. */
const Ground = memo(function Ground({ lot, px }: { lot: Lot; px: number }) {
  const line = Math.max(2, 0.13 * px);
  const W = lot.w * px, H = lot.h * px;
  const grit = Array.from({ length: Math.round((lot.w * lot.h) / 4) }, (_, i) => ({
    x: rnd(lot.id, i * 3) * W,
    y: rnd(lot.id, i * 3 + 1) * H,
    d: Math.max(1.5, px * (0.05 + rnd(lot.id, i * 3 + 2) * 0.08)),
    light: i % 3 === 0,
  }));
  const cracks = [0, 1, 2].map((i) => ({ x: rnd(lot.id, 900 + i) * W * 0.8, y: rnd(lot.id, 910 + i) * H * 0.9, len: px * (1.2 + rnd(lot.id, 920 + i) * 2), rot: rnd(lot.id, 930 + i) * 180 }));
  // oil stains in the middle of some empty bays, and the odd one in the aisle
  const stains = lot.spots.filter((_, i) => rnd(lot.id, 700 + i) < 0.5).map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 }));
  // painted arrows in open asphalt, pointing towards the target bay
  const arrows = paintedArrows(lot);
  const mouth = (r: Rect) => (r.y < 1 ? { x: r.x + r.w / 2, y: r.y + r.h - 0.55 } : r.x < 1 ? { x: r.x + r.w - 0.55, y: r.y + r.h / 2 } : null);
  return (
    <>
      <LinearGradient colors={['#6A717A', '#5B626A', '#50575F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
      {grit.map((g, i) => (
        <View key={`g${i}`} style={{ position: 'absolute', left: g.x, top: g.y, width: g.d, height: g.d, borderRadius: g.d, backgroundColor: g.light ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.2)' }} />
      ))}
      {stains.map((s, i) => (
        <View key={`o${i}`} style={{ position: 'absolute', left: s.x * px - px * 0.45, top: s.y * px - px * 0.3, width: px * 0.9, height: px * 0.6, borderRadius: px, backgroundColor: 'rgba(25,28,32,0.28)' }} />
      ))}
      {cracks.map((c, i) => (
        <View key={`c${i}`} style={{ position: 'absolute', left: c.x, top: c.y, width: c.len, height: 1.5, backgroundColor: 'rgba(30,32,36,0.45)', transform: [{ rotate: `${c.rot}deg` }] }} />
      ))}
      {lot.spots.map((r, i) => {
        const vertical = r.h >= r.w; // lines run along the bay's long sides
        const mo = mouth(r);
        return (
          <View key={`s${i}`}>
            <View
              style={
                vertical
                  ? { position: 'absolute', left: r.x * px, top: r.y * px, width: r.w * px, height: r.h * px, borderLeftWidth: line, borderRightWidth: line, borderColor: C.paint, opacity: 0.9 }
                  : { position: 'absolute', left: r.x * px, top: r.y * px, width: r.w * px, height: r.h * px, borderTopWidth: line, borderBottomWidth: line, borderColor: C.paint, opacity: 0.9 }
              }
            />
            {mo && px >= 12 ? (
              <Text style={{ position: 'absolute', left: mo.x * px - px * 0.6, top: mo.y * px - px * 0.45, width: px * 1.2, textAlign: 'center', fontSize: Math.max(8, px * 0.55), fontWeight: '800', color: 'rgba(244,241,230,0.55)' }}>
                {i + 1}
              </Text>
            ) : null}
          </View>
        );
      })}
      {arrows.map((a, i) => (
        <View key={`a${i}`} style={{ position: 'absolute', left: a.x * px - px, top: a.y * px - px, width: px * 2, height: px * 2, alignItems: 'center', transform: [{ rotate: `${a.deg}deg` }], opacity: 0.6 }}>
          <View style={{ width: 0, height: 0, borderLeftWidth: px * 0.45, borderRightWidth: px * 0.45, borderBottomWidth: px * 0.6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: C.paint }} />
          <View style={{ width: px * 0.22, height: px * 1.1, backgroundColor: C.paint }} />
        </View>
      ))}
    </>
  );
});

/** Up to two painted arrows on empty asphalt, pointing (in quarter turns) towards the target bay. */
function paintedArrows(lot: Lot) {
  const clear = (x: number, y: number) => {
    const r = { x: x - 1.6, y: y - 1.6, w: 3.2, h: 3.2 };
    const hit = (o: Rect) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;
    if (x < 2 || y < 2 || x > lot.w - 2 || y > lot.h - 2) return false;
    if (hit(lot.bay) || lot.obstacles.some(hit) || lot.spots.some(hit)) return false;
    return Math.hypot(x - lot.start.x, y - lot.start.y) > 4;
  };
  const out: { x: number; y: number; deg: number }[] = [];
  const bx = lot.bay.x + lot.bay.w / 2, by = lot.bay.y + lot.bay.h / 2;
  for (let k = 0; k < 40 && out.length < 2; k++) {
    const x = 2 + rnd(lot.id, 1200 + k) * (lot.w - 4), y = 2 + rnd(lot.id, 1300 + k) * (lot.h - 4);
    if (!clear(x, y) || out.some((o) => Math.hypot(o.x - x, o.y - y) < 6)) continue;
    const dx = bx - x, dy = by - y;
    const deg = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 90 : 270) : dy > 0 ? 180 : 0;
    out.push({ x, y, deg });
  }
  return out;
}

/* ---------------- the target bay ---------------- */
/** Blue and glowing, with chevrons that flow the way the car must face, and a P sign. */
function TargetBay({ lot, px }: { lot: Lot; px: number }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const flow = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    p.value = withRepeat(withTiming(1, { duration: 800 }), -1, true);
    flow.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1, false);
  }, [p, flow, still]);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.55 + p.value * 0.45 }));
  const b = lot.bay;
  const long = Math.max(b.w, b.h) * px, short = Math.min(b.w, b.h) * px;
  const a = short * 0.5;
  const chevStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -flow.value * a * 0.8 }], opacity: 1 - Math.abs(flow.value - 0.5) * 0.9 }));
  const vertical = b.face % 2 === 0;
  return (
    <>
      <LinearGradient colors={['rgba(61,139,232,0.55)', 'rgba(61,139,232,0.25)']} style={{ position: 'absolute', left: b.x * px, top: b.y * px, width: b.w * px, height: b.h * px }} />
      <Animated.View style={[{ position: 'absolute', left: b.x * px - 2, top: b.y * px - 2, width: b.w * px + 4, height: b.h * px + 4, borderWidth: Math.max(2.5, 0.15 * px), borderColor: '#8FC2FF', borderRadius: 5, boxShadow: '0 0 12px rgba(80,160,255,0.9)' }, pulse]} />
      {/* chevrons, drawn pointing up in a box turned to the bay's facing */}
      <View
        style={{
          position: 'absolute',
          left: (b.x + b.w / 2) * px - (vertical ? short : long) / 2,
          top: (b.y + b.h / 2) * px - (vertical ? long : short) / 2,
          width: vertical ? short : long,
          height: vertical ? long : short,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View style={{ width: short, height: long, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${b.face * 90}deg` }] }}>
          <Animated.View style={chevStyle}>
            {[0, 1, 2].map((k) => (
              <View key={k} style={{ width: a * 0.62, height: a * 0.62, marginTop: k ? -a * 0.18 : 0, borderTopWidth: Math.max(3, a * 0.15), borderLeftWidth: Math.max(3, a * 0.15), borderColor: `rgba(255,255,255,${0.9 - k * 0.25})`, transform: [{ rotate: '45deg' }] }} />
            ))}
          </Animated.View>
        </View>
      </View>
      <View style={{ position: 'absolute', left: b.x * px + 3, top: b.y * px + 3, width: Math.max(14, px * 0.8), height: Math.max(14, px * 0.8), borderRadius: 4, backgroundColor: C.accent, borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: Math.max(9, px * 0.55) }}>P</Text>
      </View>
    </>
  );
}

/* ---------------- obstacles ---------------- */
const Things = memo(function Things({ lot, px }: { lot: Lot; px: number }) {
  return (
    <>
      {lot.obstacles.map((o, i) => (
        <Thing key={i} o={o} px={px} id={lot.id} i={i} />
      ))}
    </>
  );
});

export type Body = 'hatch' | 'sedan' | 'suv' | 'pickup' | 'taxi';
const BODIES: Body[] = ['hatch', 'sedan', 'suv', 'pickup', 'sedan', 'hatch', 'taxi', 'suv'];

function Thing({ o, px, id, i }: { o: Obstacle; px: number; id: string; i: number }) {
  const box = { position: 'absolute' as const, left: o.x * px, top: o.y * px, width: o.w * px, height: o.h * px };
  if (o.kind === 'car') {
    // drawn as an upright car, turned to face its way
    const vertical = o.face === 0 || o.face === 2;
    const len = (vertical ? o.h : o.w) * px, wid = (vertical ? o.w : o.h) * px;
    const body = BODIES[Math.floor(rnd(id, 2000 + i) * BODIES.length)];
    const color = body === 'taxi' ? '#F2C230' : PAINTS[(o.paint ?? 0) % PAINTS.length];
    return (
      <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
        <View style={{ width: wid, height: len, transform: [{ rotate: `${(o.face ?? 0) * 90}deg` }] }}>
          <CarShape len={len} wid={wid} color={color} body={body} />
        </View>
      </View>
    );
  }
  if (o.kind === 'cone') {
    const d = o.w * px;
    return (
      <View style={box}>
        <View style={{ position: 'absolute', left: d * 0.15, top: d * 0.2, width: d, height: d, borderRadius: d * 0.25, backgroundColor: 'rgba(0,0,0,0.25)' }} />
        <View style={{ position: 'absolute', left: 0, top: 0, width: d, height: d, borderRadius: d * 0.22, backgroundColor: '#E2701E' }} />
        <View style={{ position: 'absolute', left: d * 0.14, top: d * 0.14, width: d * 0.72, height: d * 0.72, borderRadius: d, backgroundColor: '#F28C28', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: d * 0.46, height: d * 0.46, borderRadius: d, borderWidth: Math.max(1.5, d * 0.1), borderColor: '#FFFFFF' }} />
        </View>
      </View>
    );
  }
  if (o.kind === 'pillar')
    return (
      <View style={[box, { boxShadow: '2px 3px 4px rgba(0,0,0,0.45)' }]}>
        <LinearGradient colors={['#D3D0C8', '#A9A59C']} style={{ flex: 1, borderRadius: 3, borderWidth: Math.max(2, px * 0.08), borderColor: '#E0B826' }} />
      </View>
    );
  if (o.kind === 'planter') {
    const n = Math.max(2, Math.round((o.w * o.h) / 1.4));
    return (
      <View style={[box, { backgroundColor: '#9A958A', borderRadius: px * 0.35, padding: px * 0.15, boxShadow: '0 3px 4px rgba(0,0,0,0.3)' }]}>
        <View style={{ flex: 1, backgroundColor: '#6E4F33', borderRadius: px * 0.25, overflow: 'hidden' }}>
          {Array.from({ length: n }, (_, k) => {
            const d = px * (0.8 + rnd(id, 3000 + i * 50 + k) * 0.6);
            return (
              <View
                key={k}
                style={{
                  position: 'absolute',
                  left: rnd(id, 3100 + i * 50 + k) * (o.w * px - d * 0.6) - d * 0.2,
                  top: rnd(id, 3200 + i * 50 + k) * (o.h * px - d * 0.6) - d * 0.2,
                  width: d,
                  height: d,
                  borderRadius: d,
                  backgroundColor: k % 4 === 0 ? '#7DBA5E' : k % 2 ? '#4E8F3E' : '#5FA24E',
                  borderWidth: 1,
                  borderColor: 'rgba(30,60,25,0.35)',
                }}>
                {k % 5 === 2 ? <View style={{ position: 'absolute', left: d * 0.3, top: d * 0.3, width: d * 0.22, height: d * 0.22, borderRadius: d, backgroundColor: '#F2D24C' }} /> : null}
              </View>
            );
          })}
        </View>
      </View>
    );
  }
  if (o.kind === 'kerb') {
    const stripe = px * 0.8;
    const vertical = o.h > o.w;
    const n = Math.ceil((vertical ? o.h : o.w) / 0.8);
    // big pavement islands get paving joints and a row of trees, so they look like a real pavement
    const big = Math.min(o.w, o.h) > 1.6;
    const tile = px * 1.2;
    const across = vertical ? o.w : o.h;
    const treeD = Math.min(across * 0.55, 2.4) * px;
    const trees = big ? Math.floor((vertical ? o.h : o.w) / 4.5) : 0;
    return (
      <View style={[box, { backgroundColor: '#D3CEC3', overflow: 'hidden' }]}>
        {big &&
          Array.from({ length: Math.ceil((o.w * px) / tile) }, (_, k) => (
            <View key={`pv${k}`} style={{ position: 'absolute', left: k * tile, top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(120,110,95,0.25)' }} />
          ))}
        {big &&
          Array.from({ length: Math.ceil((o.h * px) / tile) }, (_, k) => (
            <View key={`ph${k}`} style={{ position: 'absolute', top: k * tile, left: 0, right: 0, height: 1, backgroundColor: 'rgba(120,110,95,0.25)' }} />
          ))}
        {Array.from({ length: trees }, (_, k) => {
          const along = ((k + 0.5) / trees) * (vertical ? o.h : o.w) * px;
          const mid = (across * px) / 2;
          const cx = vertical ? mid : along, cy = vertical ? along : mid;
          return (
            <View key={`tr${k}`} style={{ position: 'absolute', left: cx - treeD / 2, top: cy - treeD / 2, width: treeD, height: treeD }}>
              <View style={{ position: 'absolute', left: treeD * 0.12, top: treeD * 0.14, width: treeD, height: treeD, borderRadius: treeD, backgroundColor: 'rgba(0,0,0,0.22)' }} />
              <View style={{ width: treeD, height: treeD, borderRadius: treeD, overflow: 'hidden', backgroundColor: '#4E9A4A' }}>
                <LinearGradient colors={['#7CC36A', '#3E7F3B']} start={{ x: 0.2, y: 0.1 }} end={{ x: 0.9, y: 1 }} style={{ flex: 1 }} />
                <View style={{ position: 'absolute', left: treeD * 0.18, top: treeD * 0.16, width: treeD * 0.32, height: treeD * 0.32, borderRadius: treeD, backgroundColor: 'rgba(255,255,255,0.18)' }} />
              </View>
            </View>
          );
        })}
        <View style={vertical ? { position: 'absolute', right: 0, top: 0, bottom: 0, width: Math.max(3, px * 0.18) } : { position: 'absolute', left: 0, right: 0, bottom: 0, height: Math.max(3, px * 0.18) }}>
          {Array.from({ length: n }, (_, k) => (
            <View key={k} style={vertical ? { position: 'absolute', left: 0, right: 0, top: k * stripe, height: stripe, backgroundColor: k % 2 ? '#FFFFFF' : '#D8473B' } : { position: 'absolute', top: 0, bottom: 0, left: k * stripe, width: stripe, backgroundColor: k % 2 ? '#FFFFFF' : '#D8473B' }} />
          ))}
        </View>
      </View>
    );
  }
  return (
    <View style={[box, { boxShadow: '0 2px 3px rgba(0,0,0,0.35)' }]}>
      <LinearGradient colors={['#A6A39C', '#7E7B74']} style={{ flex: 1 }} />
    </View>
  );
}

/** A car seen from above, pointing up: shaded body, glass, roof, mirrors and lights. Exported for the menu art. */
/** stripe: colour of the twin racing stripes (none if left out). stripes: white stripes (older callers). */
export function CarShape({ len, wid, color, body = 'sedan', stripes = false, stripe }: { len: number; wid: number; color: string; body?: Body; stripes?: boolean; stripe?: string }) {
  const sc = stripe ?? (stripes ? 'rgba(255,255,255,0.9)' : null);
  const r = wid * (body === 'suv' ? 0.18 : body === 'hatch' ? 0.34 : 0.28);
  const glass = ['#2B4660', '#16263A'] as const;
  return (
    <View style={{ width: wid, height: len }}>
      {/* shadow on the ground */}
      <View style={{ position: 'absolute', left: wid * 0.1, top: len * 0.05, width: wid, height: len, borderRadius: r, backgroundColor: 'rgba(0,0,0,0.3)' }} />
      {/* mirrors */}
      <View style={{ position: 'absolute', left: -wid * 0.09, top: len * 0.3, width: wid * 0.14, height: len * 0.05, borderRadius: 3, backgroundColor: color }} />
      <View style={{ position: 'absolute', right: -wid * 0.09, top: len * 0.3, width: wid * 0.14, height: len * 0.05, borderRadius: 3, backgroundColor: color }} />
      <View style={{ position: 'absolute', left: 0, top: 0, width: wid, height: len, borderRadius: r, overflow: 'hidden', backgroundColor: color }}>
        <LinearGradient colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.25)']} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        {sc ? (
          <>
            <View style={{ position: 'absolute', left: wid * 0.34, top: 0, bottom: 0, width: wid * 0.1, backgroundColor: sc }} />
            <View style={{ position: 'absolute', right: wid * 0.34, top: 0, bottom: 0, width: wid * 0.1, backgroundColor: sc }} />
          </>
        ) : null}
        {/* windscreen */}
        <LinearGradient colors={glass} style={{ position: 'absolute', left: wid * 0.1, right: wid * 0.1, top: len * (body === 'pickup' ? 0.2 : 0.22), height: len * 0.15, borderTopLeftRadius: wid * 0.18, borderTopRightRadius: wid * 0.18, borderRadius: wid * 0.06 }} />
        <View style={{ position: 'absolute', left: wid * 0.22, top: len * 0.235, width: wid * 0.14, height: len * 0.1, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', transform: [{ skewX: '-20deg' }] }} />
        {body === 'pickup' ? (
          // a cab, then an open load bed
          <>
            <View style={{ position: 'absolute', left: wid * 0.12, right: wid * 0.12, top: len * 0.37, height: len * 0.14, borderRadius: wid * 0.08, backgroundColor: 'rgba(0,0,0,0.08)' }} />
            <View style={{ position: 'absolute', left: wid * 0.1, right: wid * 0.1, top: len * 0.55, bottom: len * 0.06, borderRadius: wid * 0.06, backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: Math.max(1, wid * 0.05), borderColor: 'rgba(0,0,0,0.2)' }} />
          </>
        ) : (
          <>
            {/* roof */}
            <View style={{ position: 'absolute', left: wid * 0.13, right: wid * 0.13, top: len * 0.38, height: len * (body === 'suv' ? 0.36 : 0.3), borderRadius: wid * 0.12, backgroundColor: 'rgba(255,255,255,0.14)' }}>
              {body === 'suv' ? (
                <>
                  <View style={{ position: 'absolute', left: wid * 0.04, top: '8%', bottom: '8%', width: 2, backgroundColor: 'rgba(0,0,0,0.35)' }} />
                  <View style={{ position: 'absolute', right: wid * 0.04, top: '8%', bottom: '8%', width: 2, backgroundColor: 'rgba(0,0,0,0.35)' }} />
                </>
              ) : null}
              {body === 'taxi' ? <View style={{ position: 'absolute', left: '25%', right: '25%', top: '35%', height: len * 0.06, borderRadius: 2, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#333' }} /> : null}
            </View>
            {/* rear window */}
            <LinearGradient colors={glass} style={{ position: 'absolute', left: wid * 0.14, right: wid * 0.14, top: len * (body === 'suv' ? 0.75 : body === 'hatch' ? 0.72 : 0.7), height: len * 0.1, borderRadius: wid * 0.06 }} />
          </>
        )}
        {/* lights */}
        <View style={{ position: 'absolute', left: wid * 0.07, top: 1, width: wid * 0.22, height: len * 0.04, borderRadius: 3, backgroundColor: '#FFF6C8' }} />
        <View style={{ position: 'absolute', right: wid * 0.07, top: 1, width: wid * 0.22, height: len * 0.04, borderRadius: 3, backgroundColor: '#FFF6C8' }} />
        <View style={{ position: 'absolute', left: wid * 0.07, bottom: 1, width: wid * 0.22, height: len * 0.035, borderRadius: 3, backgroundColor: '#C93228' }} />
        <View style={{ position: 'absolute', right: wid * 0.07, bottom: 1, width: wid * 0.22, height: len * 0.035, borderRadius: 3, backgroundColor: '#C93228' }} />
      </View>
    </View>
  );
}

/* ---------------- your car ---------------- */
/** Your car: moved and turned by shared values; the front wheels steer, lights react, sparks fly on a scratch. */
function PlayerCar({ lot, px, car, skin }: { lot: Lot; px: number; car: CarValues; skin: Skin }) {
  const V = VEHICLES[lot.vehicle];
  const len = V.len * px, wid = V.wid * px;
  const big = lot.vehicle === 'truck' || lot.vehicle === 'van';
  const body = useAnimatedStyle(() => ({
    transform: [{ translateX: car.x.value * px - wid / 2 }, { translateY: car.y.value * px - len / 2 }, { rotate: `${car.h.value}rad` }],
  }));
  const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: `${car.steer.value * MAX_ANGLE}rad` }] }));
  const flash = useAnimatedStyle(() => ({ opacity: car.flash.value * 0.6 }));
  const brake = useAnimatedStyle(() => ({ opacity: Math.max(car.brake.value, 0.15) }));
  const rev = useAnimatedStyle(() => ({ opacity: car.reverse.value }));
  const tw = wid * 0.2, tl = len * (big ? 0.11 : 0.16); // tyre size
  const beam = len * 0.55;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: wid, height: len }, body]}>
      {/* headlight beams on the ground ahead */}
      <LinearGradient colors={['rgba(255,244,190,0.45)', 'rgba(255,244,190,0)']} style={{ position: 'absolute', left: wid * 0.02, top: -beam, width: wid * 0.34, height: beam, borderTopLeftRadius: wid * 0.3, borderTopRightRadius: wid * 0.3 }} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} />
      <LinearGradient colors={['rgba(255,244,190,0.45)', 'rgba(255,244,190,0)']} style={{ position: 'absolute', right: wid * 0.02, top: -beam, width: wid * 0.34, height: beam, borderTopLeftRadius: wid * 0.3, borderTopRightRadius: wid * 0.3 }} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} />
      {/* brake glow and reversing lights behind */}
      <Animated.View style={[{ position: 'absolute', left: -wid * 0.05, right: -wid * 0.05, bottom: -len * 0.08, height: len * 0.14, borderRadius: wid, backgroundColor: 'rgba(255,40,30,0.55)', boxShadow: '0 0 10px rgba(255,40,30,0.9)' }, brake]} />
      <Animated.View style={[{ position: 'absolute', left: wid * 0.1, right: wid * 0.1, bottom: -len * 0.28, height: len * 0.3, borderBottomLeftRadius: wid, borderBottomRightRadius: wid, backgroundColor: 'rgba(255,255,255,0.35)' }, rev]} />
      {/* tyres peek out at the corners; the front pair steers */}
      <Animated.View style={[{ position: 'absolute', left: -tw * 0.3, top: len * 0.13, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }, wheel]} />
      <Animated.View style={[{ position: 'absolute', right: -tw * 0.3, top: len * 0.13, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }, wheel]} />
      <View style={{ position: 'absolute', left: -tw * 0.3, bottom: len * 0.11, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }} />
      <View style={{ position: 'absolute', right: -tw * 0.3, bottom: len * 0.11, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }} />
      {big ? <Lorry len={len} wid={wid} van={lot.vehicle === 'van'} color={skin.color} /> : <CarShape len={len} wid={wid} color={skin.color} body={skin.body} stripe={skin.stripe} />}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: wid, height: len, borderRadius: wid * 0.28, backgroundColor: '#FFFFFF' }, flash]} />
      <Sparks wid={wid} len={len} flash={car.flash} />
    </Animated.View>
  );
}

/** A van or lorry from above: a red cab in front and a white cargo box with a stripe behind. */
function Lorry({ len, wid, van, color }: { len: number; wid: number; van: boolean; color: string }) {
  const cab = len * (van ? 0.34 : 0.24);
  return (
    <View style={{ width: wid, height: len }}>
      <View style={{ position: 'absolute', left: wid * 0.12, top: len * 0.06, width: wid, height: len, borderRadius: wid * 0.15, backgroundColor: 'rgba(0,0,0,0.3)' }} />
      <View style={{ position: 'absolute', left: -wid * 0.08, top: cab * 0.55, width: wid * 0.12, height: len * 0.035, borderRadius: 2, backgroundColor: '#2C3239' }} />
      <View style={{ position: 'absolute', right: -wid * 0.08, top: cab * 0.55, width: wid * 0.12, height: len * 0.035, borderRadius: 2, backgroundColor: '#2C3239' }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: cab + wid * 0.2, borderRadius: wid * 0.22, backgroundColor: color, overflow: 'hidden' }}>
        <LinearGradient colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.25)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        <LinearGradient colors={['#2B4660', '#16263A']} style={{ position: 'absolute', left: wid * 0.1, right: wid * 0.1, top: cab * 0.25, height: cab * 0.32, borderRadius: wid * 0.08 }} />
        <View style={{ position: 'absolute', left: wid * 0.07, top: 1, width: wid * 0.22, height: len * 0.03, borderRadius: 3, backgroundColor: '#FFF6C8' }} />
        <View style={{ position: 'absolute', right: wid * 0.07, top: 1, width: wid * 0.22, height: len * 0.03, borderRadius: 3, backgroundColor: '#FFF6C8' }} />
      </View>
      <View style={{ position: 'absolute', left: wid * 0.02, right: wid * 0.02, top: cab + wid * 0.05, bottom: 0, borderRadius: wid * 0.07, overflow: 'hidden', borderWidth: 1.5, borderColor: '#BDB9AF' }}>
        <LinearGradient colors={['#FFFFFF', '#E4E1D8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        {Array.from({ length: van ? 3 : 6 }, (_, k) => (
          <View key={k} style={{ position: 'absolute', left: 3, right: 3, top: `${((k + 1) * 100) / (van ? 4 : 7)}%`, height: 1, backgroundColor: 'rgba(0,0,0,0.12)' }} />
        ))}
        <View style={{ position: 'absolute', left: wid * 0.4, width: wid * 0.16, top: 0, bottom: 0, backgroundColor: color, opacity: 0.85 }} />
        <View style={{ position: 'absolute', left: wid * 0.07, bottom: 1, width: wid * 0.2, height: len * 0.025, borderRadius: 2, backgroundColor: '#C93228' }} />
        <View style={{ position: 'absolute', right: wid * 0.07, bottom: 1, width: wid * 0.2, height: len * 0.025, borderRadius: 2, backgroundColor: '#C93228' }} />
      </View>
    </View>
  );
}

/** Little yellow sparks that fly out from the car when it scrapes something. */
function Sparks({ wid, len, flash }: { wid: number; len: number; flash: SharedValue<number> }) {
  const dirs = [0, 50, 110, 170, 230, 290];
  return (
    <>
      {dirs.map((deg, k) => (
        <Spark key={k} deg={deg} wid={wid} len={len} flash={flash} />
      ))}
    </>
  );
}
function Spark({ deg, wid, len, flash }: { deg: number; wid: number; len: number; flash: SharedValue<number> }) {
  const rad = (deg * Math.PI) / 180;
  const reach = Math.max(wid, len) * 0.65;
  const style = useAnimatedStyle(() => {
    const t = 1 - flash.value;
    return { opacity: flash.value > 0.05 ? flash.value : 0, transform: [{ translateX: Math.sin(rad) * (wid * 0.4 + t * reach) }, { translateY: -Math.cos(rad) * (len * 0.4 + t * reach * 0.6) }, { scale: 0.6 + flash.value }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: wid / 2 - 4, top: len / 2 - 4, width: 8, height: 8, borderRadius: 2, backgroundColor: '#FFD34D', boxShadow: '0 0 6px #FFB000', transform: [{ rotate: '45deg' }] }, style]} />;
}

/** Fills up while the car stands still in the bay: when full, it's parked. */
function HoldRing({ lot, px, hold }: { lot: Lot; px: number; hold: SharedValue<number> }) {
  const b = lot.bay;
  const d = Math.min(b.w, b.h) * px * 0.8;
  const ring = useAnimatedStyle(() => ({ opacity: hold.value > 0 ? 1 : 0 }));
  const fill = useAnimatedStyle(() => ({ transform: [{ scale: hold.value }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: (b.x + b.w / 2) * px - d / 2, top: (b.y + b.h / 2) * px - d / 2, width: d, height: d, borderRadius: d, borderWidth: 4, borderColor: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 10px rgba(242,194,58,0.9)' }, ring]}>
      <Animated.View style={[{ width: d - 8, height: d - 8, borderRadius: d, backgroundColor: C.glow }, fill]} />
    </Animated.View>
  );
}

function Trail({ trail, px }: { trail: readonly Pose[]; px: number }) {
  const d = Math.max(6, px * 0.32);
  return (
    <>
      {trail.map((p, i) =>
        i % 2 ? null : <View key={`t${i}`} style={{ position: 'absolute', left: p.x * px - d / 2, top: p.y * px - d / 2, width: d, height: d, borderRadius: d, backgroundColor: C.glow, opacity: 0.9, boxShadow: '0 0 6px rgba(242,194,58,0.9)' }} />,
      )}
    </>
  );
}
