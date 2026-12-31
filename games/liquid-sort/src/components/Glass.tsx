import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { GLASS_BACK, GLASS_FRONT, LOCK_ART, PIC, STRAW_ART } from '../pictures';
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
      <LinearGradient colors={['rgba(255,255,255,0.65)', 'rgba(255,255,255,0)', 'rgba(60,10,30,0.3)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: width * 0.07, backgroundColor: color }} />
    </Animated.View>
  );
}

/** One sharbat glass: lifts when picked up, tips over to pour, and a finished glass gets ice, a garnish, a straw and bubbles. */
export function Glass({ layers, width, selected, complete, hint, shake = 0, tilt = 0, incoming = null, look = 0, symbols, onPress, label, picture = false, hidden = 0, lock = null, frozen = 0 }: Props) {
  const g = GLASSES[look] ?? GLASSES[0];
  const height = Math.round(width * 2.35);
  const base = (width * (12 + g.base * 3.1)) / 200; // the thick glass bottom, as painted
  const inner = height - width * 0.36 - base;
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

  // never below the shelf: when the spring swings past it, the glass bounces a little on the wood
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.abs(lift.value) }, { translateX: wiggle.value }, { rotate: `${turn.value}deg` }] }));
  const top = layers.length ? FLAVOURS[layers[layers.length - 1]] : null;
  const ring = hint ? C.gold : selected ? C.accent : null;
  const surfaceY = height - base - layers.length * layerH; // the liquid's surface, inside the glass
  const curve = width * 0.13; // you look down a little, so every layer has a round edge
  // the painted glass is 200 of the picture's 240 pixels wide
  const pic = { position: 'absolute' as const, left: -width * 0.1, top: -width * 0.2, width: width * 1.2, height: width * 2.65 };

  return (
    <Holder picture={picture} onPress={onPress} label={label} pad={width * 0.45}>
      <Animated.View style={move}>
        {complete ? (
          <Animated.View entering={FadeIn.duration(300)} style={[styles.straw, { height: width * 1.16, left: width * 0.56, top: -width * 0.72, width: width * 0.21 }]}>
            <Image source={STRAW_ART[look] ?? STRAW_ART[0]} style={{ width: width * 0.21, height: width * 1.16 }} />
          </Animated.View>
        ) : null}
        {/* a soft coloured glow under the glass when it is picked up or hinted */}
        {ring ? <View pointerEvents="none" style={[styles.halo, { width: width * 1.5, height: width * 0.4, left: -width * 0.25, top: height - width * 0.12, backgroundColor: ring }]} /> : null}
        <Image source={GLASS_BACK[look] ?? GLASS_BACK[0]} style={pic} />
        <View style={[styles.glass, { width, height, borderBottomLeftRadius: round, borderBottomRightRadius: round }]}>
          {layers.map((f, i) => {
            const fl = FLAVOURS[f];
            const secret = i < hidden; // a mystery layer: dark, with a question mark, until the layers above it are poured away
            const color = secret ? '#4A3B52' : fl.color;
            // the lowest layer also fills the thick base, the others end in a round edge
            const low = i === 0 ? base : 0;
            return (
              <Animated.View
                key={secret ? `h${i}` : `${i}-${f}`}
                entering={secret ? undefined : FadeInUp.duration(220)}
                exiting={secret ? FadeOut.duration(250) : undefined}
                style={{ position: 'absolute', left: 0, right: 0, bottom: base + i * layerH - low, height: layerH + low + 0.5, paddingBottom: low, alignItems: 'center', justifyContent: 'center', backgroundColor: color }}>
                {i ? <Image source={PIC.oval} tintColor={color} style={{ position: 'absolute', left: 0, bottom: -curve / 2, width, height: curve }} resizeMode="stretch" /> : null}
                {secret ? <Text style={[styles.symbol, { fontSize: width * 0.34, color: '#E9D8F2' }]}>?</Text> : symbols ? <Text style={[styles.symbol, { fontSize: width * 0.3, color: f === 8 ? '#8A6A55' : '#FFFFFF' }]}>{fl.symbol}</Text> : null}
              </Animated.View>
            );
          })}
          {/* light on the left, deeper on the right: the sharbat looks round */}
          {top ? <Image source={PIC.sheen} style={{ position: 'absolute', left: 0, top: surfaceY, width, height: height - surfaceY }} resizeMode="stretch" /> : null}
          {/* the round top of the sharbat */}
          {top ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: surfaceY - curve / 2, width, height: curve }}>
              <Image source={PIC.oval} tintColor={layers.length <= hidden ? '#6B5873' : top.light} style={{ width, height: curve }} resizeMode="stretch" />
              <Image source={PIC.ovallight} style={{ position: 'absolute', left: 0, top: 0, width, height: curve }} resizeMode="stretch" />
            </View>
          ) : null}
          {complete ? (
            <>
              {/* ice cubes floating on top, and bubbles rising */}
              <Animated.View entering={ZoomIn.delay(150).springify()} style={{ position: 'absolute', left: width * 0.1, top: surfaceY - width * 0.2 }}>
                <Image source={PIC.ice} style={{ width: width * 0.42, height: width * 0.42, transform: [{ rotate: '-10deg' }] }} />
              </Animated.View>
              <Animated.View entering={ZoomIn.delay(260).springify()} style={{ position: 'absolute', left: width * 0.5, top: surfaceY - width * 0.14 }}>
                <Image source={PIC.ice} style={{ width: width * 0.36, height: width * 0.36, transform: [{ rotate: '14deg' }] }} />
              </Animated.View>
              <Bubble x={width * 0.25} size={Math.max(3, width * 0.07)} rise={inner * 0.85} delay={0} />
              <Bubble x={width * 0.6} size={Math.max(3, width * 0.09)} rise={inner * 0.8} delay={700} />
              <Bubble x={width * 0.42} size={Math.max(2, width * 0.05)} rise={inner * 0.9} delay={1400} />
            </>
          ) : null}
          {/* frozen: frosted ice over the whole glass */}
          {frozen > 0 ? (
            <Animated.View exiting={FadeOut.duration(400)} pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Image source={PIC.frost} style={{ width, height, opacity: 0.86 }} resizeMode="stretch" />
            </Animated.View>
          ) : null}
        </View>
        {/* the painted glass in front: walls, base, shine and rim */}
        <Image source={GLASS_FRONT[look] ?? GLASS_FRONT[0]} style={pic} />
        {ring ? <View pointerEvents="none" style={[styles.ring, { borderBottomLeftRadius: round + 4, borderBottomRightRadius: round + 4, borderColor: ring, boxShadow: `0 0 14px ${ring}` }]} /> : null}
        {/* a lemon slice on the rim of a finished glass */}
        {complete ? (
          <Animated.View entering={ZoomIn.delay(350).springify()} style={{ position: 'absolute', left: -width * 0.2, top: -width * 0.3 }}>
            <Image source={PIC.lemon} style={{ width: width * 0.52, height: width * 0.52, transform: [{ rotate: '-20deg' }] }} />
          </Animated.View>
        ) : null}
        {complete ? <View style={{ position: 'absolute', left: width / 2, top: height / 2 }}><Burst size={width * 1.8} /></View> : null}
        {/* locked: two chains across the glass and a padlock in the colour of the flavour that opens it */}
        {lock ? (
          <Animated.View exiting={ZoomOut.duration(300)} pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(40,30,45,0.35)', borderRadius: width * 0.2 }]} />
            {['62deg', '-62deg'].map((turned) => (
              <Image key={turned} source={PIC.chain} style={{ position: 'absolute', width: height * 0.98, height: height * 0.093, transform: [{ rotate: turned }] }} />
            ))}
            <Image source={LOCK_ART[Math.max(0, FLAVOURS.findIndex((f) => f.color === lock))]} style={{ width: width * 0.74, height: width * 0.867 }} />
          </Animated.View>
        ) : null}
        {frozen > 0 ? (
          <Animated.View entering={ZoomIn.springify()} exiting={ZoomOut.duration(250)} style={[styles.iceBadge, { top: -width * 0.18, left: width * 0.08, right: width * 0.08 }]}>
            <Text style={[styles.iceText, { fontSize: Math.max(11, width * 0.24) }]}>❄ {frozen}</Text>
          </Animated.View>
        ) : null}
        {incoming !== null && incoming !== undefined ? <Stream color={FLAVOURS[incoming].color} width={width} from={-width * 0.9} to={surfaceY} /> : null}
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

const styles = StyleSheet.create({
  glass: { overflow: 'hidden' },
  ring: { position: 'absolute', left: -4, right: -4, top: -4, bottom: -4, borderWidth: 3, borderTopLeftRadius: 9, borderTopRightRadius: 9 },
  halo: { position: 'absolute', borderRadius: 40, opacity: 0.35 },
  symbol: { fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 2 },
  bubble: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.7)' },
  straw: { position: 'absolute', transform: [{ rotate: '14deg' }], zIndex: -1 },
  burst: { position: 'absolute', borderWidth: 3, borderColor: '#FFFFFF' },
  iceBadge: { position: 'absolute', alignItems: 'center', backgroundColor: '#3C8FD8', borderRadius: 999, paddingVertical: 2, borderWidth: 2, borderColor: '#FFFFFF', boxShadow: '0 2px 5px rgba(0,0,0,0.3)' },
  iceText: { fontWeight: '800', color: '#FFFFFF' },
});
