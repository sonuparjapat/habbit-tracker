import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Role } from '../engine/chor';
import { C, FONT, ROLE_LOOK } from '../theme';

/** A paper chit that flips over. Face down it shows a gold "?", face up it shows the role. */
export function Chit({ role, faceUp, width = 64, glow = false }: { role: Role | null; faceUp: boolean; width?: number; glow?: boolean }) {
  const turn = useSharedValue(faceUp ? 1 : 0);
  useEffect(() => {
    turn.value = withTiming(faceUp ? 1 : 0, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [faceUp, turn]);

  const height = width * 1.3;
  const back = useAnimatedStyle(() => ({ transform: [{ perspective: 700 }, { rotateY: `${turn.value * 180}deg` }] }));
  const front = useAnimatedStyle(() => ({ transform: [{ perspective: 700 }, { rotateY: `${turn.value * 180 - 180}deg` }] }));
  const look = role === null ? null : ROLE_LOOK[role];

  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityLabel={faceUp && look ? `${look.name} chit` : 'Face-down chit'}>
      <Animated.View style={[styles.side, styles.back, { borderRadius: width * 0.16 }, glow ? styles.glow : null, back]}>
        <Text style={[styles.q, { fontSize: width * 0.5 }]}>?</Text>
      </Animated.View>
      <Animated.View style={[styles.side, { backgroundColor: look?.bg ?? C.paper, borderRadius: width * 0.16 }, glow ? styles.glow : null, front]}>
        <Text style={{ fontSize: width * 0.42 }}>{look?.icon ?? ''}</Text>
        <Text style={[styles.name, { color: look?.fg ?? C.ink, fontSize: Math.max(11, width * 0.2) }]}>{look?.name ?? ''}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  side: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden', borderWidth: 3, borderColor: 'rgba(58,24,16,0.85)' },
  back: { backgroundColor: '#8E2A18' },
  q: { fontFamily: FONT.bold, color: '#F2A900' },
  name: { fontFamily: FONT.bold, marginTop: 2 },
  glow: { borderColor: '#F2A900', boxShadow: '0 0 0 4px rgba(242,169,0,0.45)' },
});
