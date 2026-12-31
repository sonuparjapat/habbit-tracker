import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { Board } from '../components/Board';
import { Controls } from '../components/Controls';
import { Confetti } from '../components/Confetti';
import { Btn, IconBtn, Screen, T, Overlay, Sides, TurnBtn } from '../components/ui';
import { CRACK, crackTick, DIRS, DOOR, GATE, ONEWAY, PLATE, PORTAL, replay, solve, starsFor, stepFrom, occupancy, type Run } from '../engine/echo';
import { dailyLevel, firstLevelWith, isHard, LEVEL_COUNT, loadLevel } from '../engine/levels';
import { isBoss, type Twist } from '../engine/twists';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, getSave, todayKey, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

export type Puzzle = { kind: 'level'; level: number } | { kind: 'daily' };

/** The card shown the first time a twist appears. */
const NEWS: Record<Twist | 'boss', { title: string; text: string }> = {
  gate: { title: '🚦 Blinking gates', text: 'Gates flash red and green every tick. You can only step in while they are green, so time your moves (wait a tick if you must).' },
  arrow: { title: '▶ One-way arrows', text: 'Arrows only let you step on them the way they point. Your echoes follow the same rule, so plan your route.' },
  dark: { title: '🌑 Lights out', text: 'The room is dark! You only see the squares right around you and around your echoes. Every echo is a torch: use them to explore.' },
  portal: { title: '🌀 Warp portals', text: 'Step into a purple portal and you pop out of its twin in the same tick. A shortcut, or a trap?' },
  crack: { title: '💥 Cracked floor', text: 'The number is how many ticks it lasts. Halfway through the loop it caves in, and after that nobody can step on it. Be quick!' },
  rush: { title: '⚡ Short loop', text: 'Fewer ticks than usual in every loop. No time to wander: every step counts.' },
  boss: { title: '👑 Boss room', text: 'Every 10th room is a boss room: several twists at once, in one tricky puzzle. Take your time.' },
};

const same = (a: Run, b: Run) => a.length === b.length && a.every((v, i) => v === b[i]);

/** One room: walk, rewind to leave an echo that repeats your run, and use your echoes to reach the star. */
export function GameScreen({ puzzle, onBack, onNext }: { puzzle: Puzzle; onBack: () => void; onNext: (level: number) => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const { data, level } = useMemo(() => (puzzle.kind === 'daily' ? dailyLevel(todayKey()) : loadLevel(puzzle.level)), [puzzle]);
  const tutorial = puzzle.kind === 'level' && puzzle.level <= 2;
  const num = puzzle.kind === 'level' ? puzzle.level : 0;
  const tw = useMemo(() => (data.tw ?? []) as Twist[], [data]);
  const boss = num > 0 && isBoss(num);
  const dark = tw.includes('dark');
  // the first time a twist (or a boss room) appears, a card explains it (only until the level has stars)
  const [news, setNews] = useState<Twist | 'boss' | null>(() => {
    if (!num || getSave().stars[String(num)]) return null;
    if (boss && firstLevelWith('boss') === num) return 'boss';
    return tw.find((x) => firstLevelWith(x) === num) ?? null;
  });
  const [pop, setPop] = useState<{ key: number; text: string } | null>(null);
  const popKey = useRef(0);
  const cheer = (text: string) => {
    popKey.current += 1;
    setPop({ key: popKey.current, text });
  };

  const [ghosts, setGhosts] = useState<Run[]>([]);
  const [trail, setTrail] = useState<Run>([level.start]); // where you stood at ticks 0..t this loop
  const [won, setWon] = useState<number | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [hintRun, setHintRun] = useState<Run | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const shakeX = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.get() }] }));
  const flash = useSharedValue(0); // a purple flash over the room when time rewinds
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.get() }));
  const [starsBefore] = useState(() => totalStars(getSave())); // for the "new in your hero lab" line on the win card
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (!pop) return;
    const id = setTimeout(() => setPop(null), 1000);
    return () => clearTimeout(id);
  }, [pop]);

  const t = trail.length - 1;
  const here = trail[t];
  const loops = ghosts.length + 1;
  const full = t >= level.T;

  const rewind = useCallback(
    (auto = false) => {
      if (won !== null || t === 0) return;
      const run = trail.concat(new Array(level.T - t).fill(here)); // the echo waits where you stopped
      setGhosts((g) => [...g, run]);
      setTrail([level.start]);
      setHintRun(null);
      setBusy(false);
      setNote(auto ? 'Out of ticks: your run became an echo.' : 'Echo saved. It will repeat that run.');
      play('rewind');
      vibrate.step();
      flash.set(withSequence(withTiming(0.55, { duration: 90 }), withTiming(0, { duration: 420 })));
    },
    [won, t, trail, level, here, flash],
  );

  const move = (dir: number) => {
    if (won !== null || busy || full) return;
    const occ = occupancy(level, ghosts);
    const to = stepFrom(level, occ, t, here, dir);
    if (to < 0) {
      play('bump');
      vibrate.tap();
      shakeX.set(withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 80 }), withTiming(0, { duration: 50 })));
      // say WHY it is blocked, for the tile in the way
      const x = (here % level.w) + DIRS[dir][0];
      const y = Math.floor(here / level.w) + DIRS[dir][1];
      const ahead = dir === 4 ? here : x >= 0 && y >= 0 && x < level.w && y < level.h ? y * level.w + x : -1;
      const kind = ahead >= 0 ? level.cells[ahead] : -1;
      setNote(
        kind === GATE
          ? 'The gate is red right now. Wait a tick for green.'
          : kind === ONEWAY
            ? 'One-way! You can only step on the arrow the way it points.'
            : kind === CRACK
              ? 'Too late: the cracked floor has caved in.'
              : kind === DOOR
                ? 'Blocked! A closed door only opens while something stands on a plate of its colour.'
                : dir === 4
                  ? ''
                  : 'Blocked!',
      );
      return;
    }
    setNote('');
    setHintRun(null);
    const next = [...trail, to];
    setTrail(next);
    if (level.cells[to] === PLATE) play('plate');
    else play('step');
    if (level.cells[to] === PORTAL && dir !== 4) cheer('Warp! 🌀');
    else if (level.cells[to] === CRACK && crackTick(level) - 1 - t <= 1) cheer('Just in time! 💥');
    if (to === level.exit) {
      const stars = Math.min(starsFor(loops, data.par), usedHint ? 2 : 3);
      setWon(stars);
      if (puzzle.kind === 'daily') finishDaily();
      else finishLevel(puzzle.level, stars);
      timers.current.push(
        setTimeout(() => {
          play('win');
          vibrate.win();
        }, 250),
      );
    } else if (next.length - 1 >= level.T) {
      setBusy(true);
      timers.current.push(
        setTimeout(() => {
          setGhosts((g) => [...g, next]);
          setTrail([level.start]);
          setBusy(false);
          setNote('Out of ticks: your run became an echo.');
          play('rewind');
          flash.set(withSequence(withTiming(0.55, { duration: 90 }), withTiming(0, { duration: 420 })));
        }, 650),
      );
    }
  };

  const undo = () => {
    if (won !== null || busy) return;
    setHintRun(null);
    if (t > 0) setTrail(trail.slice(0, -1));
    else if (ghosts.length) {
      setGhosts(ghosts.slice(0, -1));
      setNote('Last echo removed.');
    }
  };

  const restart = () => {
    timers.current.forEach(clearTimeout);
    setGhosts([]);
    setTrail([level.start]);
    setWon(null);
    setUsedHint(false);
    setHintRun(null);
    setNote('');
    setBusy(false);
  };

  const hint = () => {
    if (won !== null || busy) return;
    setUsedHint(true);
    setNote('Thinking…');
    timers.current.push(
      setTimeout(() => {
        // 1) the stored best plan, if your echoes match its start; 2) otherwise ask the solver from where you are
        let moves: string | null = null;
        const prefix: Run[] = [];
        let match = true;
        for (let i = 0; i < ghosts.length && match; i++) {
          const r = replay(level, prefix, data.sol[i] ?? '');
          if (r && same(r, ghosts[i])) prefix.push(r);
          else match = false;
        }
        if (match && ghosts.length < data.sol.length) moves = data.sol[ghosts.length];
        else {
          const s = solve(level, { ghosts }, 4, 30, 50000);
          if (s) moves = s.plan[0];
        }
        const run = moves === null ? null : replay(level, ghosts, moves);
        if (!run) {
          setNote('Your echoes cannot solve this room. Undo the last echo, or restart.');
          return;
        }
        setTrail([level.start]);
        setHintRun(run);
        setNote(ghosts.length + 1 === data.par && moves === data.sol[data.sol.length - 1] ? 'Follow the gold dots to the star.' : 'Follow the gold dots, then tap Rewind to leave an echo.');
      }, 30),
    );
  };

  // Dev builds on the web only: lets the browser play-test press the real controls.
  const live = useRef({ move, rewind });
  useEffect(() => {
    live.current = { move, rewind };
  });
  useEffect(() => {
    if (!__DEV__ || Platform.OS !== 'web') return;
    const g = globalThis as unknown as { __echo?: object };
    g.__echo = { data, move: (d: number) => live.current.move(d), rewind: () => live.current.rewind() };
    return () => {
      delete g.__echo;
    };
  }, [data]);

  // Share a result through the phone's own share sheet (no permissions, nothing sent by the app itself)
  const share = () => {
    const what = puzzle.kind === 'daily' ? `today's Echo Loop daily room (${todayKey()})` : `Echo Loop level ${puzzle.level}`;
    const stars = '★'.repeat(won ?? 0) + '☆'.repeat(3 - (won ?? 0));
    Share.share({ message: `I solved ${what} in ${loops} loop${loops > 1 ? 's' : ''} (par ${data.par}) ${stars}\nCan you beat it? Rewind time and team up with your past selves.` }).catch(() => {});
  };

  // What to say while learning
  const guide = (() => {
    if (!tutorial || won !== null || note) return '';
    if (ghosts.length === 0) return t === 0 ? 'Walk onto a glowing plate, then press Rewind. (Joystick, swipe or tilt controls: Settings ⚙ on the home screen)' : 'Stand on the plate, then press Rewind to leave an echo there';
    return 'Your echo holds the plate, so its door is open. Walk to the star ★';
  })();

  const wide = width > height;
  const liveStars = Math.min(starsFor(loops, data.par), usedHint ? 2 : 3); // what the player would get right now
  const short = height < 520; // phone held sideways: a more compact win card
  const boardW = wide ? Math.min(height - 80, width * 0.46, 440) : Math.min(width - 32, height * 0.46, 440);
  const title = puzzle.kind === 'daily' ? 'Daily room' : `Level ${puzzle.level}`;
  const last = puzzle.kind === 'level' && puzzle.level >= LEVEL_COUNT;

  return (
    <Screen>
      <Sides
        before={
          <>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Text style={T.h2}>{title}</Text>
            {/* what is special here; the crown says it is a boss room */}
            {boss ? <Text style={styles.twist} accessibilityLabel="Boss room">👑</Text> : puzzle.kind === 'level' && isHard(puzzle.level) ? <Text style={styles.hard}>HARD</Text> : null}
            {dark ? <Text style={styles.twist}>🌑</Text> : null}
            {tw.includes('rush') ? <Text style={styles.twist}>⚡</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={styles.pill} accessibilityLabel={`Loop ${loops}, par ${data.par}`}>
              <Text style={styles.pillText}>
                Loop {loops} <Text style={styles.pillPar}>/ par {data.par}</Text>
              </Text>
              <Text style={styles.liveStars}>
                {'★'.repeat(liveStars)}
                <Text style={{ color: 'rgba(255,255,255,0.2)' }}>{'★'.repeat(3 - liveStars)}</Text>
              </Text>
            </View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TurnBtn />
          <IconBtn icon="⟳" label="Restart level" onPress={restart} />
        </View>
      </View>

      <View style={styles.ticks} accessible accessibilityLabel={`Tick ${t} of ${level.T}`}>
        {Array.from({ length: level.T }, (_, i) => (
          <View key={i} style={[styles.tick, { backgroundColor: i < t ? C.hero : 'rgba(255,255,255,0.18)' }]} />
        ))}
      </View>

          </>
        }
        board={
      <Animated.View style={[styles.stage, shakeStyle]}>
        <View>
          <Board level={level} ghosts={ghosts} t={t} runner={here} hintRun={hintRun} symbols={save.settings.symbols} width={boardW} dark={dark} />
          {pop ? (
            <Animated.Text key={pop.key} entering={ZoomIn.springify()} style={styles.pop} pointerEvents="none">
              {pop.text}
            </Animated.Text>
          ) : null}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 20, backgroundColor: '#B28CFF' }, flashStyle]} />
        </View>
      </Animated.View>

        }
        after={
          <>
      <Text style={[T.body, styles.note, { color: guide ? C.gold : C.soft }]} accessibilityLiveRegion="polite">
        {guide || note || (ghosts.length ? `${ghosts.length} echo${ghosts.length > 1 ? 'es' : ''} repeating your runs` : 'Reach the star ★')}
      </Text>

      <View style={styles.controls}>
        <Controls mode={save.settings.controls} disabled={busy || full || won !== null} onMove={move} />
        <View style={styles.side}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Rewind: save this run as an echo"
            disabled={t === 0 || busy || won !== null}
            onPress={() => rewind()}
            style={({ pressed }) => [styles.rewind, { opacity: t === 0 || busy ? 0.45 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
            <LinearGradient colors={['#B8F6FF', C.hero, '#1FA8C8']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
            <Text style={styles.rewindIcon}>◀◀</Text>
            <Text style={styles.rewindText}>Rewind</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
            <IconBtn icon="↶" label="Undo one tick, or remove the last echo" onPress={undo} disabled={(t === 0 && ghosts.length === 0) || busy} />
            <IconBtn icon="✦" label="Hint" onPress={hint} disabled={busy || won !== null} />
          </View>
        </View>
      </View>

          </>
        }
      />

      {news && won === null ? (
        <Overlay back="rgba(8,6,30,0.65)">
          <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { gap: 10, alignItems: 'center' }]}>
            <Text style={styles.newsTag}>NEW</Text>
            <Text style={[T.h2, { textAlign: 'center' }]}>{NEWS[news].title}</Text>
            <Text style={[T.body, { textAlign: 'center', lineHeight: 22 }]}>{NEWS[news].text}</Text>
            <Btn title="Got it" onPress={() => setNews(null)} style={{ alignSelf: 'stretch', marginTop: 6 }} />
          </Animated.View>
        </Overlay>
      ) : null}

      {won !== null ? (
        <Overlay back="rgba(8,6,30,0.65)">
          <Confetti />
          <Animated.View entering={ZoomIn.duration(320)} style={[styles.card, styles.winCard, short && styles.cardShort]}>
            <View style={[styles.ribbon, short && { paddingVertical: 8 }]}>
              <LinearGradient colors={['#A58BFF', C.accent, '#4B34C9']} style={StyleSheet.absoluteFill} />
              <Text style={styles.ribbonText}>{puzzle.kind === 'daily' ? 'Daily room cleared!' : `Level ${puzzle.level} cleared!`}</Text>
            </View>
            <View style={[styles.stars, short && { marginVertical: 2 }]}>
              {[1, 2, 3].map((s) => (
                <Animated.Text key={s} entering={ZoomIn.delay(150 * s).springify()} style={[styles.star, short && { fontSize: 34 }, s <= won ? { color: C.gold, textShadowColor: 'rgba(255,200,61,0.8)', textShadowRadius: 14 } : { color: '#4A4390' }]}>
                  ★
                </Animated.Text>
              ))}
            </View>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{loops}</Text>
                <Text style={styles.statLabel}>loop{loops > 1 ? 's' : ''}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{data.par}</Text>
                <Text style={styles.statLabel}>par</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{ghosts.length}</Text>
                <Text style={styles.statLabel}>echo{ghosts.length === 1 ? '' : 'es'}</Text>
              </View>
            </View>
            <Text style={[T.body, { textAlign: 'center', marginBottom: short ? 4 : 8 }]}>
              {won < 3 ? `Solve it in ${data.par} loop${data.par > 1 ? 's' : ''}, without a hint, for 3 stars` : 'Perfect timing!'}
            </Text>
            {last ? <Text style={[T.body, { textAlign: 'center', marginBottom: 8 }]}>You finished every level! New rooms appear daily.</Text> : null}
            <Unlocks before={starsBefore} after={totalStars(save)} />
            <View style={[{ gap: 10, marginTop: 10 }, short && { flexDirection: 'row-reverse' }]}>
              {puzzle.kind === 'level' && !last ? <Btn title={`Next: level ${puzzle.level + 1}`} onPress={() => onNext(puzzle.level + 1)} style={short ? { flex: 1.3, paddingHorizontal: 8 } : undefined} /> : null}
              <View style={{ flexDirection: 'row', gap: 10, flex: short ? 2 : undefined }}>
                <Btn title="Share" kind="light" onPress={share} style={{ flex: 1, paddingHorizontal: 8 }} />
                <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={{ flex: 1, paddingHorizontal: 8 }} />
              </View>
            </View>
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}

/** On the win card: a new hero or room just opened, or how close the next one is. */
function Unlocks({ before, after }: { before: number; after: number }) {
  const opened = UNLOCKS.filter((x) => x.stars > before && x.stars <= after);
  const next = UNLOCKS.find((x) => x.stars > after);
  if (opened.length)
    return (
      <Animated.View entering={ZoomIn.delay(900).springify()} style={styles.newItem}>
        <Text style={styles.newItemText}>🎁 New in your hero lab: {opened.map((o) => o.name).join(', ')}!</Text>
        <Text style={styles.newItemSub}>Choose it on the home screen → Hero lab</Text>
      </Animated.View>
    );
  if (!next) return null;
  const prev = [...UNLOCKS].reverse().find((x) => x.stars <= after)?.stars ?? 0;
  const k = Math.max(0.04, (after - prev) / (next.stars - prev));
  return (
    <Animated.View entering={FadeInDown.delay(600)} style={{ gap: 6 }} accessible accessibilityLabel={`Next: ${next.name} at ${next.stars} stars, you have ${after}`}>
      <Text style={styles.nextText}>
        Next: <Text style={{ color: C.hero }}>{next.name}</Text> · ★ {after}/{next.stars}
      </Text>
      <View style={styles.track}>
        <LinearGradient colors={[C.gold, C.hero]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${k * 100}%` }} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ticks: { flexDirection: 'row', gap: 4, justifyContent: 'center', marginTop: 10, minHeight: 22, alignItems: 'center', paddingHorizontal: 8 },
  tick: { flex: 1, maxWidth: 28, height: 8, borderRadius: 4 },
  hard: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', backgroundColor: '#D8325C', borderRadius: 7, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2 },
  twist: { fontSize: 15 },
  pop: { position: 'absolute', alignSelf: 'center', top: -34, fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', backgroundColor: 'rgba(20,14,60,0.85)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, overflow: 'hidden' },
  newsTag: { fontFamily: FONT.bold, fontSize: 12, letterSpacing: 2, color: '#10264A', backgroundColor: C.hero, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  note: { textAlign: 'center', minHeight: 44, fontSize: 15 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 4 },
  side: { flex: 1, gap: 12 },
  rewind: { backgroundColor: C.hero, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, boxShadow: '0 5px 0 #157A93, 0 0 18px rgba(79,227,255,0.45)' },
  rewindIcon: { fontSize: 22, color: '#10264A', letterSpacing: -6, marginLeft: -6 },
  rewindText: { fontFamily: FONT.bold, fontSize: 18, color: '#10264A' },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 22, width: '100%', maxWidth: 420, borderWidth: 1, borderColor: C.cardLight },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 8 },
  star: { fontSize: 46 },
  winCard: { paddingTop: 0, overflow: 'hidden' },
  cardShort: { maxWidth: 520, padding: 14, paddingTop: 0 },
  ribbon: { marginHorizontal: -22, paddingVertical: 14, alignItems: 'center', overflow: 'hidden' },
  ribbonText: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.22)', borderRadius: 14, paddingVertical: 6 },
  statNum: { fontFamily: FONT.bold, fontSize: 22, color: C.ink },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  newItem: { backgroundColor: 'rgba(255,200,61,0.14)', borderRadius: 14, padding: 10, borderWidth: 2, borderColor: C.gold },
  newItemText: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, textAlign: 'center' },
  newItemSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3, marginTop: 2, borderWidth: 1, borderColor: C.cardLight },
  pillText: { fontFamily: FONT.bold, fontSize: 15, color: C.ink },
  pillPar: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  liveStars: { fontSize: 13, color: C.gold, letterSpacing: 1 },
});
