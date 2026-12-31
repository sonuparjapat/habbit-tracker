import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Confetti } from '../components/Confetti';
import { Glass } from '../components/Glass';
import { Btn, IconBtn, Screen, T, Overlay, Sides, TurnBtn } from '../components/ui';
import { blocked, canPour, dailyInfo, extendedLimit, hintFor, isComplete, isSolved, levelInfo, pour, prepareLevel, starsFor, type Board, type LevelInfo, type Move, type News, type Rules } from '../engine/puzzle';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, getSave, markSeen, todayKey, totalStars, useSave } from '../store';
import { C, FLAVOURS, FONT, GLASSES, THEMES } from '../theme';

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

/** The card that introduces a new idea, shown once before the level that brings it. */
const NEWS: Record<News, { icon: string; title: string; text: string; colors: [string, string] }> = {
  mystery: { icon: '❓', title: 'Mystery layers', text: 'Only the top of each glass shows. Pour off the top to find out what hides below!', colors: ['#8E5BB5', '#5B3A7A'] },
  lock: { icon: '🔒', title: 'Locked glass', text: 'A chained glass opens when you serve a full glass of the flavour on its padlock.', colors: ['#7C8494', '#4E5563'] },
  frozen: { icon: '❄', title: 'Frozen glass', text: 'The ice melts as you play. Count the moves on it: it opens when it reaches 0.', colors: ['#4BA3E3', '#2A6FB8'] },
  timed: { icon: '⏱', title: 'Beat the clock', text: 'Serve every glass before time runs out. The clock waits for your first tap, so plan first!', colors: ['#FF8A3D', '#E0522B'] },
  limit: { icon: '🎯', title: 'Move limit', text: 'Only so many pours allowed. Every move counts: think before you pour!', colors: ['#EC4A74', '#B92557'] },
  boss: { icon: '👑', title: 'Royal Feast!', text: 'The Maharaja’s order: more flavours, hidden layers, a lock AND ice. Every 10th level is a feast!', colors: ['#F2B01E', '#C97A0B'] },
  locks2: { icon: '🔒🔒', title: 'Double lock', text: 'Two locked glasses now. Work out which flavour to serve first!', colors: ['#7C8494', '#4E5563'] },
  speed: { icon: '⚡', title: 'Speed round', text: 'A small board and a short clock. Pour fast!', colors: ['#FFC83D', '#F08A00'] },
  frozen2: { icon: '❄❄', title: 'Deep freeze', text: 'Two frozen glasses on a Hard level. Use the open glasses well while the ice melts.', colors: ['#4BA3E3', '#2A6FB8'] },
};

/** Moves allowed on this try: each try that ran out of moves gives 3 more, so a level never becomes impossible. */
const movesAllowed = (cap: number | null, tries: number) => (cap === null ? null : cap + 3 * tries);

/** The hidden layers of every glass at the start: all but the top one on a mystery level. */
const startHidden = (board: Board, rules: Rules) => board.map((g) => (rules.mystery ? Math.max(0, g.length - 1) : 0));

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Play({ puzzle, onBack, onNext, info }: Props & { info: LevelInfo }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const start = info.board;
  // Each "time's up" on this level gives the next try +25% time, so a level can never become impossible
  const [timesUp, setTimesUp] = useState(0);
  const limit = info.limit === null ? null : extendedLimit(info.limit, timesUp); // seconds, or null when not timed
  const rules = info.rules;
  const [outOfMoves, setOutOfMoves] = useState(0); // tries that ran out of moves on a move-limit level
  const cap = movesAllowed(rules.moveLimit, outOfMoves);
  const [board, setBoard] = useState<Board>(start);
  const [hidden, setHidden] = useState<number[]>(() => startHidden(start, rules));
  const [history, setHistory] = useState<{ board: Board; hidden: number[] }[]>([]);
  const [pop, setPop] = useState<{ text: string; color: string; k: number } | null>(null); // a short cheer: "Unlocked!", "Combo x2!"
  const lastServe = useRef(-99); // the move of the last served glass (for combos)
  const combo = useRef(0);
  const spec = info.spec;
  const [intro, setIntro] = useState<News | null>(() => (puzzle.kind === 'level' && spec?.news && !getSave().seen.includes(spec.news) ? spec.news : null));
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [used, setUsed] = useState({ usedHint: false, usedExtra: false });
  const [hint, setHint] = useState<Move | null>(null);
  const [shake, setShake] = useState<{ index: number; n: number }>({ index: -1, n: 0 });
  const [notice, setNotice] = useState<string | null>(null);
  const [won, setWon] = useState<number | null>(null); // stars earned
  const [pouring, setPouring] = useState<{ from: number; to: number; flavour: number; dir: number } | null>(null);
  const [served, setServed] = useState(0); // >0 while the "Served!" badge shows (a new number each time, so it pops again)
  const [starsBefore] = useState(() => totalStars(getSave())); // for the unlock progress on the win card

  // Timer: starts on the first tap (fair: you can look at the board first) and pauses when the app is in the background
  const [left, setLeft] = useState(limit ?? 0);
  const leftRef = useRef(limit ?? 0);
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState(true);
  const timeUp = limit !== null && left === 0 && won === null;
  const movesUp = cap !== null && moves >= cap && won === null && !isSolved(board);
  const lost = timeUp || movesUp;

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

  const title = puzzle.kind === 'daily' ? 'Daily sharbat' : spec?.boss ? `👑 Level ${puzzle.level}` : `Level ${puzzle.level}`;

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
  const guide = useMemo(() => (tutorial && won === null ? hintFor(board, rules, moves, 20000) : null), [tutorial, board, won, rules, moves]);

  // dev web builds only: lets the browser play-test robot read the board (never in a phone build)
  useEffect(() => {
    if (__DEV__ && Platform.OS === 'web') (globalThis as Record<string, unknown>).__sort = { board, rules, moves, hintFor, won, lost, intro };
  });

  const cheers = useRef(0); // a new number for each cheer, so it pops in again
  const cheer = (text: string, color: string) => {
    cheers.current += 1;
    setPop({ text, color, k: cheers.current });
    setTimeout(() => setPop((p) => (p && p.text === text ? null : p)), 1400);
  };

  const restart = () => {
    if (pouring) return;
    // Restarting after running out of time earns the extra time
    const nextTimesUp = lost ? timesUp + 1 : timesUp;
    const nextLimit = info.limit === null ? 0 : extendedLimit(info.limit, nextTimesUp);
    setTimesUp(nextTimesUp);
    if (movesUp) setOutOfMoves(outOfMoves + 1);
    setBoard(start);
    setHidden(startHidden(start, rules));
    setPop(null);
    lastServe.current = -99;
    combo.current = 0;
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
  const nextTryMoves = movesAllowed(rules.moveLimit, outOfMoves + 1);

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
    // a locked or frozen glass can't be picked up or poured into: say why
    if (blocked(board, i, rules, moves)) {
      const lock = rules.locks.find((l) => l.glass === i && blocked(board, i, { ...rules, frozen: [] }, moves));
      setShake({ index: i, n: shake.n + 1 });
      vibrate.tap();
      setSelected(null);
      if (lock) setNotice(`🔒 Locked: serve a full glass of ${FLAVOURS[lock.flavour].name} to open it`);
      else {
        const f = rules.frozen.find((x) => x.glass === i);
        setNotice(`❄ Frozen: melts in ${(f?.moves ?? 0) - moves} more move${(f?.moves ?? 0) - moves === 1 ? '' : 's'}`);
      }
      return;
    }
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
    if (canPour(board, selected, i, rules, moves)) {
      const from = selected;
      const { board: next } = pour(board, from, i, rules, moves);
      // pouring off the top of a glass uncovers its mystery layers one by one
      const nextHidden = hidden.map((h, k) => Math.min(h, Math.max(0, next[k].length - 1)));
      const col = (k: number) => k % perRow;
      const nextMoves = moves + 1;
      setPouring({ from, to: i, flavour: board[from][board[from].length - 1], dir: col(i) === col(from) ? 1 : Math.sign(col(i) - col(from)) });
      setSelected(null);
      play('pour');
      vibrate.pour();
      // The liquid lands once the glass has tipped over
      setTimeout(() => {
        setHistory((h) => [...h, { board, hidden }]);
        setBoard(next);
        setHidden(nextHidden);
        setMoves(nextMoves);
        if (hidden[from] > nextHidden[from]) play('tap'); // a mystery layer shows itself
        if (isComplete(next[i])) {
          play('done');
          vibrate.win();
          setServed((k) => k + 1);
          setTimeout(() => setServed(0), 1300); // the "Served!" badge shows for a moment
          // serving glasses close together builds a combo
          combo.current = nextMoves - lastServe.current <= 3 ? combo.current + 1 : 1;
          lastServe.current = nextMoves;
          if (combo.current >= 2) cheer(combo.current === 2 ? 'Double serve! 🔥' : `Combo x${combo.current}! 🔥`, '#FF6A2B');
        }
        // a lock that opened, or ice that melted, with this move
        const opened = rules.locks.some((l) => blocked(board, l.glass, rules, moves) && !blocked(next, l.glass, rules, nextMoves) && !rules.frozen.some((f) => f.glass === l.glass && nextMoves < f.moves));
        const melted = rules.frozen.some((f) => f.moves === nextMoves);
        if (opened) {
          cheer('🔓 Unlocked!', '#2BB673');
          play('done');
        } else if (melted) cheer('❄ Ice melted!', '#3C8FD8');
        if (isSolved(next)) win(used, nextMoves);
        else if (cap !== null && nextMoves >= cap) {
          play('tap');
          vibrate.win();
        } else if (noMovesLeft(next, rules, nextMoves)) setNotice('No pours left. Tap ↶ to undo or ⟳ to start again.');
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
    const last = history[history.length - 1];
    setBoard(last.board);
    setHidden(last.hidden);
    setHistory((h) => h.slice(0, -1));
    setMoves((m) => m + 1);
    setSelected(null);
    setNotice(null);
  };

  const addGlass = () => {
    if (used.usedExtra || pouring || lost) return;
    setHistory((h) => [...h, { board, hidden }]);
    setBoard([...board, []]);
    setHidden([...hidden, 0]);
    setUsed((u) => ({ ...u, usedExtra: true }));
    setSelected(null);
  };

  const showHint = () => {
    if (pouring || lost) return;
    const next = hintFor(board, rules, moves);
    if (!next) {
      setNotice('This position can’t be solved. Tap ↶ to undo or ⟳ to start again.');
      return;
    }
    setUsed((u) => ({ ...u, usedHint: true }));
    setSelected(null);
    setHint(next);
  };

  const nextLevel = puzzle.kind === 'level' ? puzzle.level + 1 : Math.max(1, save.unlocked);
  const lowTime = limit !== null && left <= 15;
  const short = height < 520; // a phone held sideways: a more compact win card
  // the stars this level would give if it were finished now (shown live next to the moves)
  const liveStars = starsFor({ moves, par: info.par, ...used });

  return (
    <Screen>
      <Sides
        before={
          <>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>{title}</Text>
          <View style={[styles.movesPill, moves > info.par && { backgroundColor: '#F3E3D6' }]} accessible accessibilityLabel={`Moves ${moves}, par ${info.par}`}>
            <Text style={styles.movesText}>
              {moves}
              <Text style={styles.parText}> / par {info.par}</Text>
            </Text>
            <Text style={styles.starsHint}>{'★'.repeat(liveStars) + '☆'.repeat(3 - liveStars)}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TurnBtn />
          <IconBtn icon="⟳" label="Restart level" onPress={restart} />
        </View>
      </View>

      <View style={styles.badges}>
        {spec?.boss ? <Text style={[styles.badge, styles.boss]}>👑 Royal Feast</Text> : info.hard ? <Text style={[styles.badge, styles.hard]}>Hard level</Text> : null}
        {spec?.speed ? <Text style={[styles.badge, styles.speed]}>⚡ Speed</Text> : null}
        {cap !== null ? (
          <Text style={[styles.badge, cap - moves <= 3 ? styles.low : styles.timer]} accessibilityLabel={`${cap - moves} moves left`}>
            🎯 {Math.max(0, cap - moves)} left
          </Text>
        ) : null}
        {served > 0 && won === null ? (
          <Animated.Text key={served} entering={ZoomIn.springify()} exiting={FadeOut.duration(250)} style={[styles.badge, styles.served]}>
            Served! ✨
          </Animated.Text>
        ) : null}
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
        {pop ? (
          <Animated.Text key={pop.k} entering={ZoomIn.springify()} exiting={FadeOut.duration(250)} pointerEvents="none" style={[styles.pop, { backgroundColor: pop.color }]}>
            {pop.text}
          </Animated.Text>
        ) : null}
        {rows.map((row, r) => (
          <View key={r} style={{ alignItems: 'center' }}>
          <View style={[styles.row, { gap }]}>
            {row.map((i) => (
              <Glass
                key={i}
                layers={board[i]}
                width={glassW}
                selected={selected === i}
                complete={isComplete(board[i])}
                hint={(!!hint && (hint[0] === i || hint[1] === i)) || (!!guide && (selected === null ? guide[0] === i : guide[1] === i))}
                tilt={pouring?.from === i ? pouring.dir : 0}
                incoming={pouring?.to === i ? pouring.flavour : null}
                look={save.glass}
                hidden={hidden[i] ?? 0}
                lock={(() => {
                  const l = rules.locks.find((x) => x.glass === i);
                  return l && blocked(board, i, { ...rules, frozen: [] }, moves) ? FLAVOURS[l.flavour].color : null;
                })()}
                frozen={Math.max(0, ...rules.frozen.filter((f) => f.glass === i).map((f) => f.moves - moves))}
                shake={shake.index === i ? shake.n : 0}
                symbols={save.settings.symbols}
                onPress={() => tapGlass(i)}
                label={`Glass ${i + 1}, ${board[i].length} of 4 full`}
              />
            ))}
          </View>
          {/* a wooden shelf under each row of glasses */}
          <View style={[styles.shelf, { width: row.length * (glassW + gap) + 22 }]}>
            <LinearGradient colors={['#C98A55', '#9A6034']} style={StyleSheet.absoluteFill} />
            <View style={styles.shelfLip} />
          </View>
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
                ? cap !== null
                  ? `Only ${cap} moves allowed! Par is ${info.par} for 3 stars`
                  : `Finish in ${info.par} moves or fewer for 3 stars`
                : ' ')}
      </Text>

      <View style={styles.tools}>
        <View style={styles.tool}>
          <IconBtn icon="↶" label="Undo (counts as a move)" onPress={undo} disabled={!history.length || lost} />
          <Text style={styles.toolText}>Undo</Text>
        </View>
        <View style={styles.tool}>
          <IconBtn icon="✦" label="Hint" onPress={showHint} disabled={lost} />
          <Text style={styles.toolText}>Hint</Text>
        </View>
        <View style={styles.tool}>
          <IconBtn icon="+" label="Add an extra glass (once per level)" onPress={addGlass} disabled={used.usedExtra || lost} badge={used.usedExtra ? undefined : '1'} />
          <Text style={styles.toolText}>Glass</Text>
        </View>
      </View>

          </>
        }
      />

      {won !== null ? (
        <Overlay back="rgba(59,36,20,0.45)">
          <Confetti />
          <Animated.View entering={ZoomIn.duration(320)} style={[styles.card, short && styles.cardShort]}>
            <View style={[styles.ribbon, short && { paddingVertical: 8 }]}>
              <LinearGradient colors={['#FF7A4A', C.accent]} style={StyleSheet.absoluteFill} />
              <Text style={styles.ribbonText}>{puzzle.kind === 'daily' ? 'Daily sharbat served!' : `Level ${puzzle.level} served!`}</Text>
            </View>
            <View style={[styles.stars, short && { marginVertical: 4 }]}>
              {[1, 2, 3].map((s) =>
                s <= won ? (
                  <Animated.Text key={s} entering={ZoomIn.delay(200 + 220 * s).springify()} style={[styles.star, short && { fontSize: 36 }, { color: C.gold, textShadowColor: 'rgba(255,176,32,0.7)', textShadowRadius: 12 }]}>
                    ★
                  </Animated.Text>
                ) : (
                  <Text key={s} style={[styles.star, short && { fontSize: 36 }, { color: '#E8D9CC' }]}>
                    ★
                  </Text>
                ),
              )}
            </View>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{moves}</Text>
                <Text style={styles.statLabel}>moves</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{info.par}</Text>
                <Text style={styles.statLabel}>par</Text>
              </View>
              {limit !== null ? (
                <View style={styles.stat}>
                  <Text style={styles.statValue}>{clock(left)}</Text>
                  <Text style={styles.statLabel}>left</Text>
                </View>
              ) : null}
            </View>
            <Text style={[T.body, { textAlign: 'center', marginBottom: short ? 4 : 10 }]}>{won < 3 ? 'Finish within par, without hints or the extra glass, for 3 stars' : 'Perfect pouring!'}</Text>
            <Unlocks before={starsBefore} after={totalStars(save)} />
            {/* sideways the two buttons sit side by side, so the card fits the short screen */}
            <View style={short ? { flexDirection: 'row-reverse', gap: 10 } : null}>
              {puzzle.kind === 'level' ? <Btn title={`Next: level ${nextLevel}`} onPress={() => onNext(nextLevel)} style={short ? { flex: 1.4 } : undefined} /> : null}
              <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={short ? { flex: 1 } : { marginTop: 10 }} />
            </View>
          </Animated.View>
        </Overlay>
      ) : null}

      {lost ? (
        <Overlay back="rgba(59,36,20,0.45)">
          <Animated.View entering={ZoomIn.duration(320)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>{timeUp ? 'Time’s up!' : 'Out of moves!'}</Text>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 14 }]}>
              {timeUp
                ? `So close. Plan your first few pours, then go: the clock only starts on your first tap.${nextTryLimit > (limit ?? 0) ? `\nNext try: ${clock(nextTryLimit)} (more time)` : ''}`
                : `Every pour counts here. Look for the glass that frees the most layers first.\nNext try: ${nextTryMoves} moves (3 more)`}
            </Text>
            <Btn title="Try again" onPress={restart} />
            <Btn title="Menu" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}
      {intro ? (
        <Overlay back="rgba(59,36,20,0.5)">
          <Animated.View entering={ZoomIn.springify()} style={[styles.card, { paddingTop: 0 }]}>
            <View style={[styles.ribbon, { paddingVertical: 18 }]}>
              <LinearGradient colors={NEWS[intro].colors} style={StyleSheet.absoluteFill} />
              <Text style={styles.newTag}>NEW!</Text>
              <Text style={styles.introIcon}>{NEWS[intro].icon}</Text>
              <Text style={styles.ribbonText}>{NEWS[intro].title}</Text>
            </View>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 16, fontSize: 16 }]}>{NEWS[intro].text}</Text>
            <Btn
              title="Let’s pour!"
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

/** Stall items in star order: the next one to earn, or a "new!" card when this win opened one. */
const ITEMS = [...GLASSES.map((g) => ({ name: `${g.name} glass`, stars: g.stars })), ...THEMES.map((t) => ({ name: `${t.name} stall`, stars: t.stars }))]
  .filter((x) => x.stars > 0)
  .sort((a, b) => a.stars - b.stars);
function Unlocks({ before, after }: { before: number; after: number }) {
  const opened = ITEMS.filter((x) => x.stars > before && x.stars <= after);
  const next = ITEMS.find((x) => x.stars > after);
  if (opened.length)
    return (
      <Animated.View entering={ZoomIn.delay(900).springify()} style={styles.newItem}>
        <Text style={styles.newItemText}>🎁 New for your stall: {opened.map((o) => o.name).join(', ')}!</Text>
        <Text style={styles.newItemSub}>Choose it on the home screen → My stall</Text>
      </Animated.View>
    );
  if (!next) return null;
  const prev = [...ITEMS].reverse().find((x) => x.stars <= after)?.stars ?? 0;
  const k = Math.max(0.04, (after - prev) / (next.stars - prev));
  return (
    <View style={styles.nextItem} accessible accessibilityLabel={`Next: ${next.name} at ${next.stars} stars, you have ${after}`}>
      <Text style={styles.nextText}>
        Next: <Text style={{ color: C.accentDark }}>{next.name}</Text> · ★ {after}/{next.stars}
      </Text>
      <View style={styles.track}>
        <LinearGradient colors={['#FFC83D', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${k * 100}%` }} />
      </View>
    </View>
  );
}

/** True when there is no legal pour at all (the player is stuck). */
function noMovesLeft(board: Board, rules: Rules, moves: number) {
  // a frozen glass will melt, so the player is never stuck while ice is still on the board
  if (rules.frozen.some((f) => moves < f.moves)) return false;
  for (let a = 0; a < board.length; a++) for (let b = 0; b < board.length; b++) if (canPour(board, a, b, rules, moves) && !(board[b].length === 0 && board[a].every((x) => x === board[a][0]))) return false;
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
  tools: { flexDirection: 'row', alignSelf: 'center', gap: 22, backgroundColor: 'rgba(255,250,242,0.94)', borderRadius: 26, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 6, boxShadow: '0 3px 10px rgba(90,50,20,0.18)' },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 20, paddingTop: 0, width: '100%', maxWidth: 380, alignItems: 'stretch', overflow: 'hidden', boxShadow: '0 16px 36px rgba(59,36,20,0.35)' },
  cardShort: { maxWidth: 440, padding: 14, paddingTop: 0 },
  ribbon: { marginHorizontal: -20, paddingVertical: 14, alignItems: 'center', overflow: 'hidden' },
  ribbonText: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: '#FFF3E6', borderRadius: 14, paddingVertical: 6 },
  statValue: { fontFamily: FONT.bold, fontSize: 22, color: C.ink },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  newItem: { backgroundColor: '#FFF3D6', borderColor: C.gold, borderWidth: 2, borderRadius: 16, padding: 10, marginBottom: 12 },
  newItemText: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, textAlign: 'center' },
  newItemSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
  nextItem: { gap: 5, marginBottom: 14 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#F1E4D8', overflow: 'hidden' },
  shelf: { height: 12, borderRadius: 4, marginTop: -4, overflow: 'hidden', boxShadow: '0 5px 8px rgba(90,50,20,0.25)' },
  shelfLip: { position: 'absolute', left: 0, right: 0, top: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  boss: { backgroundColor: '#F2B01E', color: '#3B2414', fontFamily: FONT.bold },
  speed: { backgroundColor: '#FFC83D', color: '#3B2414', fontFamily: FONT.bold },
  pop: { position: 'absolute', top: 0, alignSelf: 'center', zIndex: 5, fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, overflow: 'hidden', boxShadow: '0 4px 10px rgba(0,0,0,0.25)' },
  newTag: { fontFamily: FONT.bold, fontSize: 12, color: '#3B2414', backgroundColor: '#FFE35A', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', marginBottom: 6 },
  introIcon: { fontSize: 46, marginBottom: 2 },
  served: { backgroundColor: '#2BB673', color: '#FFFFFF', fontFamily: FONT.bold },
  movesPill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 3, marginTop: 2, boxShadow: '0 2px 0 rgba(120,85,60,0.18)' },
  movesText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  parText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  starsHint: { fontFamily: FONT.bold, fontSize: 12, color: C.gold, letterSpacing: 1 },
  tool: { alignItems: 'center', gap: 2 },
  toolText: { fontFamily: FONT.semi, fontSize: 12, color: C.soft },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 14 },
  star: { fontSize: 54, fontFamily: FONT.bold },
});
