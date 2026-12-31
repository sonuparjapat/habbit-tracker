import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { emptyMarks, trainingCase, truth, type Marks } from '../engine/alibi';
import { PIC } from '../pictures';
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
      <Image source={PIC.folder} style={styles.folderPic} resizeMode="stretch" />
      <Text style={styles.tabText}>CASE FILE</Text>
      <View style={styles.inner}>
        <Image source={PIC.clip} style={styles.clip} />
        <Grid c={CASE} marks={marksAt(Math.min(k, ORDER.length))} hint={null} size={size} onTap={() => {}} />
      </View>
      {done ? (
        <View style={styles.stampWrap}>
          <Animated.Text entering={still ? undefined : ZoomIn.duration(220)} style={[styles.stamp, { fontSize: size * 0.88 }]} numberOfLines={1}>
            CASE CLOSED
          </Animated.Text>
        </View>
      ) : null}
      <Animated.View style={[styles.lens, { left: size * 0.4, top: size * 2.6 }, lens]}>
        <Image source={PIC.lens} style={{ width: size * 2.7, height: size * 2.7 }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  folder: { alignSelf: 'center', paddingHorizontal: 18, paddingBottom: 20, paddingTop: 12 },
  folderPic: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  tabText: { fontFamily: FONT.bold, fontSize: 11, lineHeight: 16, color: '#7A5A26', letterSpacing: 1.5, marginLeft: 14, marginBottom: 12 },
  inner: { backgroundColor: '#FFFDF6', borderRadius: 4, padding: 6, boxShadow: '0 2px 5px rgba(70,45,15,0.4)' },
  clip: { position: 'absolute', right: 14, top: -14, width: 17, height: 34, zIndex: 2 },
  stampWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  stamp: { fontFamily: FONT.bold, fontSize: 24, color: C.accent, borderWidth: 3.5, borderColor: C.accent, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 2, transform: [{ rotate: '-14deg' }], backgroundColor: 'rgba(255,253,246,0.85)', letterSpacing: 2 },
  lens: { position: 'absolute' },
});
