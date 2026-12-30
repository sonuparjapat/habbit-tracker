import { useEffect, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/**
 * Small building blocks for the scenery behind every screen: things that drift across the sky
 * and birds that flap. They never take touches, and they stand still when the
 * phone asks for reduced motion.
 */

/** A clock from 0 to 1 that repeats forever (or stays at 0 with reduced motion). */
function useLoop(ms: number, bounce = false) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    p.value = withRepeat(withTiming(1, { duration: ms, easing: bounce ? Easing.inOut(Easing.sin) : Easing.linear }), -1, bounce);
  }, [ms, bounce, still, p]);
  return p;
}

/** Moves its child from x = `from` to x = `to` again and again. `offset` (0–1) spreads several apart. */
export function Drift({ from, to, y, ms, offset = 0, children }: { from: number; to: number; y: number; ms: number; offset?: number; children: ReactNode }) {
  const p = useLoop(ms);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: from + (to - from) * ((p.value + offset) % 1) }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: y }, style]}>{children}</Animated.View>;
}

/** A bird: two wings that flap. */
export function Bird({ color, size = 9 }: { color: string; size?: number }) {
  const p = useLoop(380, true);
  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${-20 + p.value * 40}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${20 - p.value * 40}deg` }] }));
  const wing: ViewStyle = { position: 'absolute', top: 0, width: size, height: 2.2, borderRadius: 2, backgroundColor: color };
  return (
    <View style={{ width: size * 2, height: size }}>
      <Animated.View style={[wing, { left: 0, transformOrigin: 'right' }, left]} />
      <Animated.View style={[wing, { left: size, transformOrigin: 'left' }, right]} />
    </View>
  );
}
