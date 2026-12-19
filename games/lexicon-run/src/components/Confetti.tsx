import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
const COLORS = ['#6C3FD1', '#E8A33D', '#1F9D6B', '#D64545', '#3A86FF', '#FF7A59', '#C77DFF', '#2EC4B6'];

/** One falling piece of confetti. */
function Piece({ x, delay, color, drift, spin, height }: { x: number; delay: number; color: string; drift: number; spin: number; height: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.85 ? 1 : (1 - t.value) / 0.15,
    transform: [{ translateX: drift * t.value }, { translateY: -40 + t.value * height }, { rotate: `${spin * t.value}deg` }],
  }));
  return <Animated.View style={[styles.piece, { left: x, backgroundColor: color }, style]} />;
}

/** A short burst of confetti for winning a run. Pure decoration: taps go through it. */
export function Confetti() {
  const { width, height } = useWindowDimensions();
  // Positions are chosen once per burst
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      x: Math.random() * width,
      delay: Math.random() * 300,
      color: COLORS[i % 8],
      drift: (Math.random() - 0.5) * 120,
      spin: (Math.random() - 0.5) * 720,
    })),
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Piece key={i} {...p} height={height * 0.9} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, width: 9, height: 14, borderRadius: 2 },
});
