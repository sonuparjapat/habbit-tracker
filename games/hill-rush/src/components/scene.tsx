import { useEffect, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/**
 * Small building blocks for the scenery behind every screen: things that drift across the sky,
 * bob up and down, sway or twinkle. They never take touches, and they stand still when the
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

/** Gently floats its child up and down by `amp` pixels. */
export function Bob({ amp = 6, ms = 2600, style, children }: { amp?: number; ms?: number; style?: ViewStyle; children: ReactNode }) {
  const p = useLoop(ms, true);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: (p.value - 0.5) * 2 * amp }] }));
  return <Animated.View style={[{ position: 'absolute' }, style, a]}>{children}</Animated.View>;
}

/** Rocks its child left and right by `deg` degrees (bunting in the breeze, a kite on its string). */
export function Sway({ deg = 4, ms = 3000, style, children }: { deg?: number; ms?: number; style?: ViewStyle; children: ReactNode }) {
  const p = useLoop(ms, true);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${(p.value - 0.5) * 2 * deg}deg` }] }));
  return <Animated.View style={[{ position: 'absolute' }, style, a]}>{children}</Animated.View>;
}

/** A dot that glows and fades (stars, fireflies). */
export function Twinkle({ x, y, size, color, ms = 1800 }: { x: number; y: number; size: number; color: string; ms?: number }) {
  const p = useLoop(ms, true);
  const a = useAnimatedStyle(() => ({ opacity: 0.25 + p.value * 0.75 }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: color }, a]} />;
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

/** A fluffy cloud from three circles. */
export function Cloud({ size, color = '#FFFFFF', opacity = 0.8 }: { size: number; color?: string; opacity?: number }) {
  const c = (l: number, t: number, s: number): ViewStyle => ({ position: 'absolute', left: l * size, top: t * size, width: s * size, height: s * size, borderRadius: (s * size) / 2, backgroundColor: color });
  return (
    <View style={{ width: size * 2.2, height: size, opacity }}>
      <View style={c(0, 0.35, 0.65)} />
      <View style={c(0.45, 0, 0.95)} />
      <View style={c(1.2, 0.3, 0.7)} />
    </View>
  );
}

/** A triangle (roofs, flags, mountains, trees), drawn with the border trick. */
export function Tri({ x, y, w, h, color, down = false }: { x: number; y: number; w: number; h: number; color: string; down?: boolean }) {
  return (
    <View
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 0,
        height: 0,
        borderLeftWidth: w / 2,
        borderRightWidth: w / 2,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        ...(down ? { borderTopWidth: h, borderTopColor: color } : { borderBottomWidth: h, borderBottomColor: color }),
      }}
    />
  );
}

/** A plain box or circle placed absolutely (walls, domes, windows, suns). */
export const Box = ({ x, y, w, h, color, r = 0, o = 1 }: { x: number; y: number; w: number; h: number; color: string; r?: number; o?: number }) => (
  <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: r, backgroundColor: color, opacity: o }} />
);

/** 0..1 from a whole number: the same input always gives the same answer (so scenery doesn't jump around). */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
