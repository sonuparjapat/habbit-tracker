import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { Stall } from '../components/Stall';
import { IconBtn, Screen, Split, TurnBtn } from '../components/ui';
import { prepareLevel } from '../engine/puzzle';
import { play, vibrate } from '../sound';
import { todayKey, totalStars, useSave } from '../store';
import { C, FONT, GLASSES, THEMES } from '../theme';

type Props = { onPlay: (level: number) => void; onLevels: () => void; onDaily: () => void; onSettings: () => void; onStall: () => void };

// every stall item, cheapest first: used for the "next unlock" bar
const ITEMS = [...GLASSES.map((g) => ({ name: `${g.name} glass`, stars: g.stars })), ...THEMES.map((t) => ({ name: `${t.name} stall`, stars: t.stars }))].filter((x) => x.stars > 0).sort((a, b) => a.stars - b.stars);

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

export function HomeScreen({ onPlay, onLevels, onDaily, onSettings, onStall }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const doneToday = save.daily.last === todayKey();
  const stars = totalStars(save);
  const theme = THEMES[save.theme] ?? THEMES[0];
  const next = ITEMS.find((x) => x.stars > stars);
  const prev = [...ITEMS].reverse().find((x) => x.stars <= stars)?.stars ?? 0;

  // Build the player's next level quietly while they look at the menu, so "Play" opens instantly
  useEffect(() => {
    const id = setTimeout(() => prepareLevel(save.unlocked), 700);
    return () => clearTimeout(id);
  }, [save.unlocked]);

  const hero = (
    <View style={styles.hero}>
      <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: 'center' }}>
        <Text style={styles.logo}>
          Sharbat <Text style={{ color: C.accent }}>Sort</Text>
        </Text>
        <Text style={styles.tag}>Pour until every glass holds one flavour</Text>
      </Animated.View>
      <Stall theme={theme} look={save.glass} width={Math.min(wide ? width * 0.42 : width - 40, 360)} symbols={save.settings.symbols} />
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
        <LinearGradient colors={['#FF8A5B', C.accent, '#C8401C']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>PLAY LEVEL {save.unlocked}  ▶</Text>
      </Pressable>
      {next ? (
        <View style={styles.next} accessible accessibilityLabel={`Next for your stall: ${next.name} at ${next.stars} stars, you have ${stars}`}>
          <Text style={styles.nextText}>
            🎁 Next: <Text style={{ color: C.accentDark }}>{next.name}</Text> · ★ {stars}/{next.stars}
          </Text>
          <View style={styles.track}>
            <LinearGradient colors={['#FFC83D', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, ((stars - prev) / (next.stars - prev)) * 100)}%` }} />
          </View>
        </View>
      ) : null}
      <View style={styles.tiles}>
        <Tile icon="📅" title="Daily sharbat" sub={doneToday ? `Done · 🔥 ${save.daily.streak}` : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'New every day'} onPress={onDaily} hot={!doneToday} label={`Daily sharbat${doneToday ? ', done today' : ''}`} />
        <Tile icon="🗺" title="Levels" sub={`${save.unlocked - 1} cleared`} onPress={onLevels} label="All levels" />
        <Tile icon="🏪" title="My stall" sub="Glasses & themes" onPress={onStall} label="My stall: glasses and themes" />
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(120,85,60,0.18)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  logo: { fontFamily: FONT.bold, fontSize: 40, color: C.ink, textShadowColor: 'rgba(255,255,255,0.9)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft, marginTop: -2 },
  play: { height: 68, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 0 #9A3014, 0 10px 18px rgba(90,40,20,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 24, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  next: { backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 16, padding: 10, gap: 6 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#F1E4D8', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(120,85,60,0.15)', boxShadow: '0 4px 0 rgba(120,85,60,0.2)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, paddingHorizontal: 4 },
});
