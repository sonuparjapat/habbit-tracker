import { LinearGradient } from 'expo-linear-gradient';
import { CAR_ART } from '../carArt';
import { carKey, TAXI } from '../carKey';
import type { Skin } from '../garage';
import { memo, useEffect } from 'react';
import { Image, Text, View, type ImageStyle, type StyleProp } from 'react-native';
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

// Every picture is painted by scripts/make-art.mjs (npm run art).
const ART = {
  trees: [require('../../assets/lot/tree0.webp'), require('../../assets/lot/tree1.webp'), require('../../assets/lot/tree2.webp'), require('../../assets/lot/tree3.webp')],
  bushes: [require('../../assets/lot/bush0.webp'), require('../../assets/lot/bush1.webp'), require('../../assets/lot/bush2.webp')],
  lamp: require('../../assets/lot/lamp.webp'),
  cone: require('../../assets/lot/cone.webp'),
  pillar: require('../../assets/lot/pillar.webp'),
  coin: require('../../assets/lot/coin.webp'),
  asphalt: require('../../assets/lot/asphalt.webp'),
  paving: require('../../assets/lot/paving.webp'),
  stain: require('../../assets/lot/stain.webp'),
  crack: require('../../assets/lot/crack.webp'),
  skid: require('../../assets/lot/skid.webp'),
  drain: require('../../assets/lot/drain.webp'),
  beam: require('../../assets/lot/beam.webp'),
  red: require('../../assets/lot/red.webp'),
  white: require('../../assets/lot/white.webp'),
  night: require('../../assets/lot/night.webp'),
};

/** A picture with its middle at (x, y). `turn` keeps its light coming from the upper left when the board is turned. */
function Pic({ src, x, y, w, h = w, turn = 0, opacity = 1 }: { src: number; x: number; y: number; w: number; h?: number; turn?: number; opacity?: number }) {
  return <Image source={src} fadeDuration={0} style={{ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, opacity, transform: turn ? [{ rotate: `${turn}deg` }] : [] }} />;
}
/** Covers an area with one repeating square picture, `tile` pixels wide. */
export function Tiles({ src, w, h, tile, under }: { src: number; w: number; h: number; tile: number; under: string }) {
  const cols = Math.ceil(w / tile), rows = Math.ceil(h / tile);
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, overflow: 'hidden', backgroundColor: under }}>
      {Array.from({ length: cols * rows }, (_, i) => (
        // a pixel wider than its place, so no hairline shows between two pictures
        <Image key={i} source={src} fadeDuration={0} style={{ position: 'absolute', left: (i % cols) * tile, top: Math.floor(i / cols) * tile, width: tile + 1, height: tile + 1 }} />
      ))}
    </View>
  );
}
export const ASPHALT = ART.asphalt;
export const SPOTLIGHT = ART.white;
/** Where shadows fall, in board directions: always to the lower right of the screen, also when the board is turned. */
const shade = (wide: boolean, d: number) => (wide ? { x: d, y: -d } : { x: d, y: d });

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
        <Surroundings lot={lot} px={px} wide={wide} />
        <View style={{ position: 'absolute', left: MARGIN * px, top: MARGIN * px, width: lot.w * px, height: lot.h * px }}>
          <Ground lot={lot} px={px} wide={wide} />
          {trail ? <Trail trail={trail} px={px} /> : null}
          <TargetBay lot={lot} px={px} />
          <Things lot={lot} px={px} wide={wide} />
          {lot.coins.map((c, i) => (coinsTaken[i] ? null : <Coin key={`coin${i}`} x={c.x} y={c.y} px={px} wide={wide} />))}
          {lot.night ? <Night lot={lot} px={px} car={car} /> : null}
          <HoldRing lot={lot} px={px} hold={car.hold} />
          <PlayerCar lot={lot} px={px} car={car} skin={skin} wide={wide} />
        </View>
      </View>
    </View>
  );
}

/** A bonus coin on the road: gold with a star. It gently grows and shrinks, so it is noticed. */
function Coin({ x, y, px, wide }: { x: number; y: number; px: number; wide: boolean }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!still) p.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [p, still]);
  const d = Math.max(14, px * 1.1) * 1.9; // the picture has a glow around the coin
  const beat = useAnimatedStyle(() => ({ transform: [{ scale: 0.94 + p.value * 0.14 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x * px - d / 2, top: y * px - d / 2, width: d, height: d }, beat]} accessibilityLabel="Bonus coin">
      <Pic src={ART.coin} x={d / 2} y={d / 2} w={d} turn={wide ? -90 : 0} />
    </Animated.View>
  );
}

/**
 * Night parking: darkness everywhere except a pool of headlight round your car and the lit target bay.
 * Drawn as a soft-edged picture with a clear middle that follows the car, and plain darkness around it.
 */
function Night({ lot, px, car }: { lot: Lot; px: number; car: CarValues }) {
  const light = Math.round(6.6 * px); // half the size of the night picture. Whole pixels here and below, so no line shows where picture and darkness meet
  const dark = Math.round(Math.max(lot.w, lot.h) * px * 2);
  const size = (light + dark) * 2;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: Math.round(car.x.value * px - size / 2) }, { translateY: Math.round(car.y.value * px - size / 2) }] }));
  const b = lot.bay;
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderWidth: dark, borderColor: 'rgba(7,11,28,0.9)' }, style]}>
        <Image source={ART.night} fadeDuration={0} style={{ position: 'absolute', left: 0, top: 0, width: light * 2, height: light * 2 }} />
      </Animated.View>
      {/* the bay's own lights: a glowing frame in the dark */}
      <View pointerEvents="none" style={{ position: 'absolute', left: b.x * px, top: b.y * px, width: b.w * px, height: b.h * px, borderWidth: 3, borderColor: '#7CE3FF', borderRadius: 6, boxShadow: '0 0 14px rgba(124,227,255,0.9)' }} />
    </>
  );
}

/* ---------------- scenery around the lot ---------------- */
const Surroundings = memo(function Surroundings({ lot, px, wide }: { lot: Lot; px: number; wide: boolean }) {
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
  const kerb = px * 0.26;
  return (
    <>
      <Tiles src={ART.paving} w={W} h={H} tile={px * 4.2} under="#CFC9BC" />
      {/* the kerb round the car park: a light top edge and a dark step down to the asphalt */}
      <LinearGradient
        colors={['#E9E5DB', '#B5AFA2', '#8B867B']}
        start={{ x: 0, y: wide ? 1 : 0 }}
        end={{ x: 1, y: wide ? 0 : 1 }}
        style={{ position: 'absolute', left: m - kerb, top: m - kerb, width: lot.w * px + kerb * 2, height: lot.h * px + kerb * 2, borderRadius: px * 0.32, boxShadow: '0 0 3px rgba(30,28,24,0.6)' }}
      />
      {spots.map((s, i) =>
        s.kind === 'tree' ? (
          <Pic key={i} src={ART.trees[rnd(lot.id, 600 + i) < 0.14 ? 3 : i % 3]} x={s.x * px} y={s.y * px} w={px * (1.75 + rnd(lot.id, 400 + i) * 0.45)} turn={wide ? -90 : 0} />
        ) : (
          <Pic key={i} src={ART.lamp} x={s.x * px} y={s.y * px} w={px * 1.9} turn={wide ? -90 : 0} />
        ),
      )}
    </>
  );
});

/* ---------------- the asphalt ---------------- */
/** Texture, oil stains, cracks, painted lines, numbers and arrows: drawn once per level. */
const Ground = memo(function Ground({ lot, px, wide }: { lot: Lot; px: number; wide: boolean }) {
  const line = Math.max(2, 0.13 * px);
  const W = lot.w * px, H = lot.h * px;
  const cracks = [0, 1, 2].map((i) => ({ x: rnd(lot.id, 900 + i) * W * 0.8, y: rnd(lot.id, 910 + i) * H * 0.9, len: px * (2 + rnd(lot.id, 920 + i) * 2.4), rot: rnd(lot.id, 930 + i) * 180 }));
  // oil stains in the middle of some empty bays, and the odd one in the aisle
  const stains = lot.spots.filter((_, i) => rnd(lot.id, 700 + i) < 0.5).map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 }));
  // tyre marks and a drain in the open
  const marks = [0, 1].map((i) => ({ x: (0.15 + rnd(lot.id, 940 + i) * 0.7) * W, y: (0.15 + rnd(lot.id, 950 + i) * 0.7) * H, deg: rnd(lot.id, 960 + i) * 360 }));
  const drain = { x: (0.3 + rnd(lot.id, 970) * 0.4) * W, y: (0.35 + rnd(lot.id, 971) * 0.3) * H };
  // painted arrows in open asphalt, pointing towards the target bay
  const arrows = paintedArrows(lot);
  const edge = px * 0.7, sun = shade(wide, 1);
  const mouth = (r: Rect) => (r.y < 1 ? { x: r.x + r.w / 2, y: r.y + r.h - 0.55 } : r.x < 1 ? { x: r.x + r.w - 0.55, y: r.y + r.h / 2 } : null);
  return (
    <>
      <Tiles src={ART.asphalt} w={W} h={H} tile={px * 7} under="#5A616A" />
      {/* brighter towards the sun, and a soft shadow below the kerb on the sunny sides */}
      <LinearGradient colors={['rgba(255,248,225,0.13)', 'rgba(255,248,225,0)', 'rgba(6,10,20,0.2)']} start={{ x: 0, y: sun.y > 0 ? 0 : 1 }} end={{ x: 1, y: sun.y > 0 ? 1 : 0 }} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
      <LinearGradient colors={['rgba(6,10,20,0.42)', 'rgba(6,10,20,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, width: edge, height: H }} />
      <LinearGradient colors={['rgba(6,10,20,0.42)', 'rgba(6,10,20,0)']} start={{ x: 0, y: sun.y > 0 ? 0 : 1 }} end={{ x: 0, y: sun.y > 0 ? 1 : 0 }} style={{ position: 'absolute', left: 0, top: sun.y > 0 ? 0 : H - edge, width: W, height: edge }} />
      {stains.map((s, i) => (
        <Pic key={`o${i}`} src={ART.stain} x={s.x * px} y={s.y * px} w={px * (1.3 + rnd(lot.id, 720 + i) * 0.9)} turn={rnd(lot.id, 740 + i) * 360} />
      ))}
      {marks.map((k, i) => (
        <Pic key={`m${i}`} src={ART.skid} x={k.x} y={k.y} w={px * 4.6} turn={k.deg} opacity={0.6} />
      ))}
      <Pic src={ART.drain} x={drain.x} y={drain.y} w={px * 1.05} turn={wide ? -90 : 0} />
      {cracks.map((c, i) => (
        <Pic key={`c${i}`} src={ART.crack} x={c.x + c.len / 2} y={c.y} w={c.len} h={c.len * 0.375} turn={c.rot} opacity={0.75} />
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
const Things = memo(function Things({ lot, px, wide }: { lot: Lot; px: number; wide: boolean }) {
  return (
    <>
      {lot.obstacles.map((o, i) => (
        <Thing key={i} o={o} px={px} id={lot.id} i={i} wide={wide} />
      ))}
    </>
  );
});

export type Body = 'hatch' | 'sedan' | 'suv' | 'pickup' | 'taxi';
const BODIES: Body[] = ['hatch', 'sedan', 'suv', 'pickup', 'sedan', 'hatch', 'taxi', 'suv'];

function Thing({ o, px, id, i, wide }: { o: Obstacle; px: number; id: string; i: number; wide: boolean }) {
  const sun = shade(wide, px * 0.16);
  const drop = `${sun.x}px ${sun.y}px ${px * 0.22}px rgba(6,10,20,0.5)`;
  const light = { start: { x: 0, y: wide ? 1 : 0 }, end: { x: 1, y: wide ? 0 : 1 } }; // gradients run away from the sun
  const box = { position: 'absolute' as const, left: o.x * px, top: o.y * px, width: o.w * px, height: o.h * px };
  if (o.kind === 'car') {
    // drawn as an upright car, turned to face its way
    const vertical = o.face === 0 || o.face === 2;
    const len = (vertical ? o.h : o.w) * px, wid = (vertical ? o.w : o.h) * px;
    const body = BODIES[Math.floor(rnd(id, 2000 + i) * BODIES.length)];
    const color = body === 'taxi' ? TAXI : PAINTS[(o.paint ?? 0) % PAINTS.length];
    return (
      <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
        <View style={{ position: 'absolute', left: box.width / 2 - wid / 2 + sun.x * 1.5, top: box.height / 2 - len / 2 + sun.y * 1.5, transform: [{ rotate: `${(o.face ?? 0) * 90}deg` }] }}>
          <CarShadow len={len} wid={wid} kind={body} />
        </View>
        <View style={{ width: wid, height: len, transform: [{ rotate: `${(o.face ?? 0) * 90}deg` }] }}>
          <CarShape len={len} wid={wid} color={color} body={body} />
        </View>
      </View>
    );
  }
  const cx = o.w * px * 0.5, cy = o.h * px * 0.5;
  if (o.kind === 'cone')
    return (
      <View style={box}>
        <Pic src={ART.cone} x={cx} y={cy} w={o.w * px * 1.56} turn={wide ? -90 : 0} />
      </View>
    );
  if (o.kind === 'pillar')
    return (
      <View style={box}>
        <Pic src={ART.pillar} x={cx} y={cy} w={o.w * px * 1.5} h={o.h * px * 1.5} turn={wide ? -90 : 0} />
      </View>
    );
  if (o.kind === 'planter') {
    // a stone box full of earth, with a row of bushes that hang a little over the edge
    const long = Math.max(o.w, o.h), short = Math.min(o.w, o.h), rows = Math.max(1, Math.round(short / 1.15));
    const n = Math.max(1, Math.round(long / 0.95)), size = Math.max(1.5, (short / rows) * 1.5) * px;
    return (
      <View style={[box, { borderRadius: px * 0.3, boxShadow: drop }]}>
        <LinearGradient {...light} colors={['#EFEBE1', '#B9B3A6', '#8A857A']} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: px * 0.3 }} />
        <LinearGradient {...light} colors={['#33231A', '#5E4330', '#74553C']} style={{ position: 'absolute', left: px * 0.17, top: px * 0.17, right: px * 0.17, bottom: px * 0.17, borderRadius: px * 0.2 }} />
        {Array.from({ length: n * rows }, (_, k) => {
          const along = (((k % n) + 0.5) / n) * long * px, side = ((Math.floor(k / n) + 0.5) / rows) * short * px;
          const q = rnd(id, 3100 + i * 50 + k);
          return <Pic key={k} src={ART.bushes[q < 0.5 ? 0 : q < 0.78 ? 1 : 2]} x={o.w >= o.h ? along : side} y={o.w >= o.h ? side : along} w={size * (0.86 + rnd(id, 3000 + i * 50 + k) * 0.24)} turn={wide ? -90 : 0} />;
        })}
      </View>
    );
  }
  if (o.kind === 'kerb') {
    const stripe = px * 0.8;
    const vertical = o.h > o.w;
    const n = Math.ceil((vertical ? o.h : o.w) / 0.8);
    // big pavement islands get paving joints and a row of trees, so they look like a real pavement
    const big = Math.min(o.w, o.h) > 1.6;
    const across = vertical ? o.w : o.h;
    const treeD = Math.min(across * 0.8, 3.4) * px;
    const trees = big ? Math.floor((vertical ? o.h : o.w) / 4.5) : 0;
    return (
      <View style={[box, { backgroundColor: '#CFC9BC', boxShadow: drop }]}>
        <Tiles src={ART.paving} w={o.w * px} h={o.h * px} tile={px * 4.2} under="#CFC9BC" />
        <LinearGradient {...light} colors={['rgba(255,255,255,0.18)', 'rgba(6,10,20,0.12)']} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        {Array.from({ length: trees }, (_, k) => {
          const along = ((k + 0.5) / trees) * (vertical ? o.h : o.w) * px, mid = (across * px) / 2;
          return <Pic key={`tr${k}`} src={ART.trees[(k + i) % 4]} x={vertical ? mid : along} y={vertical ? along : mid} w={treeD} turn={wide ? -90 : 0} />;
        })}
        <View style={vertical ? { position: 'absolute', right: 0, top: 0, bottom: 0, width: Math.max(3, px * 0.18) } : { position: 'absolute', left: 0, right: 0, bottom: 0, height: Math.max(3, px * 0.18) }}>
          {Array.from({ length: n }, (_, k) => (
            <View key={k} style={vertical ? { position: 'absolute', left: 0, right: 0, top: k * stripe, height: stripe, backgroundColor: k % 2 ? '#FFFFFF' : '#D8473B' } : { position: 'absolute', top: 0, bottom: 0, left: k * stripe, width: stripe, backgroundColor: k % 2 ? '#FFFFFF' : '#D8473B' }} />
          ))}
        </View>
      </View>
    );
  }
  const lip = Math.min(o.w, o.h) * px * 0.2;
  return (
    // a wall: a bright top stone with a darker edge below it
    <View style={[box, { boxShadow: drop, borderRadius: 2, overflow: 'visible' }]}>
      <LinearGradient {...light} colors={['#EDEAE1', '#B4AFA4', '#7F7A70']} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 2 }} />
      <LinearGradient {...light} colors={['#BDB8AC', '#D6D2C7']} style={{ position: 'absolute', left: lip, top: lip, right: lip, bottom: lip, borderRadius: 1.5 }} />
    </View>
  );
}

/** The car pictures are a little bigger than the car itself, to leave room for mirrors and tyres (same numbers as in make-art.mjs). */
const CAR_PAD = { x: 1.24, y: 1.04 };
const carBox = (len: number, wid: number): StyleProp<ImageStyle> => ({ position: 'absolute', left: (wid * (1 - CAR_PAD.x)) / 2, top: (len * (1 - CAR_PAD.y)) / 2, width: wid * CAR_PAD.x, height: len * CAR_PAD.y });

/** A car, van or lorry seen from above, pointing up. `stripe` is the colour of its racing stripes. Also used in the menus. */
export function CarShape({ len, wid, color, body = 'sedan', stripe }: { len: number; wid: number; color: string; body?: Body | 'van' | 'truck'; stripe?: string }) {
  return (
    <View style={{ width: wid, height: len }}>
      <Image source={CAR_ART[carKey(body, color, stripe)]} fadeDuration={0} style={carBox(len, wid)} />
    </View>
  );
}
/** The car's soft shadow. Draw it under the car, moved away from the sun. */
export function CarShadow({ len, wid, kind }: { len: number; wid: number; kind: Body | 'van' | 'truck' }) {
  return (
    <View style={{ width: wid, height: len }}>
      <Image source={CAR_ART[`shadow-${kind === 'taxi' ? 'sedan' : kind}`]} fadeDuration={0} style={carBox(len, wid)} />
    </View>
  );
}

/* ---------------- your car ---------------- */
/** Your car: moved and turned by shared values; the front wheels steer, lights react, sparks fly on a scratch. */
function PlayerCar({ lot, px, car, skin, wide }: { lot: Lot; px: number; car: CarValues; skin: Skin; wide: boolean }) {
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
  const beam = Math.min(len * 0.95, px * 4.4), kind = lot.vehicle === 'truck' || lot.vehicle === 'van' ? lot.vehicle : skin.body;
  const sun = shade(wide, px * 0.24);
  // the shadow turns with the car but always falls to the same side
  const shadow = useAnimatedStyle(() => ({
    transform: [{ translateX: car.x.value * px - wid / 2 + sun.x }, { translateY: car.y.value * px - len / 2 + sun.y }, { rotate: `${car.h.value}rad` }],
  }));
  return (
    <>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: wid, height: len }, shadow]}>
      <CarShadow len={len} wid={wid} kind={kind} />
    </Animated.View>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: wid, height: len }, body]}>
      {/* headlight beams on the ground ahead */}
      <Pic src={ART.beam} x={wid * 0.12} y={-beam * 0.46} w={beam * 0.72} h={beam} turn={-4} />
      <Pic src={ART.beam} x={wid * 0.88} y={-beam * 0.46} w={beam * 0.72} h={beam} turn={4} />
      {/* brake glow and reversing lights behind */}
      <Animated.View style={[{ position: 'absolute', left: 0, top: len }, brake]}>
        <Pic src={ART.red} x={wid * 0.14} y={0} w={wid * 0.85} h={wid * 0.7} />
        <Pic src={ART.red} x={wid * 0.86} y={0} w={wid * 0.85} h={wid * 0.7} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: len }, rev]}>
        <Pic src={ART.white} x={wid * 0.5} y={wid * 0.35} w={wid * 1.3} h={wid * 1.2} />
      </Animated.View>
      {/* tyres peek out at the corners; the front pair steers */}
      <Animated.View style={[{ position: 'absolute', left: -tw * 0.3, top: len * 0.13, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }, wheel]} />
      <Animated.View style={[{ position: 'absolute', right: -tw * 0.3, top: len * 0.13, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }, wheel]} />
      <View style={{ position: 'absolute', left: -tw * 0.3, bottom: len * 0.11, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }} />
      <View style={{ position: 'absolute', right: -tw * 0.3, bottom: len * 0.11, width: tw, height: tl, borderRadius: 3, backgroundColor: '#15181B' }} />
      <CarShape len={len} wid={wid} color={skin.color} body={kind} stripe={kind === 'truck' ? undefined : skin.stripe} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: wid, height: len, borderRadius: wid * 0.28, backgroundColor: '#FFFFFF' }, flash]} />
      <Sparks wid={wid} len={len} flash={car.flash} />
    </Animated.View>
    </>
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
