import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { NIGHTS, hpMul, nightLength } from '../engine/glow';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT } from '../theme';

/** The twelve nights, each ending with a boss. */
export function NightsScreen({ onBack, onPlay }: { onBack: () => void; onPlay: (night: number) => void }) {
  const save = useSave();
  const cleared = Math.min(NIGHTS, save.unlocked - 1);
  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center' }}>
          <Text style={T.h2}>Nights</Text>
          <Text style={styles.sub}>
            {cleared} of {NIGHTS} cleared
          </Text>
        </View>
        <View style={{ width: 52 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, gap: 10 }}>
        {Array.from({ length: NIGHTS }, (_, i) => i + 1).map((n) => {
          const locked = n > save.unlocked;
          const current = n === save.unlocked && n <= NIGHTS;
          const stars = save.stars[String(n)] ?? 0;
          const len = nightLength(n);
          return (
            <Pressable
              key={n}
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel={`Night ${n}${locked ? ', locked' : `, ${stars} stars`}`}
              onPress={() => {
                play('tap');
                vibrate.tap();
                onPlay(n);
              }}
              style={[styles.card, locked ? styles.locked : current ? styles.current : null]}>
              <Text style={[styles.num, { color: locked ? '#6D66B8' : '#FFFFFF' }]}>{n}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: locked ? '#6D66B8' : '#FFFFFF' }]}>Night {n}</Text>
                <Text style={[styles.meta, { color: locked ? '#6D66B8' : C.soft }]}>
                  Boss at {Math.floor(len / 60)}:{String(len % 60).padStart(2, '0')} · enemies ×{hpMul(n).toFixed(1)} tough
                </Text>
              </View>
              <Text style={[styles.stars, { color: C.gold }]}>{locked ? '🔒' : '★'.repeat(stars) + '☆'.repeat(3 - stars)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: C.cardLight },
  current: { backgroundColor: C.accentDark, borderColor: C.accent },
  locked: { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.06)' },
  num: { fontFamily: FONT.bold, fontSize: 30, width: 44, textAlign: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 18 },
  meta: { fontFamily: FONT.body, fontSize: 13 },
  stars: { fontFamily: FONT.bold, fontSize: 18, letterSpacing: 1 },
});
