import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeroOrb } from '../components/HeroOrb';
import { IconBtn, Screen, Split, TurnBtn } from '../components/ui';
import { NIGHTS, WORLD_SIZE, isHard, worldOf } from '../engine/glow';
import { ISLAND_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { totalStars, todayKey, useSave } from '../store';
import { C, FONT, WORLDS, worldTheme } from '../theme';

type Props = { onPlay: (night: number) => void; onNights: () => void; onEndless: () => void; onDaily: () => void; onShop: () => void; onSettings: () => void; onLearn: () => void };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** A compact menu tile: icon, name and a line under it. */
function Tile({ icon, title, sub, onPress, hot, disabled, label }: { icon: string; title: string; sub: string; onPress: () => void; hot?: boolean; disabled?: boolean; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? `${title}: ${sub}`}
      disabled={disabled}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, hot && styles.tileHot, { opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <LinearGradient colors={['#2E2872', '#191540']} style={StyleSheet.absoluteFill} />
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

export function HomeScreen({ onPlay, onNights, onEndless, onDaily, onShop, onSettings, onLearn }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // the island takes the room that the title, the world pill and the buttons leave free
  const room = height - insets.top - insets.bottom - (width > height ? 222 : 462);
  const big = Math.max(0.5, Math.min(1.1, room / 190, (width - 32) / 330));
  const night = Math.min(NIGHTS, save.unlocked);
  const doneToday = save.daily.last === todayKey();
  const allCleared = save.unlocked > NIGHTS;
  const endlessOpen = save.unlocked > 3;
  const world = worldOf(night);
  const theme = worldTheme(world);
  const inWorld = (night - 1) % WORLD_SIZE; // nights already cleared in this world
  const glow = WORLDS[save.glow]?.glow ?? C.hero;

  const hero = (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      <Animated.View entering={FadeInDown.duration(450)} style={{ alignItems: 'center' }}>
        <Text style={[styles.logo, { textShadowColor: glow }]}>GLOW</Text>
        <Text style={styles.logo2}>SURVIVORS</Text>
      </Animated.View>
      <View style={{ width: 330 * big, height: 190 * big, alignItems: 'center' }}>
        {/* a floating island of the current world, with two of its monsters */}
        <Image source={ISLAND_ART[world % WORLDS.length]} style={{ position: 'absolute', left: 0, bottom: 0, width: 330 * big, height: 165 * big }} accessible={false} />
        <HeroOrb look={save.glow} size={132 * big} />
      </View>
      <View style={[styles.worldPill, { borderColor: theme.glow }]} accessible accessibilityLabel={`World ${world + 1}, ${theme.name}: ${inWorld} of ${WORLD_SIZE} nights cleared`}>
        <Text style={styles.worldText}>
          World {world + 1} · <Text style={{ color: theme.glow }}>{theme.name}</Text>
        </Text>
        <View style={styles.worldTrack}>
          {Array.from({ length: WORLD_SIZE }, (_, i) => (
            <View key={i} style={[styles.worldSeg, i < inWorld ? { backgroundColor: theme.glow } : i === inWorld ? { backgroundColor: `${theme.glow}66` } : null]} />
          ))}
        </View>
      </View>
    </View>
  );

  const actions = (
    <Animated.View entering={FadeInRight.delay(100).duration(400)} style={{ gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={allCleared ? `Replay night ${NIGHTS}` : `Play night ${night}`}
        onPress={() => {
          play('tap');
          vibrate.tap();
          onPlay(night);
        }}
        style={({ pressed }) => [styles.play, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <LinearGradient colors={['#5CFFE4', '#14D6B8', '#00A891']} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>{allCleared ? `REPLAY NIGHT ${NIGHTS}` : `PLAY NIGHT ${night}`}  ▶</Text>
        <Text style={styles.playSub}>
          {theme.name}
          {isHard(night) ? ' · HARD boss night' : ` · ${WORLD_SIZE - inWorld} nights to the world boss`}
        </Text>
      </Pressable>
      <View style={styles.tiles}>
        <Tile icon="📅" title="Daily run" sub={doneToday ? `Done · ${save.daily.score} defeated` : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'New every day'} onPress={onDaily} hot={!doneToday} />
        <Tile
          icon="♾"
          title="Endless"
          sub={endlessOpen ? (save.bestEndless ? `Best ${fmt(save.bestEndless)}` : 'How long can you last?') : 'Clear night 3'}
          onPress={onEndless}
          disabled={!endlessOpen}
          label={`Endless: ${endlessOpen ? 'how long can you last' : 'clear night 3 to open'}`}
        />
      </View>
      <View style={styles.tiles}>
        <Tile icon="🗺" title="Night map" sub={`${Math.min(NIGHTS, save.unlocked - 1)}/${NIGHTS} cleared`} onPress={onNights} label="All nights" />
        <Tile icon="✦" title="Upgrades" sub="Power and glows" onPress={onShop} />
        <Tile icon="🎓" title="How to play" sub="Coached night" onPress={onLearn} label="How to play: a coached night" />
      </View>
    </Animated.View>
  );

  return (
    <Screen scene="home">
      <View style={styles.bar}>
        <View style={styles.chips}>
          <View style={styles.chip} accessibilityLabel={`${save.coins} coins`}>
            <View style={styles.coin} />
            <Text style={styles.chipText}>{save.coins.toLocaleString()}</Text>
          </View>
          <View style={styles.chip} accessibilityLabel={`${totalStars(save)} stars`}>
            <Text style={[styles.chipIcon, { color: C.gold }]}>★</Text>
            <Text style={styles.chipText}>{totalStars(save)}</Text>
          </View>
          <View style={styles.chip} accessibilityLabel={`Daily streak ${save.daily.streak} days`}>
            <Text style={styles.chipIcon}>🔥</Text>
            <Text style={styles.chipText}>{save.daily.streak}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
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
  chips: { flexDirection: 'row', gap: 6, flexShrink: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(20,18,60,0.75)', borderRadius: 14, paddingHorizontal: 9, height: 34, borderWidth: 1, borderColor: 'rgba(124,108,255,0.3)' },
  chipText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
  chipIcon: { fontSize: 14 },
  coin: { width: 15, height: 15, borderRadius: 8, backgroundColor: C.gold, borderWidth: 2, borderColor: '#E59A00' },
  logo: { fontFamily: FONT.bold, fontSize: 46, color: '#FFFFFF', letterSpacing: 8, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 18, lineHeight: 50 },
  logo2: { fontFamily: FONT.bold, fontSize: 20, color: '#B9B4FF', letterSpacing: 7, marginTop: -2 },
  worldPill: { alignItems: 'center', gap: 6, backgroundColor: 'rgba(20,18,60,0.7)', borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 8 },
  worldText: { fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF' },
  worldTrack: { flexDirection: 'row', gap: 3 },
  worldSeg: { width: 14, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)' },
  play: { height: 74, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 0 #006355, 0 0 26px rgba(20,214,184,0.4)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#03231E', letterSpacing: 1.5 },
  playSub: { fontFamily: FONT.semi, fontSize: 13, color: '#064A40' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 76, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(124,108,255,0.35)', boxShadow: '0 4px 0 #0B0A1F' },
  tileHot: { borderColor: C.gold, borderWidth: 2 },
  tileIcon: { fontSize: 20, color: '#FFFFFF' },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF', marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 11, color: C.soft, paddingHorizontal: 4 },
});
