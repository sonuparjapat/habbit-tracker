import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { Chit } from '../components/Chit';
import { IconBtn, Screen, Split, TurnBtn } from '../components/ui';
import { Player } from '../components/Player';
import { FAMILY_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { todayKey, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

type Props = { onPlay: (level: number) => void; onLevels: () => void; onDaily: () => void; onFamily: () => void; onSettings: () => void; onCourt: () => void };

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

export function HomeScreen({ onPlay, onLevels, onDaily, onFamily, onSettings, onCourt }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const doneToday = save.daily.last === todayKey();
  const stars = totalStars(save);
  const next = UNLOCKS.find((x) => x.stars > stars);
  const prev = [...UNLOCKS].reverse().find((x) => x.stars <= stars)?.stars ?? 0;

  // The four chits take turns flipping face down and back, like hands shuffling them
  const [hidden, setHidden] = useState(-1);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    let k = 0;
    const id = setInterval(() => {
      k = (k + 1) % 8;
      setHidden(k % 2 ? (k - 1) / 2 : -1);
      if (k % 2) setBeat((b) => b + 1);
    }, 900);
    return () => clearInterval(id);
  }, []);

  const chitW = wide ? Math.min(64, (height - 200) / 1.6) : Math.min(78, (width - 60) / 4.4);
  const crew = wide ? Math.min(100, height - 290) : Math.min(116, width * 0.3, (height - 600) * 0.6); // size of the three players; none on very low screens
  const hero = (
    <View style={styles.hero}>
      <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: 'center' }}>
        <Text style={[styles.logo, wide && { fontSize: 32 }]}>
          Chor <Text style={{ color: C.accent }}>Sipahi</Text>
        </Text>
        <Text style={styles.tag}>Raja, Mantri, Sipahi… find the Chor!</Text>
      </Animated.View>
      {/* three players behind the chits; their faces change with every beat */}
      {crew > 50 ? (
        <View style={{ flexDirection: 'row', marginBottom: -14 - crew * 0.12 }} accessible accessibilityLabel="Three players with changing faces">
          {['🐻', '🦊', '🐯'].map((who, i) => (
            <View key={who} style={{ marginHorizontal: -crew * 0.05, marginTop: i === 1 ? 0 : crew * 0.12, zIndex: i === 1 ? 1 : 0 }}>
              <Player who={who} face={(beat + i * 2 + (i === 1 ? 1 : 0)) % 4} size={i === 1 ? crew * 1.12 : crew} />
            </View>
          ))}
        </View>
      ) : null}
      <View style={[styles.fan, { height: chitW * 1.6 }]}>
        {([0, 1, 2, 3] as const).map((r, i) => (
          <View key={r} style={{ marginHorizontal: -chitW * 0.04, transform: [{ rotate: `${(i - 1.5) * 9}deg` }, { translateY: Math.abs(i - 1.5) * 7 }] }}>
            <Chit role={r} faceUp={hidden !== i} width={chitW} />
          </View>
        ))}
      </View>
    </View>
  );

  const actions = (
    <Animated.View entering={FadeInRight.delay(100).duration(400)} style={{ gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play table ${save.unlocked}`}
        onPress={() => {
          play('tap');
          vibrate.tap();
          onPlay(save.unlocked);
        }}
        style={({ pressed }) => [styles.play, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <LinearGradient colors={['#E0583A', C.accent, '#8E2412']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>PLAY TABLE {save.unlocked}  ▶</Text>
        <Text style={styles.playSub}>You against 3 clever computer players</Text>
      </Pressable>
      {next ? (
        <View style={styles.next} accessible accessibilityLabel={`Next for your royal court: ${next.name} at ${next.stars} stars, you have ${stars}`}>
          <Text style={styles.nextText}>
            🎁 Next: <Text style={{ color: C.accent }}>{next.name}</Text> · ★ {stars}/{next.stars}
          </Text>
          <View style={styles.track}>
            <LinearGradient colors={['#FFC83D', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, ((stars - prev) / (next.stars - prev)) * 100)}%` }} />
          </View>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Family game: 4 real players, one phone"
        onPress={() => {
          play('tap');
          vibrate.tap();
          onFamily();
        }}
        style={({ pressed }) => [styles.family, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <View style={{ flexDirection: 'row' }}>
          {FAMILY_ART.map((art, i) => (
            <Image key={i} source={art} style={{ width: 44, height: 44, marginLeft: i ? -20 : -6 }} />
          ))}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.familyTitle}>Family game</Text>
          <Text style={styles.familySub}>4 real players, one phone, no screen peeking</Text>
        </View>
        <Text style={styles.familyGo}>›</Text>
      </Pressable>
      <View style={styles.tiles}>
        <Tile icon="📅" title="Daily table" sub={doneToday ? `Done · 🔥 ${save.daily.streak}` : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'New every day'} onPress={onDaily} hot={!doneToday} label={`Daily table${doneToday ? ', done today' : ''}`} />
        <Tile icon="🗺" title="Tables" sub={`${save.unlocked - 1} cleared`} onPress={onLevels} label="All tables" />
        <Tile icon="🏰" title="Royal court" sub="Chits & cloths" onPress={onCourt} label="Royal court: chit designs and table cloths" />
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(90,40,20,0.18)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  logo: { fontFamily: FONT.bold, fontSize: 42, color: C.ink, textShadowColor: 'rgba(255,255,255,0.9)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft, marginTop: -2 },
  fan: { flexDirection: 'row', alignItems: 'center' },
  play: { height: 76, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 0 #6A180B, 0 10px 18px rgba(90,30,10,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  playSub: { fontFamily: FONT.body, fontSize: 13, color: '#FFE6D6' },
  next: { backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 16, padding: 10, gap: 6 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#F1E4D8', overflow: 'hidden' },
  family: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: 'rgba(90,40,20,0.12)', boxShadow: '0 4px 0 rgba(90,40,20,0.18)' },
  familyTitle: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  familySub: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  familyGo: { fontFamily: FONT.bold, fontSize: 28, color: C.accent },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(90,40,20,0.12)', boxShadow: '0 4px 0 rgba(90,40,20,0.18)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, paddingHorizontal: 4 },
});
