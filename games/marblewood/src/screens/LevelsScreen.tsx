import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { isBoss, isHard, LEVELS, PER_PAGE, specOf } from '../engine/maze';
import { play, vibrate } from '../sound';
import { doneCount, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (num: number) => void };

const CELL_H = 64;
const HEAD_H = 50;

/** 30 woodland places, one for each chapter of 20 mazes. */
export const CHAPTERS = [
  'Birch Grove', 'Mossy Path', 'Fern Hollow', 'Acorn Hill', 'Pine Ridge', 'Willow Brook', 'Maple Glade', 'Cedar Steps', 'Bramble Lane', 'Oak Crossing',
  'Foxglove Dell', 'Hazel Thicket', 'Owl’s Rest', 'Mushroom Ring', 'Beaver Dam', 'Larch Slope', 'Badger Burrow', 'Juniper Pass', 'Hollow Log', 'Rowan Falls',
  'Elder Wood', 'Misty Pond', 'Woodpecker Wall', 'Ivy Ruins', 'Thornwood', 'Deer Meadow', 'Old Mill', 'Lantern Bridge', 'Moonlit Clearing', 'Heartwood',
];

/** All 600 mazes in chapters of 20, each chapter a place in the woods. */
export function LevelsScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const wide = useWide();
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
            {doneCount(save)} of {LEVELS} mazes rolled
          </Text>
        </View>
        <TurnBtn />
      </View>
      <FlatList
        data={chapters}
        keyExtractor={(i) => String(i)}
        initialScrollIndex={Math.max(0, current)}
        getItemLayout={(_, index) => ({ length: chapterH, offset: chapterH * index, index })}
        contentContainerStyle={{ paddingVertical: 10 }}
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
                    const boss = isBoss(n);
                    // what makes the level special: up to two twist icons (shown on locked levels too, as a teaser)
                    const sp = specOf(n); // cheap: doesn't build the maze
                    const icons = [sp.gems && '💎', sp.ice && '🧊', sp.boosts && '»', sp.flip && '🔄', sp.big && '🎈', sp.dark && '🔦', sp.keys && '🔑'].filter(Boolean).slice(0, 2).join('');
                    return (
                      <Pressable
                        key={n}
                        disabled={locked}
                        accessibilityRole="button"
                        accessibilityLabel={`Level ${n}${boss ? ', grand maze' : hard ? ', hard' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                        onPress={() => {
                          play('tap');
                          vibrate.tap();
                          onPlay(n);
                        }}
                        style={({ pressed }) => [styles.cell, locked ? styles.locked : now ? styles.current : stars === 3 ? styles.perfect : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                        {now ? <LinearGradient colors={['#4FA37D', C.accent, C.accentDark]} style={styles.fillAll} /> : !locked && stars > 0 ? <LinearGradient colors={stars === 3 ? ['#FFF3D1', '#F6DFA4'] : ['#FFFFFF', '#F3EADB']} style={styles.fillAll} /> : null}
                        {boss ? (
                          <View style={[styles.tagPill, { backgroundColor: '#E0A21B' }]}>
                            <Text style={[styles.tag, { color: '#2A1A05' }]}>👑</Text>
                          </View>
                        ) : hard && !locked ? (
                          <View style={[styles.tagPill, now && { backgroundColor: '#FFFFFF' }]}>
                            <Text style={styles.tag}>HARD</Text>
                          </View>
                        ) : icons ? (
                          <View style={[styles.tagPill, { backgroundColor: 'transparent' }]}>
                            <Text style={[styles.tag, { color: now ? '#FFFFFF' : C.soft }]}>{icons}</Text>
                          </View>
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
  current: { backgroundColor: C.accent, boxShadow: '0 4px 0 #123A2B, 0 0 0 3px rgba(47,125,91,0.25)' },
  perfect: { boxShadow: '0 3px 0 #C9A04A' },
  fillAll: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  tagPill: { position: 'absolute', top: 3, right: 3, backgroundColor: 'rgba(184,58,46,0.12)', borderRadius: 6, paddingHorizontal: 3 },
  locked: { backgroundColor: 'rgba(255,255,255,0.45)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 19 },
  cellStars: { fontSize: 11, letterSpacing: 1, fontFamily: FONT.bold },
  tag: { fontSize: 8, fontFamily: FONT.bold, color: C.bad },
});
