import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { Board } from '../components/Board';
import { Confetti } from '../components/Confetti';
import { Btn, IconBtn, Screen, T } from '../components/ui';
import { PLATE, replay, solve, starsFor, stepFrom, occupancy, type Run } from '../engine/echo';
import { dailyLevel, isHard, LEVEL_COUNT, loadLevel } from '../engine/levels';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

export type Puzzle = { kind: 'level'; level: number } | { kind: 'daily' };

const same = (a: Run, b: Run) => a.length === b.length && a.every((v, i) => v === b[i]);

/** One room: walk, rewind to leave an echo that repeats your run, and use your echoes to reach the star. */
export function GameScreen({ puzzle, onBack, onNext }: { puzzle: Puzzle; onBack: () => void; onNext: (level: number) => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const { data, level } = useMemo(() => (puzzle.kind === 'daily' ? dailyLevel(todayKey()) : loadLevel(puzzle.level)), [puzzle]);
  const tutorial = puzzle.kind === 'level' && puzzle.level <= 2;

  const [ghosts, setGhosts] = useState<Run[]>([]);
  const [trail, setTrail] = useState<Run>([level.start]); // where you stood at ticks 0..t this loop
  const [won, setWon] = useState<number | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [hintRun, setHintRun] = useState<Run | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const shakeX = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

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
    },
    [won, t, trail, level, here],
  );

  const move = (dir: number) => {
    if (won !== null || busy || full) return;
    const occ = occupancy(level, ghosts);
    const to = stepFrom(level, occ, t, here, dir);
    if (to < 0) {
      play('bump');
      vibrate.tap();
      shakeX.set(withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 80 }), withTiming(0, { duration: 50 })));
      setNote(dir === 4 ? '' : 'Blocked! A closed door only opens while something stands on a plate of its colour.');
      return;
    }
    setNote('');
    setHintRun(null);
    const next = [...trail, to];
    setTrail(next);
    if (level.cells[to] === PLATE) play('plate');
    else play('step');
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

  // Share a result through the phone's own share sheet (no permissions, nothing sent by the app itself)
  const share = () => {
    const what = puzzle.kind === 'daily' ? `today's Echo Loop daily room (${todayKey()})` : `Echo Loop level ${puzzle.level}`;
    const stars = '★'.repeat(won ?? 0) + '☆'.repeat(3 - (won ?? 0));
    Share.share({ message: `I solved ${what} in ${loops} loop${loops > 1 ? 's' : ''} (par ${data.par}) ${stars}\nCan you beat it? Rewind time and team up with your past selves.` }).catch(() => {});
  };

  // What to say while learning
  const guide = (() => {
    if (!tutorial || won !== null || note) return '';
    if (ghosts.length === 0) return t === 0 ? 'Walk onto a glowing plate (use the arrows), then press Rewind' : 'Stand on the plate, then press Rewind to leave an echo there';
    return 'Your echo holds the plate, so its door is open. Walk to the star ★';
  })();

  const boardW = Math.min(width - 32, height * 0.46, 440);
  const title = puzzle.kind === 'daily' ? 'Daily room' : `Level ${puzzle.level}`;
  const last = puzzle.kind === 'level' && puzzle.level >= LEVEL_COUNT;

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>{title}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={T.body}>
              Loop {loops} · par {data.par}
            </Text>
            {puzzle.kind === 'level' && isHard(puzzle.level) ? <Text style={styles.hard}>Hard</Text> : null}
          </View>
        </View>
        <IconBtn icon="⟳" label="Restart level" onPress={restart} />
      </View>

      <View style={styles.ticks} accessible accessibilityLabel={`Tick ${t} of ${level.T}`}>
        {Array.from({ length: level.T }, (_, i) => (
          <View key={i} style={[styles.tick, { backgroundColor: i < t ? C.hero : 'rgba(255,255,255,0.18)' }]} />
        ))}
      </View>

      <Animated.View style={[styles.stage, shakeStyle]}>
        <Board level={level} ghosts={ghosts} t={t} runner={here} hintRun={hintRun} symbols={save.settings.symbols} width={boardW} />
      </Animated.View>

      <Text style={[T.body, styles.note, { color: guide ? C.gold : C.soft }]} accessibilityLiveRegion="polite">
        {guide || note || (ghosts.length ? `${ghosts.length} echo${ghosts.length > 1 ? 'es' : ''} repeating your runs` : 'Reach the star ★')}
      </Text>

      <View style={styles.controls}>
        <View style={styles.pad}>
          <View style={styles.gap} />
          <Arrow label="Move up" icon="▲" onPress={() => move(0)} disabled={busy || full} />
          <View style={styles.gap} />
          <Arrow label="Move left" icon="◀" onPress={() => move(3)} disabled={busy || full} />
          <Arrow label="Wait one tick" icon="wait" onPress={() => move(4)} disabled={busy || full} small />
          <Arrow label="Move right" icon="▶" onPress={() => move(1)} disabled={busy || full} />
          <View style={styles.gap} />
          <Arrow label="Move down" icon="▼" onPress={() => move(2)} disabled={busy || full} />
          <View style={styles.gap} />
        </View>
        <View style={styles.side}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Rewind: save this run as an echo"
            disabled={t === 0 || busy || won !== null}
            onPress={() => rewind()}
            style={({ pressed }) => [styles.rewind, { opacity: t === 0 || busy ? 0.45 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
            <Text style={styles.rewindIcon}>◀◀</Text>
            <Text style={styles.rewindText}>Rewind</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
            <IconBtn icon="↶" label="Undo one tick, or remove the last echo" onPress={undo} disabled={(t === 0 && ghosts.length === 0) || busy} />
            <IconBtn icon="✦" label="Hint" onPress={hint} disabled={busy || won !== null} />
          </View>
        </View>
      </View>

      {won !== null ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.overlay}>
          <Confetti />
          <Animated.View entering={ZoomIn.duration(320)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>{puzzle.kind === 'daily' ? 'Daily room cleared!' : `Level ${puzzle.level} cleared!`}</Text>
            <View style={styles.stars}>
              {[1, 2, 3].map((s) => (
                <Animated.Text key={s} entering={ZoomIn.delay(150 * s).springify()} style={[styles.star, { color: s <= won ? C.gold : '#4A4390' }]}>
                  ★
                </Animated.Text>
              ))}
            </View>
            <Text style={[T.body, { textAlign: 'center', marginBottom: 18 }]}>
              {loops} loop{loops > 1 ? 's' : ''} · par {data.par}
              {won < 3 ? `\nSolve it in ${data.par} loop${data.par > 1 ? 's' : ''}, without a hint, for 3 stars` : '\nPerfect!'}
            </Text>
            {puzzle.kind === 'level' && !last ? <Btn title={`Next: level ${puzzle.level + 1}`} onPress={() => onNext(puzzle.level + 1)} /> : null}
            {last ? <Text style={[T.body, { textAlign: 'center', marginBottom: 10 }]}>You finished every level! New rooms appear daily.</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Btn title="Share" kind="light" onPress={share} style={{ flex: 1 }} />
              <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={{ flex: 1 }} />
            </View>
          </Animated.View>
        </Animated.View>
      ) : null}
    </Screen>
  );
}

function Arrow({ icon, label, onPress, disabled, small }: { icon: string; label: string; onPress: () => void; disabled?: boolean; small?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, small ? { backgroundColor: C.card } : null, { opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] }]}>
      <Text style={[styles.arrowText, small ? { fontSize: 15, color: C.soft, fontFamily: FONT.semi } : null]}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ticks: { flexDirection: 'row', gap: 4, justifyContent: 'center', marginTop: 10, minHeight: 22, alignItems: 'center', paddingHorizontal: 8 },
  tick: { flex: 1, maxWidth: 28, height: 8, borderRadius: 4 },
  hard: { fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF', backgroundColor: C.bad, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  note: { textAlign: 'center', minHeight: 44, fontSize: 15 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 4 },
  pad: { width: 184, flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  gap: { width: 56, height: 56 },
  arrow: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 0 #4B34C9' },
  arrowText: { fontSize: 22, color: '#FFFFFF' },
  side: { flex: 1, gap: 12 },
  rewind: { backgroundColor: C.hero, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, boxShadow: '0 5px 0 #1C9DB8' },
  rewindIcon: { fontSize: 22, color: '#10264A', letterSpacing: -6, marginLeft: -6 },
  rewindText: { fontFamily: FONT.bold, fontSize: 18, color: '#10264A' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,30,0.65)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 22, width: '100%', maxWidth: 420, borderWidth: 1, borderColor: C.cardLight },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 8 },
  star: { fontSize: 46 },
});
