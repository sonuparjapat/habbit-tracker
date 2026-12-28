import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInUp,
  ZoomIn,
  ZoomOut,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CAPACITY, type Glass as GlassT } from '../engine/puzzle';
import { C, FLAVOURS, GLASSES } from '../theme';

type Props = {
  layers: GlassT;
  width: number;
  selected: boolean;
  complete: boolean;
  hint?: boolean; // glow when the hint points here
  shake?: number; // change this number to make the glass wiggle ("can't pour there")
  tilt?: number; // -1 = pouring to the left, 1 = to the right, 0 = upright
  incoming?: number | null; // flavour being poured INTO this glass right now (draws the falling stream)
  look?: number; // glass style (index into GLASSES)
  symbols: boolean;
  onPress?: () => void;
  label: string;
  picture?: boolean; // just a picture (inside another button): not tappable itself
  hidden?: number; // mystery: how many bottom layers are still hidden
  lock?: string | null; // locked: the colour of the flavour that opens it
  frozen?: number; // frozen: moves until the ice melts (0 = not frozen)
};

/** A ring of light that pops out once when a glass is finished. */
function Burst({ size }: { size: number }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.set(withTiming(1, { duration: 650, easing: Easing.out(Easing.quad) }));
  }, [k]);
  const st = useAnimatedStyle(() => ({ opacity: 1 - k.value, transform: [{ scale: 0.4 + k.value * 1.3 }] }));
  return <Animated.View pointerEvents="none" style={[styles.burst, { width: size, height: size, borderRadius: size / 2, marginLeft: -size / 2, marginTop: -size / 2 }, st]} />;
}

/** A tiny bubble that keeps rising inside a finished glass. */
function Bubble({ x, size, rise, delay }: { x: number; size: number; rise: number; delay: number }) {
  const still = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!still) t.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2200, easing: Easing.in(Easing.quad) }), -1, false)));
  }, [t, delay, still]);
  const st = useAnimatedStyle(() => ({ opacity: t.value < 0.85 ? 0.75 : (1 - t.value) * 5, transform: [{ translateY: -t.value * rise }] }));
  return <Animated.View pointerEvents="none" style={[styles.bubble, { left: x, bottom: 6, width: size, height: size, borderRadius: size / 2 }, st]} />;
}

/** The falling stream of sharbat while another glass pours into this one. */
function Stream({ color, width, from, to }: { color: string; width: number; from: number; to: number }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.set(withSequence(withTiming(1, { duration: 160 }), withDelay(140, withTiming(0, { duration: 120 }))));
  }, [k]);
  const st = useAnimatedStyle(() => ({ transform: [{ scaleY: k.value }], opacity: k.value > 0.05 ? 1 : 0 }));
  const h = to - from;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: width * 0.43, top: from, width: width * 0.14, height: h, transformOrigin: 'top' }, st]}>
      <View style={{ flex: 1, borderRadius: width * 0.07, backgroundColor: color }} />
      <View style={{ position: 'absolute', left: '20%', top: 0, bottom: 0, width: '22%', backgroundColor: 'rgba(255,255,255,0.45)', borderRadius: 2 }} />
    </Animated.View>
  );
}

/** One sharbat glass: lifts when picked up, tips over to pour, and a finished glass gets ice, a garnish, a straw and bubbles. */
export function Glass({ layers, width, selected, complete, hint, shake = 0, tilt = 0, incoming = null, look = 0, symbols, onPress, label, picture = false, hidden = 0, lock = null, frozen = 0 }: Props) {
  const g = GLASSES[look] ?? GLASSES[0];
  const height = Math.round(width * 2.35);
  const inner = height - width * 0.32;
  const layerH = inner / CAPACITY;
  const round = width * g.round;
  const lift = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const turn = useSharedValue(0);

  useEffect(() => {
    lift.set(withSpring(selected || tilt ? -width * (tilt ? 0.55 : 0.32) : 0, { damping: 14, stiffness: 220 }));
  }, [selected, tilt, width, lift]);

  useEffect(() => {
    turn.set(withTiming(tilt * 32, { duration: 180 }));
  }, [tilt, turn]);

  useEffect(() => {
    if (shake) wiggle.set(withSequence(withTiming(-6, { duration: 50 }), withTiming(6, { duration: 70 }), withTiming(-4, { duration: 60 }), withTiming(0, { duration: 50 })));
  }, [shake, wiggle]);

  const move = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }, { translateX: wiggle.value }, { rotate: `${turn.value}deg` }] }));
  const top = layers.length ? FLAVOURS[layers[layers.length - 1]] : null;
  const ring = hint ? C.gold : selected ? C.accent : null;
  const edge = ring ? 3 : 2;
  const bottomEdge = edge + g.base * (width / 64); // a thicker glass base
  const surfaceY = height - edge - bottomEdge - layers.length * layerH; // the liquid's surface, inside the glass

  return (
    <Holder picture={picture} onPress={onPress} label={label} pad={width * 0.45}>
      <Animated.View style={move}>
        {complete ? (
          <Animated.View entering={FadeIn.duration(300)} style={[styles.straw, { height: width * 0.95, left: width * 0.56, top: -width * 0.66, width: width * 0.13 }]}>
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={{ flex: 1, backgroundColor: g.straw[i % 2] }} />
            ))}
          </Animated.View>
        ) : null}
        {/* a soft coloured glow under the glass when it is picked up or hinted */}
        {ring ? <View pointerEvents="none" style={[styles.halo, { width: width * 1.5, height: width * 0.4, left: -width * 0.25, top: height - width * 0.12, backgroundColor: ring }]} /> : null}
        <View
          style={[
            styles.glass,
            {
              width,
              height,
              borderBottomLeftRadius: round,
              borderBottomRightRadius: round,
              borderColor: ring ?? 'rgba(120,85,60,0.35)',
              borderWidth: edge,
              borderBottomWidth: bottomEdge,
              boxShadow: ring ? `0 0 14px ${ring}` : undefined,
            },
          ]}>
          {layers.map((f, i) => {
            const fl = FLAVOURS[f];
            if (i < hidden)
              return (
                // a mystery layer: dark, with a question mark, until the layers above it are poured away
                <Animated.View key={`h${i}`} exiting={FadeOut.duration(250)} style={{ position: 'absolute', left: 0, right: 0, bottom: i * layerH, height: layerH + 0.5, alignItems: 'center', justifyContent: 'center' }}>
                  <LinearGradient colors={['#6B5873', '#4A3B52', '#35293C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
                  <View style={[StyleSheet.absoluteFill, { borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }]} />
                  <Text style={[styles.symbol, { fontSize: width * 0.34, color: '#E9D8F2' }]}>?</Text>
                </Animated.View>
              );
            return (
              <Animated.View key={`${i}-${f}`} entering={FadeInUp.duration(220)} style={{ position: 'absolute', left: 0, right: 0, bottom: i * layerH, height: layerH + 0.5, alignItems: 'center', justifyContent: 'center' }}>
                {/* light on the left, deeper on the right: the liquid looks round */}
                <LinearGradient colors={[fl.light, fl.color, fl.color, shade(fl.color)]} locations={[0, 0.3, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
                {symbols ? <Text style={[styles.symbol, { fontSize: width * 0.3, color: f === 8 ? '#8A6A55' : '#FFFFFF' }]}>{fl.symbol}</Text> : null}
              </Animated.View>
            );
          })}
          {/* the liquid's surface: a lighter oval line */}
          {top ? <View pointerEvents="none" style={[styles.surface, { top: surfaceY - width * 0.06, height: width * 0.12, backgroundColor: top.light }]} /> : null}
          {complete ? (
            <>
              {/* ice cubes floating on top, and bubbles rising */}
              <Animated.View entering={ZoomIn.delay(150).springify()} style={[styles.ice, { left: width * 0.14, top: surfaceY - width * 0.02, width: width * 0.3, height: width * 0.26, transform: [{ rotate: '-12deg' }] }]} />
              <Animated.View entering={ZoomIn.delay(260).springify()} style={[styles.ice, { left: width * 0.48, top: surfaceY + width * 0.06, width: width * 0.26, height: width * 0.22, transform: [{ rotate: '18deg' }] }]} />
              <Bubble x={width * 0.25} size={Math.max(3, width * 0.07)} rise={inner * 0.85} delay={0} />
              <Bubble x={width * 0.6} size={Math.max(3, width * 0.09)} rise={inner * 0.8} delay={700} />
              <Bubble x={width * 0.42} size={Math.max(2, width * 0.05)} rise={inner * 0.9} delay={1400} />
            </>
          ) : null}
          {/* frozen: frosted ice over the whole glass, with cracks */}
          {frozen > 0 ? (
            <Animated.View exiting={FadeOut.duration(400)} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.frost]}>
              <LinearGradient colors={['rgba(235,248,255,0.85)', 'rgba(190,228,250,0.6)', 'rgba(225,244,255,0.8)']} style={StyleSheet.absoluteFill} />
              <View style={[styles.crack, { left: width * 0.2, top: height * 0.2, width: width * 0.5, transform: [{ rotate: '35deg' }] }]} />
              <View style={[styles.crack, { left: width * 0.35, top: height * 0.5, width: width * 0.45, transform: [{ rotate: '-28deg' }] }]} />
              <View style={[styles.crack, { left: width * 0.1, top: height * 0.72, width: width * 0.4, transform: [{ rotate: '12deg' }] }]} />
            </Animated.View>
          ) : null}
          {/* cut-crystal lines */}
          {g.facets ? [0.3, 0.5, 0.7].map((x) => <View key={x} pointerEvents="none" style={[styles.facet, { left: width * x }]} />) : null}
          {/* glass shine: a long streak on the left and a thin one on the right */}
          <View pointerEvents="none" style={[styles.shine, { left: width * 0.12, width: width * 0.1, top: width * 0.2, bottom: width * 0.3 }]} />
          <View pointerEvents="none" style={[styles.shine, { right: width * 0.1, width: width * 0.04, top: width * 0.3, bottom: width * 0.5, opacity: 0.6 }]} />
        </View>
        {/* the rim: a thin oval band on top */}
        <View pointerEvents="none" style={[styles.rim, { width: width + 2, left: -1, height: width * 0.16, top: -width * 0.08, borderColor: g.rim }]} />
        {/* a lemon slice on the rim of a finished glass */}
        {complete ? (
          <Animated.View entering={ZoomIn.delay(350).springify()} style={[styles.lemon, { width: width * 0.36, height: width * 0.36, borderRadius: width * 0.18, left: -width * 0.12, top: -width * 0.2 }]}>
            <View style={[styles.lemonIn, { borderRadius: width * 0.14 }]} />
          </Animated.View>
        ) : null}
        {complete ? <View style={{ position: 'absolute', left: width / 2, top: height / 2 }}><Burst size={width * 1.8} /></View> : null}
        {/* locked: two chains across the glass and a padlock in the colour of the flavour that opens it */}
        {lock ? (
          <Animated.View exiting={ZoomOut.duration(300)} pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(40,30,45,0.35)', borderRadius: width * 0.2 }]} />
            <View style={[styles.chain, { width: height * 0.95, transform: [{ rotate: '62deg' }] }]} />
            <View style={[styles.chain, { width: height * 0.95, transform: [{ rotate: '-62deg' }] }]} />
            <View style={[styles.padlock, { width: width * 0.62, height: width * 0.52, borderRadius: width * 0.12, backgroundColor: lock, marginTop: width * 0.2 }]}>
              <View style={[styles.shackle, { width: width * 0.4, height: width * 0.38, borderRadius: width * 0.2, top: -width * 0.28, borderWidth: Math.max(2, width * 0.07) }]} />
              <View style={[styles.keyhole, { width: width * 0.12, height: width * 0.2, borderRadius: width * 0.06 }]} />
            </View>
          </Animated.View>
        ) : null}
        {frozen > 0 ? (
          <Animated.View entering={ZoomIn.springify()} exiting={ZoomOut.duration(250)} style={[styles.iceBadge, { top: -width * 0.18, left: width * 0.08, right: width * 0.08 }]}>
            <Text style={[styles.iceText, { fontSize: Math.max(11, width * 0.24) }]}>❄ {frozen}</Text>
          </Animated.View>
        ) : null}
        {incoming !== null && incoming !== undefined ? <Stream color={FLAVOURS[incoming].color} width={width} from={-width * 0.9} to={surfaceY + edge} /> : null}
      </Animated.View>
    </Holder>
  );
}

/** The tappable glass, or (as a picture inside another button) a plain view: buttons must never sit inside buttons. */
function Holder({ picture, onPress, label, pad, children }: { picture: boolean; onPress?: () => void; label: string; pad: number; children: ReactNode }) {
  if (picture) return <View style={{ paddingTop: pad }}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={{ paddingTop: pad }}>
      {children}
    </Pressable>
  );
}

/** A darker version of a colour, for the shaded side of the liquid. */
function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.78));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

const styles = StyleSheet.create({
  glass: { backgroundColor: 'rgba(255,255,255,0.5)', overflow: 'hidden', borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  halo: { position: 'absolute', borderRadius: 40, opacity: 0.35 },
  surface: { position: 'absolute', left: 2, right: 2, borderRadius: 40, opacity: 0.9 },
  symbol: { fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 2 },
  shine: { position: 'absolute', borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.5)' },
  facet: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
  rim: { position: 'absolute', borderRadius: 100, borderWidth: 2, backgroundColor: 'rgba(255,255,255,0.18)' },
  ice: { position: 'absolute', borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)' },
  bubble: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.7)' },
  lemon: { position: 'absolute', backgroundColor: '#F7E14A', borderWidth: 2, borderColor: '#E8C22A', padding: 3, transform: [{ rotate: '-20deg' }] },
  lemonIn: { flex: 1, backgroundColor: '#FFF6B0' },
  straw: { position: 'absolute', borderRadius: 4, overflow: 'hidden', transform: [{ rotate: '14deg' }], zIndex: -1 },
  burst: { position: 'absolute', borderWidth: 3, borderColor: '#FFFFFF' },
  frost: { borderRadius: 4, overflow: 'hidden' },
  crack: { position: 'absolute', height: 1.5, backgroundColor: 'rgba(255,255,255,0.95)' },
  chain: { position: 'absolute', height: 5, borderRadius: 3, backgroundColor: '#8A8F9C', borderWidth: 1, borderColor: '#5E6270', opacity: 0.95 },
  padlock: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(0,0,0,0.35)', boxShadow: '0 3px 6px rgba(0,0,0,0.35)' },
  shackle: { position: 'absolute', borderColor: '#B9BDC8', borderBottomWidth: 0, backgroundColor: 'transparent' },
  keyhole: { backgroundColor: 'rgba(0,0,0,0.55)' },
  iceBadge: { position: 'absolute', alignItems: 'center', backgroundColor: '#3C8FD8', borderRadius: 999, paddingVertical: 2, borderWidth: 2, borderColor: '#FFFFFF', boxShadow: '0 2px 5px rgba(0,0,0,0.3)' },
  iceText: { fontWeight: '800', color: '#FFFFFF' },
});
