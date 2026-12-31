import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { POINTS, type Role } from '../engine/chor';
import { CHIT_BACK, CHIT_FRONT } from '../pictures';
import { useSave } from '../store';
import { CHIT_DESIGNS, FONT, ROLE_LOOK } from '../theme';

/**
 * A paper chit that flips over. Face down it shows the player's chosen chit design, face up it shows the role
 * with its points. `design` picks a design by number (used for the pictures in the royal court).
 */
export function Chit({ role, faceUp, width = 64, glow = false, design }: { role: Role | null; faceUp: boolean; width?: number; glow?: boolean; design?: number }) {
  const save = useSave();
  const d = CHIT_DESIGNS[design ?? save.chits] ?? CHIT_DESIGNS[0];
  const turn = useSharedValue(faceUp ? 1 : 0);
  useEffect(() => {
    turn.set(withTiming(faceUp ? 1 : 0, { duration: 420, easing: Easing.out(Easing.cubic) }));
  }, [faceUp, turn]);

  const height = width * 1.3;
  const r = width * 0.16;
  const back = useAnimatedStyle(() => ({ transform: [{ perspective: 700 }, { rotateY: `${turn.get() * 180}deg` }] }));
  const front = useAnimatedStyle(() => ({ transform: [{ perspective: 700 }, { rotateY: `${turn.get() * 180 - 180}deg` }] }));
  const look = role === null ? null : ROLE_LOOK[role];
  const picture = { position: 'absolute', left: 0, top: 0, width: width - 4, height: height - 4, borderRadius: r - 2 } as const; // inside the 2 px border

  return (
    <View style={{ width, height }} accessible accessibilityLabel={faceUp && look ? `${look.name} chit` : 'Face-down chit'}>
      {/* back: the chosen design */}
      <Animated.View style={[styles.side, { borderRadius: r }, glow ? styles.glow : null, back]}>
        <Image source={CHIT_BACK[design ?? save.chits] ?? CHIT_BACK[0]} style={picture} />
        <Text style={[styles.q, { fontSize: width * 0.21, color: d.pattern, lineHeight: width * 0.28 }]}>{d.emblem}</Text>
      </Animated.View>

      {/* front: the role */}
      <Animated.View style={[styles.side, { borderRadius: r }, glow ? styles.glow : null, front]}>
        {look && role !== null ? (
          <>
            <Image source={CHIT_FRONT[role]} style={picture} />
            <Text style={[styles.name, { color: look.fg, fontSize: Math.max(11, width * 0.19), marginTop: height * (width >= 60 ? 0.6 : 0.62) }]} numberOfLines={1}>
              {look.name}
            </Text>
            {width >= 60 ? <Text style={[styles.pts, { color: look.fg, fontSize: Math.max(9, width * 0.12) }]}>{POINTS[role]}</Text> : null}
          </>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  side: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden', borderWidth: 2, borderColor: '#4A2210', boxShadow: '0 4px 8px rgba(58,24,16,0.4)' },
  q: { fontFamily: FONT.bold, textAlign: 'center' },
  name: { fontFamily: FONT.bold, textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 2 },
  pts: { fontFamily: FONT.semi, opacity: 0.85, marginTop: -2 },
  glow: { borderColor: '#F2A900', boxShadow: '0 0 0 4px rgba(242,169,0,0.45)' },
});
