import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { POINTS, type Role } from '../engine/chor';
import { useSave } from '../store';
import { CHIT_DESIGNS, FONT, ROLE_LOOK } from '../theme';

// a lighter shade of each role colour, for the top of the chit
const ROLE_HI = ['#FFD45E', '#9566CC', '#4E95EE', '#4A4252'];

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
  const inset = Math.max(3, width * 0.07);
  const medal = width * 0.58;

  return (
    <View style={{ width, height }} accessible accessibilityLabel={faceUp && look ? `${look.name} chit` : 'Face-down chit'}>
      {/* back: the chosen design */}
      <Animated.View style={[styles.side, { borderRadius: r }, glow ? styles.glow : null, back]}>
        <LinearGradient colors={[d.top, d.bottom]} style={[StyleSheet.absoluteFill, { borderRadius: r - 2 }]} />
        <View style={[styles.inset, { margin: inset, borderColor: d.pattern, borderRadius: r * 0.6 }]} />
        {[
          [0.5, 0.17],
          [0.5, 0.83],
          [0.2, 0.5],
          [0.8, 0.5],
        ].map(([x, y], k) => (
          <View key={k} style={[styles.diamond, { left: width * x - width * 0.05, top: height * y - width * 0.05, width: width * 0.1, height: width * 0.1, backgroundColor: d.pattern }]} />
        ))}
        <View style={[styles.emblem, { width: width * 0.46, height: width * 0.46, borderRadius: width, borderColor: d.pattern }]}>
          <Text style={[styles.q, { fontSize: width * 0.3, color: d.pattern, lineHeight: width * 0.38 }]}>{d.emblem}</Text>
        </View>
      </Animated.View>

      {/* front: the role */}
      <Animated.View style={[styles.side, { borderRadius: r }, glow ? styles.glow : null, front]}>
        {look && role !== null ? (
          <>
            <LinearGradient colors={[ROLE_HI[role], look.bg]} style={[StyleSheet.absoluteFill, { borderRadius: r - 2 }]} />
            <View style={[styles.inset, { margin: inset, borderColor: 'rgba(255,255,255,0.55)', borderRadius: r * 0.6 }]} />
            <View style={[styles.medal, { width: medal, height: medal, borderRadius: medal, marginTop: -height * 0.06 }]}>
              <Text style={{ fontSize: width * 0.34 }}>{look.icon}</Text>
            </View>
            <Text style={[styles.name, { color: look.fg, fontSize: Math.max(11, width * 0.19) }]} numberOfLines={1}>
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
  side: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden', borderWidth: 2.5, borderColor: 'rgba(58,24,16,0.85)', boxShadow: '0 3px 0 rgba(58,24,16,0.25)' },
  inset: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderWidth: 1.5 },
  diamond: { position: 'absolute', transform: [{ rotate: '45deg' }], opacity: 0.85 },
  emblem: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, backgroundColor: 'rgba(0,0,0,0.18)' },
  q: { fontFamily: FONT.bold, textAlign: 'center' },
  medal: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.28)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)' },
  name: { fontFamily: FONT.bold, marginTop: 3 },
  pts: { fontFamily: FONT.semi, opacity: 0.85, marginTop: -2 },
  glow: { borderColor: '#F2A900', boxShadow: '0 0 0 4px rgba(242,169,0,0.45)' },
});
