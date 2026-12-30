import { useEffect } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { VehicleDef, VehicleKey } from '../engine/hill';

// The pictures are made by scripts/make-art.mjs with the same drawing code as the game (src/components/car.ts).
const BODY: Record<VehicleKey, ImageSourcePropType> = {
  jeep: require('../../assets/cars/jeep.webp'),
  buggy: require('../../assets/cars/buggy.webp'),
  monster: require('../../assets/cars/monster.webp'),
  rover: require('../../assets/cars/rover.webp'),
};
const WHEEL: Record<VehicleKey, ImageSourcePropType> = {
  jeep: require('../../assets/cars/jeep-wheel.webp'),
  buggy: require('../../assets/cars/buggy-wheel.webp'),
  monster: require('../../assets/cars/monster-wheel.webp'),
  rover: require('../../assets/cars/rover-wheel.webp'),
};
const LIGHT: ImageSourcePropType = require('../../assets/cars/wheel-light.webp');
// The body picture covers this part of the world around the middle of the car, in metres (see make-art.mjs)
const BOX = { left: 1.75, top: 1.25, w: 3.5, h: 2.44 };
/** Metres across the drawing: the widest car fits, so the others really look smaller. */
const WIDE = 3.4;

/**
 * A picture of a car for the menus, built from the same sizes the physics uses, so the monster truck
 * really has the biggest wheels. `size` is the width in pixels. With `rolling` it bounces and its wheels turn.
 */
export function MiniCar({ id, def, size, rolling = false }: { id: VehicleKey; def: VehicleDef; size: number; rolling?: boolean }) {
  const still = useReducedMotion();
  const bob = useSharedValue(0);
  const spin = useSharedValue(0);
  useEffect(() => {
    if (still || !rolling) return;
    bob.set(withRepeat(withSequence(withTiming(-1, { duration: 330, easing: Easing.inOut(Easing.quad) }), withTiming(0.3, { duration: 330, easing: Easing.inOut(Easing.quad) })), -1, true));
    spin.set(withRepeat(withTiming(360, { duration: Math.round(def.wheelR * 1860), easing: Easing.linear }), -1, false));
  }, [bob, spin, still, rolling, def.wheelR]);
  const u = size / WIDE; // pixels per metre
  const r = def.wheelR * u;
  const middle = 1.22 * u; // from the top of the drawing to the middle of the body
  const height = middle + (def.hh + 0.05) * u + r;
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value * 0.035 * u }, { rotate: `${bob.value * 0.9}deg` }] }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const round = { position: 'absolute', left: 0, top: 0, width: r * 2.2, height: r * 2.2 } as const;
  return (
    <View style={{ width: size, height }} importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ position: 'absolute', left: size / 2 - BOX.left * u, top: middle - BOX.top * u, width: BOX.w * u, height: BOX.h * u }, body]}>
        <Image source={BODY[id]} fadeDuration={0} style={{ width: BOX.w * u, height: BOX.h * u }} />
      </Animated.View>
      {[-1, 1].map((s) => (
        <View key={s} style={{ position: 'absolute', left: size / 2 + s * def.wheelX * u - r * 1.1, top: height - r * 2.1, width: r * 2.2, height: r * 2.2 }}>
          <Animated.View style={[round, turn]}>
            <Image source={WHEEL[id]} fadeDuration={0} style={round} />
          </Animated.View>
          <Image source={LIGHT} fadeDuration={0} style={round} />
        </View>
      ))}
    </View>
  );
}
