import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { levelSpec } from '../engine/chor';
import { TWISTS } from '../engine/twists';
import { Player } from '../components/Player';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, CHIT_DESIGNS, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (level: number) => void };

const ROW_H = 76;

/** Level map: at least 500 tables to aim for (tables never run out — more appear as the player climbs). */
export const MIN_LEVELS_SHOWN = 500;

// cleared tables take a chit colour (not the gold one: gold stars would vanish on it)
const CELL = CHIT_DESIGNS.filter((d) => d.name !== 'Gold leaf');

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
          <Text style={T.h2}>Tables</Text>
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
              const cleared = !locked && !current && stars > 0;
              const spec = levelSpec(n); // cheap: doesn't build the level
              const tag = spec.boss ? 'BOSS' : spec.hard ? 'HARD' : spec.timed ? '⏱' : null;
              return (
                <Pressable
                  key={n}
                  disabled={locked}
                  accessibilityRole="button"
                  accessibilityLabel={`Table ${n}${spec.boss ? `, boss: ${spec.boss.name}` : ''}${spec.twists.length ? `, ${spec.twists.map((t) => TWISTS[t].name).join(' and ')}` : ''}${spec.hard ? ', hard' : spec.timed ? ', timed' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                  onPress={() => {
                    play('tap');
                    vibrate.tap();
                    onPlay(n);
                  }}
                  style={({ pressed }) => [styles.cell, locked ? styles.locked : current ? styles.current : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                  {/* cleared tables glow in a chit colour; the more stars, the richer */}
                  {!locked && !current && stars > 0 ? (
                    <LinearGradient colors={[CELL[n % 5].top, CELL[n % 5].bottom]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 18, opacity: 0.45 + stars * 0.18 }]} />
                  ) : null}
                  {current ? <LinearGradient colors={['#E0583A', C.accent, '#8E2412']} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} /> : null}
                  {tag ? (
                    <View style={[styles.tagBox, spec.hard && styles.hardTag]}>
                      <Text style={[styles.tag, { color: spec.hard ? '#FFFFFF' : cleared ? '#FFFFFF' : C.soft }]}>{tag}</Text>
                    </View>
                  ) : null}
                  {/* what is special here: visible on locked tables too, so there is always something to look forward to */}
                  {spec.boss ? (
                    <View style={styles.boss}>
                      <Player who={spec.boss.avatar} face={2} size={25} />
                    </View>
                  ) : spec.twists[0] ? (
                    <Text style={styles.twist}>{TWISTS[spec.twists[0]].icon}</Text>
                  ) : null}
                  {locked ? (
                    <Text style={styles.lock}>🔒</Text>
                  ) : (
                    <Text style={[styles.num, { color: current || cleared ? '#FFFFFF' : C.ink }, (current || cleared) && styles.numShadow]}>{n}</Text>
                  )}
                  {current ? <Text style={styles.playTag}>PLAY</Text> : locked ? null : <Text style={[styles.cellStars, cleared && styles.numShadow]}>{'★'.repeat(stars) || ' '}</Text>}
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
  cell: { flex: 1, overflow: 'hidden', borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(90,40,20,0.15)' },
  current: { backgroundColor: C.accent, boxShadow: '0 4px 0 #6A180B, 0 0 0 3px rgba(242,169,0,0.6)' },
  locked: { backgroundColor: 'rgba(255,255,255,0.5)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 22 },
  cellStars: { fontSize: 12, letterSpacing: 1, color: C.gold },
  numShadow: { textShadowColor: 'rgba(10,20,50,0.5)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  lock: { fontSize: 18, opacity: 0.55 },
  playTag: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', letterSpacing: 1.5 },
  tagBox: { position: 'absolute', top: 3, right: 4, borderRadius: 6, paddingHorizontal: 4, zIndex: 2 },
  boss: { position: 'absolute', top: -7, left: -6, zIndex: 2 },
  twist: { position: 'absolute', top: 3, left: 5, fontSize: 13, fontFamily: FONT.bold, color: C.ink, zIndex: 2 },
  hardTag: { backgroundColor: '#B0172F' },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  tag: { fontSize: 10, fontFamily: FONT.bold },
});
