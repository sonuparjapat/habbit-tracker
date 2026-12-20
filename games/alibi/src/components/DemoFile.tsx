import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { emptyMarks, trainingCase, truth, type Marks } from '../engine/alibi';
import { C, FONT } from '../theme';
import { Grid } from './Grid';

const CASE = trainingCase();
const n = CASE.n;
// the order the demo fills the squares: suspects × rooms, then suspects × things, then things × rooms
const ORDER = (['sr', 'st', 'rt'] as const).flatMap((g) => Array.from({ length: n * n }, (_, i) => ({ g, a: Math.floor(i / n), b: i % n })));

/** The marks after `k` squares are filled with the right answers. */
function marksAt(k: number): Marks {
  const m = emptyMarks(n);
  ORDER.slice(0, k).forEach(({ g, a, b }) => {
    m[g][a * n + b] = truth(CASE, g, a, b);
  });
  return m;
}

/**
 * The home screen's live case file: a folder with a small grid that solves itself, square by square,
 * while a magnifying glass sweeps over it. Then a red CASE CLOSED stamp, and it starts again.
 */
export function DemoFile({ size }: { size: number }) {
  const still = useReducedMotion();
  const [k, setK] = useState(still ? ORDER.length : 0);
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setK((x) => (x >= ORDER.length + 6 ? 0 : x + 1)), 420);
    return () => clearInterval(id);
  }, [still]);
  const done = k >= ORDER.length;

  // the magnifying glass glides around the folder
  const t = useSharedValue(0);
  useEffect(() => {
    if (!still) t.set(withRepeat(withSequence(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2600, easing: Easing.inOut(Easing.sin) })), -1));
  }, [t, still]);
  const span = size * 4;
  const lens = useAnimatedStyle(() => ({
    transform: [{ translateX: t.get() * span }, { translateY: Math.sin(t.get() * Math.PI) * -size * 1.4 }, { rotate: `${-12 + t.get() * 18}deg` }],
  }));

  return (
    <View style={styles.folder} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.tab}>
        <Text style={styles.tabText}>CASE FILE</Text>
      </View>
      <View style={styles.inner}>
        <Grid c={CASE} marks={marksAt(Math.min(k, ORDER.length))} hint={null} size={size} onTap={() => {}} />
      </View>
      {done ? (
        <View style={styles.stampWrap}>
          <Animated.Text entering={still ? undefined : ZoomIn.duration(220)} style={styles.stamp}>
            CASE CLOSED
          </Animated.Text>
        </View>
      ) : null}
      <Animated.View style={[styles.lens, { left: size * 0.4, top: size * 2.6 }, lens]}>
        <View style={[styles.glass, { width: size * 1.7, height: size * 1.7, borderRadius: size }]} />
        <View style={[styles.handle, { width: size * 0.36, height: size * 1.1, left: size * 1.38, top: size * 1.4 }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  folder: { alignSelf: 'center', backgroundColor: '#E9C989', borderRadius: 18, padding: 10, paddingTop: 14, boxShadow: '0 6px 0 #B9935A, 0 12px 22px rgba(80,60,30,0.25)', marginTop: 14 },
  tab: { position: 'absolute', top: -14, left: 18, backgroundColor: '#E9C989', borderTopLeftRadius: 10, borderTopRightRadius: 10, paddingHorizontal: 12, paddingVertical: 3 },
  tabText: { fontFamily: FONT.bold, fontSize: 11, color: '#7A5A26', letterSpacing: 1.5 },
  inner: { backgroundColor: '#FFFDF6', borderRadius: 10, padding: 6 },
  stampWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  stamp: { fontFamily: FONT.bold, fontSize: 24, color: C.accent, borderWidth: 3.5, borderColor: C.accent, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 2, transform: [{ rotate: '-14deg' }], backgroundColor: 'rgba(255,253,246,0.85)', letterSpacing: 2 },
  lens: { position: 'absolute' },
  glass: { borderWidth: 4, borderColor: '#3B3F55', backgroundColor: 'rgba(180,210,255,0.25)', boxShadow: '0 3px 6px rgba(0,0,0,0.2)' },
  handle: { position: 'absolute', backgroundColor: '#5A3A1E', borderRadius: 4, transform: [{ rotate: '-40deg' }] },
});
