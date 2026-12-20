import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming, ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../components/Confetti';
import { Tile } from '../components/Tile';
import { Btn, IconBtn, Overlay, Screen, T, TurnBtn, useWide } from '../components/ui';
import { play as playWord, swap, VALUE, type Run } from '../engine/lexicon';
import { AWKWARD, FRESH, TRAINING, TRAINING_GOAL, trainingRun } from '../engine/training';
import { play, vibrate } from '../sound';
import { markIntroSeen } from '../store';
import { C, FONT } from '../theme';

const clone = (r: Run) => JSON.parse(JSON.stringify(r)) as Run;

/** A soft pulsing ring around the thing the coach wants you to press. */
function Glow({ on, children }: { on: boolean; children: ReactNode }) {
  const s = useSharedValue(0);
  useEffect(() => {
    s.value = on ? withRepeat(withTiming(1, { duration: 700 }), -1, true) : 0;
  }, [on, s]);
  const ring = useAnimatedStyle(() => ({ opacity: on ? 0.35 + s.value * 0.65 : 0 }));
  return (
    <View>
      {children}
      <Animated.View pointerEvents="none" style={[styles.glow, ring]} />
    </View>
  );
}

/**
 * Training: one small floor with fixed letters. A coach explains one step at a time and the
 * player does each step (the tile or button to use glows). Nothing here touches the saved run.
 */
export function TrainingScreen({ onHome, onStart }: { onHome: () => void; onStart: () => void }) {
  const { width, height } = useWindowDimensions();
  const wide = useWide();
  const [run, setRun] = useState<Run>(() => trainingRun());
  const [stepNo, setStepNo] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [swapMode, setSwapMode] = useState(false);
  const [swapPick, setSwapPick] = useState<number[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (noteTimer.current) clearTimeout(noteTimer.current);
    },
    [],
  );

  const step = TRAINING[Math.min(stepNo, TRAINING.length - 1)];
  const next = () => setStepNo(stepNo + 1);
  const flash = (text: string) => {
    setNote(text);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 1800);
  };
  const nudge = () => {
    vibrate.bad();
    flash(step.do.kind === 'next' ? 'Read the coach, then press Next.' : 'Use the glowing tile or button.');
  };

  const tap = (id: number) => {
    if (step.do.kind !== 'tile' || step.do.id !== id) return nudge();
    if (swapMode) setSwapPick([...swapPick, id]);
    else setPicked([...picked, id]);
    next();
  };

  const pressPlay = () => {
    if (step.do.kind !== 'play') return nudge();
    const r = clone(run);
    const res = playWord(r, picked);
    if (!res.ok) return flash(res.why);
    // the first word brings three awkward letters, ready for the swap lesson
    if (r.played.length === 1) r.hand.push(...AWKWARD.map((t) => ({ ...t })));
    setRun(r);
    setPicked([]);
    play('word');
    vibrate.pour();
    if (r.played.length === 2) play('coin');
    next();
  };

  const pressSwap = () => {
    if (step.do.kind !== 'swapMode') return nudge();
    setSwapMode(true);
    next();
  };

  const pressSwapGo = () => {
    if (step.do.kind !== 'swapGo') return nudge();
    const r = clone(run);
    swap(r, swapPick);
    r.hand.push(...FRESH.map((t) => ({ ...t })));
    setRun(r);
    setSwapPick([]);
    setSwapMode(false);
    play('swap');
    next();
  };

  const finish = () => {
    markIntroSeen();
    play('win');
    vibrate.win();
    setDone(true);
  };

  const skip = () => {
    markIntroSeen();
    onHome();
  };

  const glowTile = (id: number) => step.do.kind === 'tile' && step.do.id === id;
  const tiles = picked.map((id) => run.hand.find((t) => t.id === id)).filter((t) => !!t);
  const progress = Math.min(1, run.score / TRAINING_GOAL);

  // sizes: the same feel as a real floor
  const n = run.hand.length;
  const boardW = wide ? Math.min(width * 0.5, 540) : Math.min(width - 32, 520);
  const perRow = wide ? Math.ceil(n / 2) : n <= 8 ? 4 : 6;
  const tileSize = Math.max(34, Math.min(wide ? Math.min(58, (height - 190) / 2 - 8) : 62, (boardW - (perRow - 1) * 8) / perRow));

  const header = (
    <View style={styles.top}>
      <IconBtn icon="‹" label="Leave the training" onPress={skip} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={T.h2} numberOfLines={1}>
          Training
        </Text>
        <Text style={T.body} numberOfLines={1}>
          Step {Math.min(stepNo + 1, TRAINING.length)} of {TRAINING.length} · learn by doing
        </Text>
      </View>
      <TurnBtn />
    </View>
  );

  const status = (
    <View style={styles.barRow} accessibilityLabel={`${run.score} of ${TRAINING_GOAL} points`}>
      <Text style={styles.score}>{run.score}</Text>
      <View style={styles.bar}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      <Text style={styles.goal}>{TRAINING_GOAL}</Text>
    </View>
  );

  const coach = (
    <Animated.View key={stepNo} entering={FadeInDown.duration(200)} style={styles.coach}>
      <Text style={styles.coachTitle}>📖 Coach</Text>
      <Text style={styles.coachText}>{step.text}</Text>
      <View style={styles.coachRow}>
        <Text style={styles.skip} onPress={skip} accessibilityRole="button" accessibilityLabel="Skip the training">
          Skip training
        </Text>
        {step.do.kind === 'next' ? <Btn title={stepNo === TRAINING.length - 1 ? 'Finish' : 'Next'} onPress={stepNo === TRAINING.length - 1 ? finish : next} style={{ paddingVertical: 8, minWidth: 110 }} /> : null}
      </View>
    </Animated.View>
  );

  const board = (
    <View style={{ alignItems: 'center', width: '100%' }}>
      <View style={styles.tray}>
        {tiles.length === 0 ? (
          <Text style={styles.trayHint}>{swapMode ? 'Tap tiles to swap them' : 'Tap tiles to spell a word'}</Text>
        ) : (
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {tiles.map((t) => (
              <Tile key={t.id} ch={t.ch} value={VALUE[t.ch]} size={40} />
            ))}
          </View>
        )}
      </View>
      <View style={[styles.hand, { width: Math.min(boardW, perRow * tileSize + (perRow - 1) * 8 + 2) }]}>
        {run.hand.map((t) => (
          <Glow key={t.id} on={glowTile(t.id)}>
            <Tile
              ch={t.ch}
              value={VALUE[t.ch]}
              size={tileSize}
              state={picked.includes(t.id) ? 'picked' : swapPick.includes(t.id) ? 'swap' : glowTile(t.id) ? 'hint' : 'normal'}
              onPress={() => (picked.includes(t.id) || swapPick.includes(t.id) ? undefined : tap(t.id))}
            />
          </Glow>
        ))}
      </View>
    </View>
  );

  const actions = swapMode ? (
    <View style={styles.actions}>
      <View style={{ flex: 1 }}>
        <Glow on={step.do.kind === 'swapGo'}>
          <Btn title={swapPick.length ? `Swap ${swapPick.length}` : 'Pick tiles'} onPress={pressSwapGo} />
        </Glow>
      </View>
    </View>
  ) : (
    <View style={styles.actions}>
      <View style={{ flex: 1 }}>
        <Glow on={step.do.kind === 'swapMode'}>
          <Btn title={`Swap (${run.swapsLeft})`} kind="light" onPress={pressSwap} />
        </Glow>
      </View>
      <View style={{ flex: 1.3 }}>
        <Glow on={step.do.kind === 'play'}>
          <Btn title="Play" onPress={pressPlay} />
        </Glow>
      </View>
    </View>
  );

  return (
    <Screen>
      {header}
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1.1, justifyContent: 'center' }}>{board}</View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 10, paddingBottom: 8 }}>
            {status}
            {coach}
            {actions}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1, gap: 10 }} showsVerticalScrollIndicator={false}>
          {status}
          {coach}
          <View style={{ flex: 1, justifyContent: 'center' }}>{board}</View>
          {actions}
        </ScrollView>
      )}

      {note ? (
        <View pointerEvents="none" style={styles.noteWrap}>
          <Animated.Text entering={FadeInDown.duration(160)} style={styles.note}>
            {note}
          </Animated.Text>
        </View>
      ) : null}

      {done ? (
        <Overlay back="rgba(30,20,60,0.5)">
          <Confetti />
          <Animated.View entering={ZoomIn.duration(280)} style={[styles.card, wide && { maxWidth: 620 }]}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Training complete!</Text>
            <Text style={[T.body, { textAlign: 'center', marginTop: 6 }]}>You know everything you need. Now climb the real library.</Text>
            <View style={wide ? styles.rowBtns : styles.colBtns}>
              <Btn title="Start a run" onPress={onStart} style={wide ? { flex: 1 } : undefined} />
              <Btn title="Menu" kind="light" onPress={onHome} style={wide ? { flex: 1 } : undefined} />
            </View>
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  score: { fontFamily: FONT.bold, fontSize: 22, color: C.accent, minWidth: 44, textAlign: 'right' },
  goal: { fontFamily: FONT.bold, fontSize: 18, color: C.ink, minWidth: 44 },
  bar: { flex: 1, height: 16, borderRadius: 8, backgroundColor: 'rgba(108,63,209,0.14)', overflow: 'hidden' },
  fill: { height: 16, borderRadius: 8, backgroundColor: C.accent },
  coach: { backgroundColor: '#FFF7E0', borderColor: C.gold, borderWidth: 2, borderRadius: 16, padding: 12, gap: 6 },
  coachTitle: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark },
  coachText: { fontFamily: FONT.semi, fontSize: 15, color: C.ink, lineHeight: 21 },
  coachRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 36 },
  skip: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textDecorationLine: 'underline', paddingVertical: 6 },
  tray: { width: '100%', minHeight: 62, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.65)', borderWidth: 1.5, borderColor: 'rgba(108,63,209,0.18)', alignItems: 'center', justifyContent: 'center', padding: 8 },
  trayHint: { fontFamily: FONT.semi, fontSize: 15, color: C.soft },
  hand: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  glow: { position: 'absolute', left: -5, right: -5, top: -5, bottom: -5, borderRadius: 20, borderWidth: 4, borderColor: C.gold },
  noteWrap: { position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' },
  note: { backgroundColor: 'rgba(42,34,56,0.92)', color: '#FFFFFF', fontFamily: FONT.semi, fontSize: 15, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 14, overflow: 'hidden', maxWidth: '86%', textAlign: 'center' },
  card: { backgroundColor: C.card, borderRadius: 26, padding: 20, width: '100%', maxWidth: 460, alignSelf: 'center' },
  colBtns: { gap: 10, marginTop: 14 },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
