import { useEffect } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/**
 * Small moving things for the scenery behind the menus. They never take touches, and they stand
 * still when the phone asks for reduced motion.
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

/** A dot that glows and fades (stars, fireflies). */
export function Twinkle({ x, y, size, color, ms = 1800 }: { x: number; y: number; size: number; color: string; ms?: number }) {
  const p = useLoop(ms, true);
  const a = useAnimatedStyle(() => ({ opacity: 0.25 + p.value * 0.75 }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: color }, a]} />;
}

/** 0..1 from a whole number: the same input always gives the same answer (so scenery doesn't jump around). */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
