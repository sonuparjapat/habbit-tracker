import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { CAPACITY, type Glass as GlassT } from '../engine/puzzle';
import { C, FLAVOURS } from '../theme';

type Props = {
  layers: GlassT;
  width: number;
  selected: boolean;
  complete: boolean;
  hint?: boolean; // glow when the hint points here
  shake?: number; // change this number to make the glass wiggle ("can't pour there")
  tilt?: number; // -1 = pouring to the left, 1 = to the right, 0 = upright
  symbols: boolean;
  onPress: () => void;
  label: string;
};

/** One sharbat glass: lifts when picked up, new layers flow in, a finished glass gets a straw. */
export function Glass({ layers, width, selected, complete, hint, shake = 0, tilt = 0, symbols, onPress, label }: Props) {
  const height = Math.round(width * 2.35);
  const layerH = (height - width * 0.32) / CAPACITY;
  const lift = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const turn = useSharedValue(0);

  useEffect(() => {
    lift.value = withSpring(selected || tilt ? -width * (tilt ? 0.55 : 0.32) : 0, { damping: 14, stiffness: 220 });
  }, [selected, tilt, width, lift]);

  useEffect(() => {
    turn.value = withTiming(tilt * 32, { duration: 180 });
  }, [tilt, turn]);

  useEffect(() => {
    if (shake) wiggle.value = withSequence(withTiming(-6, { duration: 50 }), withTiming(6, { duration: 70 }), withTiming(-4, { duration: 60 }), withTiming(0, { duration: 50 }));
  }, [shake, wiggle]);

  const move = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }, { translateX: wiggle.value }, { rotate: `${turn.value}deg` }] }));

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={{ paddingTop: width * 0.45 }}>
      <Animated.View style={move}>
        {complete ? (
          <Animated.View entering={FadeIn.duration(300)} style={[styles.straw, { height: width * 0.9, left: width * 0.55, top: -width * 0.62, width: width * 0.13 }]}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={{ flex: 1, backgroundColor: i % 2 ? '#FFFFFF' : C.accent }} />
            ))}
          </Animated.View>
        ) : null}
        <View
          style={[
            styles.glass,
            {
              width,
              height,
              borderBottomLeftRadius: width * 0.32,
              borderBottomRightRadius: width * 0.32,
              borderColor: hint ? C.gold : selected ? C.accent : C.glassEdge,
              borderWidth: hint || selected ? 3 : 2.5,
            },
          ]}>
          {layers.map((f, i) => {
            const fl = FLAVOURS[f];
            return (
              <Animated.View
                key={`${i}-${f}`}
                entering={FadeInUp.duration(220)}
                style={{ position: 'absolute', left: 0, right: 0, bottom: i * layerH, height: layerH + 0.5, backgroundColor: fl.color, alignItems: 'center', justifyContent: 'center' }}>
                <View style={[styles.layerTop, { backgroundColor: fl.light }]} />
                {symbols ? <Text style={[styles.symbol, { fontSize: width * 0.3, color: f === 8 ? '#8A6A55' : '#FFFFFF' }]}>{fl.symbol}</Text> : null}
              </Animated.View>
            );
          })}
          {/* glass shine */}
          <View pointerEvents="none" style={[styles.shine, { left: width * 0.14, width: width * 0.1, top: width * 0.18, bottom: width * 0.3 }]} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glass: {
    backgroundColor: C.glass,
    overflow: 'hidden',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  layerTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, opacity: 0.9 },
  symbol: { fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 2 },
  shine: { position: 'absolute', borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.45)' },
  straw: { position: 'absolute', borderRadius: 4, overflow: 'hidden', transform: [{ rotate: '14deg' }], zIndex: -1 },
});
