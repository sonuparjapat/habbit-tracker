import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { levelSpec } from '../engine/puzzle';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FLAVOURS, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (level: number) => void };

const ROW_H = 76;

/** Level map: at least 500 levels to aim for (levels never run out — more appear as the player climbs). */
export const MIN_LEVELS_SHOWN = 500;

export function LevelsScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const levels = Array.from({ length: Math.max(MIN_LEVELS_SHOWN, save.unlocked + 30) }, (_, i) => i + 1);
  // Group into rows of 5 so the list can jump straight to the player's current level
  const rows: number[][] = [];
  for (let i = 0; i < levels.length; i += 5) rows.push(levels.slice(i, i + 5));
  const currentRow = Math.floor((save.unlocked - 1) / 5);

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center' }}>
          <Text style={T.h2}>Levels</Text>
          <Text style={styles.sub}>{save.unlocked - 1} of {levels.length}+ cleared</Text>
        </View>
        <View style={{ width: 52 }} />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r[0])}
        initialScrollIndex={Math.max(0, currentRow - 2)}
        getItemLayout={(_, index) => ({ length: ROW_H, offset: ROW_H * index, index })}
        contentContainerStyle={{ paddingVertical: 16 }}
        renderItem={({ item: row }) => (
          <View style={styles.row}>
            {row.map((n) => {
              const locked = n > save.unlocked;
              const current = n === save.unlocked;
              const stars = save.stars[String(n)] ?? 0;
              const spec = levelSpec(n); // cheap: doesn't build the level
              const tag = spec.hard ? 'HARD' : spec.timed ? '⏱' : null;
              return (
                <Pressable
                  key={n}
                  disabled={locked}
                  accessibilityRole="button"
                  accessibilityLabel={`Level ${n}${spec.hard ? ', hard' : spec.timed ? ', timed' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                  onPress={() => {
                    play('tap');
                    vibrate.tap();
                    onPlay(n);
                  }}
                  style={({ pressed }) => [styles.cell, locked ? styles.locked : current ? styles.current : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                  {/* a cleared level fills with sharbat: a third per star */}
                  {!locked && !current && stars > 0 ? (
                    <View style={[styles.fill, { height: `${(stars / 3) * 100}%` }]}>
                      <LinearGradient colors={[FLAVOURS[n % FLAVOURS.length].light, FLAVOURS[n % FLAVOURS.length].color]} style={StyleSheet.absoluteFill} />
                    </View>
                  ) : null}
                  {current ? <LinearGradient colors={['#FF8A5B', C.accent]} style={StyleSheet.absoluteFill} /> : null}
                  {tag ? <Text style={[styles.tag, spec.hard ? styles.hardTag : { color: current ? '#FFFFFF' : C.soft }]}>{tag}</Text> : null}
                  <Text style={[styles.num, { color: locked ? '#C9B6A6' : current ? '#FFFFFF' : C.ink }, stars > 0 && !current && styles.numOnFill]}>{locked ? '🔒' : n}</Text>
                  <Text style={[styles.cellStars, { color: current ? '#FFE4D8' : stars > 0 ? '#FFFFFF' : C.gold }]}>{locked ? ' ' : current ? 'PLAY' : '★'.repeat(stars) || ' '}</Text>
                </Pressable>
              );
            })}
            {/* keep the last row's cells the same size */}
            {Array.from({ length: 5 - row.length }, (_, k) => (
              <View key={`pad${k}`} style={[styles.cell, { opacity: 0 }]} />
            ))}
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: 10, height: ROW_H, paddingBottom: 10 },
  cell: { flex: 1, borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(120,85,60,0.12)', boxShadow: '0 3px 0 rgba(120,85,60,0.15)' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, opacity: 0.9 },
  numOnFill: { textShadowColor: 'rgba(255,255,255,0.95)', textShadowRadius: 4 },
  hardTag: { color: '#FFFFFF', backgroundColor: '#B93E1E', borderRadius: 6, paddingHorizontal: 4, overflow: 'hidden', top: 3, right: 4 },
  current: { backgroundColor: C.accent, borderColor: '#FFD2B0', boxShadow: '0 4px 0 #B93E1E, 0 0 14px rgba(232,84,47,0.5)' },
  locked: { backgroundColor: 'rgba(255,255,255,0.5)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 22 },
  cellStars: { fontSize: 12, letterSpacing: 1, textShadowColor: 'rgba(60,30,10,0.55)', textShadowRadius: 3 },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  tag: { position: 'absolute', top: 4, right: 8, fontSize: 10, fontFamily: FONT.bold },
});
