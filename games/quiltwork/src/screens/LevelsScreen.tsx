import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { shelfHeight } from '../components/Backdrop';
import { IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { isHard, isTimed, LEVELS, levelFor, PER_PAGE, SCISSORS } from '../engine/quilt';
import { play, vibrate } from '../sound';
import { doneCount, useSave } from '../store';
import { C, FONT } from '../theme';

/** The level's twist as one small icon on its tile (shown on locked tiles too, as a teaser). */
function iconOf(n: number) {
  const l = levelFor(n);
  if (l.boss) return '👑';
  if (l.pieces.includes(SCISSORS)) return '✂️';
  if (l.pins.some(Boolean)) return '📌';
  if (l.ordered) return '➡️';
  return '';
}

type Props = { onBack: () => void; onPlay: (num: number) => void };

const CELL_H = 64;
const HEAD_H = 50;

/** Traditional quilt-block names (centuries old, free for anyone) for the 30 chapters of 20 levels. */
export const CHAPTERS = [
  'Nine Patch', 'Rail Fence', 'Log Cabin', 'Pinwheel', 'Flying Geese', 'Churn Dash', 'Bear’s Paw', 'Ohio Star', 'Sawtooth', 'Shoofly',
  'Monkey Wrench', 'Bow Tie', 'Courthouse Steps', 'Friendship Star', 'Basket', 'Maple Leaf', 'Card Trick', 'Windmill', 'Lone Star', 'Dresden Plate',
  'Tumbling Blocks', 'Storm at Sea', 'Mariner’s Compass', 'Jacob’s Ladder', 'Hourglass', 'Broken Dishes', 'Wild Goose Chase', 'Drunkard’s Path', 'Double Wedding Ring', 'Grandmother’s Garden',
];

/** All 600 levels in chapters of 20, each chapter named after a quilt block. */
export function LevelsScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const wide = useWide();
  const { width, height } = useWindowDimensions();
  const perRow = wide ? 10 : 5;
  const rowsPer = PER_PAGE / perRow;
  const chapterH = HEAD_H + rowsPer * CELL_H + 12;
  const chapters = Array.from({ length: LEVELS / PER_PAGE }, (_, i) => i);
  const current = Math.floor((save.unlocked - 1) / PER_PAGE);

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>Levels</Text>
          <Text style={styles.sub}>
            {doneCount(save)} of {LEVELS} quilts sewn
          </Text>
        </View>
        <TurnBtn />
      </View>
      <FlatList
        data={chapters}
        keyExtractor={(i) => String(i)}
        initialScrollIndex={Math.max(0, current)}
        getItemLayout={(_, index) => ({ length: chapterH, offset: chapterH * index, index })}
        contentContainerStyle={{ paddingTop: 10, paddingBottom: 10 + shelfHeight(width, height, false) }}
        renderItem={({ item: ch }) => {
          const first = ch * PER_PAGE + 1;
          const open = first <= save.unlocked;
          return (
            <View style={{ height: chapterH }}>
              <View style={[styles.head, { height: HEAD_H }]}>
                <Text style={styles.headTitle}>
                  {ch + 1}. {CHAPTERS[ch]}
                </Text>
                <Text style={styles.sub}>{open ? `Levels ${first}–${first + PER_PAGE - 1}` : `Finish level ${first - 1} to open`}</Text>
              </View>
              {Array.from({ length: rowsPer }, (_, r) => (
                <View key={r} style={styles.row}>
                  {Array.from({ length: perRow }, (__, k) => {
                    const n = first + r * perRow + k;
                    const locked = n > save.unlocked;
                    const now = n === save.unlocked;
                    const stars = save.stars[String(n)] ?? 0;
                    const hard = isHard(n);
                    const timed = isTimed(n);
                    const icon = iconOf(n);
                    return (
                      <Pressable
                        key={n}
                        disabled={locked}
                        accessibilityRole="button"
                        accessibilityLabel={`Level ${n}${hard ? ', hard' : ''}${timed ? ', timed' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                        onPress={() => {
                          play('tap');
                          vibrate.tap();
                          onPlay(n);
                        }}
                        style={({ pressed }) => [styles.cell, locked ? styles.locked : now ? styles.current : stars === 3 ? styles.perfect : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                        {now ? <LinearGradient colors={['#E06A80', C.accent, C.accentDark]} style={styles.fillAll} /> : !locked && stars > 0 ? <LinearGradient colors={stars === 3 ? ['#FFF3D1', '#F6DFA4'] : ['#FFFFFF', '#F6ECE0']} style={styles.fillAll} /> : null}
                        {!locked && (hard || timed) ? (
                          <View style={[styles.tagPill, now && { backgroundColor: '#FFFFFF' }]}>
                            <Text style={styles.tag}>{hard ? 'HARD' : '⏱'}</Text>
                          </View>
                        ) : null}
                        {icon ? (
                          <Text style={styles.icon} allowFontScaling={false}>
                            {icon}
                          </Text>
                        ) : null}
                        <Text style={[styles.num, { color: locked ? '#B2A796' : now ? '#FFFFFF' : C.ink }]}>{locked ? '🔒' : n}</Text>
                        <Text style={[styles.cellStars, { color: now ? '#FFFFFF' : C.gold }]}>{locked ? ' ' : now ? 'PLAY' : stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ' '}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  head: { justifyContent: 'center' },
  headTitle: { fontFamily: FONT.bold, fontSize: 18, color: C.ink },
  row: { flexDirection: 'row', gap: 8, height: CELL_H, paddingBottom: 8 },
  cell: { flex: 1, borderRadius: 14, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(60,50,40,0.14)', overflow: 'hidden' },
  current: { backgroundColor: C.accent, boxShadow: '0 4px 0 #5E1A29, 0 0 0 3px rgba(194,71,94,0.25)' },
  perfect: { boxShadow: '0 3px 0 #C9A04A' },
  fillAll: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  tagPill: { position: 'absolute', top: 3, right: 3, backgroundColor: 'rgba(194,71,94,0.12)', borderRadius: 6, paddingHorizontal: 3 },
  locked: { backgroundColor: 'rgba(255,255,255,0.45)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 19 },
  cellStars: { fontSize: 11, letterSpacing: 1, fontFamily: FONT.bold },
  tag: { fontSize: 8, fontFamily: FONT.bold, color: C.accent },
  icon: { position: 'absolute', top: 2, left: 4, fontSize: 11 },
});
