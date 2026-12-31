import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated as RNAnimated, AppState, Platform, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, Keyframe, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shelfHeight } from '../components/Backdrop';
import { Board, type Fx } from '../components/Board';
import { PieceView } from '../components/Patch';
import { Tray, type DragHandlers } from '../components/Tray';
import { Btn, IconBtn, Overlay, Screen, T, TurnBtn } from '../components/ui';
import { CELLS, canPlace, dailySeed, SCISSORS, endlessPlace, fitsAnywhere, gemsLeft, isEmptyBoard, LEVELS, levelFor, N, newEndless, placePiece, rescue, SHAPE, solveFrom, starsFor, type Endless, type Level, type Move } from '../engine/quilt';
import { TRAINING, trainingLevel } from '../engine/training';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, getSave, markIntroSeen, saveDaily, saveEndless, saveLevel, todayKey, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

export type Mode = { kind: 'level'; num: number } | { kind: 'training' } | { kind: 'endless' } | { kind: 'daily' };

type Props = { mode: Mode; onBack: () => void; onLevel: (num: number) => void; onLevels: () => void; onTraining: () => void };

/** The board after a list of moves (levels are short, so replaying is instant and undo is trivial). */
function replay(level: Level, moves: readonly Move[]) {
  let cells = level.cells.slice();
  let gems = level.gems.slice();
  let pins = level.pins.slice();
  const used = level.pieces.map(() => false);
  for (const m of moves) {
    const id = level.pieces[m.piece];
    if (used[m.piece] || !canPlace(cells, id, m.r, m.c)) break; // a damaged save stops here instead of crashing
    const res = placePiece(cells, gems, id, m.r, m.c, level.fabrics[m.piece], pins);
    cells = res.cells;
    gems = res.gems;
    pins = res.pins;
    used[m.piece] = true;
  }
  return { cells, gems, pins, used };
}

const NEWS: Record<string, { title: string; text: string }> = {
  timed: { title: '⏱ Timed level', text: 'Finish before the clock runs out. The clock starts when you place your first piece. If time runs out, you get 25% more time on the next try.' },
  clear: { title: '🧵 Clear the hoop', text: 'No buttons this time: stitch away every single patch to finish.' },
  spare: { title: '🎁 A spare piece', text: 'From now on you won’t need every piece. One is a decoy, so think before you place.' },
  holes: { title: '⭕ Shaped hoops', text: 'Dark squares are not part of the hoop. A row or column only needs its cloth squares filled.' },
  scissors: { title: '✂️ Scissors!', text: 'The gold scissors are a piece too. Drop them on ANY square and they snip that whole row and column at once, buttons and all. Some buttons can only be reached this way.' },
  pins: { title: '📌 Pinned patches', text: 'A patch with a red pin is double-stitched. The first time its line is stitched the pin pops out and the patch stays. Stitch it again to clear it.' },
  ordered: { title: '➡️ In order', text: 'This tray is a conveyor: pieces must be used from left to right. Only the first piece can be picked up, so plan where each one will go.' },
  boss: { title: '👑 Grand quilt', text: 'Every 10th level is a grand quilt: more pieces, more lines, scissors and pins together. Take your time, there is no clock.' },
  big: { title: '🧱 Chunky pieces', text: 'Big, awkward pieces this time. Leave room for them: one bad spot and nothing fits.' },
};

const floatUp = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 10 }, { scale: 0.8 }] },
  20: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1.1 }] },
  100: { opacity: 0, transform: [{ translateY: -40 }, { scale: 1 }] },
}).duration(900);

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

export function GameScreen({ mode, onBack, onLevel, onLevels, onTraining }: Props) {
  const save = useSave();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const isLevel = mode.kind === 'level' || mode.kind === 'training';
  const training = mode.kind === 'training';
  const num = mode.kind === 'level' ? mode.num : 0;

  // ---------- level state ----------
  const level = useMemo(() => (mode.kind === 'training' ? trainingLevel() : mode.kind === 'level' ? levelFor(mode.num) : null), [mode]);
  const resume = mode.kind === 'level' && getSave().level?.num === num ? getSave().level : null;
  const [moves, setMoves] = useState<Move[]>(resume?.moves ?? []);
  const [undos, setUndos] = useState(resume?.undos ?? 0);
  const [hints, setHints] = useState(resume?.hints ?? 0);
  const [tries, setTries] = useState(resume?.tries ?? 0);
  const [seconds, setSeconds] = useState(resume?.seconds ?? 0);
  const [starsBefore] = useState(() => totalStars(getSave())); // to celebrate what this level opens
  const secRef = useRef(seconds);
  const board = useMemo(() => (level ? replay(level, moves) : null), [level, moves]);

  // ---------- endless / daily state ----------
  const [game, setGame] = useState<Endless | null>(() => {
    if (mode.kind === 'endless') return getSave().endless ?? newEndless(Math.floor(Math.random() * 2 ** 31));
    if (mode.kind === 'daily') return getSave().daily.game ?? newEndless(dailySeed(todayKey()), todayKey());
    return null;
  });

  // ---------- what's on screen ----------
  const cells = board ? board.cells : game!.cells;
  const gems = board ? board.gems : (Array(CELLS).fill(false) as boolean[]);
  const pieces: (string | null)[] = level && board ? level.pieces.map((p, i) => (board.used[i] ? null : p)) : game!.tray;
  const fabrics = level ? level.fabrics : game!.fabrics;
  const pins = board ? board.pins : null;
  // an ordered tray: only the first unused piece can be picked up
  const nextK = level?.ordered ? pieces.findIndex((p) => p !== null) : -1;

  const won = !!level && !!board && (level.goal === 'gems' ? gemsLeft(board.gems) === 0 : isEmptyBoard(board.cells));
  const stuckSet = useMemo(() => new Set(pieces.flatMap((p, k) => (p && !fitsAnywhere(cells, p) ? [k] : []))), [pieces, cells]);
  const stuck = isLevel && !won && (nextK >= 0 ? stuckSet.has(nextK) : pieces.every((p, k) => !p || stuckSet.has(k)));
  // pieces waiting their turn are shown faded like stuck ones
  const fadedSet = useMemo(() => (nextK >= 0 ? new Set([...stuckSet, ...pieces.flatMap((p, k) => (p && k !== nextK ? [k] : []))]) : stuckSet), [stuckSet, pieces, nextK]);
  const limit = level && level.seconds ? Math.round(level.seconds * (1 + 0.25 * tries)) : 0;
  const timeUp = !!limit && seconds >= limit && !won;

  // ---------- coach (training) ----------
  const [step, setStep] = useState(0);
  const coach = training ? TRAINING[Math.min(step, TRAINING.length - 1)] : null;
  const target = coach && typeof coach.do === 'object' ? coach.do : null;
  const [note, setNote] = useState('');

  // ---------- notices ----------
  const [notice, setNotice] = useState<'intro' | 'news' | null>(() => {
    if (mode.kind !== 'level' || resume?.moves.length) return null;
    if (num === 1 && !getSave().seenIntro) return 'intro';
    if (level?.news && NEWS[level.news] && !getSave().stars[String(num)]) return 'news';
    return null;
  });

  // ---------- hint ----------
  const [hint, setHint] = useState<Move | null>(null);
  const [fx, setFx] = useState<Fx | null>(null);
  const [pop, setPop] = useState<{ key: number; text: string } | null>(null);
  const [rescued, setRescued] = useState(false);

  // ---------- timer (timed levels only): starts with the first piece, pauses in the background and under cards ----------
  const ticking = !!limit && moves.length > 0 && !won && !timeUp && !notice;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      secRef.current += 1;
      setSeconds(secRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [ticking]);
  useEffect(() => {
    if (mode.kind === 'level' && ticking && seconds % 5 === 0) saveLevel({ num, moves, undos, hints, seconds, tries });
    // only the clock's own ticks matter here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);

  // ---------- finishing ----------
  const stars = starsFor(hints, undos);
  const finished = useRef(false);
  useEffect(() => {
    if (!won || finished.current) return;
    finished.current = true;
    const t = setTimeout(() => {
      play('win');
      vibrate.win();
    }, 350);
    if (mode.kind === 'level') finishLevel(num, stars);
    if (training) markIntroSeen();
    return () => clearTimeout(t);
  }, [won, mode.kind, num, stars, training]);

  useEffect(() => {
    if (!game?.over) return;
    play('bad');
    if (mode.kind === 'daily') finishDaily(game.score);
  }, [game?.over, game?.score, mode.kind]);

  useEffect(() => {
    if (fx) {
      const t = setTimeout(() => setFx(null), 480);
      return () => clearTimeout(t);
    }
  }, [fx]);

  // ---------- sizes ----------
  const perRow = 3;
  const rowsMaxH = useMemo(() => {
    const out: number[] = [];
    (level ? level.pieces : ['o9', 'o9', 'o9']).forEach((p, k) => {
      const r = Math.floor(k / perRow);
      out[r] = Math.max(out[r] ?? 2, SHAPE[p].h);
    });
    return out;
  }, [level]);
  const sumH = rowsMaxH.reduce((a, b) => a + b, 0);
  const padX = insets.left + insets.right + 32;
  // the shelf scenery along the bottom stays clear of the tray (upright only; sideways the tray is beside the board)
  const shelf = wide ? 0 : shelfHeight(width, height, false);
  const padY = insets.top + insets.bottom + 20 + shelf;
  let cell: number;
  let trayCell: number;
  let trayW: number;
  if (!wide) {
    const fixed = padY + 56 + 46 + (isLevel ? 64 : 10) + (training ? 70 : 0) + 30 + rowsMaxH.length * 16;
    cell = Math.min((width - padX) / 8.6, (height - fixed) / (8.6 + 0.55 * sumH));
    trayW = width - padX;
    trayCell = Math.min(cell * 0.58, trayW / perRow / 5.4, 26);
  } else {
    cell = Math.min((height - padY - 8) / 8.6, (width - padX) * 0.5 / 8.6);
    trayW = width - padX - cell * 8.6 - 20;
    const fixed = padY + 56 + 40 + (isLevel ? 60 : 0) + (training ? 70 : 0) + 20 + rowsMaxH.length * 16;
    trayCell = Math.min(cell * 0.58, trayW / perRow / 5.4, Math.max(10, (height - fixed) / sumH), 26);
  }
  cell = Math.max(18, Math.floor(cell));
  trayCell = Math.max(9, Math.floor(trayCell));

  // ---------- dragging ----------
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const boardAt = useRef({ x: 0, y: 0 });
  const rootAt = useRef({ x: 0, y: 0 });
  const measure = () => {
    boardRef.current?.measureInWindow((x, y) => (boardAt.current = { x, y }));
    rootRef.current?.measureInWindow((x, y) => (rootAt.current = { x, y }));
  };
  const drag = useRef<{ k: number; id: string; fabric: number } | null>(null);
  const [dragK, setDragK] = useState<number | null>(null);
  const [ghost, setGhost] = useState<{ r: number; c: number; ok: boolean } | null>(null);
  const [pos] = useState(() => new RNAnimated.ValueXY({ x: -999, y: -999 }));

  const blocked = won || stuck || timeUp || !!notice || !!game?.over || (training && !target);

  /** Where the dragged piece would land for a finger at (x, y): it floats a little above the finger. */
  const spotFor = (x: number, y: number) => {
    const d = drag.current!;
    const s = SHAPE[d.id];
    const left = x - (s.w * cell) / 2;
    const top = y - s.h * cell - cell * 0.9;
    pos.setValue({ x: left - rootAt.current.x, y: top - rootAt.current.y });
    const c = Math.round((left - boardAt.current.x) / cell);
    const r = Math.round((top - boardAt.current.y) / cell);
    const onBoard = r > -2 && c > -2 && r + s.h < N + 2 && c + s.w < N + 2;
    if (!onBoard) return null;
    const rr = Math.max(0, Math.min(N - s.h, r));
    const cc = Math.max(0, Math.min(N - s.w, c));
    return { r: rr, c: cc, ok: canPlace(cells, d.id, rr, cc) };
  };

  const handlers: DragHandlers = {
    start: (k, x, y) => {
      const id = pieces[k];
      if (!id || blocked) return false;
      if (target && k !== target.piece) {
        setNote('Pick up the glowing piece.');
        play('bad');
        return false;
      }
      if (nextK >= 0 && k !== nextK) {
        setNote('This tray goes in order: use the first piece ➡️');
        play('bad');
        vibrate.bad();
        return false;
      }
      measure();
      drag.current = { k, id, fabric: fabrics[k] };
      setDragK(k);
      setNote('');
      play('lift');
      vibrate.tap();
      const g = spotFor(x, y);
      setGhost(g);
      return true;
    },
    move: (x, y) => {
      if (!drag.current) return;
      const g = spotFor(x, y);
      setGhost((old) => (old?.r === g?.r && old?.c === g?.c && old?.ok === g?.ok ? old : g));
    },
    end: (x, y) => {
      if (!drag.current) return;
      const d = drag.current;
      const g = spotFor(x, y);
      drag.current = null;
      setDragK(null);
      setGhost(null);
      pos.setValue({ x: -999, y: -999 });
      if (!g) return;
      if (!g.ok) {
        play('bad');
        vibrate.bad();
        return;
      }
      if (target && (g.r !== target.r || g.c !== target.c)) {
        setNote('Almost! Drop it on the glowing squares.');
        play('bad');
        return;
      }
      place(d.k, g.r, g.c);
    },
  };

  const cheer = (text: string) => setPop({ key: Date.now(), text });
  const celebrate = (cleared: Fx['cells'], lines: number) => {
    if (lines > 0) {
      play('clear');
      vibrate.mark();
      if (cleared.some((x) => x.gem)) setTimeout(() => play('button'), 260);
      setFx({ key: Date.now(), cells: cleared });
    } else {
      play('place');
      vibrate.tap();
    }
  };

  function place(k: number, r: number, c: number) {
    setHint(null);
    if (level && board) {
      const id = level.pieces[k];
      const res = placePiece(board.cells, board.gems, id, r, c, level.fabrics[k], board.pins);
      celebrate(res.cleared, res.lines.length);
      // level cheers: the moments worth shouting about
      const got = res.cleared.filter((x) => x.gem).length;
      if (id === SCISSORS) cheer(got ? `Snip! ✂️ ${got > 1 ? `×${got} buttons` : ''}` : 'Snip! ✂️');
      else if (res.lines.length >= 3) cheer('Triple stitch! 🔥');
      else if (res.lines.length === 2) cheer('Double stitch! ✨');
      else if (res.unpinned.length) cheer('Pin popped! 📌');
      else if (got >= 2) cheer(`${got} buttons! 🔘`);
      const next = [...moves, { piece: k, r, c }];
      setMoves(next);
      if (mode.kind === 'level') saveLevel({ num, moves: next, undos, hints, seconds: secRef.current, tries });
      if (training) setStep((s) => s + 1);
      return;
    }
    if (!game) return;
    const st = endlessPlace(game, k, r, c);
    if (!st) return;
    celebrate(st.result.cleared, st.result.lines.length);
    if (st.result.lines.length) {
      const combo = st.game.combo > 1 ? ` · Combo ×${st.game.combo}` : '';
      setPop({ key: Date.now(), text: st.allClear ? `+${st.points} · All clear!` : `+${st.points}${combo}` });
    }
    setGame(st.game);
    if (mode.kind === 'endless') saveEndless(st.game);
    else saveDaily(st.game.over ? null : st.game);
  }

  // Dev builds on the web only: lets the browser play-test place pieces through the real rules.
  const placeRef = useRef(place);
  useEffect(() => {
    placeRef.current = place;
  });
  useEffect(() => {
    if (!__DEV__ || Platform.OS !== 'web') return;
    const g = globalThis as unknown as { __qw?: object };
    g.__qw = { level: () => level, place: (k: number, r: number, c: number) => placeRef.current(k, r, c) };
    return () => {
      delete g.__qw;
    };
  }, [level]);

  // ---------- level buttons ----------
  const undo = () => {
    if (!moves.length) return;
    const next = moves.slice(0, -1);
    setMoves(next);
    setUndos(undos + 1);
    setHint(null);
    play('lift');
    saveLevel({ num, moves: next, undos: undos + 1, hints, seconds: secRef.current, tries });
  };
  const restart = (moreTime = false) => {
    const t = moreTime ? tries + 1 : tries;
    setMoves([]);
    setHint(null);
    setTries(t);
    secRef.current = 0;
    setSeconds(0);
    finished.current = false;
    if (mode.kind === 'level') saveLevel({ num, moves: [], undos, hints, seconds: 0, tries: t });
  };
  const askHint = () => {
    if (!level || !board) return;
    const answer = level.answer;
    const onPath = moves.length < answer.length && moves.every((m, i) => m.piece === answer[i].piece && m.r === answer[i].r && m.c === answer[i].c);
    let m: Move | null = onPath ? answer[moves.length] : null;
    if (!m) {
      const way = solveFrom(board.cells, board.gems, pieces, level.goal, 80000, board.pins, level.ordered);
      m = way?.[0] ?? null;
    }
    if (!m) {
      setNote('No hint from here: undo a move, or restart for a hint from the start.');
      play('bad');
      return;
    }
    setHint(m);
    setNote('');
    const h = hints + 1;
    setHints(h);
    saveLevel({ num, moves, undos, hints: h, seconds: secRef.current, tries });
  };

  // ---------- endless buttons ----------
  const newGame = () => {
    const g = newEndless(Math.floor(Math.random() * 2 ** 31));
    setGame(g);
    setRescued(false);
    saveEndless(g);
  };
  const doRescue = () => {
    if (!game) return;
    const g = rescue(game);
    if (!g) return;
    setGame(g);
    setRescued(true);
    saveEndless(g);
    play('button');
  };
  const shareDaily = () => {
    if (!game) return;
    Share.share({ message: `🧵 Quiltwork daily quilt ${todayKey()}: ${game.score} points, ${game.lines} lines stitched. Can you beat it?` }).catch(() => {});
  };

  // ---------- glow targets ----------
  const glowMove = target ?? hint;
  const glowCells = glowMove && level!.pieces[glowMove.piece] === SCISSORS ? [glowMove.r * N + glowMove.c] : glowMove ? SHAPE[level!.pieces[glowMove.piece]].cells.map(([dr, dc]) => (glowMove.r + dr) * N + glowMove.c + dc) : null;

  const ghostView = ghost && dragK !== null ? { cells: SHAPE[pieces[dragK] ?? 'o1']?.cells.map(([dr, dc]) => (ghost.r + dr) * N + ghost.c + dc) ?? [], ok: ghost.ok, fabric: fabrics[dragK], snip: pieces[dragK] === SCISSORS } : null;
  const willClear = useMemo(() => {
    if (!ghost?.ok || dragK === null || !pieces[dragK]) return null;
    const res = placePiece(cells, gems, pieces[dragK]!, ghost.r, ghost.c, 1);
    return new Set(res.lines.flatMap((li) => (li < N ? Array.from({ length: N }, (_, c) => li * N + c) : Array.from({ length: N }, (_, r) => r * N + li - N))).filter((i) => cells[i] !== -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost, dragK]);

  // ---------- header ----------
  const title = mode.kind === 'level' ? `Level ${num}` : mode.kind === 'training' ? 'Training' : mode.kind === 'endless' ? 'Endless' : 'Daily quilt';
  const patchesLeft = cells.filter((v) => v > 0).length;
  const goalText = level
    ? level.goal === 'gems'
      ? `Buttons left: ${gemsLeft(gems)}`
      : `Clear the hoop: ${patchesLeft} patch${patchesLeft === 1 ? '' : 'es'} left`
    : `Score ${game!.score}  ·  Best ${mode.kind === 'endless' ? Math.max(save.best, game!.score) : Math.max(save.daily.last === todayKey() ? save.daily.score : 0, game!.score)}`;

  const header = (
    <View style={styles.top}>
      <IconBtn icon="‹" label="Back" onPress={onBack} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={T.h2}>{title}</Text>
          {level?.boss ? <Text style={[styles.hard, styles.boss]}>👑 GRAND</Text> : level?.hard ? <Text style={styles.hard}>HARD</Text> : null}
        </View>
      </View>
      <TurnBtn />
    </View>
  );

  const goal = (
    <View style={styles.goal}>
      <Text style={styles.goalText} accessibilityLiveRegion="polite">
        {level ? (level.goal === 'gems' ? '🔘 ' : '🧵 ') : '⭐ '}
        {goalText}
      </Text>
      {level?.ordered ? <Text style={styles.chip}>➡️ In order</Text> : null}
      {pins && pins.some(Boolean) ? <Text style={styles.chip}>📌 {pins.filter(Boolean).length}</Text> : null}
      {limit ? <Text style={[styles.clock, limit - seconds <= 10 && styles.clockLow]}>⏱ {fmt(limit - seconds)}</Text> : null}
      {game && game.combo > 1 ? <Text style={styles.combo}>Combo ×{game.combo}</Text> : null}
    </View>
  );

  const coachBox = coach ? (
    <View style={styles.coach} accessibilityLiveRegion="polite">
      <Text style={styles.coachText}>🧵 {coach.say}</Text>
      {coach.do === 'next' ? <Btn title="Next" onPress={() => setStep(step + 1)} style={{ marginTop: 8, minHeight: 44, paddingVertical: 8 }} /> : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <Text
        style={styles.skip}
        accessibilityRole="button"
        onPress={() => {
          markIntroSeen();
          onLevel(1);
        }}>
        Skip training
      </Text>
    </View>
  ) : note ? (
    <Text style={styles.noteBar}>{note}</Text>
  ) : null;

  const actions = isLevel && !training ? (
    <View style={styles.actions}>
      <Btn title="↶ Undo" kind="light" onPress={undo} disabled={!moves.length || won} style={styles.act} />
      <Btn title="↻ Restart" kind="light" onPress={() => restart()} disabled={!moves.length || won} style={styles.act} />
      <Btn title="💡 Hint" kind="light" onPress={askHint} disabled={won || stuck} style={styles.act} />
    </View>
  ) : null;

  const tray = <Tray pieces={pieces} fabrics={fabrics} cell={trayCell} perRow={perRow} width={trayW} dragging={dragK} stuck={fadedSet} glow={target ? target.piece : hint ? hint.piece : null} handlers={handlers} />;
  const boardEl = (
    <View onLayout={measure} style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Board ref={boardRef} cells={cells} gems={gems} pins={pins ?? undefined} cell={cell} ghost={ghostView} willClear={willClear} glow={glowCells} fx={fx} />
      {pop ? (
        <Animated.Text key={pop.key} entering={floatUp} style={styles.pop} pointerEvents="none">
          {pop.text}
        </Animated.Text>
      ) : null}
    </View>
  );

  // ---------- cards ----------
  let card: ReactNode = null;
  if (notice === 'intro') {
    card = (
      <Card title="Welcome to Quiltwork!" text="Drag fabric pieces into the hoop. Fill a row or a column to stitch it away. Want a one-minute guided quilt first?">
        <Btn title="Show me how (1 minute)" onPress={onTraining} />
        <Btn
          title="I know how to play"
          kind="light"
          onPress={() => {
            markIntroSeen();
            setNotice(null);
          }}
        />
      </Card>
    );
  } else if (notice === 'news' && level?.news) {
    card = (
      <Card title={NEWS[level.news].title} text={NEWS[level.news].text}>
        <Btn title="Got it" onPress={() => setNotice(null)} />
      </Card>
    );
  } else if (won && training) {
    card = (
      <Card title="Training complete! 🎉" text="You know everything you need. Level 1 is waiting, and there are 600 quilts to sew.">
        <Btn title="Start level 1" onPress={() => onLevel(1)} />
        <Btn title="Menu" kind="light" onPress={onBack} />
      </Card>
    );
  } else if (won) {
    const short = height < 520;
    const gifts = UNLOCKS.filter((u) => u.stars > starsBefore && u.stars <= totalStars(save));
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, styles.winCard, wide && { maxWidth: 560 }]}>
        <View style={styles.ribbon}>
          <LinearGradient colors={['#E06A80', C.accent, C.accentDark]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <Text style={styles.ribbonText}>{num >= LEVELS ? 'ALL 600 SEWN!' : level?.boss ? 'GRAND QUILT DONE!' : 'QUILT FINISHED!'}</Text>
        </View>
        <View style={styles.starRow} accessible accessibilityLabel={`${stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <Animated.Text key={i} entering={ZoomIn.delay(250 + i * 180).springify()} style={[styles.bigStar, i >= stars && styles.starOff, i === 1 && { marginTop: -8 }]}>
              ★
            </Animated.Text>
          ))}
        </View>
        <View style={styles.statRow}>
          <Stat label="Level" value={String(num)} />
          <Stat label="Undos" value={String(undos)} good={undos <= 2} />
          <Stat label="Hints" value={String(hints)} good={hints === 0} />
        </View>
        {stars < 3 ? <Text style={[T.body, { textAlign: 'center', fontSize: 13 }]}>For three stars: no hints and at most 2 undos.</Text> : null}
        {gifts.map((u) => (
          <Animated.View key={u.name} entering={ZoomIn.delay(700)} style={styles.gift}>
            <Text style={styles.giftText}>🎁 New {u.kind === 'Hoop' ? 'hoop' : 'fabrics'} unlocked: {u.name}</Text>
            <Text style={styles.giftSub}>Pick it in the Sewing basket from the menu</Text>
          </Animated.View>
        ))}
        <View style={{ gap: 10, alignSelf: 'stretch', flexDirection: short || wide ? 'row-reverse' : 'column' }}>
          {num < LEVELS ? <Btn title={`Level ${num + 1}  ▶`} onPress={() => onLevel(num + 1)} style={short || wide ? { flex: 1 } : undefined} /> : null}
          <Btn title="All levels" kind="light" onPress={onLevels} style={short || wide ? { flex: 1 } : undefined} />
        </View>
      </Animated.View>
    );
  } else if (timeUp) {
    card = (
      <Card title="Time’s up!" text="So close. Try again with 25% more time.">
        <Btn title="Try again (+25% time)" onPress={() => restart(true)} />
        <Btn title="All levels" kind="light" onPress={onLevels} />
      </Card>
    );
  } else if (stuck) {
    card = (
      <Card title={pieces.every((p) => !p) ? 'Out of pieces' : 'No piece fits'} text={level?.goal === 'gems' ? `${gemsLeft(gems)} button${gemsLeft(gems) === 1 ? '' : 's'} still on the quilt. Undo and try another spot.` : 'Some patches are still in the hoop. Undo and try another spot.'}>
        <Btn title="↶ Undo" onPress={undo} />
        <Btn title="↻ Restart" kind="light" onPress={() => restart()} />
      </Card>
    );
  } else if (game?.over) {
    const canRescue = mode.kind === 'endless' && !game.rescueUsed && !rescued;
    card =
      mode.kind === 'daily' ? (
        <Card title="Today’s quilt is done!" text={`${game.score} points · ${game.lines} lines stitched\nStreak: ${save.daily.streak} day${save.daily.streak === 1 ? '' : 's'}. A new quilt comes tomorrow.`}>
          <Btn title="Share my score" onPress={shareDaily} />
          <Btn title="Menu" kind="light" onPress={onBack} />
        </Card>
      ) : (
        <Card title="No room left" text={`${game.score} points${game.score >= save.best && game.score > 0 ? ' · a new best!' : ` · best ${save.best}`}`}>
          {canRescue ? <Btn title="Rescue: 3 small pieces (once)" onPress={doRescue} /> : null}
          <Btn title="New quilt" kind={canRescue ? 'light' : 'primary'} onPress={newGame} />
          <Btn title="Menu" kind="light" onPress={onBack} />
        </Card>
      );
  }

  return (
    <Screen>
      <View ref={rootRef} collapsable={false} style={{ flex: 1, paddingBottom: shelf }} onLayout={measure}>
        {wide ? (
          <View style={{ flex: 1, flexDirection: 'row', gap: 20 }}>
            <View style={{ justifyContent: 'center' }}>{boardEl}</View>
            <View style={{ flex: 1, gap: 8 }}>
              {header}
              {coachBox ?? goal}
              <View style={{ flex: 1, justifyContent: 'center' }}>{tray}</View>
              {actions}
            </View>
          </View>
        ) : (
          <View style={{ flex: 1, gap: 8 }}>
            {header}
            {goal}
            {training ? coachBox : null}
            <View style={{ flex: 1, justifyContent: 'center' }}>{boardEl}</View>
            {!training ? coachBox : null}
            {tray}
            {actions}
          </View>
        )}
        {dragK !== null && pieces[dragK] ? (
          <RNAnimated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, transform: pos.getTranslateTransform(), opacity: 0.95 }}>
            <PieceView id={pieces[dragK]!} size={cell} fabric={fabrics[dragK]} />
          </RNAnimated.View>
        ) : null}
      </View>
      {/* outside the padded box, so the dark layer reaches every edge of the screen */}
      {card ? <Overlay>{card}</Overlay> : null}
    </Screen>
  );
}

function Stat({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, good && { color: C.good }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Card({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.card}>
      <Text style={[T.h2, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[T.body, { textAlign: 'center', lineHeight: 22 }]}>{text}</Text>
      <View style={{ gap: 10, alignSelf: 'stretch', marginTop: 6 }}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hard: { fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF', backgroundColor: C.accent, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  goal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap', minHeight: 36, backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  goalText: { fontFamily: FONT.semi, fontSize: 16, color: C.ink },
  boss: { backgroundColor: C.gold, color: '#3B2A05' },
  chip: { fontFamily: FONT.bold, fontSize: 13, color: C.ink, backgroundColor: '#FFF2C8', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  clock: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  clockLow: { color: C.bad },
  combo: { fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF', backgroundColor: C.gold, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  coach: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, borderWidth: 2, borderColor: C.glow },
  coachText: { fontFamily: FONT.semi, fontSize: 16, color: C.ink, lineHeight: 22 },
  note: { fontFamily: FONT.semi, fontSize: 14, color: C.accent, marginTop: 6 },
  noteBar: { fontFamily: FONT.semi, fontSize: 14, color: C.accent, textAlign: 'center' },
  skip: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textDecorationLine: 'underline', alignSelf: 'flex-end', marginTop: 6, paddingVertical: 4 },
  actions: { flexDirection: 'row', gap: 8 },
  act: { flex: 1, minHeight: 48, paddingVertical: 8, paddingHorizontal: 6 },
  pop: { position: 'absolute', alignSelf: 'center', top: '40%', fontFamily: FONT.bold, fontSize: 26, color: C.accentDark, textShadowColor: '#FFFFFF', textShadowRadius: 6 },
  winCard: { marginTop: 24, paddingTop: 8 },
  ribbon: { alignSelf: 'center', marginTop: -34, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 22, paddingVertical: 8, boxShadow: '0 5px 0 #5E1A29', transform: [{ rotate: '-2deg' }] },
  ribbonText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF', letterSpacing: 1.5 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  bigStar: { fontSize: 44, color: C.gold, textShadowColor: 'rgba(150,100,10,0.35)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  starOff: { color: '#E6DACB', textShadowColor: 'transparent' },
  statRow: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  stat: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 7, alignItems: 'center' },
  statValue: { fontFamily: FONT.bold, fontSize: 18, color: C.ink },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  gift: { alignSelf: 'stretch', borderWidth: 2, borderColor: C.glow, backgroundColor: '#FFF6E0', borderRadius: 14, padding: 8, alignItems: 'center' },
  giftText: { fontFamily: FONT.bold, fontSize: 15, color: '#8A5A0B', textAlign: 'center' },
  giftSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  card: { backgroundColor: C.bgBottom, borderRadius: 26, padding: 22, gap: 10, width: '100%', maxWidth: 420, alignItems: 'center' },
});
