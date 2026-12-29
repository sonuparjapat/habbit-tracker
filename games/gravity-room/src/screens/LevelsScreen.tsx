import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { levelSpec } from '../engine/room';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT, MARBLES } from '../theme';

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
              const cleared = !locked && !current && stars > 0;
              const spec = levelSpec(n); // cheap: doesn't build the level
              // a badge for what makes the level special (the big room and Hard level win; else up to two twist icons)
              const icons = [spec.timed && '⏱', spec.limit && '🎯', spec.gems && '💎', spec.portals && '🌀', spec.crumbles && '🧱', spec.mirror && '🔀', spec.dark && '🔦'].filter(Boolean).slice(0, 2).join('');
              const tag = spec.boss ? '👑 BIG' : spec.hard ? 'HARD' : icons || null;
              return (
                <Pressable
                  key={n}
                  disabled={locked}
                  accessibilityRole="button"
                  accessibilityLabel={`Level ${n}${spec.boss ? ', big room' : spec.hard ? ', hard' : [spec.timed && 'timed', spec.limit && 'turn limit', spec.gems && 'gems', spec.portals && 'portals', spec.crumbles && 'crumbling tiles', spec.mirror && 'mirror', spec.dark && 'lights out'].filter(Boolean).map((x) => `, ${x}`).join('')}${locked ? ', locked' : `, ${stars} stars`}`}
                  onPress={() => {
                    play('tap');
                    vibrate.tap();
                    onPlay(n);
                  }}
                  style={({ pressed }) => [styles.cell, locked ? styles.locked : current ? styles.current : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                  {/* cleared levels glow in a marble colour; the more stars, the richer */}
                  {!locked && !current && stars > 0 ? (
                    <LinearGradient colors={[MARBLES[n % 5].body, MARBLES[n % 5].deep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 18, opacity: 0.45 + stars * 0.18 }]} />
                  ) : null}
                  {current ? <LinearGradient colors={['#5C9BFF', C.accent, '#1D57C0']} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} /> : null}
                  {tag ? (
                    <View style={[styles.tagBox, spec.boss ? styles.bossTag : spec.hard && styles.hardTag]}>
                      <Text style={[styles.tag, { color: spec.boss ? '#2A1A05' : spec.hard ? '#FFFFFF' : cleared ? '#FFFFFF' : C.soft }]}>{tag}</Text>
                    </View>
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
  cell: { flex: 1, overflow: 'hidden', borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(40,70,120,0.15)' },
  current: { backgroundColor: C.accent, boxShadow: '0 4px 0 #16469E, 0 0 0 3px rgba(255,176,32,0.6)' },
  locked: { backgroundColor: 'rgba(255,255,255,0.5)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 22 },
  cellStars: { fontSize: 12, letterSpacing: 1, color: C.gold },
  numShadow: { textShadowColor: 'rgba(10,20,50,0.5)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  lock: { fontSize: 18, opacity: 0.55 },
  playTag: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', letterSpacing: 1.5 },
  tagBox: { position: 'absolute', top: 3, right: 4, borderRadius: 6, paddingHorizontal: 4, zIndex: 2 },
  hardTag: { backgroundColor: '#B0172F' },
  bossTag: { backgroundColor: '#F2B01E' },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  tag: { fontSize: 10, fontFamily: FONT.bold },
});
