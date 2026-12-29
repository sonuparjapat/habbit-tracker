import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '../components/Confetti';
import type { Spot } from '../components/paint';
import { Beast, PaperSteps, PaperStill, PaperView, Table } from '../components/PaperView';
import { Btn, IconBtn, Overlay, Stat, T } from '../components/ui';
import { build, sheet, type Built, type Op } from '../engine/paper';
import { dailyLevel, LEVELS, levelFor, placeRight, rushRound, starsFor, tapRight, WORLDS, type Round } from '../engine/levels';
import { NEWS } from '../news';
import { play, vibrate } from '../sound';
import { failLevel, finishDaily, finishLevel, finishRush, fuseFor, getSave, heartsFor, markSeen, todayKey, totalStars, turnScreen, useSave } from '../store';
import { ANIMALS, C, FONT, UNLOCKS } from '../theme';

export type Mode = { kind: 'level'; num: number; coach?: boolean } | { kind: 'daily' } | { kind: 'rush' };
type Props = { mode: Mode; onBack: () => void; onLevel: (num: number) => void; onLevels: () => void; onPapers: () => void };
type Final = { kind: 'win' | 'fail' | 'rush'; stars: number; right: number; time: number; record: boolean; gifts: { kind: string; name: string }[] };
type Cell = { x: number; y: number };

const RUSH_TIME = 60;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
const flat = (n: number): Built => ({ n, ops: [], states: [sheet(n)], holes: [], layers: [] });

export function GameScreen({ mode, onBack, onLevel, onLevels, onPapers }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const num = mode.kind === 'level' ? mode.num : 0;
  const rush = mode.kind === 'rush';
  const coachOn = num === 1 && ((mode.kind === 'level' && !!mode.coach) || !getSave().seenIntro);
  const lv = useMemo(() => (mode.kind === 'level' ? levelFor(mode.num) : mode.kind === 'daily' ? dailyLevel(todayKey()) : null), [mode]);
  const [seed, setSeed] = useState(() => Date.now() % 100000);
  const [idx, setIdx] = useState(0); // which paper of the level (in a rush: the score decides)
  const [score, setScore] = useState(0);
  const [base, setBase] = useState(0); // the score when this paper was dealt (a rush gets harder with it)
  const [tryId, setTryId] = useState(0);
  const round: Round = useMemo(() => (lv ? lv.rounds[Math.min(idx, lv.rounds.length - 1)] : rushRound(base, seed + idx)), [lv, idx, base, seed]);
  const { paper, ask } = round;
  const steps = paper.ops.length;

  const [phase, setPhase] = useState<'news' | 'watch' | 'answer' | 'reveal' | 'done'>(() => (lv?.news && !getSave().seen.includes(lv.news) ? 'news' : 'watch'));
  const [hearts0, setHearts0] = useState(() => (num ? heartsFor(num) : 3));
  const [slips, setSlips] = useState(0);
  const [peeked, setPeeked] = useState(false); // in this level
  const [peek, setPeek] = useState<'no' | 'open' | 'back' | 'replay'>('no');
  const [results, setResults] = useState<boolean[]>([]);
  const [spots, setSpots] = useState<Cell[]>([]);
  const [chosen, setChosen] = useState(-1);
  const [ok, setOk] = useState<boolean | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [paused, setPaused] = useState(false);
  const [final, setFinal] = useState<Final | null>(null);
  const [starsBefore] = useState(() => totalStars(getSave()));
  const [left, setLeft] = useState(RUSH_TIME); // the rush clock
  const fuseTime = round.time * (num ? fuseFor(num) : 1);
  const [fuse, setFuse] = useState(1);
  const spent = useRef(0); // seconds spent answering
  const hasFuse = !!lv?.fuse;
  const hearts = hearts0 - slips;

  // the paper folded but not yet punched, for "you hold the punch"
  const folded = useMemo(() => build(paper.n, paper.ops.filter((o) => o.k !== 'punch')), [paper]);
  const mine = useMemo(() => {
    if (ask !== 'place') return null;
    const ops: Op[] = [...folded.ops, ...spots.map((s) => ({ k: 'punch' as const, ...s, shape: round.shape }))];
    return build(paper.n, ops);
  }, [ask, folded, spots, round.shape, paper.n]);
  const blank = useMemo(() => flat(paper.n), [paper.n]);

  // ---- browser play-tests (dev builds only) read the answer ----
  useEffect(() => {
    if (__DEV__ && Platform.OS === 'web') (globalThis as { __snip?: unknown }).__snip = { round, phase, final, idx, hurry: () => setLeft(2) };
  }, [round, phase, final, idx]);

  // ---- clocks: the fuse of one paper, and the minute of a rush ----
  const ticking = phase === 'answer' && !paused && !final;
  useEffect(() => {
    if (!ticking) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      spent.current += dt;
      if (hasFuse) setFuse((f) => Math.max(0, f - dt / fuseTime));
      if (rush) setLeft((t) => Math.max(0, t - dt));
    }, 100);
    return () => clearInterval(id);
  }, [ticking, hasFuse, rush, fuseTime]);

  const finish = useCallback(
    (wrongs: number, rightCount: number) => {
      const result = { right: rightCount, time: spent.current, record: false, gifts: [], stars: 0 };
      if (rush) {
        const record = finishRush(rightCount);
        play(record ? 'unlock' : 'lose');
        setFinal({ ...result, kind: 'rush', record });
      } else if (wrongs >= hearts0) {
        if (num) failLevel(num);
        play('lose');
        vibrate.lose();
        setFinal({ ...result, kind: 'fail' });
      } else {
        const stars = starsFor(wrongs + (peeked ? 1 : 0));
        if (num) finishLevel(num, stars, rightCount);
        else finishDaily(stars, rightCount);
        const gifts = UNLOCKS.filter((u) => u.stars > starsBefore && u.stars <= totalStars(getSave()));
        play('win');
        vibrate.win();
        for (let i = 0; i < stars; i++) setTimeout(() => play('star'), 350 + i * 180);
        if (gifts.length) setTimeout(() => play('unlock'), 1000);
        setFinal({ ...result, kind: 'win', stars, gifts });
      }
      setPhase('done');
    },
    [rush, hearts0, num, peeked, starsBefore],
  );

  const answer = useCallback(
    (good: boolean, late = false) => {
      setOk(good);
      setTimeUp(late);
      setPeek('no');
      setPhase('reveal');
      if (good) vibrate.soft();
    },
    [],
  );
  // the fuse or the minute ran out
  const out = ticking && ((hasFuse && fuse <= 0) || (rush && left <= 0));
  useEffect(() => {
    if (!out) return;
    const id = setTimeout(() => (rush ? finish(0, score) : answer(false, true)), 0);
    return () => clearTimeout(id);
  }, [out, rush, finish, answer, score]);

  const next = useCallback(() => {
    if (final) return;
    const wrongs = slips;
    const count = rush ? score : results.filter(Boolean).length;
    if (!rush && (wrongs >= hearts0 || idx + 1 >= lv!.rounds.length)) return finish(wrongs, count);
    if (rush && left <= 0) return finish(0, score);
    setIdx(idx + 1);
    setBase(score);
    setSpots([]);
    setChosen(-1);
    setOk(null);
    setTimeUp(false);
    setFuse(1);
    setPhase('watch');
  }, [final, slips, rush, score, results, hearts0, idx, lv, left, finish]);

  // once the paper lies open the answer counts
  const [opened, setOpened] = useState(false);
  const onOpened = () => {
    if (phase !== 'reveal' || opened) return;
    setOpened(true);
    const good = !!ok;
    play(good ? 'right' : 'wrong');
    if (!good) vibrate.hit();
    if (good && lv?.boss) setTimeout(() => play('hit'), 150);
    if (rush) {
      if (good) setScore(score + 1);
      setLeft((t) => (good ? Math.min(RUSH_TIME, t + 8) : Math.max(0, t - 6)));
    } else {
      setResults([...results, good]);
      if (!good) setSlips(slips + 1);
    }
  };
  useEffect(() => {
    if (!opened) return;
    // after a right answer the next paper comes by itself; after a wrong one there is time to look
    if (!ok) return;
    const id = setTimeout(() => {
      setOpened(false);
      next();
    }, rush ? 700 : 1250);
    return () => clearTimeout(id);
  }, [opened, ok, rush, next]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') setPaused(true);
    });
    return () => sub.remove();
  }, []);

  const restart = () => {
    setHearts0(num ? heartsFor(num) : 3);
    setIdx(0);
    setScore(0);
    setBase(0);
    setSeed(Date.now() % 100000);
    setSlips(0);
    setPeeked(false);
    setPeek('no');
    setResults([]);
    setSpots([]);
    setChosen(-1);
    setOk(null);
    setTimeUp(false);
    setFinal(null);
    setPaused(false);
    setLeft(RUSH_TIME);
    setFuse(1);
    setOpened(false);
    spent.current = 0;
    setTryId((t) => t + 1);
    setPhase('watch');
  };

  // ---- the paper on the table ----
  const lastFold = paper.ops.findLastIndex((o) => o.k === 'fold');
  const isPlace = ask === 'place', isDetective = ask === 'detective';
  const stageBuilt = isPlace ? (phase === 'answer' || phase === 'reveal' ? mine! : folded) : paper;
  const full = stageBuilt.ops.length;
  const open = phase === 'reveal' || phase === 'done';
  const stageTarget = isDetective ? (open ? full : 0) : phase === 'news' || open ? 0 : peek === 'open' ? lastFold : peek === 'replay' ? 0 : full;
  const speed = save.settings.fast ? 3 : rush ? 2.6 : coachOn && idx === 0 ? 1 : 1.7;
  const stageDone = () => {
    if (phase === 'watch') setPhase('answer');
    else if (phase === 'reveal') onOpened();
    else if (peek === 'open') setTimeout(() => setPeek('back'), 900);
    else if (peek === 'replay') setPeek('back');
    else if (peek === 'back') setPeek('no');
  };
  const onStep = (k: number, forward: boolean) => {
    const op = stageBuilt.ops[k];
    if (!op) return;
    if (op.k === 'punch') {
      if (forward) setTimeout(() => play('punch'), 260 / speed);
    } else play(op.k === 'turn' ? 'turn' : forward ? 'fold' : 'unfold');
  };

  const toggle = (x: number, y: number) => {
    if (phase !== 'answer' || peek !== 'no') return;
    const has = spots.some((s) => s.x === x && s.y === y);
    if (isPlace) {
      const st = folded.states[folded.states.length - 1];
      if (!st.cells.some((q) => Math.floor(q.x) === x && Math.floor(q.y) === y)) return; // no paper there
      play(has ? 'mark' : 'punch');
      vibrate.soft();
      setSpots(has ? spots.filter((s) => s.x !== x || s.y !== y) : [...(spots.length >= round.punches ? spots.slice(1) : spots), { x, y }]);
    } else {
      play('mark');
      vibrate.tap();
      setSpots(has ? spots.filter((s) => s.x !== x || s.y !== y) : [...spots, { x, y }]);
    }
  };
  const submit = () => answer(isPlace ? placeRight(round, spots) : tapRight(round, spots));
  const pick = (i: number) => {
    if (phase !== 'answer' || peek !== 'no') return;
    setChosen(i);
    vibrate.tap();
    answer(i === round.right);
  };

  // ---- marks on the answer sheet ----
  const guide = coachOn && idx === 0 && phase === 'answer';
  const tapSpots: Spot[] = useMemo(() => {
    if (ask !== 'tap') return [];
    if (opened) {
      const hit = (s: Cell) => paper.holes.some((h) => h.x === s.x && h.y === s.y);
      return [
        ...spots.map((s) => ({ ...s, color: hit(s) ? C.good : C.bad })),
        ...paper.holes.filter((h) => !spots.some((s) => s.x === h.x && s.y === h.y)).map((h) => ({ x: h.x, y: h.y, color: C.gold })),
      ];
    }
    const glow = guide ? paper.holes.filter((h) => !spots.some((s) => s.x === h.x && s.y === h.y)).map((h) => ({ x: h.x, y: h.y, color: '#F2496B', pulse: true })) : [];
    return [...spots.map((s) => ({ ...s, color: '#5B4A8A' })), ...glow];
  }, [ask, opened, spots, paper, guide]);
  const need = isPlace ? round.punches : 0;
  const ready = isPlace ? spots.length === need : spots.length > 0 && (!guide || tapRight(round, spots));

  // ---- layout ----
  const hudTop = insets.top + 6;
  const usableW = width - insets.left - insets.right, usableH = height - insets.top - insets.bottom;
  const boss = !!lv?.boss;
  const topH = 58 + (hasFuse || rush ? 24 : 0) + (boss && !wide ? 84 : 0) + (coachOn && !wide ? 72 : 0);
  const below = 34 + 48 + 62 + 22; // the question, the steps, the button and the gaps
  const S = Math.floor(wide ? Math.min(usableH - topH - 62, usableW * 0.42) : Math.min(usableW - 40, (usableH - topH - below) * 0.5, 380));
  const A = Math.floor(wide ? Math.min(usableH - topH - (coachOn ? 126 : 100), usableW * 0.42) : Math.min(usableW - 40, (usableH - topH - below) * 0.5, 380));
  const look = { paper: save.paper, holes: open || peek === 'open' ? ('all' as const) : ('made' as const) };
  const half = Math.floor((A - 10) / 2);

  const question =
    phase === 'watch' ? (isDetective ? 'Look at the opened paper…' : 'Watch the paper…')
    : opened || phase === 'done' ? (ok ? ['Exactly!', 'You saw it!', 'Perfect!', 'Sharp eyes!'][idx % 4] : `${timeUp ? 'The fuse burned out.' : 'Not quite.'} ${isDetective ? 'The green one made it.' : 'This is how it opens.'}`)
    : phase === 'reveal' ? (isDetective ? 'Folding it up…' : 'Unfolding…')
    : ask === 'tap' ? 'Tap every spot where a hole will be'
    : ask === 'pick' ? 'How will it look when it opens?'
    : isPlace ? `Punch ${need === 1 ? 'once' : `${need} times`} on the folded paper`
    : 'Which folding made this paper?';
  const coachText = !coachOn ? null
    : idx === 0 ? (phase === 'watch' ? 'Watch: the paper folds in half. Then the punch goes through BOTH layers.' : phase === 'answer' ? (ready ? 'Now press UNFOLD and see!' : 'So there will be two holes, like in a mirror. Tap both glowing spots.') : opened ? 'See? The fold is the mirror.' : null)
    : idx === 1 ? (phase === 'answer' ? 'Your turn! Where will the holes be?' : null)
    : phase === 'answer' ? 'You know how it works. One more!' : null;

  const coach =
    coachText && !final ? (
      <Animated.View key={coachText} entering={ZoomIn.duration(200)} style={styles.coach}>
        <Text style={styles.coachText}>{coachText}</Text>
      </Animated.View>
    ) : null;

  const showSteps = !isDetective && (phase === 'answer' || open) && (!round.memory || open);
  const stage = (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={styles.stage}>
        <PaperView
          key={`${tryId}-${idx}-${phase === 'news' ? 'n' : ''}`}
          built={isDetective ? paper : stageBuilt}
          size={S}
          look={isDetective ? { paper: save.paper, holes: 'all' } : { ...look, dots: isPlace && phase === 'answer', creases: opened }}
          target={stageTarget}
          speed={phase === 'reveal' ? speed * 1.2 : peek !== 'no' ? 1.6 : speed}
          onDone={stageDone}
          onStep={onStep}
          onCell={isPlace ? toggle : undefined}
          label={isDetective ? 'The opened paper' : 'The folded paper'}
        />
        {isDetective ? <DetectiveTimer key={`${tryId}-${idx}-${phase}`} on={phase === 'watch'} onDone={stageDone} /> : null}
      </View>
      <View style={{ height: 42, flexDirection: 'row', gap: 4, alignItems: 'center' }}>
        {showSteps
          ? <PaperSteps built={isPlace ? folded : paper} size={Math.min(40, Math.floor((S - 8) / Math.max(5, steps)))} paper={save.paper} />
          : round.memory && phase === 'answer'
            ? <Text style={styles.small}>🧠 From memory!</Text>
            : null}
      </View>
    </View>
  );

  let answers = null;
  if (ask === 'tap')
    answers = <PaperView key={`a${tryId}-${idx}`} built={blank} size={A} look={{ paper: save.paper, holes: 'none', dots: true, spots: tapSpots }} target={0} onCell={toggle} label="Your answer: tap the spots where the holes will be" />;
  else if (ask === 'pick')
    answers = (
      <View style={{ width: A, flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        {round.options.map((o, i) => (
          <OptionCard key={i} label={`Answer ${i + 1}`} onPress={() => pick(i)} state={open ? (i === round.right ? 'right' : i === chosen ? 'wrong' : 'dim') : 'open'}>
            <PaperStill built={o} size={half - 14} progress={0} look={{ paper: save.paper, holes: 'all' }} />
          </OptionCard>
        ))}
      </View>
    );
  else if (isDetective) {
    const most = Math.max(...round.options.map((o) => o.ops.length));
    const mini = Math.floor(Math.min((A - 26) / most, (A - 40) / 3 - 14, 74));
    answers = (
      <View style={{ width: A, gap: 8 }}>
        {round.options.map((o, i) => (
          <OptionCard key={i} label={`Folding ${i + 1}`} onPress={() => pick(i)} state={open ? (i === round.right ? 'right' : i === chosen ? 'wrong' : 'dim') : 'open'} row>
            <PaperSteps built={o} size={mini} paper={save.paper} />
          </OptionCard>
        ))}
      </View>
    );
  } else
    answers = (
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text style={styles.small}>MAKE THIS</Text>
        <PaperStill built={paper} size={A - 24} progress={0} look={{ paper: save.paper, holes: 'all' }} />
      </View>
    );

  const showButton = ask === 'tap' || isPlace;
  const bottom = (
    <View style={{ height: 58, alignSelf: 'stretch', maxWidth: 420, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
      {opened && !ok ? (
        <Btn
          title="Next  ▶"
          onPress={() => {
            setOpened(false);
            next();
          }}
          style={{ alignSelf: 'stretch' }}
        />
      ) : phase === 'answer' ? (
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch', justifyContent: 'center' }}>
          {!isDetective && !isPlace && !coachOn ? (
            <Btn
              title={round.memory ? '↻ Again' : '👁 Peek'}
              sub={rush ? '⏱ costs 5 seconds' : '★ costs one star'}
              kind="light"
              disabled={peek !== 'no'}
              onPress={() => {
                if (rush) setLeft((t) => Math.max(1, t - 5));
                else setPeeked(true);
                setPeek(round.memory ? 'replay' : 'open');
              }}
              style={{ flex: 1, paddingVertical: 6 }}
            />
          ) : null}
          {guide && ready ? <PressHere /> : null}
          {showButton ? <Btn title="UNFOLD!" disabled={!ready || peek !== 'no'} onPress={submit} style={{ flex: 1.5 }} /> : null}
        </View>
      ) : phase === 'watch' && !coachOn && !isDetective ? (
        <Text style={styles.small}>{steps} steps to follow</Text>
      ) : null}
    </View>
  );

  // ---- result cards ----
  const buttons = { gap: 10, alignSelf: 'stretch', flexDirection: wide ? 'row-reverse' : 'column' } as const;
  const flex = (n: number) => (wide ? { flex: n } : undefined);
  const back = <LinearGradient colors={['#5A3A8C', '#2E1B52']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />;
  let card = null;
  if (final?.kind === 'win') {
    const daily = mode.kind === 'daily';
    const share = () => Share.share({ message: `Snip daily papers ${todayKey()}: ${results.map((r) => (r ? '✅' : '❌')).join('')} in ${fmt(final.time)}. Can you beat it?` }).catch(() => {});
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { maxWidth: 540 }]}>
        {back}
        <View style={styles.ribbon}>
          <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ribbonText}>{coachOn ? 'YOU DID IT!' : boss ? `${ANIMALS[(num / 10 - 1) % 6].toUpperCase()} TAMED!` : daily ? 'ALL FIVE DONE!' : num >= LEVELS ? `ALL ${LEVELS} DONE!` : 'WELL FOLDED!'}</Text>
        </View>
        {boss && !wide ? <Beast kind={num / 10 - 1} width={150} height={96} /> : null}
        <View style={styles.starRow} accessible accessibilityLabel={`${final.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <Animated.Text key={i} entering={ZoomIn.delay(250 + i * 180).springify()} style={[styles.bigStar, i >= final.stars && styles.starOff, i === 1 && { marginTop: -8 }]}>
              ★
            </Animated.Text>
          ))}
        </View>
        <View style={styles.statRow}>
          <Stat label="Right" value={`${final.right}/${results.length}`} good={slips === 0} />
          <Stat label="Thinking time" value={fmt(final.time)} />
        </View>
        {final.stars < 3 ? <Text style={styles.hint}>Three stars: every paper right{peeked ? ', and no peeking' : ''}.</Text> : null}
        {daily ? <Text style={styles.hint}>🔥 Daily streak: {save.daily.streak} day{save.daily.streak === 1 ? '' : 's'}</Text> : null}
        {boss ? <Text style={styles.hint}>It now sits on your origami shelf.</Text> : null}
        {final.gifts.map((u) => (
          <Animated.View key={u.name} entering={ZoomIn.delay(700)} style={styles.gift}>
            <Text style={styles.giftText}>🎁 New paper: {u.name}</Text>
            <Text style={styles.giftSub} onPress={onPapers}>
              Use it ›
            </Text>
          </Animated.View>
        ))}
        <View style={buttons}>
          {daily ? <Btn title="Share" onPress={share} style={flex(1.3)} /> : num < LEVELS ? <Btn title={`Level ${num + 1}  ▶`} onPress={() => onLevel(num + 1)} style={flex(1.4)} /> : null}
          <Btn title="Again" kind="light" onPress={restart} style={flex(1)} />
          <Btn title={daily ? 'Menu' : 'Levels'} kind="light" onPress={daily ? onBack : onLevels} style={flex(1)} />
        </View>
      </Animated.View>
    );
  } else if (final?.kind === 'fail') {
    const more = num ? heartsFor(num) : 3;
    card = (
      <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: 480 }]}>
        <LinearGradient colors={['#6A2A48', '#2E1026']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
        <Text style={[T.h2, { textAlign: 'center' }]}>{boss ? `The ${ANIMALS[(num / 10 - 1) % 6].toLowerCase()} got away` : 'Out of hearts'}</Text>
        <Text style={styles.hint}>You solved {final.right} of {lv!.rounds.length}. Tip: open the folds one at a time, last fold first.</Text>
        {more > hearts0 ? <Text style={styles.helperText}>❤️ Next try: {more} hearts instead of {hearts0}</Text> : hasFuse ? <Text style={styles.helperText}>🔥 Next try: the fuse burns more slowly</Text> : null}
        <View style={buttons}>
          <Btn title="Try again" onPress={restart} style={flex(1.4)} />
          <Btn title={num ? 'Levels' : 'Menu'} kind="light" onPress={num ? onLevels : onBack} style={flex(1)} />
        </View>
      </Animated.View>
    );
  } else if (final?.kind === 'rush')
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { maxWidth: 480 }]}>
        {back}
        <View style={styles.ribbon}>
          <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ribbonText}>TIME’S UP</Text>
        </View>
        <Text style={styles.big}>{final.right}</Text>
        <Text style={styles.hint}>papers solved</Text>
        {final.record && final.right > 0 ? <Text style={styles.recordText}>🏆 NEW RECORD</Text> : <Text style={styles.hint}>Best: {save.rush.best}</Text>}
        <View style={buttons}>
          <Btn title="Again" onPress={restart} style={flex(1.4)} />
          <Btn title="Menu" kind="light" onPress={onBack} style={flex(1)} />
        </View>
      </Animated.View>
    );

  const news = lv?.news ? NEWS[lv.news] : null;
  const demo = lv?.rounds.find((r) => r.ask !== 'detective') ?? lv?.rounds[0];
  const total = lv?.rounds.length ?? 0;
  const bar = rush ? left / RUSH_TIME : fuse;
  return (
    <View style={styles.root}>
      <Table world={lv ? lv.world : Math.floor(base / 3) + 2} width={width} height={height} />

      {/* top bar */}
      <View style={[styles.top, { paddingTop: hudTop, paddingLeft: insets.left + 10, paddingRight: insets.right + 10 }]}>
        <IconBtn icon="❚❚" label="Pause" onPress={() => setPaused(true)} />
        <View style={{ flex: 1, alignItems: 'center', gap: 5 }}>
          <Text style={styles.titleText} numberOfLines={1}>
            {num ? `Level ${num}${boss ? ' · BOSS' : ''}` : rush ? 'Paper rush' : 'Daily papers'}
          </Text>
          {rush ? (
            <Text style={styles.rushScore}>{score}</Text>
          ) : (
            <View style={{ flexDirection: 'row', gap: 6 }} accessible accessibilityLabel={`Paper ${Math.min(idx + 1, total)} of ${total}`}>
              {Array.from({ length: total }, (_, i) => (
                <View key={i} style={[styles.dot, i < results.length ? { backgroundColor: results[i] ? C.good : C.bad } : i === idx ? { backgroundColor: '#FFFFFF', transform: [{ scale: 1.25 }] } : null]} />
              ))}
            </View>
          )}
        </View>
        {rush || coachOn ? (
          <View style={{ width: 50 }} />
        ) : (
          <View style={styles.chip} accessible accessibilityLabel={`${hearts} hearts`}>
            <Text style={styles.heart}>♥</Text>
            <Text style={styles.chipNum}>{Math.max(0, hearts)}</Text>
          </View>
        )}
      </View>
      {hasFuse || rush ? (
        <View style={{ paddingHorizontal: 18 + insets.left, height: 24, justifyContent: 'center' }} accessible accessibilityLabel={`${Math.round(bar * 100)} percent of the time left`}>
          <View style={styles.fuse}>
            <View style={{ height: 8, borderRadius: 4, width: `${bar * 100}%`, backgroundColor: bar < 0.25 ? C.bad : C.gold }} />
          </View>
          <Text style={[styles.spark, { left: `${Math.min(94, bar * 92 + 3)}%` }]}>{bar < 0.25 ? '🔥' : '✨'}</Text>
        </View>
      ) : null}

      {phase !== 'news' ? (
        <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: wide ? 'space-evenly' : 'flex-start', paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: insets.bottom }}>
          {coachOn && !wide ? <View style={{ height: 72, justifyContent: 'center', paddingHorizontal: 14 }}>{coach}</View> : null}
          {boss && !wide ? <Beast kind={num / 10 - 1} width={150} height={84} hits={results.filter(Boolean).length} /> : null}
          {boss && wide ? <View style={{ position: 'absolute', left: '50%', marginLeft: -48, top: 0 }}><Beast kind={num / 10 - 1} width={96} height={74} hits={results.filter(Boolean).length} /></View> : null}
          {stage}
          <View style={{ alignItems: 'center', gap: 6, flex: wide ? undefined : 1, justifyContent: 'space-evenly', width: wide ? Math.max(A, 280) : undefined, alignSelf: wide ? undefined : 'stretch', paddingHorizontal: wide ? 0 : 20 }}>
            {wide && coach ? coach : <Animated.Text key={question} entering={FadeIn.duration(180)} style={[styles.question, opened && { color: ok ? C.good : C.gold }]}>
              {question}
            </Animated.Text>}
            <View style={{ minHeight: A, justifyContent: 'center', opacity: phase === 'watch' ? 0.35 : 1 }} pointerEvents={phase === 'answer' ? 'auto' : 'none'}>
              {phase === 'watch' && ask !== 'tap' && !isPlace ? null : answers}
            </View>
            {bottom}
          </View>
        </View>
      ) : null}

      {/* something new: the card shows it live */}
      {phase === 'news' && news && lv ? (
        <Overlay back="rgba(20,10,36,0.55)">
          <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: wide ? 600 : 400 }]}>
            {back}
            <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12, alignItems: 'center', alignSelf: 'stretch' }}>
              {boss ? <Beast kind={num / 10 - 1} width={wide ? 200 : 250} height={wide ? 170 : 200} /> : <PaperView built={demo!.paper} size={wide ? Math.min(210, height * 0.5) : 220} look={{ paper: save.paper, holes: 'made' }} target={demo!.paper.ops.length} speed={1.3} loop label="The paper folds and opens again" />}
              <View style={{ gap: 8, alignItems: 'center', ...(wide ? { flex: 1 } : { alignSelf: 'stretch' }) }}>
                <Text style={styles.newsTag}>{boss ? 'BOSS' : 'NEW'}</Text>
                <Text style={[T.h2, { textAlign: 'center' }]}>
                  {news.icon} {news.title}
                </Text>
                <Text style={[T.body, { textAlign: 'center', lineHeight: 22 }]}>{news.text}</Text>
                <Btn
                  title={boss ? 'Bring it on!' : 'Got it!'}
                  onPress={() => {
                    markSeen(lv.news!);
                    setPhase('watch');
                  }}
                  style={{ alignSelf: 'stretch' }}
                />
              </View>
            </View>
          </Animated.View>
        </Overlay>
      ) : null}

      {paused && !final ? (
        <Overlay back="rgba(20,10,36,0.97)">
          <View style={[styles.card, { maxWidth: 400 }]}>
            {back}
            <Text style={[T.h2, { textAlign: 'center' }]}>Paused</Text>
            {lv ? <Text style={styles.hint}>{WORLDS[lv.world % 8]}</Text> : null}
            <Btn title="Resume" onPress={() => setPaused(false)} style={{ alignSelf: 'stretch' }} />
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              <Btn title="Restart" kind="light" onPress={restart} style={{ flex: 1 }} />
              <Btn title="Leave" kind="light" onPress={onBack} style={{ flex: 1 }} />
            </View>
            <Btn title={save.settings.screen === 'upright' ? '⟳  Turn sideways' : '⟳  Turn upright'} kind="light" onPress={turnScreen} style={{ alignSelf: 'stretch' }} />
          </View>
        </Overlay>
      ) : null}

      {card ? (
        <Overlay>
          {(final?.kind === 'win' && final.stars === 3) || (final?.record && final.right > 0) ? <Confetti /> : null}
          {card}
        </Overlay>
      ) : null}
    </View>
  );
}

/** The detective's paper does not move, so a short pause stands in for the folding. */
function DetectiveTimer({ on, onDone }: { on: boolean; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => done.current(), 900);
    return () => clearTimeout(id);
  }, [on]);
  return null;
}

function OptionCard({ children, label, onPress, state, row }: { children: ReactNode; label: string; onPress: () => void; state: 'open' | 'right' | 'wrong' | 'dim'; row?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={state !== 'open'}
      style={({ pressed }) => [
        styles.option,
        row && { flexDirection: 'row', justifyContent: 'center', alignSelf: 'stretch' },
        { transform: [{ scale: pressed ? 0.95 : state === 'right' ? 1.04 : 1 }], opacity: state === 'dim' ? 0.45 : 1 },
        state === 'right' && { borderColor: C.good, borderWidth: 4, padding: 2 },
        state === 'wrong' && { borderColor: C.bad, borderWidth: 4, padding: 2 },
      ]}>
      {children}
    </Pressable>
  );
}

/** A bouncing hand above the button, for the coached first level. */
function PressHere() {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withRepeat(withSequence(withTiming(-10, { duration: 380 }), withTiming(0, { duration: 380 })), -1, false));
  }, [y]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', bottom: 50, alignSelf: 'center', zIndex: 2 }, st]} pointerEvents="none">
      <Text style={{ fontSize: 34 }}>👇</Text>
    </Animated.View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 };
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgTop, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58 },
  titleText: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF', ...shadow },
  rushScore: { fontFamily: FONT.bold, fontSize: 24, color: C.gold, lineHeight: 26, ...shadow },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.32)' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(36,22,63,0.85)', paddingHorizontal: 12, height: 44, borderRadius: 14, minWidth: 60, justifyContent: 'center' },
  chipNum: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
  heart: { fontSize: 18, color: C.bad, fontFamily: FONT.bold },
  fuse: { height: 12, borderRadius: 6, backgroundColor: 'rgba(20,10,36,0.7)', padding: 2, overflow: 'hidden' },
  spark: { position: 'absolute', fontSize: 16, top: 1 },
  stage: { borderRadius: 22, backgroundColor: 'rgba(20,10,36,0.3)' },
  small: { fontFamily: FONT.semi, fontSize: 13, color: '#FFFFFF', letterSpacing: 0.5, ...shadow },
  question: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF', textAlign: 'center', ...shadow },
  option: { borderRadius: 18, backgroundColor: 'rgba(36,22,63,0.82)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)', padding: 4, alignItems: 'center', boxShadow: '0 4px 0 rgba(0,0,0,0.35)' },
  coach: { alignSelf: 'center', maxWidth: 460, backgroundColor: 'rgba(255,247,224,0.98)', borderColor: C.gold, borderWidth: 2, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14 },
  coachText: { fontFamily: FONT.semi, fontSize: 16, color: '#2A2238', lineHeight: 21, textAlign: 'center' },
  card: { borderRadius: 26, padding: 18, paddingTop: 14, gap: 10, width: '100%', alignItems: 'center', borderWidth: 1, borderColor: C.cardLight, backgroundColor: C.card, boxShadow: '0 14px 30px rgba(0,0,0,0.45)', marginTop: 16 },
  ribbon: { alignSelf: 'center', marginTop: -34, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 22, paddingVertical: 8, boxShadow: '0 5px 0 #6E1230', transform: [{ rotate: '-2deg' }] },
  ribbonText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF', letterSpacing: 1.5 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  bigStar: { fontSize: 46, color: C.gold, textShadowColor: 'rgba(150,100,10,0.5)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  starOff: { color: 'rgba(255,255,255,0.18)', textShadowColor: 'transparent' },
  statRow: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  hint: { fontFamily: FONT.body, fontSize: 14, color: C.soft, textAlign: 'center' },
  gift: { alignSelf: 'stretch', borderWidth: 2, borderColor: C.gold, backgroundColor: 'rgba(255,207,74,0.14)', borderRadius: 14, padding: 8, alignItems: 'center' },
  giftText: { fontFamily: FONT.bold, fontSize: 15, color: C.gold, textAlign: 'center' },
  giftSub: { fontFamily: FONT.semi, fontSize: 13, color: '#FFFFFF', textDecorationLine: 'underline', paddingVertical: 2 },
  helperText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFD9E2', textAlign: 'center' },
  big: { fontFamily: FONT.bold, fontSize: 64, color: '#FFFFFF', lineHeight: 70 },
  recordText: { fontFamily: FONT.bold, fontSize: 18, color: C.gold },
  newsTag: { fontFamily: FONT.bold, fontSize: 12, color: '#1A1A24', backgroundColor: C.lime, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', letterSpacing: 2 },
});
