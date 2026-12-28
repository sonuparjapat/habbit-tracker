import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { isHard, LEVEL_COUNT, loadLevel } from '../engine/levels';
import { isBoss } from '../engine/twists';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT, HEROES } from '../theme';

type Props = { onBack: () => void; onPlay: (level: number) => void };

const ROW_H = 76;

/** One icon for a level's main twist (shown on locked levels too, as a teaser). */
const ICON: Record<string, string> = { gate: '🚦', arrow: '▶', dark: '🌑', portal: '🌀', crack: '💥', rush: '⚡' };
const iconOf = (n: number) => (isBoss(n) ? '👑' : ICON[(loadLevel(n).data.tw ?? [])[0] ?? ''] ?? '');

/** Level map: every level (the list is long, and it jumps straight to where you are). */

export function LevelsScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1);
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
          <Text style={styles.sub}>{save.unlocked - 1} of {levels.length} cleared</Text>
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
              const hard = isHard(n);
              const tag = hard ? 'HARD' : null;
              const icon = iconOf(n);
              const cleared = !locked && !current && stars > 0;
              const look = HEROES[n % 6];
              return (
                <Pressable
                  key={n}
                  disabled={locked}
                  accessibilityRole="button"
                  accessibilityLabel={`Level ${n}${hard ? ', hard' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                  onPress={() => {
                    play('tap');
                    vibrate.tap();
                    onPlay(n);
                  }}
                  style={({ pressed }) => [styles.cell, locked ? styles.locked : current ? styles.current : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                  {/* cleared levels glow in a hero colour; the more stars, the brighter */}
                  {cleared ? <LinearGradient colors={[look.deep, '#1A1740']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 18, opacity: 0.4 + stars * 0.2 }]} /> : null}
                  {current ? <LinearGradient colors={['#A58BFF', C.accent, '#4B34C9']} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} /> : null}
                  {tag ? (
                    <View style={styles.tagBox}>
                      <Text style={styles.tag}>{tag}</Text>
                    </View>
                  ) : null}
                  {icon ? (
                    <Text style={styles.icon} allowFontScaling={false}>
                      {icon}
                    </Text>
                  ) : null}
                  {locked ? <Text style={styles.lock}>🔒</Text> : <Text style={[styles.num, { color: '#FFFFFF' }, (current || cleared) && styles.numShadow]}>{n}</Text>}
                  {current ? <Text style={styles.playTag}>PLAY</Text> : locked ? null : <Text style={styles.cellStars}>{'★'.repeat(stars) || ' '}</Text>}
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
  cell: { flex: 1, overflow: 'hidden', borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(0,0,0,0.3)' },
  current: { backgroundColor: C.accent, boxShadow: '0 4px 0 #3A27A0, 0 0 14px rgba(124,92,255,0.6)' },
  locked: { backgroundColor: 'rgba(255,255,255,0.05)', boxShadow: 'none', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  num: { fontFamily: FONT.bold, fontSize: 22 },
  cellStars: { fontSize: 12, letterSpacing: 1, color: C.gold },
  numShadow: { textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },
  lock: { fontSize: 17, opacity: 0.45 },
  playTag: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', letterSpacing: 1.5 },
  tagBox: { position: 'absolute', top: 3, right: 4, borderRadius: 6, paddingHorizontal: 4, backgroundColor: C.bad, zIndex: 2 },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  tag: { fontSize: 10, fontFamily: FONT.bold, color: '#FFFFFF' },
  icon: { position: 'absolute', top: 3, left: 5, fontSize: 11, color: '#7FE7FF', zIndex: 2 },
});
