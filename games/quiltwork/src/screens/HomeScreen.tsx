import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shelfHeight } from '../components/Backdrop';
import { DemoHoop } from '../components/DemoHoop';
import { IconBtn, Screen, TurnBtn } from '../components/ui';
import { LEVELS } from '../engine/quilt';
import { play, vibrate } from '../sound';
import { dailyDone, doneCount, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

type Props = { onPlay: (num: number) => void; onLevels: () => void; onEndless: () => void; onDaily: () => void; onSettings: () => void; onLearn: () => void; onBasket: () => void };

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

export function HomeScreen({ onPlay, onLevels, onEndless, onDaily, onSettings, onLearn, onBasket }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const stars = totalStars(save);
  const allDone = doneCount(save) >= LEVELS;
  const next = save.unlocked;
  const inProgress = save.level?.num === next && save.level.moves.length > 0;
  const done = dailyDone(save);
  const gift = UNLOCKS.find((u) => u.stars > stars);
  const learn = !save.seenIntro;

  const big = learn
    ? { title: 'LEARN TO PLAY  ▶', sub: 'A guided quilt, step by step (1 minute)', go: onLearn }
    : allDone
      ? { title: 'ALL QUILTS SEWN!', sub: 'Replay any level', go: onLevels }
      : { title: `${inProgress ? 'CONTINUE' : 'LEVEL'} ${next}  ▶`, sub: `${doneCount(save)} of ${LEVELS} quilts sewn`, go: () => onPlay(next) };

  const cell = wide ? Math.min(30, Math.floor((height - 190) / 5)) : Math.min(36, Math.floor((width - 120) / 6));

  const hero = (
    <View style={styles.hero}>
      <Animated.View entering={FadeInDown.duration(400)} style={styles.logoRow} accessibilityRole="header" accessibilityLabel="Quiltwork">
        <Text style={[styles.logo, wide && { fontSize: 34 }]}>
          Quilt<Text style={{ color: C.accent }}>work</Text>
        </Text>
        <Text style={styles.tag}>Fit the pieces. Stitch the lines.</Text>
      </Animated.View>
      <DemoHoop cell={cell} />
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
        <LinearGradient colors={['#E06A80', C.accent, C.accentDark]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>{big.title}</Text>
        <Text style={styles.playSub}>{big.sub}</Text>
      </Pressable>
      {learn ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Skip and play level 1" onPress={() => onPlay(next)} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.smallText}>Skip and play level {next} ›</Text>
        </Pressable>
      ) : null}
      {gift ? (
        <View style={styles.next} accessible accessibilityLabel={`Next unlock: ${gift.name} ${gift.kind.toLowerCase()}, ${stars} of ${gift.stars} stars`}>
          <Text style={styles.nextText}>
            🎁 Next {gift.kind === 'Hoop' ? 'hoop' : 'fabrics'}: <Text style={{ color: C.accent }}>{gift.name}</Text> · ★ {stars}/{gift.stars}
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
          label={done ? `Daily quilt done today, streak ${save.daily.streak}` : 'Daily quilt'}
        />
        <MenuTile icon="♾️" title="Endless" sub={save.endless && !save.endless.over ? 'Continue' : save.best ? `Best ${save.best}` : 'Score big'} onPress={onEndless} label="Endless" />
        <MenuTile icon="🧺" title="Basket" sub="Fabrics & hoops" onPress={onBasket} label="Sewing basket: fabrics and hoops" />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="All levels" onPress={onLevels} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.smallText}>All levels ›</Text>
        </Pressable>
        {save.seenIntro ? (
          <Pressable accessibilityRole="button" accessibilityLabel="How to play" onPress={onLearn} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={styles.smallText}>How to play ›</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );

  return (
    // the buttons stay above the shelf scenery along the bottom
    <Screen scene="home" style={{ paddingBottom: insets.bottom + 8 + shelfHeight(width, height, true) }}>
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
          {/* the empty band at the top is where the bunting and the drifting buttons are */}
          <View style={{ height: height * 0.09 + 46 }} />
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(60,40,40,0.15)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  hero: { alignItems: 'center', marginBottom: 18, gap: 14 },
  logoRow: { alignItems: 'center' },
  logo: { fontFamily: FONT.bold, fontSize: 44, color: C.ink, textShadowColor: 'rgba(90,50,40,0.18)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft },
  play: { minHeight: 76, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, boxShadow: '0 6px 0 #5E1A29, 0 10px 18px rgba(134,40,60,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  playSub: { fontFamily: FONT.body, fontSize: 14, color: '#FBE3E8' },
  small: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 10 },
  smallText: { fontFamily: FONT.semi, fontSize: 14, color: C.accent },
  next: { backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 16, padding: 10, gap: 6 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#F1E4D6', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(60,40,40,0.1)', boxShadow: '0 4px 0 rgba(60,40,40,0.16)' },
  tileHot: { borderColor: C.glow, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, paddingHorizontal: 4 },
});
