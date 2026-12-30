import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { HERO_ART, ORB } from '../pictures';

/** The hero with three orbs of light circling him. `look` is his glow: the number of a world. */
export function HeroOrb({ look, size = 180 }: { look: number; size?: number }) {
  const still = useReducedMotion();
  const turn = useSharedValue(0);
  const float = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    turn.set(withRepeat(withTiming(360, { duration: 5200, easing: Easing.linear }), -1, false));
    float.set(withRepeat(withSequence(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1300, easing: Easing.inOut(Easing.sin) })), -1, false));
  }, [turn, float, still]);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const upright = useAnimatedStyle(() => ({ transform: [{ rotate: `${-turn.value}deg` }] })); // the light on an orb always comes from above
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: (0.5 - float.value) * size * 0.05 }] }));
  const orb = size * 0.24;
  return (
    <View style={[styles.mid, { width: size, height: size }]} accessible accessibilityLabel="Your glowing hero">
      <Animated.View style={[styles.abs, bob]}>
        <Image source={HERO_ART[look] ?? HERO_ART[0]} style={{ width: size * 1.35, height: size * 1.35 }} resizeMode="contain" />
      </Animated.View>
      <Animated.View style={[styles.abs, { width: 10, height: 10 }, ring]}>
        {[0, 120, 240].map((deg) => (
          <View key={deg} style={[styles.abs, { transform: [{ rotate: `${deg}deg` }, { translateY: -size * 0.4 }, { rotate: `${-deg}deg` }] }]}>
            <Animated.View style={upright}>
              <Image source={ORB} style={{ width: orb, height: orb }} />
            </Animated.View>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  mid: { alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
