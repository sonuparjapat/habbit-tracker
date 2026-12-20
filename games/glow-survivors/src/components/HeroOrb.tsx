import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

/** The glowing hero with orbs circling it, in any glow colour (pure Reanimated, no graphics engine needed). */
export function HeroOrb({ color, size = 180 }: { color: string; size?: number }) {
  const still = useReducedMotion();
  const a = useSharedValue(0);
  const breathe = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    a.set(withRepeat(withTiming(360, { duration: 5200, easing: Easing.linear }), -1, false));
    breathe.set(withRepeat(withSequence(withTiming(1.08, { duration: 1100 }), withTiming(1, { duration: 1100 })), -1, false));
  }, [a, breathe, still]);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.value}deg` }] }));
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));
  const k = size / 180;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel="Your glowing hero">
      <Animated.View style={[styles.abs, { width: 176 * k, height: 176 * k, borderRadius: 88 * k, backgroundColor: color, opacity: 0.1 }, halo]} />
      <View style={[styles.abs, { width: 128 * k, height: 128 * k, borderRadius: 64 * k, borderWidth: 1.5, borderColor: color, opacity: 0.35 }]} />
      <Animated.View style={[styles.abs, { width: 10, height: 10 }, ring]}>
        {[0, 120, 240].map((deg) => (
          <View key={deg} style={[styles.abs, { width: 18 * k, height: 18 * k, borderRadius: 9 * k, backgroundColor: '#FFFFFF', boxShadow: `0 0 14px ${color}`, transform: [{ rotate: `${deg}deg` }, { translateY: -64 * k }] }]}>
            <View style={{ flex: 1, margin: 3 * k, borderRadius: 9 * k, backgroundColor: color }} />
          </View>
        ))}
      </Animated.View>
      <View style={[styles.core, { width: 58 * k, height: 58 * k, borderRadius: 29 * k, boxShadow: `0 0 36px ${color}` }]}>
        <View style={{ width: 42 * k, height: 42 * k, borderRadius: 21 * k, backgroundColor: color }} />
        <View style={{ position: 'absolute', left: 14 * k, top: 12 * k, width: 10 * k, height: 10 * k, borderRadius: 5 * k, backgroundColor: 'rgba(255,255,255,0.8)' }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  core: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
