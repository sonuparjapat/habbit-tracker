import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { MarbleBall, Thing, Walls, WoodBox } from '../components/MazeBoard';
import { IconBtn, Screen, TurnBtn } from '../components/ui';
import { FLOOR_ART, FRAME_ART, THING } from '../pictures';
import { play, vibrate } from '../sound';
import { chooseBoard, chooseMarble, totalStars, useSave } from '../store';
import { BOARDS, C, FONT, MARBLES } from '../theme';

/** The marble bag: marbles and board woods, opened with stars. */
export function BagScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const [look, setLook] = useState<{ marble: number; board: number } | null>(null); // a locked one being previewed
  const marble = look?.marble ?? save.marble;
  const board = look?.board ?? save.board;
  const b = BOARDS[board];

  const card = (key: string, name: string, need: number, on: boolean, choose: () => void, preview: () => void, picture: ReactNode) => {
    const open = stars >= need;
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityLabel={open ? `${name}${on ? ', in use' : ''}` : `${name}, locked: collect ${need} stars`}
        onPress={() => {
          play('tap');
          vibrate.tap();
          if (open) {
            setLook(null);
            choose();
          } else preview();
        }}
        style={({ pressed }) => [styles.card, on && styles.cardOn, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
        <View style={[styles.pic, !open && { opacity: 0.45 }]} pointerEvents="none">
          {picture}
        </View>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={[styles.tag, on ? styles.tagOn : open ? styles.tagOpen : styles.tagLocked]}>
          <Text style={[styles.tagText, on && { color: '#FFFFFF' }]}>{on ? '✓ In use' : open ? 'Use' : `🔒 ★ ${need}`}</Text>
        </View>
      </Pressable>
    );
  };

  const lists = (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>Marbles</Text>
      <View style={styles.grid}>
        {MARBLES.map((m, i) => card(m.name, m.name, m.stars, save.marble === i && !look, () => chooseMarble(i), () => setLook({ marble: i, board: save.board }), <MarbleBall size={40} marble={i} />))}
      </View>
      <Text style={styles.head}>Boards</Text>
      <View style={styles.grid}>
        {BOARDS.map((x, i) =>
          card(
            x.name,
            x.name,
            x.stars,
            save.board === i && !look,
            () => chooseBoard(i),
            () => setLook({ marble: save.marble, board: i }),
            <View style={[styles.swatch, { backgroundColor: x.frame, boxShadow: `0 3px 0 ${x.frameDark}` }]}>
              <Image source={FRAME_ART[i]} style={styles.swatchFrame} />
              <View style={styles.swatchIn}>
                <Image source={FLOOR_ART[i]} style={{ width: 44, height: 44 }} />
                <View style={{ position: 'absolute', left: 14, top: 0, width: 5, height: 22, borderRadius: 3, backgroundColor: x.wall, boxShadow: '2px 2px 2px rgba(40,20,5,0.4), inset 1px 0 1px rgba(255,255,255,0.5)' }} />
              </View>
            </View>,
          ),
        )}
      </View>
    </View>
  );

  const s = wide ? 34 : 44;
  const preview = (
    <View style={styles.previewWrap}>
      <WoodBox board={board} width={s * 4} height={s * 2.4} frame={12}>
        <Thing art={THING.cup} x={3.45} y={1.75} cell={s} size={0.95} />
        <Walls level={PREVIEW} cell={s} keysTaken={NO_KEYS} wall={b.wall} />
        <View style={{ position: 'absolute', left: s * 0.4, top: s * 0.7 }}>
          <MarbleBall size={s * 0.95} marble={marble} />
        </View>
      </WoodBox>
      <Text style={styles.previewText}>{look ? '👀 Preview · collect more stars to open it' : `${MARBLES[marble].name} · ${b.name} board`}</Text>
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Marble bag</Text>
          <Text style={styles.sub}>★ {stars} stars collected</Text>
        </View>
        <TurnBtn />
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 6 }}>
          <View style={{ flex: 0.8, justifyContent: 'center' }}>{preview}</View>
          <ScrollView style={{ flex: 1.2 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {lists}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 10 }}>
          {preview}
          {lists}
        </ScrollView>
      )}
    </Screen>
  );
}

/** Two walls for the preview board. */
const PREVIEW = { walls: [{ x1: 1.65, y1: 0, x2: 1.65, y2: 1.4 }, { x1: 2.6, y1: 1, x2: 4, y2: 1 }], keys: [] };
const NO_KEYS: boolean[] = [];

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  sub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark, letterSpacing: 1.5, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: 96, maxWidth: 140, alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 1, borderColor: 'rgba(60,40,20,0.1)', boxShadow: '0 3px 0 rgba(60,40,20,0.15)' },
  cardOn: { borderColor: C.accent, borderWidth: 2.5 },
  pic: { height: 54, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 56, height: 44, borderRadius: 10, padding: 6 },
  swatchFrame: { position: 'absolute', left: 0, top: 0, width: 56, height: 44, borderRadius: 10 },
  swatchIn: { flex: 1, borderRadius: 4, overflow: 'hidden' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#DFF1E7' },
  tagLocked: { backgroundColor: '#EFE7DA' },
  tagText: { fontFamily: FONT.bold, fontSize: 11, color: C.ink },
  previewWrap: { alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 20, padding: 14 },
  previewText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
});
