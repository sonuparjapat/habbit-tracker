import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groundHeight } from '../components/Backdrop';
import { DemoMaze } from '../components/DemoMaze';
import { IconBtn, Screen, TurnBtn } from '../components/ui';
import { LEVELS } from '../engine/maze';
import { play, vibrate } from '../sound';
import { dailyDone, doneCount, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

type Props = { onPlay: (num: number) => void; onLevels: () => void; onDaily: () => void; onSettings: () => void; onLearn: () => void; onBag: () => void };

/** A compact menu tile with an icon, a name and a line under it. */
function MenuTile({ icon, title, sub, onPress, hot, label }: { icon: string; title: string; sub: string; onPress: () => void; hot?: boolean; label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, hot && styles.tileHot, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <Text style={styles.tileIcon}>{icon}</Text>
      <Text style={styles.tileTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.tileSub} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
}

export function HomeScreen({ onPlay, onLevels, onDaily, onSettings, onLearn, onBag }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const stars = totalStars(save);
  const allDone = doneCount(save) >= LEVELS;
  const next = save.unlocked;
  const done = dailyDone(save);
  const gift = UNLOCKS.find((u) => u.stars > stars);
  const learn = !save.seenIntro;

  const big = learn
    ? { title: 'FIRST MAZE  ▶', sub: 'A coach shows you how to roll (1 minute)', go: onLearn }
    : allDone
      ? { title: 'ALL MAZES ROLLED!', sub: 'Replay any maze', go: onLevels }
      : { title: `LEVEL ${next}  ▶`, sub: `${doneCount(save)} of ${LEVELS} mazes done`, go: () => onPlay(next) };

  const cell = wide ? Math.min(40, Math.floor((height - 170) / 4.4)) : Math.min(46, Math.floor((width - 140) / 4));

  const hero = (
    <View style={styles.hero}>
      <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: 'center' }} accessibilityRole="header" accessibilityLabel="Marblewood">
        <Text style={[styles.logo, wide && { fontSize: 34 }]}>
          Marble<Text style={{ color: C.accent }}>wood</Text>
        </Text>
        <Text style={styles.tag}>Tilt. Roll. Find the way.</Text>
      </Animated.View>
      <DemoMaze cell={cell} />
    </View>
  );

  const actions = (
    <Animated.View entering={FadeInRight.delay(100).duration(400)} style={{ gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${big.title.replace('  ▶', '')}: ${big.sub}`}
        onPress={() => {
          play('tap');
          vibrate.tap();
          big.go();
        }}
        style={({ pressed }) => [styles.play, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <LinearGradient colors={['#4FA37D', C.accent, C.accentDark]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>{big.title}</Text>
        <Text style={styles.playSub}>{big.sub}</Text>
      </Pressable>
      {gift ? (
        <View style={styles.next} accessible accessibilityLabel={`Next unlock: ${gift.name} ${gift.kind.toLowerCase()}, ${stars} of ${gift.stars} stars`}>
          <Text style={styles.nextText}>
            🎁 Next {gift.kind.toLowerCase()}: <Text style={{ color: C.accent }}>{gift.name}</Text> · ★ {stars}/{gift.stars}
          </Text>
          <View style={styles.track}>
            <LinearGradient colors={[C.glow, C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, (stars / gift.stars) * 100)}%` }} />
          </View>
        </View>
      ) : null}
      <View style={styles.tiles}>
        <MenuTile
          icon="📅"
          title="Daily"
          sub={done ? `Done · 🔥 ${save.daily.streak}` : save.daily.streak ? `Keep 🔥 ${save.daily.streak}` : 'New every day'}
          hot={!done}
          onPress={onDaily}
          label={done ? `Daily maze done today, streak ${save.daily.streak}` : 'Daily maze'}
        />
        <MenuTile icon="🗺️" title="Levels" sub={`${doneCount(save)}/${LEVELS}`} onPress={onLevels} label={`All levels: ${doneCount(save)} of ${LEVELS} done`} />
        <MenuTile icon="🔮" title="Marbles" sub="Marbles & boards" onPress={onBag} label="Marble bag: marbles and boards" />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="How to play" onPress={onLearn} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={styles.smallText}>How to play ›</Text>
      </Pressable>
    </Animated.View>
  );

  return (
    // the buttons stay above the forest along the bottom
    <Screen scene="home" style={{ paddingBottom: insets.bottom + 8 + groundHeight(width, height, true) }}>
      <View style={styles.bar}>
        <View style={styles.chips}>
          <View style={styles.chip} accessibilityLabel={`${stars} stars`}>
            <Text style={[styles.chipIcon, { color: C.gold }]}>★</Text>
            <Text style={styles.chipText}>{stars}</Text>
          </View>
          <View style={styles.chip} accessibilityLabel={`Daily streak ${save.daily.streak} days`}>
            <Text style={styles.chipIcon}>🔥</Text>
            <Text style={styles.chipText}>{save.daily.streak}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TurnBtn />
          <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 20 }}>
          <View style={{ flex: 1, justifyContent: 'center' }}>{hero}</View>
          <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 6 }}>
            {actions}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 10 }} showsVerticalScrollIndicator={false}>
          {/* the empty band at the top is where the birds and falling leaves are */}
          <View style={{ height: height * 0.09 + 30 }} />
          {hero}
          {actions}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(60,40,20,0.15)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  hero: { alignItems: 'center', marginBottom: 20, gap: 16 },
  logo: { fontFamily: FONT.bold, fontSize: 42, color: C.ink, textShadowColor: 'rgba(80,50,20,0.18)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft },
  play: { minHeight: 76, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, boxShadow: '0 6px 0 #123A2B, 0 10px 18px rgba(29,86,64,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  playSub: { fontFamily: FONT.body, fontSize: 14, color: '#DDF2E7' },
  small: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 10 },
  smallText: { fontFamily: FONT.semi, fontSize: 14, color: C.accent },
  next: { backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 16, padding: 10, gap: 6 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#EFE4D2', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(60,40,20,0.1)', boxShadow: '0 4px 0 rgba(60,40,20,0.16)' },
  tileHot: { borderColor: C.glow, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, paddingHorizontal: 4 },
});
