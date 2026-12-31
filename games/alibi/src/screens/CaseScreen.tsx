import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../components/Confetti';
import { Face } from '../components/Face';
import { Grid, type Cell } from '../components/Grid';
import { Btn, IconBtn, Overlay, Screen, T, TurnBtn, useWide } from '../components/ui';
import { accuse, applyMark, CASES, caseFor, dailyCase, emptyMarks, firstCaseWith, intro, nextHint, nextMark, reveal, starsFor, TRAINING, trainingCase, truth, TWIST_ICON, type Case, type Marks, type Suspect, type Twist } from '../engine/alibi';
import { play, vibrate } from '../sound';
import { LinearGradient } from 'expo-linear-gradient';
import { finishCase, finishDaily, getSave, markIntroSeen, progressFor, saveProgress, todayKey, totalStars, useSave, type Progress } from '../store';
import { C, FONT, PENS, UNLOCKS } from '../theme';

export type Puzzle = { kind: 'case'; num: number } | { kind: 'daily' } | { kind: 'training' };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const copy = (p: Progress): Progress => JSON.parse(JSON.stringify(p)) as Progress;

/** The "new!" card for each twist, shown on the first case that has it. */
const NEWS: Record<Twist, { title: string; text: string }> = {
  liar: { title: '🤥 A liar!', text: 'One witness ALWAYS lies. Their words are marked 🤥, and the opposite is true. "Ava was in the Kitchen" from a liar means Ava was NOT in the Kitchen.' },
  liar2: { title: '🤥🤥 Two lies', text: 'The liar talks twice now. Flip BOTH of their statements before you use them.' },
  clock: { title: '⏳ Against the clock', text: 'The thief is getting away! Close the case before the clock runs out. Run out and you start again with 25% more time.' },
  dark: { title: '🌑 Blackout', text: 'The lights are out. You can read only ONE clue at a time: tap a clue to shine your torch on it. Remember what you read!' },
  oneshot: { title: '🎯 One shot', text: 'You get ONE accusation. A wrong one and the thief walks free, so you start the case again. Be sure first!' },
  nohelp: { title: '✍️ No helpers', text: 'No automatic crosses in this case. When you mark ✓, cross out the rest of the row and column yourself.' },
  crowd: { title: '👥 A crowd', text: 'More suspects tonight! A bigger grid, so take it one clue at a time.' },
  boss: { title: '👑 Boss case', text: 'The big one: more suspects, a liar AND a clock. Crack it to earn your badge!' },
};
const TWIST_NAME: Record<Twist, string> = { liar: 'Liar', liar2: 'Two lies', clock: 'Clock', dark: 'Blackout', oneshot: 'One shot', nohelp: 'No helpers', crowd: 'Crowd', boss: 'Boss' };

/** One case: read the clues, fill in the grid, then accuse who, where and with what. */
type Props = { puzzle: Puzzle; onBack: () => void; onNext: (num: number) => void; onTraining: () => void };

export function CaseScreen({ puzzle, onBack, onNext, onTraining }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = useWide();
  // the case itself never changes while this screen is open
  const training = puzzle.kind === 'training';
  const [c] = useState<Case>(() => (puzzle.kind === 'training' ? trainingCase() : puzzle.kind === 'daily' ? dailyCase(todayKey(), new Date().getDay()) : caseFor(puzzle.num)));
  // the training case is never saved: it always starts fresh
  const [p, setP] = useState<Progress>(() => progressFor(c.id, c.n));
  const [coach, setCoach] = useState(0); // training: which coach step we are on
  const step = training ? TRAINING[Math.min(coach, TRAINING.length - 1)] : null;
  const [undo, setUndo] = useState<Marks[]>([]);
  const [hint, setHint] = useState<{ cell: Cell; text: string; clue: number | null; wrong: boolean } | null>(null);
  const [accusing, setAccusing] = useState(false);
  const [pick, setPick] = useState<{ who: number; where: number; what: number }>({ who: -1, where: -1, what: -1 });
  const [note, setNote] = useState<string | null>(null);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [solved, setSolved] = useState<{ stars: number; seconds: number } | null>(null);
  const [intro1, setIntro1] = useState(!save.seenIntro && !training);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(true);
  const [story, setStory] = useState(false); // the full story text is shown on tap
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ink = PENS[save.pen] ?? PENS[0];
  const [starsBefore] = useState(() => totalStars(getSave())); // to celebrate what this case opens
  // ---------- twists ----------
  const has = (t: Twist) => c.tw.includes(t);
  // new twists: a card on the first case that has them (until that case is solved once)
  const [news, setNews] = useState<Twist[]>(() =>
    puzzle.kind === 'case' && !getSave().stars[String(puzzle.num)] ? c.tw.filter((t) => firstCaseWith(t) === puzzle.num && !(t === 'liar' && c.tw.includes('liar2'))) : [],
  );
  const [torch, setTorch] = useState<number | null>(null); // blackout: the one clue you can read
  // the clock: 25% more time after every restart, so it is always fair
  const limit = c.limit ? Math.round(c.limit * 1.25 ** (p.tries ?? 0)) : 0;
  const left = limit ? Math.max(0, limit - p.seconds) : 0;
  const lost: 'time' | 'shot' | null = solved ? null : limit && p.seconds >= limit ? 'time' : has('oneshot') && p.mistakes > 0 ? 'shot' : null;

  // the clock runs only while you are working on the case (not behind a card, not in the background)
  const running = !solved && !intro1 && !paused && active && !news.length && !lost;
  // The latest progress, so the clock can save it. Saving must never happen inside a
  // setState updater: React runs those while drawing, and the save redraws App too.
  const pRef = useRef(p);
  useEffect(() => {
    pRef.current = p;
  }, [p]);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const next = { ...pRef.current, seconds: pRef.current.seconds + 1 };
      pRef.current = next;
      setP(next);
      if (next.seconds % 5 === 0 && !training) saveProgress(next);
    }, 1000);
    return () => clearInterval(id);
  }, [running, training]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(
    () => () => {
      if (noteTimer.current) clearTimeout(noteTimer.current);
    },
    [],
  );

  // the moment a case is lost (clock or one-shot), a sad sound once
  useEffect(() => {
    if (!lost) return;
    play('bad');
    vibrate.bad();
  }, [lost]);
  // a warning tick in the last 10 seconds
  useEffect(() => {
    if (limit && running && left > 0 && left <= 10) play('tap');
  }, [left, limit, running]);

  const flash = (text: string) => {
    setNote(text);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 2200);
  };

  const change = (fn: (q: Progress) => void) => {
    const next = copy(p);
    fn(next);
    pRef.current = next;
    setP(next);
    if (!training) saveProgress(next);
  };

  // dev builds in a browser only: lets the test robot fill the grid, aim the accusation and skip time
  useEffect(() => {
    if (!__DEV__ || Platform.OS !== 'web') return;
    const g = (k: 'sr' | 'st' | 'rt') => Array.from({ length: c.n * c.n }, (_, i) => truth(c, k, Math.floor(i / c.n), i % c.n));
    (globalThis as unknown as { __alibi: unknown }).__alibi = {
      c,
      fill: () => change((q) => void (q.marks = { sr: g('sr'), st: g('st'), rt: g('rt') })),
      aim: () => setPick({ who: c.thief, where: c.room[c.thief], what: c.item[c.thief] }),
      miss: () => setPick({ who: (c.thief + 1) % c.n, where: c.room[c.thief], what: c.item[c.thief] }),
      skip: (sec: number) => change((q) => void (q.seconds += sec)),
    };
  });

  /** Start the case again (after the clock or a one-shot miss), with more time on the clock. */
  const retry = () => {
    setUndo([]);
    setTorch(null);
    setAccusing(false);
    setHint(null);
    setWrongMsg(null);
    change((q) => {
      q.marks = emptyMarks(c.n);
      q.struck = [];
      q.mistakes = 0;
      q.hints = 0;
      q.seconds = 0;
      q.tries = (q.tries ?? 0) + 1;
    });
    play('page');
  };

  const tap = (cell: Cell) => {
    const n = c.n;
    const i = cell.a * n + cell.b;
    // training: only the glowing square can be marked, so every step is learned in order
    if (step) {
      const target = step.cell;
      if (!target) {
        flash(step.accuse ? 'The grid is done. Press Accuse!' : 'Read the coach box, then press Next.');
        return;
      }
      if (target.g !== cell.g || target.a !== cell.a || target.b !== cell.b) {
        flash('Tap the glowing square.');
        vibrate.bad();
        return;
      }
    }
    const nv = nextMark(p.marks[cell.g][i]); // empty → ✕ → ✓ → empty
    setUndo((u) => [...u.slice(-49), JSON.parse(JSON.stringify(p.marks)) as Marks]);
    if (hint && hint.cell.g === cell.g && hint.cell.a === cell.a && hint.cell.b === cell.b) setHint(null);
    // a ✓ crosses out the rest of its row and column when auto-cross is on (always on in training)
    change((q) => {
      q.marks = applyMark(q.marks, n, cell.g, cell.a, cell.b, nv, (save.settings.autoCross && !has('nohelp')) || training);
    });
    play(nv === 1 ? 'check' : nv === -1 ? 'cross' : 'tap');
    vibrate.tap();
    if (step?.cell && nv === step.want) setCoach(coach + 1);
  };

  const doUndo = () => {
    const last = undo[undo.length - 1];
    if (!last) return;
    setUndo((u) => u.slice(0, -1));
    change((q) => {
      q.marks = last;
    });
    play('tap');
  };

  const askHint = () => {
    const h = nextHint(c, p.marks);
    if (!h) {
      flash('The grid is complete. Time to accuse!');
      return;
    }
    // a wrong mark is pointed out for free; real help costs a star
    if (!h.wrong) change((q) => void (q.hints += 1));
    const m = /^Clue (\d+):/.exec(h.text);
    setHint({ cell: { g: h.g, a: h.a, b: h.b }, text: h.wrong ? h.text : `Mark ${h.v === 1 ? ink.yesMark : ink.noMark} in the glowing square. ${h.text}`, clue: m ? Number(m[1]) - 1 : null, wrong: h.wrong });
    play('page');
  };

  const submit = () => {
    const res = accuse(c, pick.who, pick.where, pick.what);
    if (res.solved) {
      const stars = starsFor(p.mistakes, p.hints);
      setAccusing(false);
      setHint(null);
      setSolved({ stars, seconds: p.seconds });
      if (puzzle.kind === 'training') markIntroSeen();
      else if (puzzle.kind === 'daily') finishDaily(stars, p.seconds);
      else finishCase(puzzle.num, stars, p.seconds);
      play('win');
      vibrate.win();
    } else if (training) {
      play('bad');
      setWrongMsg('Not quite. Look at the grid: who has a ✓ under the Ballroom, and which thing is theirs?');
    } else {
      change((q) => void (q.mistakes += 1));
      if (has('oneshot')) return; // the "case lost" card takes over
      play('bad');
      vibrate.bad();
      setWrongMsg(res.right === 2 ? 'Not quite: two of the three are right.' : res.right === 1 ? 'Not quite: only one of the three is right.' : 'None of the three is right. Check the clues again.');
    }
  };

  // what the player beat, said on the win card
  const cheers = solved
    ? [
        has('boss') ? '👑 Boss case cracked!' : null,
        c.lies.length ? `🤥 You saw through ${c.lies.length > 1 ? 'two lies' : 'the lie'}!` : null,
        limit ? `⏳ Beat the clock with ${clock(Math.max(0, limit - solved.seconds))} to spare!` : null,
        has('dark') ? '🌑 Solved in the dark!' : null,
        has('oneshot') ? '🎯 One shot, one hit!' : null,
        has('nohelp') ? '✍️ No helpers needed!' : null,
      ].filter((x): x is string => !!x)
    : [];

  const share = () => {
    const stars = solved ? '⭐'.repeat(solved.stars) : '';
    const what = puzzle.kind === 'daily' ? `the Alibi daily case (${todayKey()})` : `Alibi case ${c.number}`;
    Share.share({ message: `I solved ${what} in ${clock(solved?.seconds ?? p.seconds)} ${stars}. Can you crack it?` }).catch(() => {});
  };

  // ---------- sizes ----------
  const pad = 16;
  const gridBoxW = wide ? width * 0.5 - pad : width - pad * 2;
  // sideways the grid gets the right-hand side; upright it takes at most about half the height, so the clues stay readable
  const gridBoxH = wide ? height - 95 : (height - 170) * 0.5;
  const units = 2 * c.n + 1.25 + 0.15; // cells across (rooms + items + the row heading)
  const unitsDown = 2 * c.n + 1.25 + 0.15;
  const size = Math.max(24, Math.min(46, Math.floor(gridBoxW / units), Math.floor(gridBoxH / unitsDown)));
  const title = puzzle.kind === 'training' ? 'Training case' : puzzle.kind === 'daily' ? 'Daily case' : `Case ${c.number}`;
  const mode = c.mode === 'hard' ? 'Hard' : c.mode === 'medium' ? 'Medium' : 'Easy';
  const short = height < 520; // a phone held sideways: result cards squeeze

  const header = (
    <View style={styles.top}>
      <IconBtn icon="‹" label="Back (your progress is saved)" onPress={onBack} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={T.h2} numberOfLines={1}>
          {title}
        </Text>
        {training ? (
          <Text style={styles.sub} numberOfLines={1}>
            Step {Math.min(coach + 1, TRAINING.length)} of {TRAINING.length} · learn by doing
          </Text>
        ) : (
          <View style={styles.chips} accessible accessibilityLabel={`${mode}, ${limit ? `${clock(left)} left` : `time ${clock(p.seconds)}`}${p.mistakes ? `, ${p.mistakes} wrong` : ''}`}>
            {has('boss') ? (
              <Text style={[styles.chipPill, styles.bossPill]} numberOfLines={1}>
                👑 Boss
              </Text>
            ) : (
              <Text style={[styles.chipPill, c.mode === 'hard' && styles.hardPill]} numberOfLines={1}>
                {c.setting.icon} {mode}
              </Text>
            )}
            {limit ? (
              <Text style={[styles.chipPill, left <= 30 && styles.hurryPill]} numberOfLines={1}>⏳ {clock(left)}</Text>
            ) : (
              <Text style={styles.chipPill}>⏱ {clock(p.seconds)}</Text>
            )}
            {p.mistakes ? <Text style={[styles.chipPill, { color: C.bad }]}>✕ {p.mistakes}</Text> : null}
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TurnBtn />
        <IconBtn icon="⏸" label="Pause" onPress={() => setPaused(true)} />
      </View>
    </View>
  );

  /** The thief behind bars, for the solved card. */
  const caught = (size: number) => (
    <Animated.View entering={ZoomIn.delay(700).springify()} style={styles.caught}>
      <Face s={c.suspects[c.thief]} size={size} badge={false} />
      <View style={[StyleSheet.absoluteFill, styles.bars]}>
        {[0, 1, 2, 3].map((i) => (
          <LinearGradient key={i} colors={['#F2F4F8', '#8A92A4', '#3E4456']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bar} />
        ))}
      </View>
    </Animated.View>
  );

  const legend = (
    <View style={styles.legend}>
      <Pressable accessibilityRole="button" accessibilityLabel={intro(c)} onPress={() => setStory(!story)}>
        <Text style={styles.story} numberOfLines={story ? undefined : 2}>
          {intro(c)}
        </Text>
      </Pressable>
      <View style={styles.legendRow}>
        {c.suspects.map((s, i) => (
          <View key={i} style={styles.chip}>
            <Face s={s} size={30} badge={false} />
            <Text style={styles.chipText}>{s.name}</Text>
          </View>
        ))}
      </View>
      <View style={styles.legendRow}>
        {c.rooms.map((r, i) => (
          <Text key={i} style={styles.chipText}>
            {r.icon} {r.name}
          </Text>
        ))}
      </View>
      <View style={styles.legendRow}>
        {c.items.map((t, i) => (
          <Text key={i} style={styles.chipText}>
            {t.icon} {t.name}
          </Text>
        ))}
      </View>
    </View>
  );

  const clues = (
    <View style={styles.clues}>
      {c.tw.length ? (
        <View style={styles.twistRow}>
          {c.tw.map((t) => (
            <Text key={t} style={[styles.twistChip, t === 'boss' && styles.bossPill]}>
              {TWIST_ICON[t]} {TWIST_NAME[t]}
            </Text>
          ))}
        </View>
      ) : null}
      {c.lies.length ? <Text style={styles.liarNote}>🤥 {c.liar[0].toUpperCase() + c.liar.slice(1)} always lies: the opposite of their words is true.</Text> : null}
      <Text style={styles.cluesTitle}>{has('dark') ? 'Clues · tap one to shine your torch, tap again to cross it off' : 'Clues · tap one to cross it off'}</Text>
      {c.texts.map((t0, i) => {
        const struck = p.struck.includes(i);
        const hidden = has('dark') && torch !== i && !struck;
        const t = hidden ? '🌑 · · · (tap to read)' : t0;
        const lit = training ? step?.clue === i : hint?.clue === i;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Clue ${i + 1}: ${t}${struck ? ' (crossed off)' : ''}`}
            onPress={() => {
              // blackout: the first tap only lights the clue up
              if (hidden) {
                setTorch(i);
                play('page');
                return;
              }
              change((q) => {
                q.struck = struck ? q.struck.filter((x) => x !== i) : [...q.struck, i];
              });
              play('tap');
            }}
            style={[styles.clue, lit && styles.clueLit, hidden && styles.clueDark, c.lies.includes(i) && !hidden && styles.clueLie]}>
            <Text style={styles.clueNum}>{i + 1}</Text>
            <Text style={[styles.clueText, struck && styles.struck, hidden && { color: '#8A8296' }]}>{t}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  const tools = (
    <View style={styles.tools}>
      {training ? null : (
        <>
          <IconBtn icon="↶" label="Undo" onPress={doUndo} disabled={undo.length === 0} />
          <IconBtn icon="?" label="Hint (costs a star)" onPress={askHint} />
        </>
      )}
      <Btn
        title="Accuse"
        onPress={() => {
          if (step && !step.accuse) {
            flash('First follow the coach and fill in the grid.');
            return;
          }
          setWrongMsg(null);
          setAccusing(true);
        }}
        style={{ flex: 1 }}
      />
    </View>
  );

  const coachBox = step ? (
    <Animated.View key={coach} entering={FadeInDown.duration(200)} style={styles.coach}>
      <Text style={styles.coachTitle}>🕵️ Coach</Text>
      <Text style={styles.coachText}>{step.text}</Text>
      <View style={styles.coachRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Skip the training" hitSlop={8} onPress={onBack}>
          <Text style={styles.coachSkip}>Skip training</Text>
        </Pressable>
        {!step.cell && !step.accuse ? <Btn title="Next" onPress={() => setCoach(coach + 1)} style={{ paddingVertical: 8, minWidth: 110 }} /> : null}
      </View>
    </Animated.View>
  ) : null;

  const hintBox = coachBox ?? (hint ? (
    <Animated.View entering={FadeInDown.duration(180)} style={[styles.hintBox, hint.wrong && { borderColor: C.bad }]}>
      <Text style={styles.hintText}>{hint.text}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Close hint" hitSlop={10} onPress={() => setHint(null)}>
        <Text style={styles.hintClose}>✕</Text>
      </Pressable>
    </Animated.View>
  ) : null);

  // card buttons: stacked upright, side by side sideways (so they stay on screen)
  const actions = (...btns: ReactNode[]) => <View style={wide ? styles.actionsRow : styles.actionsCol}>{btns}</View>;
  const fill = wide ? { flex: 1 } : undefined;

  const grid = <Grid c={c} marks={p.marks} hint={step ? (step.cell ?? null) : (hint?.cell ?? null)} size={size} onTap={tap} pen={training ? 0 : undefined} />;

  return (
    <Screen>
      {header}
      {wide ? (
        // sideways: story, clues, hint and buttons on the left; the grid gets the whole height on the right
        <View style={{ flex: 1, flexDirection: 'row', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8, gap: 10 }}>
              {legend}
              {clues}
            </ScrollView>
            {hintBox ? <View style={{ paddingTop: 6 }}>{hintBox}</View> : null}
            {tools}
          </View>
          <View style={{ width: gridBoxW, justifyContent: 'center' }}>{grid}</View>
        </View>
      ) : (
        <>
          {/* upright: the story and clues scroll; the grid stays in place right above the buttons */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8, gap: 10 }} showsVerticalScrollIndicator={false}>
            {legend}
            {clues}
          </ScrollView>
          <View style={{ paddingTop: 8, gap: 6 }}>
            {hintBox}
            {grid}
          </View>
          {tools}
        </>
      )}

      {note ? (
        <View pointerEvents="none" style={styles.noteWrap}>
          <Animated.Text entering={FadeInDown.duration(160)} style={styles.note}>
            {note}
          </Animated.Text>
        </View>
      ) : null}

      {/* who, where, with what */}
      {accusing && !lost ? (
        <Overlay back="rgba(20,18,30,0.55)">
          <Animated.View entering={ZoomIn.duration(220)} style={[styles.card, wide && styles.cardWide]}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Make your accusation</Text>
            <Text style={[styles.pickLabel, wide && { marginTop: 6 }]}>Who took {c.treasure}?</Text>
            <View style={styles.pickRow}>
              {c.suspects.map((s, i) => (
                <Choice key={i} on={pick.who === i} label={s.name} onPress={() => {
                    setWrongMsg(null);
                    setPick({ ...pick, who: i });
                  }} face={s} />
              ))}
            </View>
            <Text style={[styles.pickLabel, wide && { marginTop: 6 }]}>Where were they?</Text>
            <View style={styles.pickRow}>
              {c.rooms.map((r, i) => (
                <Choice key={i} on={pick.where === i} label={`${r.icon} ${r.name}`} onPress={() => {
                    setWrongMsg(null);
                    setPick({ ...pick, where: i });
                  }} />
              ))}
            </View>
            <Text style={[styles.pickLabel, wide && { marginTop: 6 }]}>What did they carry?</Text>
            <View style={styles.pickRow}>
              {c.items.map((t, i) => (
                <Choice key={i} on={pick.what === i} label={`${t.icon} ${t.name}`} onPress={() => {
                    setWrongMsg(null);
                    setPick({ ...pick, what: i });
                  }} />
              ))}
            </View>
            {wrongMsg ? (
              <Animated.Text key={p.mistakes} entering={ZoomIn.duration(180)} style={styles.wrong}>
                {wrongMsg}
              </Animated.Text>
            ) : null}
            {actions(
              <Btn key="a" title="Accuse!" disabled={pick.who < 0 || pick.where < 0 || pick.what < 0} onPress={submit} style={fill} />,
              <Btn key="k" title="Keep investigating" kind="light" onPress={() => setAccusing(false)} style={fill} />,
            )}
            <Text style={[T.body, { textAlign: 'center', fontSize: 13, marginTop: 8 }]}>{training ? 'In training, a wrong guess costs nothing.' : has('oneshot') ? '🎯 One shot: a wrong accusation loses the case!' : 'A wrong accusation costs a star.'}</Text>
          </Animated.View>
        </Overlay>
      ) : null}

      {/* paused */}
      {paused ? (
        <Overlay back="rgba(20,18,30,0.55)">
          <Animated.View entering={ZoomIn.duration(200)} style={[styles.card, wide && styles.cardWide]}>
            <Text style={[T.h2, { textAlign: 'center', marginBottom: 12 }]}>Paused</Text>
            <Btn title="Resume" onPress={() => setPaused(false)} />
            <Btn
              title="Clear the grid"
              kind="light"
              onPress={() => {
                setUndo((u) => [...u.slice(-49), JSON.parse(JSON.stringify(p.marks)) as Marks]);
                change((q) => {
                  q.marks = { sr: q.marks.sr.map(() => 0), st: q.marks.st.map(() => 0), rt: q.marks.rt.map(() => 0) };
                  q.struck = [];
                });
                setHint(null);
                setPaused(false);
              }}
              style={{ marginTop: 10 }}
            />
            <Btn title="Leave the case" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
            <Text style={[T.body, { textAlign: 'center', fontSize: 13, marginTop: 10 }]}>Your marks are saved, so you can come back any time.</Text>
          </Animated.View>
        </Overlay>
      ) : null}

      {/* solved */}
      {solved && training ? (
        <Overlay back="rgba(20,18,30,0.6)">
          <Confetti />
          <Animated.View entering={ZoomIn.duration(300)} style={[styles.card, wide && styles.cardWide]}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Training complete!</Text>
            <Text style={styles.reveal}>{reveal(c)}</Text>
            <Text style={[styles.rule, wide && styles.ruleWide]}>🔍 Every case works like this: read a clue, mark ✓ or ✕, and when a row has only one empty square left, that one is the answer.</Text>
            <Text style={[styles.rule, wide && styles.ruleWide]}>🔗 Combine facts: a person and a thing in the same room belong together.</Text>
            <Text style={[styles.rule, wide && styles.ruleWide]}>💡 Stuck in a real case? The ? button shows the next square and why (it costs a star).</Text>
            {actions(<Btn key="s" title="Start case 1" onPress={() => onNext(1)} style={fill} />, <Btn key="m" title="Menu" kind="light" onPress={onBack} style={fill} />)}
          </Animated.View>
        </Overlay>
      ) : solved ? (
        <Overlay back="rgba(20,18,30,0.6)">
          <Confetti />
          <Animated.View entering={ZoomIn.duration(300)} style={[styles.card, styles.winCard, wide && styles.cardWide]}>
            <View style={styles.ribbon}>
              <LinearGradient colors={['#D9585C', C.accent, C.accentDark]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
              <Text style={styles.ribbonText}>CASE CLOSED!</Text>
            </View>
            <View style={styles.starRow} accessible accessibilityLabel={`${solved.stars} of 3 stars`}>
              {[0, 1, 2].map((i) => (
                <Animated.Text key={i} entering={ZoomIn.delay(250 + i * 180).springify()} style={[styles.bigStar, i >= solved.stars && styles.starOff, i === 1 && { marginTop: -8 }]}>
                  ★
                </Animated.Text>
              ))}
              {short ? caught(50) : null}
            </View>
            {short ? null : caught(84)}
            <Text style={[styles.reveal, short && { fontSize: 14, marginBottom: 4 }]}>{reveal(c)}</Text>
            <View style={styles.statRow}>
              <Stat label="Time" value={clock(solved.seconds)} />
              <Stat label="Hints" value={String(p.hints)} good={p.hints === 0} />
              <Stat label="Wrong" value={String(p.mistakes)} good={p.mistakes === 0} />
            </View>
            {/* sideways the cheers share a line, so the buttons stay on the screen */}
            <View style={short ? styles.cheerRow : null}>
              {cheers.map((t) => (
                <Text key={t} style={styles.cheer}>
                  {t}
                </Text>
              ))}
            </View>
            {solved.stars < 3 ? <Text style={[T.body, { textAlign: 'center', fontSize: 13, marginTop: 6 }]}>No hints and no wrong accusation for 3 stars.</Text> : null}
            {UNLOCKS.filter((u) => u.stars > starsBefore && u.stars <= totalStars(save)).map((u) => (
              <Animated.View key={u.name} entering={ZoomIn.delay(700)} style={styles.unlock}>
                <Text style={styles.unlockText}>🎁 New {u.kind.toLowerCase()} unlocked: {u.name}</Text>
                <Text style={styles.unlockSub}>Pick it in the Office from the menu</Text>
              </Animated.View>
            ))}
            {actions(
              puzzle.kind === 'case' && puzzle.num < CASES ? <Btn key="n" title={`Next case (${puzzle.num + 1})`} onPress={() => onNext(puzzle.num + 1)} style={fill} /> : null,
              <Btn key="s" title="Share" kind="light" onPress={share} style={fill} />,
              <Btn key="b" title={puzzle.kind === 'daily' ? 'Menu' : 'All cases'} kind="light" onPress={onBack} style={fill} />,
            )}
          </Animated.View>
        </Overlay>
      ) : null}

      {/* a new twist: explained once, on the first case that has it */}
      {news.length && !intro1 && !solved ? (
        <Overlay back="rgba(20,18,30,0.55)">
          <Animated.View key={news[0]} entering={ZoomIn.duration(260)} style={[styles.card, wide && styles.cardWide]}>
            <Text style={styles.newTag}>NEW!</Text>
            <Text style={[T.h2, { textAlign: 'center' }]}>{NEWS[news[0]].title}</Text>
            <Text style={[styles.rule, { textAlign: 'center' }]}>{NEWS[news[0]].text}</Text>
            <Btn
              title={news.length > 1 ? 'Next' : "Let's go!"}
              onPress={() => {
                setNews(news.slice(1));
                play('page');
              }}
              style={{ marginTop: 14 }}
            />
          </Animated.View>
        </Overlay>
      ) : null}

      {/* the clock ran out, or the one shot missed */}
      {lost ? (
        <Overlay back="rgba(20,18,30,0.6)">
          <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, wide && styles.cardWide]}>
            <Text style={[T.h2, { textAlign: 'center' }]}>{lost === 'time' ? '⏳ Time is up!' : '🎯 Wrong person!'}</Text>
            <Text style={[styles.rule, { textAlign: 'center' }]}>{lost === 'time' ? 'The thief slipped away into the night.' : 'The real thief laughs and walks out the door.'}</Text>
            <Text style={[styles.rule, { textAlign: 'center' }]}>{limit ? `Try again with more time: ${clock(Math.round(c.limit * 1.25 ** ((p.tries ?? 0) + 1)))} on the clock.` : 'Try again: read every clue before you accuse.'}</Text>
            {actions(<Btn key="r" title="Try again" onPress={retry} style={fill} />, <Btn key="b" title="All cases" kind="light" onPress={onBack} style={fill} />)}
          </Animated.View>
        </Overlay>
      ) : null}

      {/* first time here without the training: offer it (it teaches by doing, in about a minute) */}
      {intro1 ? (
        <Overlay back="rgba(20,18,30,0.55)">
          <Animated.View entering={FadeIn.duration(250)} style={[styles.card, wide && styles.cardWide]}>
            <Text style={[T.h2, { textAlign: 'center' }]}>New to Alibi?</Text>
            <Text style={styles.rule}>🕵️ A coach walks you through a small case, one square at a time. It takes about a minute.</Text>
            <Btn title="Show me how (1 minute)" onPress={onTraining} style={{ marginTop: 14 }} />
            <Btn
              title="I know how to play"
              kind="light"
              onPress={() => {
                markIntroSeen();
                setIntro1(false);
              }}
              style={{ marginTop: 10 }}
            />
          </Animated.View>
        </Overlay>
      ) : null}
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

function Choice({ on, label, onPress, face }: { on: boolean; label: string; onPress: () => void; face?: Suspect }) {
  const wide = useWide(); // sideways: tighter, so five suspects fit in one row
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={() => {
        play('tap');
        onPress();
      }}
      style={[styles.choice, wide && { paddingHorizontal: 7, gap: 4 }, on && styles.choiceOn]}>
      {face ? <Face s={face} size={wide ? 24 : 28} badge={false} /> : null}
      <Text style={[styles.choiceText, wide && { fontSize: 13 }, on && { color: '#FFFFFF' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bossPill: { backgroundColor: '#3B2F5C', color: '#FFD86B' },
  hurryPill: { backgroundColor: '#FCE3E1', color: '#B3261E' },
  twistRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  twistChip: { fontFamily: FONT.bold, fontSize: 12, color: '#3B2F5C', backgroundColor: '#ECE6FA', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  liarNote: { fontFamily: FONT.bold, fontSize: 13, color: '#8A3B12', marginBottom: 6 },
  clueDark: { backgroundColor: '#2A2536' },
  clueLie: { borderWidth: 1.5, borderColor: '#E59A5C', borderStyle: 'dashed' },
  cheer: { fontFamily: FONT.bold, fontSize: 14, color: '#3B2F5C', textAlign: 'center', marginTop: 4 },
  newTag: { alignSelf: 'center', fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF', backgroundColor: C.accent, paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', marginBottom: 6, letterSpacing: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  sub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  legend: { backgroundColor: C.paper, borderRadius: 16, padding: 12, gap: 6, borderWidth: 1, borderColor: C.line },
  story: { fontFamily: FONT.body, fontSize: 14, color: C.ink, lineHeight: 20 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipText: { fontFamily: FONT.semi, fontSize: 13, color: C.ink },
  clues: { backgroundColor: C.card, borderRadius: 16, padding: 10, paddingLeft: 14, gap: 2, borderLeftWidth: 4, borderLeftColor: 'rgba(181,54,58,0.55)', boxShadow: '0 3px 0 rgba(60,50,40,0.12)' },
  cluesTitle: { fontFamily: FONT.semi, fontSize: 12, color: C.soft, marginBottom: 2, marginLeft: 4 },
  clue: { flexDirection: 'row', gap: 8, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 10 },
  clueLit: { backgroundColor: 'rgba(58,111,216,0.12)' },
  clueNum: { fontFamily: FONT.bold, fontSize: 14, color: C.accent, width: 20, textAlign: 'right' },
  clueText: { flex: 1, fontFamily: FONT.body, fontSize: 15, color: C.ink, lineHeight: 21 },
  struck: { textDecorationLine: 'line-through', color: '#A29C93' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  hintBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#EEF3FF', borderColor: C.hint, borderWidth: 1.5, borderRadius: 14, padding: 10 },
  hintText: { flex: 1, fontFamily: FONT.semi, fontSize: 14, color: C.ink, lineHeight: 19 },
  hintClose: { fontFamily: FONT.bold, fontSize: 16, color: C.soft },
  noteWrap: { position: 'absolute', left: 0, right: 0, top: '40%', alignItems: 'center' },
  note: { backgroundColor: 'rgba(31,36,51,0.92)', color: '#FFFFFF', fontFamily: FONT.semi, fontSize: 15, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 14, overflow: 'hidden', maxWidth: '86%', textAlign: 'center' },
  cardWide: { maxWidth: 640, padding: 14, paddingHorizontal: 20 },
  card: { backgroundColor: C.card, borderRadius: 26, padding: 20, width: '100%', maxWidth: 460, alignSelf: 'center' },
  pickLabel: { fontFamily: FONT.semi, fontSize: 15, color: C.soft, marginTop: 12, marginBottom: 6 },
  pickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#F1ECE3', minHeight: 40 },
  choiceOn: { backgroundColor: C.accent },
  choiceText: { fontFamily: FONT.semi, fontSize: 14, color: C.ink },
  winCard: { marginTop: 26, paddingTop: 6 },
  ribbon: { alignSelf: 'center', marginTop: -30, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 22, paddingVertical: 8, boxShadow: '0 5px 0 #5A161A', transform: [{ rotate: '-2deg' }] },
  ribbonText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF', letterSpacing: 2 },
  caught: { alignSelf: 'center', borderRadius: 999, overflow: 'hidden', marginBottom: 6, marginLeft: 4 },
  bars: { flexDirection: 'row', justifyContent: 'space-evenly' },
  bar: { width: 4, height: '100%' },
  cheerRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 4 },
  bigStar: { fontSize: 44, color: C.gold, textShadowColor: 'rgba(150,100,10,0.35)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  starOff: { color: '#E2DACB', textShadowColor: 'transparent' },
  statRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: '#F5EFE5', borderRadius: 14, paddingVertical: 7, alignItems: 'center' },
  statValue: { fontFamily: FONT.bold, fontSize: 18, color: C.ink },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  unlock: { marginTop: 10, borderWidth: 2, borderColor: C.gold, backgroundColor: '#FFF6E0', borderRadius: 14, padding: 8, alignItems: 'center' },
  unlockText: { fontFamily: FONT.bold, fontSize: 15, color: '#8A5A0B' },
  unlockSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  chips: { flexDirection: 'row', gap: 6, marginTop: 2 },
  chipPill: { fontFamily: FONT.semi, fontSize: 12, color: C.ink, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  hardPill: { backgroundColor: C.accent, color: '#FFFFFF' },
  stars: { fontSize: 40, color: C.gold, textAlign: 'center', marginVertical: 6, letterSpacing: 4 },
  reveal: { fontFamily: FONT.semi, fontSize: 16, color: C.ink, textAlign: 'center', marginBottom: 8, lineHeight: 22 },
  wrong: { fontFamily: FONT.bold, fontSize: 15, color: C.bad, textAlign: 'center', marginTop: 12 },
  coach: { backgroundColor: '#FFF7E0', borderColor: C.gold, borderWidth: 2, borderRadius: 16, padding: 12, gap: 6 },
  coachTitle: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark },
  coachText: { fontFamily: FONT.semi, fontSize: 15, color: C.ink, lineHeight: 21 },
  coachRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 36 },
  coachSkip: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textDecorationLine: 'underline', paddingVertical: 6 },
  actionsCol: { gap: 10, marginTop: 14 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  ruleWide: { marginTop: 4, fontSize: 14, lineHeight: 19 },
  rule: { fontFamily: FONT.body, fontSize: 15, color: C.ink, marginTop: 10, lineHeight: 21 },
});
