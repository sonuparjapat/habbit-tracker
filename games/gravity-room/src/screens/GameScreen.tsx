import { useEffect, useMemo, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { AppState, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../components/Confetti';
import { Room, ROLL_MS_PER_CELL, TURN_MS } from '../components/Room';
import { TurnControls } from '../components/TurnControls';
import { Btn, IconBtn, Screen, T, Overlay, Sides, TurnBtn } from '../components/ui';
import { dailyInfo, extendedLimit, levelInfo, prepareLevel, solve, starsFor, turnRoom, type LevelInfo, type News, type State, type Turn } from '../engine/room';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, getSave, markSeen, todayKey, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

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

/** The card that introduces a new idea, shown once before the level that brings it. */
const NEWS: Record<News, { icon: string; title: string; text: string; colors: [string, string] }> = {
  gems: { icon: '💎', title: 'Gems', text: 'The hole stays shut until the marble has rolled over every gem. Grab them, then go for the hole!', colors: ['#2FC6E8', '#0F86B0'] },
  spikes: { icon: '💥', title: 'Spikes', text: 'Red spiky mines break the marble. Picture where it will roll before every turn!', colors: ['#FF5A76', '#C8203F'] },
  portals: { icon: '🌀', title: 'Portals', text: 'Roll into one portal and come out of the other, still rolling the same way.', colors: ['#B06BFF', '#6A2BD6'] },
  timed: { icon: '⏱', title: 'Beat the clock', text: 'Reach the hole before time runs out. The clock waits for your first turn, so look first!', colors: ['#FF9A3D', '#E0612B'] },
  crumble: { icon: '🧱', title: 'Crumbling tiles', text: 'Sandy tiles hold the marble once. After it rolls off, they turn to stone and block the way!', colors: ['#D9A45A', '#9C6E35'] },
  crates: { icon: '📦', title: 'Crates', text: 'Crates fall too. Use them as walls, but don’t get boxed in!', colors: ['#C98A4E', '#8A5426'] },
  limit: { icon: '🎯', title: 'Turn limit', text: 'Only so many turns allowed. Plan the whole route before you start!', colors: ['#4C8DFF', '#1D57C0'] },
  boss: { icon: '👑', title: 'BIG ROOM!', text: 'Every 10th level: a bigger room with gems, portals and crumbling tiles, all at once.', colors: ['#F2B01E', '#C97A0B'] },
  mirror: { icon: '🔀', title: 'Mirror room', text: 'The buttons are swapped! Left turns right and right turns left. Watch out!', colors: ['#7AD3C0', '#2E9A86'] },
  dark: { icon: '🔦', title: 'Lights out', text: 'You can only see close to the marble. The hole still glows: find your way to it!', colors: ['#3A4470', '#161B36'] },
};

/** Turns allowed on this try: each try that ran out gives 2 more, so a level never becomes impossible. */
const turnsAllowed = (cap: number | null, tries: number) => (cap === null ? null : cap + 2 * tries);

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
  const [bump, setBump] = useState(0); // the room squashes a little when the marble lands
  const [starsBefore] = useState(() => totalStars(getSave())); // for the "new in your jar" line on the win card
  const spec = info.spec;
  const mirror = !!spec?.mirror;
  const [warp, setWarp] = useState<[number, number] | null>(null);
  const [lightAt, setLightAt] = useState<number | null>(spec?.dark ? info.start.ball : null); // lights out: what the marble lights up
  const [intro, setIntro] = useState<News | null>(() => (puzzle.kind === 'level' && spec?.news && !getSave().seen.includes(spec.news) ? spec.news : null));
  const [pop, setPop] = useState<{ text: string; color: string; k: number } | null>(null);
  const cheers = useRef(0);
  const cheer = (text: string, color: string) => {
    cheers.current += 1;
    setPop({ text, color, k: cheers.current });
    setTimeout(() => setPop((p) => (p && p.text === text ? null : p)), 1300);
  };
  const [outOfTurns, setOutOfTurns] = useState(0);
  const cap = turnsAllowed(info.turnLimit, outOfTurns);

  // Timer (same fair rules as every game): starts on the first turn, pauses in the background, +25% after each time-up
  const [timesUp, setTimesUp] = useState(0);
  const limit = info.limit === null ? null : extendedLimit(info.limit, timesUp);
  const [left, setLeft] = useState(limit ?? 0);
  const leftRef = useRef(limit ?? 0);
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState(true);
  const timeUp = limit !== null && left === 0 && won === null;
  const turnsUp = cap !== null && moves >= cap && won === null && !busy && outcome !== 'win';
  const lost = timeUp || turnsUp;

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
  // on a mirror level the buttons are swapped, so the glowing button is the other one
  const glowTurn = hint ?? guide;
  const glow = glowTurn === null ? null : mirror ? (-glowTurn as Turn) : glowTurn;

  // dev web builds only: lets the browser play-test robot read the room (never in a phone build)
  useEffect(() => {
    if (__DEV__ && Platform.OS === 'web') (globalThis as Record<string, unknown>).__room = { info, state, moves, busy, won, lost, broken, intro, mirror, solve };
  });

  const finish = (stars: number) => {
    if (puzzle.kind === 'daily') finishDaily();
    else finishLevel(puzzle.level, stars);
    play('win');
    vibrate.win();
    setWon(stars);
    if (puzzle.kind === 'level') setTimeout(() => prepareLevel(puzzle.level + 1), 400);
  };

  const doTurn = (pressed: Turn) => {
    if (busy || won !== null || lost || broken || intro) return;
    const t = mirror ? (-pressed as Turn) : pressed; // a mirror room swaps the buttons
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
    setWarp(step.warp);
    setMoves(nextMoves);
    setHint(null);
    setBusy(true);
    play('tap');
    vibrate.tap();
    const rollMs = Math.max(140, travel * ROLL_MS_PER_CELL);
    if (travel > 0) setTimeout(() => play('roll'), TURN_MS);
    setTimeout(() => {
      setBusy(false);
      if (spec?.dark) setLightAt(step.state.ball);
      // cheers for the new tiles
      if (step.state.gems.length < state.gems.length) {
        play('thud');
        cheer(step.state.gems.length ? `💎 Gem! ${state.gems.length - step.state.gems.length > 1 ? 'x2 ' : ''}${step.state.gems.length} to go` : '💎 All gems! The hole is open', '#0FA3C4');
      } else if (step.warp) cheer('🌀 Whoosh!', '#8A3FE0');
      else if (step.state.crumbled.length > state.crumbled.length) cheer('🧱 Crumble!', '#B88A4A');
      if (step.outcome === 'win') finish(starsFor({ moves: nextMoves, par: info.par, usedHint }));
      else if (step.outcome === 'dead') {
        play('ouch');
        vibrate.win();
        setBroken(true);
      } else if (travel > 0) {
        play('thud');
        vibrate.roll();
        setBump((b) => b + 1);
      }
    }, TURN_MS + rollMs + 40);
  };

  const undo = () => {
    if (!history.length || busy || lost) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setState(prev.state);
    setTurns(prev.turns);
    setWarp(null);
    if (spec?.dark) setLightAt(prev.state.ball);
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
    if (turnsUp) setOutOfTurns(outOfTurns + 1);
    setState(info.start);
    setWarp(null);
    setPop(null);
    if (spec?.dark) setLightAt(info.start.ball);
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
  const nextTryTurns = turnsAllowed(info.turnLimit, outOfTurns + 1);

  const showHint = () => {
    if (busy || lost || broken) return;
    const path = solve(info.room, state);
    if (!path?.length) return;
    setUsedHint(true);
    setHint(path[0]);
  };

  const title = puzzle.kind === 'daily' ? 'Daily room' : spec?.boss ? `👑 Level ${puzzle.level}` : `Level ${puzzle.level}`;
  const wide = width > height;
  const roomWidth = wide ? Math.min(height - 70, width * 0.48, 440) : Math.min(width - 48, height * 0.46, 440);
  const nextLevel = puzzle.kind === 'level' ? puzzle.level + 1 : Math.max(1, save.unlocked);
  const lowTime = limit !== null && left <= 15;
  const liveStars = starsFor({ moves, par: info.par, usedHint }); // what the player would get right now
  const short = height < 520; // phone held sideways: a more compact win card

  return (
    <Screen>
      <Sides
        before={
          <>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>{title}</Text>
          <View style={styles.movesPill} accessibilityLabel={`${moves} turns, par ${info.par}`}>
            <Text style={styles.movesText}>
              {moves} <Text style={styles.movesPar}>/ par {info.par}</Text>
            </Text>
            <Text style={styles.liveStars}>{'★'.repeat(liveStars)}<Text style={{ color: '#D5DEEA' }}>{'★'.repeat(3 - liveStars)}</Text></Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TurnBtn />
          <IconBtn icon="⟳" label="Restart level" onPress={restart} />
        </View>
      </View>

      <View style={styles.badges}>
        {spec?.boss ? <Text style={[styles.badge, styles.boss]}>👑 Big room</Text> : info.hard ? <Text style={[styles.badge, styles.hard]}>Hard level</Text> : null}
        {mirror ? <Text style={[styles.badge, styles.mirror]}>🔀 Mirror</Text> : null}
        {spec?.dark ? <Text style={[styles.badge, styles.dark]}>🔦 Lights out</Text> : null}
        {state.gems.length || info.start.gems.length ? (
          <Text style={[styles.badge, styles.gemBadge]} accessibilityLabel={`${info.start.gems.length - state.gems.length} of ${info.start.gems.length} gems`}>
            💎 {info.start.gems.length - state.gems.length}/{info.start.gems.length}
          </Text>
        ) : null}
        {cap !== null ? (
          <Text style={[styles.badge, cap - moves <= 2 ? styles.low : styles.timer]} accessibilityLabel={`${cap - moves} turns left`}>
            🎯 {Math.max(0, cap - moves)} left
          </Text>
        ) : null}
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
        <Room room={info.room} turns={turns} ball={state.ball} crates={state.crates} rollCells={roll} outcome={outcome} width={roomWidth} bold={save.settings.bold} marble={save.marble} look={save.room} bump={bump} gems={state.gems} crumbled={state.crumbled} warp={warp} lightAt={lightAt} />
        {pop ? (
          <Animated.Text key={pop.k} entering={ZoomIn.springify()} exiting={FadeOut.duration(250)} pointerEvents="none" style={[styles.pop, { backgroundColor: pop.color }]}>
            {pop.text}
          </Animated.Text>
        ) : null}
      </View>

        }
        after={
          <>
      <Text style={[T.body, styles.notice]}>
        {hint !== null
          ? mirror
            ? 'Press the glowing button (the buttons are swapped!)'
            : `Turn the room ${hint === 1 ? 'right' : 'left'}`
          : guide !== null
            ? save.settings.controls === 'buttons' ? `Tap the glowing button to turn the room ${guide === 1 ? 'right' : 'left'}` : `${save.settings.controls === 'tilt' ? 'Tilt' : 'Swipe'} ${guide === 1 ? 'right' : 'left'} to turn the room`
            : moves === 0
              ? cap !== null
                ? `Only ${cap} turns allowed! Par is ${info.par} for 3 stars`
                : info.start.gems.length
                  ? `Collect every 💎, then roll into the hole (par ${info.par})`
                  : `Roll the marble into the hole in ${info.par} turns for 3 stars`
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
          <Animated.View entering={ZoomIn.duration(320)} style={[styles.card, styles.winCard, short && styles.cardShort]}>
            <View style={[styles.ribbon, short && { paddingVertical: 8 }]}>
              <LinearGradient colors={['#5C9BFF', C.accent, '#1D57C0']} style={StyleSheet.absoluteFill} />
              <Text style={styles.ribbonText}>{puzzle.kind === 'daily' ? 'Daily room cleared!' : `Level ${puzzle.level} cleared!`}</Text>
            </View>
            <View style={[styles.stars, short && { marginVertical: 4 }]}>
              {[1, 2, 3].map((s) => (
                <Animated.Text key={s} entering={ZoomIn.delay(150 * s).springify()} style={[styles.star, short && { fontSize: 36 }, s <= won ? { color: C.gold, textShadowColor: 'rgba(255,176,32,0.7)', textShadowRadius: 12 } : { color: '#DCE6F2' }]}>
                  ★
                </Animated.Text>
              ))}
            </View>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{moves}</Text>
                <Text style={styles.statLabel}>turns</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{info.par}</Text>
                <Text style={styles.statLabel}>par</Text>
              </View>
              {limit !== null ? (
                <View style={styles.stat}>
                  <Text style={styles.statNum}>{clock(left)}</Text>
                  <Text style={styles.statLabel}>left</Text>
                </View>
              ) : null}
            </View>
            <Text style={[T.body, { textAlign: 'center', marginBottom: short ? 4 : 8 }]}>{won < 3 ? (usedHint ? 'Solve it without a hint, in par turns, for 3 stars' : `Reach the hole in ${info.par} turns for 3 stars`) : 'Perfect rolling!'}</Text>
            <Unlocks before={starsBefore} after={totalStars(save)} />
            {/* sideways the two buttons sit side by side, so the card fits the short screen */}
            <View style={short ? { flexDirection: 'row-reverse', gap: 10, marginTop: 8 } : { marginTop: 8 }}>
              {puzzle.kind === 'level' ? <Btn title={`Next: level ${nextLevel}`} onPress={() => onNext(nextLevel)} style={short ? { flex: 1.4 } : undefined} /> : null}
              <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={short ? { flex: 1 } : { marginTop: 10 }} />
            </View>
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
            <Text style={[T.h2, { textAlign: 'center' }]}>{timeUp ? 'Time’s up!' : 'Out of turns!'}</Text>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 14 }]}>
              {timeUp
                ? `So close. Study the room first: the clock only starts on your first turn.${nextTryLimit > (limit ?? 0) ? `\nNext try: ${clock(nextTryLimit)} (more time)` : ''}`
                : `Plan the whole route before the first turn.\nNext try: ${nextTryTurns} turns (2 more)`}
            </Text>
            <Btn title="Try again" onPress={restart} />
            <Btn title="Menu" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}
      {intro ? (
        <Overlay>
          <Animated.View entering={ZoomIn.springify()} style={[styles.card, styles.winCard]}>
            <View style={[styles.ribbon, { paddingVertical: 18 }]}>
              <LinearGradient colors={NEWS[intro].colors} style={StyleSheet.absoluteFill} />
              <Text style={styles.newTag}>NEW!</Text>
              <Text style={styles.introIcon}>{NEWS[intro].icon}</Text>
              <Text style={styles.ribbonText}>{NEWS[intro].title}</Text>
            </View>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 16, fontSize: 16 }]}>{NEWS[intro].text}</Text>
            <Btn
              title="Let’s roll!"
              onPress={() => {
                markSeen(intro);
                setIntro(null);
                play('tap');
              }}
            />
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}

/** On the win card: a new marble or room just opened, or how close the next one is. */
function Unlocks({ before, after }: { before: number; after: number }) {
  const opened = UNLOCKS.filter((x) => x.stars > before && x.stars <= after);
  const next = UNLOCKS.find((x) => x.stars > after);
  if (opened.length)
    return (
      <Animated.View entering={ZoomIn.delay(900).springify()} style={styles.newItem}>
        <Text style={styles.newItemText}>🎁 New in your marble jar: {opened.map((o) => o.name).join(', ')}!</Text>
        <Text style={styles.newItemSub}>Choose it on the home screen → Marble jar</Text>
      </Animated.View>
    );
  if (!next) return null;
  const prev = [...UNLOCKS].reverse().find((x) => x.stars <= after)?.stars ?? 0;
  const k = Math.max(0.04, (after - prev) / (next.stars - prev));
  return (
    <Animated.View entering={FadeInDown.delay(600)} style={styles.nextItem} accessible accessibilityLabel={`Next: ${next.name} at ${next.stars} stars, you have ${after}`}>
      <Text style={styles.nextText}>
        Next: <Text style={{ color: C.accentDark }}>{next.name}</Text> · ★ {after}/{next.stars}
      </Text>
      <View style={styles.track}>
        <LinearGradient colors={['#FFC83D', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${k * 100}%` }} />
      </View>
    </Animated.View>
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
  winCard: { paddingTop: 0, overflow: 'hidden' },
  cardShort: { maxWidth: 440, padding: 14, paddingTop: 0 },
  ribbon: { marginHorizontal: -24, paddingVertical: 14, alignItems: 'center', overflow: 'hidden' },
  ribbonText: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: '#EEF4FD', borderRadius: 14, paddingVertical: 6 },
  statNum: { fontFamily: FONT.bold, fontSize: 22, color: C.ink },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  newItem: { backgroundColor: '#FFF4D6', borderRadius: 14, padding: 10, borderWidth: 2, borderColor: C.gold },
  newItemText: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, textAlign: 'center' },
  newItemSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
  nextItem: { gap: 6 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#E3EBF6', overflow: 'hidden' },
  boss: { backgroundColor: '#F2B01E', color: '#2A1A05', fontFamily: FONT.bold },
  mirror: { backgroundColor: '#2E9A86', color: '#FFFFFF', fontFamily: FONT.bold },
  dark: { backgroundColor: '#161B36', color: '#FFFFFF', fontFamily: FONT.bold },
  gemBadge: { backgroundColor: '#0F86B0', color: '#FFFFFF', fontFamily: FONT.bold },
  pop: { position: 'absolute', top: 6, alignSelf: 'center', zIndex: 5, fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, overflow: 'hidden', boxShadow: '0 4px 10px rgba(0,0,0,0.25)' },
  newTag: { fontFamily: FONT.bold, fontSize: 12, color: '#2A1A05', backgroundColor: '#FFE35A', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', marginBottom: 6 },
  introIcon: { fontSize: 46, marginBottom: 2 },
  movesPill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3, marginTop: 2, boxShadow: '0 2px 0 rgba(40,70,120,0.15)' },
  movesText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  movesPar: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  liveStars: { fontSize: 13, color: C.gold, letterSpacing: 1 },
});
