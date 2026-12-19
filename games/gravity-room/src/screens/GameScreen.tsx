import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../components/Confetti';
import { Room, ROLL_MS_PER_CELL, TURN_MS } from '../components/Room';
import { TurnControls } from '../components/TurnControls';
import { Btn, IconBtn, Screen, T, Overlay, Sides, TurnBtn } from '../components/ui';
import { dailyInfo, extendedLimit, levelInfo, prepareLevel, solve, starsFor, turnRoom, type LevelInfo, type State, type Turn } from '../engine/room';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

export type Puzzle = { kind: 'level'; level: number } | { kind: 'daily' };
type Props = { puzzle: Puzzle; onBack: () => void; onNext: (level: number) => void };

/** Builds the level first (with a short message, so a slow phone never looks frozen), then plays it. */
export function GameScreen(props: Props) {
  const [info, setInfo] = useState<LevelInfo | null>(null);
  const { puzzle } = props;
  useEffect(() => {
    const id = setTimeout(() => setInfo(puzzle.kind === 'daily' ? dailyInfo(todayKey()) : levelInfo(puzzle.level)), 30);
    return () => clearTimeout(id);
  }, [puzzle]);
  if (!info)
    return (
      <Screen style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Text style={T.h2}>Building your room…</Text>
      </Screen>
    );
  return <Play {...props} info={info} />;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Play({ puzzle, onBack, onNext, info }: Props & { info: LevelInfo }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const [state, setState] = useState<State>(info.start);
  const [turns, setTurns] = useState(0); // total quarter turns, for a smooth spin
  const [history, setHistory] = useState<{ state: State; turns: number }[]>([]);
  const [moves, setMoves] = useState(0);
  const [usedHint, setUsedHint] = useState(false);
  const [hint, setHint] = useState<Turn | null>(null);
  const [roll, setRoll] = useState(0);
  const [outcome, setOutcome] = useState<'ok' | 'win' | 'dead'>('ok');
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState<number | null>(null);
  const [broken, setBroken] = useState(false);

  // Timer (same fair rules as every game): starts on the first turn, pauses in the background, +25% after each time-up
  const [timesUp, setTimesUp] = useState(0);
  const limit = info.limit === null ? null : extendedLimit(info.limit, timesUp);
  const [left, setLeft] = useState(limit ?? 0);
  const leftRef = useRef(limit ?? 0);
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState(true);
  const lost = limit !== null && left === 0 && won === null;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!limit || !running || won !== null || !active || broken) return;
    const id = setInterval(() => {
      leftRef.current = Math.max(0, leftRef.current - 1);
      setLeft(leftRef.current);
      if (leftRef.current === 0) {
        clearInterval(id);
        play('ouch');
        vibrate.win();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [limit, running, won, active, broken]);

  // Levels 1–2 teach the game: the right button glows (never costs a star)
  const tutorial = puzzle.kind === 'level' && puzzle.level <= 2;
  const guide = useMemo(() => (tutorial && won === null && !broken ? (solve(info.room, state)?.[0] ?? null) : null), [tutorial, won, broken, info.room, state]);
  const glow = hint ?? guide;

  const finish = (stars: number) => {
    if (puzzle.kind === 'daily') finishDaily();
    else finishLevel(puzzle.level, stars);
    play('win');
    vibrate.win();
    setWon(stars);
    if (puzzle.kind === 'level') setTimeout(() => prepareLevel(puzzle.level + 1), 400);
  };

  const doTurn = (t: Turn) => {
    if (busy || won !== null || lost || broken) return;
    if (limit && !running) setRunning(true);
    const step = turnRoom(info.room, state, t);
    const nextMoves = moves + 1;
    const cellsRolled = step.ballPath.length - 1;
    // The longest slide this turn (marble or crate), so every animation finishes together
    const size = info.room.size;
    const dist = (a: number, b: number) => Math.abs((a % size) - (b % size)) + Math.abs(Math.floor(a / size) - Math.floor(b / size));
    const travel = Math.max(cellsRolled, ...step.crateMoves.map(([a, b]) => dist(a, b)));
    setHistory((h) => [...h, { state, turns }]);
    setTurns((n) => n + t);
    setState(step.state);
    setRoll(travel);
    setOutcome(step.outcome);
    setMoves(nextMoves);
    setHint(null);
    setBusy(true);
    play('tap');
    vibrate.tap();
    const rollMs = Math.max(140, travel * ROLL_MS_PER_CELL);
    if (travel > 0) setTimeout(() => play('roll'), TURN_MS);
    setTimeout(() => {
      setBusy(false);
      if (step.outcome === 'win') finish(starsFor({ moves: nextMoves, par: info.par, usedHint }));
      else if (step.outcome === 'dead') {
        play('ouch');
        vibrate.win();
        setBroken(true);
      } else if (travel > 0) {
        play('thud');
        vibrate.roll();
      }
    }, TURN_MS + rollMs + 40);
  };

  const undo = () => {
    if (!history.length || busy || lost) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setState(prev.state);
    setTurns(prev.turns);
    setRoll(0);
    setOutcome('ok');
    setBroken(false);
    setMoves((m) => m + 1); // undo counts as a move, so par stays a real challenge
  };

  const restart = () => {
    if (busy) return;
    const nextTimesUp = lost ? timesUp + 1 : timesUp;
    const nextLimit = info.limit === null ? 0 : extendedLimit(info.limit, nextTimesUp);
    setTimesUp(nextTimesUp);
    setState(info.start);
    setTurns(0);
    setHistory([]);
    setMoves(0);
    setUsedHint(false);
    setHint(null);
    setRoll(0);
    setOutcome('ok');
    setBroken(false);
    leftRef.current = nextLimit;
    setLeft(nextLimit);
    setRunning(false);
  };
  const nextTryLimit = info.limit === null ? 0 : extendedLimit(info.limit, timesUp + 1);

  const showHint = () => {
    if (busy || lost || broken) return;
    const path = solve(info.room, state);
    if (!path?.length) return;
    setUsedHint(true);
    setHint(path[0]);
  };

  const title = puzzle.kind === 'daily' ? 'Daily room' : `Level ${puzzle.level}`;
  const wide = width > height;
  const roomWidth = wide ? Math.min(height - 70, width * 0.48, 440) : Math.min(width - 48, height * 0.46, 440);
  const nextLevel = puzzle.kind === 'level' ? puzzle.level + 1 : Math.max(1, save.unlocked);
  const lowTime = limit !== null && left <= 15;

  return (
    <Screen>
      <Sides
        before={
          <>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>{title}</Text>
          <Text style={T.body}>
            Turns {moves} · par {info.par}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TurnBtn />
          <IconBtn icon="⟳" label="Restart level" onPress={restart} />
        </View>
      </View>

      <View style={styles.badges}>
        {info.hard ? <Text style={[styles.badge, styles.hard]}>Hard level</Text> : null}
        {limit !== null ? (
          <Text style={[styles.badge, lowTime ? styles.low : styles.timer]} accessibilityLabel={`Time left ${left} seconds`}>
            ⏱ {clock(left)}
            {running ? '' : ' · starts on your first turn'}
          </Text>
        ) : null}
      </View>

          </>
        }
        board={
      <View style={styles.stage}>
        <Room room={info.room} turns={turns} ball={state.ball} crates={state.crates} rollCells={roll} outcome={outcome} width={roomWidth} bold={save.settings.bold} marble={puzzle.kind === 'level' ? puzzle.level : 0} />
      </View>

        }
        after={
          <>
      <Text style={[T.body, styles.notice]}>
        {hint !== null
          ? `Turn the room ${hint === 1 ? 'right' : 'left'}`
          : guide !== null
            ? save.settings.controls === 'buttons' ? `Tap the glowing button to turn the room ${guide === 1 ? 'right' : 'left'}` : `${save.settings.controls === 'tilt' ? 'Tilt' : 'Swipe'} ${guide === 1 ? 'right' : 'left'} to turn the room`
            : moves === 0
              ? `Roll the marble into the hole in ${info.par} turns for 3 stars`
              : ' '}
      </Text>

      <TurnControls
        mode={save.settings.controls}
        disabled={busy || lost || broken || won !== null}
        glow={glow}
        onTurn={doTurn}
        middle={
          <View style={{ gap: 12 }}>
              <IconBtn icon="↶" label="Undo last turn (counts as a move)" onPress={undo} disabled={!history.length || busy || lost} />
              <IconBtn icon="✦" label="Hint" onPress={showHint} disabled={busy || lost || broken} />
            </View>
        }
      />

          </>
        }
      />

      {won !== null ? (
        <Overlay>
          <Confetti />
          <Animated.View entering={ZoomIn.duration(320)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>{puzzle.kind === 'daily' ? 'Daily room cleared!' : `Level ${puzzle.level} cleared!`}</Text>
            <View style={styles.stars}>
              {[1, 2, 3].map((s) => (
                <Animated.Text key={s} entering={ZoomIn.delay(150 * s).springify()} style={[styles.star, { color: s <= won ? C.gold : '#DCE6F2' }]}>
                  ★
                </Animated.Text>
              ))}
            </View>
            <Text style={[T.body, { textAlign: 'center', marginBottom: 18 }]}>
              {moves} turns · par {info.par}
              {limit !== null ? ` · ${clock(left)} left` : ''}
              {won < 3 ? '\nReach the hole in par turns, without a hint, for 3 stars' : '\nPerfect!'}
            </Text>
            {puzzle.kind === 'level' ? <Btn title={`Next: level ${nextLevel}`} onPress={() => onNext(nextLevel)} /> : null}
            <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}

      {broken ? (
        <Overlay>
          <Animated.View entering={ZoomIn.duration(300)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Ouch! Spikes!</Text>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 14 }]}>The marble rolled onto spikes. Undo that turn and try the other way.</Text>
            <Btn title="Undo last turn" onPress={undo} />
            <Btn title="Restart level" kind="light" onPress={restart} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}

      {lost ? (
        <Overlay>
          <Animated.View entering={ZoomIn.duration(320)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Time’s up!</Text>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 14 }]}>
              So close. Study the room first: the clock only starts on your first turn.
              {nextTryLimit > (limit ?? 0) ? `\nNext try: ${clock(nextTryLimit)} (more time)` : ''}
            </Text>
            <Btn title="Try again" onPress={restart} />
            <Btn title="Menu" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}


const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badges: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 10, minHeight: 30 },
  badge: { fontFamily: FONT.semi, fontSize: 14, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, overflow: 'hidden' },
  hard: { backgroundColor: C.spike, color: '#FFFFFF' },
  timer: { backgroundColor: '#FFFFFF', color: C.ink },
  low: { backgroundColor: C.spike, color: '#FFFFFF' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notice: { textAlign: 'center', minHeight: 44, marginBottom: 6 },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 24, width: '100%', maxWidth: 380, alignItems: 'stretch' },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 14 },
  star: { fontSize: 54, fontFamily: FONT.bold },
});
