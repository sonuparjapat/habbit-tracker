import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { DemoBoard } from '../components/DemoBoard';
import { IconBtn, Screen, Split, TurnBtn } from '../components/ui';
import { play, vibrate } from '../sound';
import { todayKey, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

type Props = { onPlay: (level: number) => void; onLevels: () => void; onDaily: () => void; onSettings: () => void; onLab: () => void };

/** A compact menu tile with an icon, a name and a line under it. */
function Tile({ icon, title, sub, onPress, hot, label }: { icon: string; title: string; sub: string; onPress: () => void; hot?: boolean; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? `${title}: ${sub}`}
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

export function HomeScreen({ onPlay, onLevels, onDaily, onSettings, onLab }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const doneToday = save.daily.last === todayKey();
  const stars = totalStars(save);
  const next = UNLOCKS.find((x) => x.stars > stars);
  const prev = [...UNLOCKS].reverse().find((x) => x.stars <= stars)?.stars ?? 0;
  const boardW = wide ? Math.min(height - 190, width * 0.32, 250) : Math.min(width * 0.7, 280, height - 470);

  const hero = (
    <View style={styles.hero}>
      <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: 'center' }}>
        <Text style={[styles.logo, wide && { fontSize: 32 }]}>
          Echo <Text style={{ color: C.hero }}>Loop</Text>
        </Text>
        <Text style={styles.tag}>Team up with your past selves.</Text>
      </Animated.View>
      <DemoBoard width={Math.max(150, boardW)} symbols={save.settings.symbols} />
    </View>
  );

  const actions = (
    <Animated.View entering={FadeInRight.delay(100).duration(400)} style={{ gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play level ${save.unlocked}`}
        onPress={() => {
          play('tap');
          vibrate.tap();
          onPlay(save.unlocked);
        }}
        style={({ pressed }) => [styles.play, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <LinearGradient colors={['#A58BFF', C.accent, '#4B34C9']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>PLAY LEVEL {save.unlocked}  ▶</Text>
      </Pressable>
      {next ? (
        <View style={styles.next} accessible accessibilityLabel={`Next in your hero lab: ${next.name} at ${next.stars} stars, you have ${stars}`}>
          <Text style={styles.nextText}>
            🎁 Next: <Text style={{ color: C.hero }}>{next.name}</Text> · ★ {stars}/{next.stars}
          </Text>
          <View style={styles.track}>
            <LinearGradient colors={[C.gold, C.hero]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, ((stars - prev) / (next.stars - prev)) * 100)}%` }} />
          </View>
        </View>
      ) : null}
      <View style={styles.tiles}>
        <Tile icon="📅" title="Daily room" sub={doneToday ? `Done · 🔥 ${save.daily.streak}` : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'New every day'} onPress={onDaily} hot={!doneToday} label={`Daily room${doneToday ? ', done today' : ''}`} />
        <Tile icon="🗺" title="Levels" sub={`${save.unlocked - 1} cleared`} onPress={onLevels} label="All levels" />
        <Tile icon="🧪" title="Hero lab" sub="Heroes & rooms" onPress={onLab} label="Hero lab: heroes and rooms" />
      </View>
    </Animated.View>
  );

  return (
    <Screen scene="home">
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
      <Split hero={hero} actions={actions} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 12, height: 36, borderWidth: 1, borderColor: C.cardLight },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  logo: { fontFamily: FONT.bold, fontSize: 42, color: C.ink, textShadowColor: 'rgba(124,92,255,0.8)', textShadowRadius: 14 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft, marginTop: -2 },
  play: { height: 68, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 0 #3A27A0, 0 0 24px rgba(124,92,255,0.5)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 24, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  next: { backgroundColor: 'rgba(42,37,88,0.85)', borderRadius: 16, padding: 10, gap: 6, borderWidth: 1, borderColor: C.cardLight },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.cardLight, boxShadow: '0 4px 0 rgba(0,0,0,0.3)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, paddingHorizontal: 4 },
});
