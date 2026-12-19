import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../components/Confetti';
import { Glass } from '../components/Glass';
import { Btn, IconBtn, Screen, T, Overlay, Sides, TurnBtn } from '../components/ui';
import { canPour, dailyInfo, extendedLimit, isComplete, isSolved, levelInfo, pour, prepareLevel, solve, starsFor, type Board, type LevelInfo, type Move } from '../engine/puzzle';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

/** What is being played: a numbered level or today's daily puzzle. */
export type Puzzle = { kind: 'level'; level: number } | { kind: 'daily' };

type Props = { puzzle: Puzzle; onBack: () => void; onNext: (level: number) => void };

/**
 * The pouring screen. Builds the level first (with a short "mixing" message, so a slow phone
 * never looks frozen), then hands over to the game itself.
 */
export function GameScreen(props: Props) {
  const [info, setInfo] = useState<LevelInfo | null>(null);
  const { puzzle } = props;
  useEffect(() => {
    // Let the "mixing" screen paint first, then build the level
    const id = setTimeout(() => setInfo(puzzle.kind === 'daily' ? dailyInfo(todayKey()) : levelInfo(puzzle.level)), 30);
    return () => clearTimeout(id);
  }, [puzzle]);
  if (!info)
    return (
      <Screen style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Text style={T.h2}>Mixing your sharbats…</Text>
      </Screen>
    );
  return <Play {...props} info={info} />;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Play({ puzzle, onBack, onNext, info }: Props & { info: LevelInfo }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const start = info.board;
  // Each "time's up" on this level gives the next try +25% time, so a level can never become impossible
  const [timesUp, setTimesUp] = useState(0);
  const limit = info.limit === null ? null : extendedLimit(info.limit, timesUp); // seconds, or null when not timed
  const [board, setBoard] = useState<Board>(start);
  const [history, setHistory] = useState<Board[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [used, setUsed] = useState({ usedHint: false, usedExtra: false });
  const [hint, setHint] = useState<Move | null>(null);
  const [shake, setShake] = useState<{ index: number; n: number }>({ index: -1, n: 0 });
  const [notice, setNotice] = useState<string | null>(null);
  const [won, setWon] = useState<number | null>(null); // stars earned
  const [pouring, setPouring] = useState<{ from: number; dir: number } | null>(null);

  // Timer: starts on the first tap (fair: you can look at the board first) and pauses when the app is in the background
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
    if (!limit || !running || won !== null || !active) return;
    const id = setInterval(() => {
      leftRef.current = Math.max(0, leftRef.current - 1);
      setLeft(leftRef.current);
      if (leftRef.current === 0) {
        clearInterval(id);
        play('tap');
        vibrate.win();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [limit, running, won, active]);

  const title = puzzle.kind === 'daily' ? 'Daily sharbat' : `Level ${puzzle.level}`;

  // Lay the glasses out in 1–3 rows so they always fit the screen
  const n = board.length;
  const wide = width > height;
  let perRow = n <= 5 ? n : n <= 10 ? Math.ceil(n / 2) : Math.ceil(n / 3);
  const gap = 14;
  let glassW = Math.min(64, Math.floor((Math.min(width, 520) - 32 - (perRow - 1) * gap) / perRow));
  if (wide) {
    // sideways the board has the left half and the full height: pick the number of rows that gives the biggest glasses
    const availW = width * 0.5 - 24;
    const availH = height - 70;
    let bestW = 0;
    for (let r = 1; r <= 3; r++) {
      const pr = Math.ceil(n / r);
      const w = Math.min(64, Math.floor((availW - (pr - 1) * gap) / pr), Math.floor((availH / r - gap) / 2.35));
      if (w > bestW) {
        bestW = w;
        perRow = pr;
      }
    }
    glassW = Math.max(20, bestW);
  }
  const rows: number[][] = [];
  for (let i = 0; i < n; i += perRow) rows.push(Array.from({ length: Math.min(perRow, n - i) }, (_, k) => i + k));

  // Levels 1–2 teach the game: the next good pour glows (this never costs a star)
  const tutorial = puzzle.kind === 'level' && puzzle.level <= 2;
  const guide = useMemo(() => (tutorial && won === null ? (solve(board, 20000)?.[0] ?? null) : null), [tutorial, board, won]);

  const restart = () => {
    if (pouring) return;
    // Restarting after running out of time earns the extra time
    const nextTimesUp = lost ? timesUp + 1 : timesUp;
    const nextLimit = info.limit === null ? 0 : extendedLimit(info.limit, nextTimesUp);
    setTimesUp(nextTimesUp);
    setBoard(start);
    setHistory([]);
    setSelected(null);
    setMoves(0);
    setUsed({ usedHint: false, usedExtra: false });
    setHint(null);
    setNotice(null);
    leftRef.current = nextLimit;
    setLeft(nextLimit);
    setRunning(false);
  };
  const nextTryLimit = info.limit === null ? 0 : extendedLimit(info.limit, timesUp + 1);

  const win = (flags: typeof used, finalMoves: number) => {
    const stars = starsFor({ moves: finalMoves, par: info.par, ...flags });
    if (puzzle.kind === 'daily') finishDaily();
    else finishLevel(puzzle.level, stars);
    // Let the last pour finish before celebrating
    setTimeout(() => {
      play('win');
      vibrate.win();
      setWon(stars);
      if (puzzle.kind === 'level') setTimeout(() => prepareLevel(puzzle.level + 1), 400);
    }, 350);
  };

  const tapGlass = (i: number) => {
    if (won !== null || pouring || lost) return;
    if (limit && !running) setRunning(true);
    setNotice(null);
    setHint(null);
    if (selected === null) {
      if (board[i].length === 0 || isComplete(board[i])) return;
      play('tap');
      vibrate.tap();
      setSelected(i);
      return;
    }
    if (selected === i) {
      setSelected(null);
      return;
    }
    if (canPour(board, selected, i)) {
      const from = selected;
      const { board: next } = pour(board, from, i);
      const col = (k: number) => k % perRow;
      const nextMoves = moves + 1;
      setPouring({ from, dir: col(i) === col(from) ? 1 : Math.sign(col(i) - col(from)) });
      setSelected(null);
      play('pour');
      vibrate.pour();
      // The liquid lands once the glass has tipped over
      setTimeout(() => {
        setHistory((h) => [...h, board]);
        setBoard(next);
        setMoves(nextMoves);
        if (isComplete(next[i])) play('done');
        if (isSolved(next)) win(used, nextMoves);
        else if (noMovesLeft(next)) setNotice('No pours left. Tap ↶ to undo or ⟳ to start again.');
        setTimeout(() => setPouring(null), 170);
      }, 260);
      return;
    }
    // Can't pour there: pick up that glass instead, or wiggle to say "no"
    if (board[i].length > 0 && !isComplete(board[i])) {
      play('tap');
      setSelected(i);
    } else {
      setShake({ index: i, n: shake.n + 1 });
      vibrate.tap();
    }
  };

  // Undo is allowed, but it counts as a move (so par stays a real challenge)
  const undo = () => {
    if (!history.length || pouring || lost) return;
    setBoard(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setMoves((m) => m + 1);
    setSelected(null);
    setNotice(null);
  };

  const addGlass = () => {
    if (used.usedExtra || pouring || lost) return;
    setHistory((h) => [...h, board]);
    setBoard([...board, []]);
    setUsed((u) => ({ ...u, usedExtra: true }));
    setSelected(null);
  };

  const showHint = () => {
    if (pouring || lost) return;
    const path = solve(board, 60000);
    if (!path || !path.length) {
      setNotice('This position can’t be solved. Tap ↶ to undo or ⟳ to start again.');
      return;
    }
    setUsed((u) => ({ ...u, usedHint: true }));
    setSelected(null);
    setHint(path[0]);
  };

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
            Moves {moves} · par {info.par}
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
            {running ? '' : ' · starts on your first tap'}
          </Text>
        ) : null}
      </View>

          </>
        }
        board={
      <View style={styles.board}>
        {rows.map((row, r) => (
          <View key={r} style={[styles.row, { gap }]}>
            {row.map((i) => (
              <Glass
                key={i}
                layers={board[i]}
                width={glassW}
                selected={selected === i}
                complete={isComplete(board[i])}
                hint={(!!hint && (hint[0] === i || hint[1] === i)) || (!!guide && (selected === null ? guide[0] === i : guide[1] === i))}
                tilt={pouring?.from === i ? pouring.dir : 0}
                shake={shake.index === i ? shake.n : 0}
                symbols={save.settings.symbols}
                onPress={() => tapGlass(i)}
                label={`Glass ${i + 1}, ${board[i].length} of 4 full`}
              />
            ))}
          </View>
        ))}
      </View>

        }
        after={
          <>
      <Text style={[T.body, styles.notice]}>
        {notice ??
          (hint
            ? `Pour glass ${hint[0] + 1} into glass ${hint[1] + 1}`
            : guide
              ? selected === null
                ? 'Tap the glowing glass to pick it up'
                : 'Now tap the glowing glass to pour'
              : moves === 0
                ? `Finish in ${info.par} moves or fewer for 3 stars`
                : ' ')}
      </Text>

      <View style={styles.tools}>
        <IconBtn icon="↶" label="Undo (counts as a move)" onPress={undo} disabled={!history.length || lost} />
        <IconBtn icon="✦" label="Hint" onPress={showHint} disabled={lost} />
        <IconBtn icon="+" label="Add an extra glass (once per level)" onPress={addGlass} disabled={used.usedExtra || lost} badge={used.usedExtra ? undefined : '1'} />
      </View>

          </>
        }
      />

      {won !== null ? (
        <Overlay back="rgba(59,36,20,0.45)">
          <Confetti />
          <Animated.View entering={ZoomIn.duration(320)} style={styles.card}>
            <Text style={T.h2}>{puzzle.kind === 'daily' ? 'Daily sharbat served!' : `Level ${puzzle.level} served!`}</Text>
            <View style={styles.stars}>
              {[1, 2, 3].map((s) => (
                <Animated.Text key={s} entering={ZoomIn.delay(150 * s).springify()} style={[styles.star, { color: s <= won ? C.gold : '#E8D9CC' }]}>
                  ★
                </Animated.Text>
              ))}
            </View>
            <Text style={[T.body, { textAlign: 'center', marginBottom: 18 }]}>
              {moves} moves · par {info.par}
              {limit !== null ? ` · ${clock(left)} left` : ''}
              {won < 3 ? '\nFinish within par, without hints or the extra glass, for 3 stars' : '\nPerfect!'}
            </Text>
            {puzzle.kind === 'level' ? <Btn title={`Next: level ${nextLevel}`} onPress={() => onNext(nextLevel)} /> : null}
            <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}

      {lost ? (
        <Overlay back="rgba(59,36,20,0.45)">
          <Animated.View entering={ZoomIn.duration(320)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Time’s up!</Text>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 14 }]}>
              So close. Plan your first few pours, then go: the clock only starts on your first tap.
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

/** True when there is no legal pour at all (the player is stuck). */
function noMovesLeft(board: Board) {
  for (let a = 0; a < board.length; a++) for (let b = 0; b < board.length; b++) if (canPour(board, a, b) && !(board[b].length === 0 && board[a].every((x) => x === board[a][0]))) return false;
  return true;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badges: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 10, minHeight: 30 },
  badge: { fontFamily: FONT.semi, fontSize: 14, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, overflow: 'hidden' },
  hard: { backgroundColor: C.accent, color: '#FFFFFF' },
  timer: { backgroundColor: '#FFFFFF', color: C.ink },
  low: { backgroundColor: '#D7263D', color: '#FFFFFF' },
  board: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18 },
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  notice: { textAlign: 'center', minHeight: 44, marginBottom: 8 },
  tools: { flexDirection: 'row', justifyContent: 'center', gap: 22 },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 24, width: '100%', maxWidth: 380, alignItems: 'stretch' },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 14 },
  star: { fontSize: 54, fontFamily: FONT.bold },
});
