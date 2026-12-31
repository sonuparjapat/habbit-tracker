import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { DemoFile } from '../components/DemoFile';
import { IconBtn, Screen, TurnBtn } from '../components/ui';
import { CASES, settingOf } from '../engine/alibi';
import { play, vibrate } from '../sound';
import { dailyDone, rankOf, solvedCount, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

type Props = { onPlay: (num: number) => void; onCases: () => void; onDaily: () => void; onSettings: () => void; onTraining: () => void; onOffice: () => void };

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

export function HomeScreen({ onPlay, onCases, onDaily, onSettings, onTraining, onOffice }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const { rank, next } = rankOf(stars);
  const done = dailyDone(save);
  const allDone = solvedCount(save) >= CASES;
  const nextCase = save.unlocked;
  const inProgress = save.progress.some((x) => x.id === String(nextCase));
  const place = settingOf(nextCase);
  const toNext = next ? Math.min(1, stars / next.stars) : 1;
  const gift = UNLOCKS.find((u) => u.stars > stars);
  const learn = !save.seenIntro;

  const big = learn
    ? { title: 'LEARN TO PLAY  ▶', sub: 'A coach shows you, step by step (1 minute)', go: onTraining }
    : allDone
      ? { title: 'ALL CASES SOLVED!', sub: 'Replay any case from the case files', go: onCases }
      : { title: `${inProgress ? 'CONTINUE' : 'CASE'} ${nextCase}  ▶`, sub: `${place.icon} ${place.title}`, go: () => onPlay(nextCase) };

  // the folder's grid: as big as fits (7.4 squares across and down)
  const demoSize = wide ? Math.min(26, Math.floor((height - 150) / 8.2)) : Math.min(30, Math.floor((width - 120) / 7.4), Math.floor(height / 34));

  const hero = (
    <View style={styles.hero}>
      <Animated.View entering={FadeInDown.duration(400)} style={styles.logoRow} accessibilityRole="header" accessibilityLabel="Alibi, case files">
        <Text style={[styles.logo, wide && { fontSize: 40 }]}>Alibi</Text>
        <View style={styles.logoStamp}>
          <Text style={styles.logoStampText}>CASE FILES</Text>
        </View>
      </Animated.View>
      <DemoFile size={demoSize} />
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
        <LinearGradient colors={['#D9585C', C.accent, C.accentDark]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>{big.title}</Text>
        <Text style={styles.playSub}>{big.sub}</Text>
      </Pressable>
      {learn ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Skip and open case ${nextCase}`} onPress={() => onPlay(nextCase)} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.smallText}>Skip and open case {nextCase} ›</Text>
        </Pressable>
      ) : null}
      <View style={styles.rank} accessible accessibilityLabel={`Rank ${rank.name}, ${stars} stars${next ? `, ${next.stars} for ${next.name}` : ''}`}>
        <View style={styles.rankTop}>
          <Text style={styles.rankName}>🎖️ {rank.name}</Text>
          <Text style={styles.rankSub}>{next ? `★ ${stars}/${next.stars} to ${next.name}` : `★ ${stars} · top rank!`}</Text>
        </View>
        <View style={styles.bar}>
          <LinearGradient colors={['#E59A3A', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 10, borderRadius: 5, width: `${Math.max(4, toNext * 100)}%` }} />
        </View>
        {gift ? (
          <Text style={styles.gift}>
            🎁 Next {gift.kind.toLowerCase()}: <Text style={{ color: C.accent }}>{gift.name}</Text> · ★ {stars}/{gift.stars}
          </Text>
        ) : null}
      </View>
      <View style={styles.tiles}>
        <MenuTile
          icon="📅"
          title="Daily case"
          sub={done ? `Solved · 🔥 ${save.daily.streak}` : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'A new mystery'}
          hot={!done}
          onPress={onDaily}
          label={done ? `Daily case solved today, streak ${save.daily.streak}` : 'Daily case'}
        />
        <MenuTile icon="🗂️" title="Cases" sub={`${solvedCount(save)}/${CASES}`} onPress={onCases} label={`Case files: ${solvedCount(save)} of ${CASES} solved`} />
        <MenuTile icon="🕵️" title="Office" sub="Desks & pens" onPress={onOffice} label="Office: desks and pens" />
      </View>
      {save.seenIntro ? (
        <Pressable accessibilityRole="button" accessibilityLabel="How to play: replay the training case" onPress={onTraining} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.smallText}>How to play ›</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );

  return (
    <Screen scene="home">
      <View style={styles.bar0}>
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
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {/* the empty band at the top is where the moon, the cloud and the birds are */}
          <View style={{ height: height > 740 ? height * 0.1 + 20 : 10 }} />
          {hero}
          {actions}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar0: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(60,50,40,0.15)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  hero: { alignItems: 'center', marginBottom: 18 },
  logoRow: { alignItems: 'center' },
  logo: { fontFamily: FONT.bold, fontSize: 50, color: C.ink, letterSpacing: 1, textShadowColor: 'rgba(60,50,40,0.18)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  logoStamp: { marginTop: -6, borderWidth: 2.5, borderColor: C.accent, borderRadius: 8, paddingHorizontal: 10, transform: [{ rotate: '-4deg' }] },
  logoStampText: { fontFamily: FONT.bold, fontSize: 14, color: C.accent, letterSpacing: 3 },
  play: { minHeight: 76, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, boxShadow: '0 6px 0 #5A161A, 0 10px 18px rgba(124,34,38,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  playSub: { fontFamily: FONT.body, fontSize: 14, color: '#F6D9DA' },
  small: { alignSelf: 'center', paddingVertical: 5, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)' },
  smallText: { fontFamily: FONT.semi, fontSize: 14, color: C.accent },
  rank: { backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 18, padding: 12, gap: 7 },
  rankTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rankName: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  rankSub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  bar: { height: 10, borderRadius: 5, backgroundColor: 'rgba(181,54,58,0.13)', overflow: 'hidden' },
  gift: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(60,50,40,0.1)', boxShadow: '0 4px 0 rgba(60,50,40,0.16)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, paddingHorizontal: 4 },
});
