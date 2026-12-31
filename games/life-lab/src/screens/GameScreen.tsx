import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Platform, Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '../components/Confetti';
import { NewsDemo } from '../components/DemoDish';
import { Bench, Cards, DishView } from '../components/DishView';
import type { Card } from '../components/paint';
import { Btn, IconBtn, Overlay, Stat, T } from '../components/ui';
import { creaturesIn } from '../engine/creatures';
import { clockFor, dailyFor, LEVELS, levelFor, plant, reached, starsFor, TWISTS, worldOf } from '../engine/levels';
import { grow, RED } from '../engine/life';
import { NEWS } from '../news';
import { play, vibrate } from '../sound';
import { clockBonus, discover, finishDaily, finishLevel, getSave, markSeen, timeUpOn, todayKey, totalStars, turnScreen, useSave } from '../store';
import { C, FONT, labOf, UNLOCKS, VIRUSES } from '../theme';

export type Mode = { kind: 'level'; num: number; coach?: boolean } | { kind: 'daily' };
type Props = { mode: Mode; onBack: () => void; onLevel: (num: number) => void; onLevels: () => void; onAlbum: () => void };
type Final = { kind: 'win' | 'late'; stars: number; gifts: { kind: string; name: string }[] };
/** news card → planning → growing (or looking ahead) → the last day → the result card */
type Phase = 'news' | 'plan' | 'grow' | 'look' | 'after' | 'done';

const BIG_VIRUS: Card[] = [{ x: 70, y: 62, on: true, kind: 'virus', skin: 0 }];
const SMALL_VIRUS: Card[] = [{ x: 14, y: 14, on: true, kind: 'virus', skin: 0 }];
const SMALL_VIRUS_GOAL: Card[] = [{ x: 11, y: 12, on: true, kind: 'virus', skin: 0 }];
const LOOKS = 2; // how often the microscope can be used in a level
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

export function GameScreen({ mode, onBack, onLevel, onLevels, onAlbum }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const num = mode.kind === 'level' ? mode.num : 0;
  const [coachOn] = useState(() => num === 1 && ((mode.kind === 'level' && !!mode.coach) || !getSave().seenIntro));
  const lv = useMemo(() => (mode.kind === 'level' ? levelFor(mode.num) : dailyFor(todayKey())), [mode]);
  const news = num ? (lv.boss ? 'boss' : TWISTS.find((t) => t.n === num)?.t) : undefined;
  const world = num ? worldOf(num) : 7;
  const has = (t: (typeof lv.tw)[number]) => lv.tw.includes(t);

  const [phase, setPhase] = useState<Phase>(() => (news && !getSave().seen.includes(news) ? 'news' : 'plan'));
  const [chosen, setChosen] = useState<number[]>([]);
  const [day, setDay] = useState(0); // the day the dish shows
  const [at, setAt] = useState(0); // the day it is on its way to
  const [grows, setGrows] = useState(0);
  const [hints, setHints] = useState(0);
  const [looks, setLooks] = useState(LOOKS);
  const [found, setFound] = useState<string[]>([]); // new creatures of this try
  const [nudge, setNudge] = useState('');
  const [paused, setPaused] = useState(false);
  const [final, setFinal] = useState<Final | null>(null);
  const [starsBefore] = useState(() => totalStars(getSave()));
  const [runs, setRuns] = useState(0); // counts restarts, so that the dish starts fresh

  // ---- the days: only the first one while planning, all of them while growing ----
  const all = useMemo(() => grow(lv.dish, plant(lv.start, chosen), lv.days), [lv, chosen]);
  const planning = phase === 'plan' || phase === 'news';
  const days = useMemo(() => (planning ? [all[0]] : all), [planning, all]);
  const result = useMemo(() => reached(lv, all), [lv, all]);
  const reds = useMemo(() => all.map((d) => d.cells.filter((c) => c === RED).length), [all]);
  const last = lv.days;
  const spent = grows + hints * 2; // a hint counts like two extra tries
  const stars = starsFor(lv, Math.max(1, spent));

  // ---- the clock of blitz levels ----
  const hasClock = has('blitz');
  const [total, setTotal] = useState(() => clockFor(lv) * clockBonus(num));
  const [left, setLeft] = useState(total);
  const ticking = hasClock && phase === 'plan' && !paused && !final && (chosen.length > 0 || grows > 0);
  useEffect(() => {
    if (!ticking) return;
    let before = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1, (now - before) / 1000);
      before = now;
      setLeft((t) => Math.max(0, t - dt));
    }, 200);
    return () => clearInterval(id);
  }, [ticking]);
  const late = ticking && left <= 0;
  useEffect(() => {
    if (!late) return;
    const id = setTimeout(() => {
      timeUpOn(num);
      play('lose');
      vibrate.lose();
      setFinal({ kind: 'late', stars: 0, gifts: [] });
      setPhase('done');
    }, 0);
    return () => clearTimeout(id);
  }, [late, num]);

  // ---- browser play-tests (dev builds only) read the answer ----
  useEffect(() => {
    if (__DEV__ && Platform.OS === 'web') (globalThis as { __lab?: unknown }).__lab = { lv, phase, final, chosen, day, grows };
  }, [lv, phase, final, chosen, day, grows]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') setPaused(true);
    });
    return () => sub.remove();
  }, []);

  // ---- what the player does ----
  const tapSquare = (i: number) => {
    if (phase !== 'plan') return;
    if (!lv.spots.includes(i)) {
      setNudge(lv.start[i] ? 'This cell was here before you. Leave it to live.' : 'Seeds only go on the dashed spots with a +');
      return;
    }
    if (coachOn && !lv.answer.includes(i)) return setNudge('Almost! Tap the glowing spot.');
    setNudge('');
    if (chosen.includes(i)) {
      if (coachOn) return;
      play('tap');
      vibrate.tap();
      return setChosen(chosen.filter((x) => x !== i));
    }
    play(lv.start[i] ? 'cut' : 'plant');
    vibrate.soft();
    // with all seeds used, the oldest one moves to the new spot
    setChosen([...(chosen.length >= lv.seeds ? chosen.slice(1) : chosen), i]);
  };
  const start = (look: boolean) => {
    setNudge('');
    setFound([]);
    setDay(0);
    if (look) setLooks(looks - 1);
    else setGrows(grows + 1);
    setAt(look ? Math.min(2, last) : last);
    setPhase(look ? 'look' : 'grow');
  };
  const hint = () => {
    const missing = lv.answer.find((i) => !chosen.includes(i));
    if (missing === undefined) return setNudge('These seeds are right. Press GROW!');
    const right = chosen.filter((i) => lv.answer.includes(i));
    play(lv.start[missing] ? 'cut' : 'plant');
    setChosen([...right, missing]);
    setHints(hints + 1);
    setNudge('One seed is in the right place now.');
  };
  const again = () => {
    setPhase('plan');
    setDay(0);
    setAt(0);
    setFound([]);
  };
  const restart = () => {
    const time = clockFor(lv) * clockBonus(num);
    setChosen([]);
    setGrows(0);
    setHints(0);
    setLooks(LOOKS);
    setNudge('');
    setTotal(time);
    setLeft(time);
    setFinal(null);
    setPaused(false);
    setRuns(runs + 1);
    again();
  };

  // ---- a new day has come ----
  const onDay = (d: number) => {
    setDay(d);
    if (phase === 'look') {
      play('day');
      if (d === at) setTimeout(() => setPhase((p) => (p === 'look' ? 'plan' : p)), 1300);
      return;
    }
    if (phase !== 'grow') return;
    play('day');
    if (lv.gems.some((g) => all[d].cells[g] === 1 && !all.slice(0, d).some((b) => b.cells[g] === 1))) play('gem');
    if (reds[d] < reds[d - 1]) {
      play('hit');
      vibrate.soft();
    }
    const fresh = discover(creaturesIn(all[d].cells, lv.dish.w).map((c) => c.name));
    if (fresh.length) {
      setFound((f) => [...f, ...fresh]);
      setTimeout(() => play('creature'), 250);
    }
    if (d < last) return;
    setPhase('after');
    if (result.win) {
      play('right');
      vibrate.soft();
    } else {
      play('wrong');
      vibrate.hit();
    }
  };

  const finish = useCallback(() => {
    if (num) finishLevel(num, stars);
    else finishDaily(stars);
    const gifts = UNLOCKS.filter((u) => u.stars > starsBefore && u.stars <= totalStars(getSave()));
    play('win');
    vibrate.win();
    for (let i = 0; i < stars; i++) setTimeout(() => play('star'), 350 + i * 180);
    if (gifts.length) setTimeout(() => play('unlock'), 1000);
    setFinal({ kind: 'win', stars, gifts });
    setPhase('done');
  }, [num, stars, starsBefore]);
  const won = phase === 'after' && result.win;
  useEffect(() => {
    if (!won) return;
    const id = setTimeout(finish, found.length ? 2200 : 1300);
    return () => clearTimeout(id);
  }, [won, finish, found.length]);

  // ---- words ----
  const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
  const missed = () => {
    if (result.red) return `${many(result.red, 'virus cell')} left. ${result.red <= 2 ? 'So close!' : 'It is tough!'}`;
    if (!result.standing) return 'The virus is gone, but so are we. Save one cell!';
    if (result.alive < lv.targets.length) return `${result.alive} of ${lv.targets.length} nests full.${result.alive === lv.targets.length - 1 && lv.targets.length > 1 ? ' So close!' : ''}`;
    if (result.dirty) return `${many(result.dirty, 'cell')} in the acid. Ouch!`;
    if (result.found < lv.gems.length) return `${many(lv.gems.length - result.found, 'crystal')} missed.`;
    return `${many(result.extra, 'cell')} too many.`;
  };
  const need = lv.seeds - chosen.length;
  const coachText = !coachOn || final ? null : phase === 'plan' ? (need ? 'Where exactly 3 cells meet around an empty square, a new one is born. Two are here. Plant the third!' : 'See the small bud in the golden nest? Somebody is born there! The two worried ones are lonely: a cell needs 2 or 3 neighbours. Press GROW!') : won ? 'It is alive! That is the whole secret.' : null;
  const line = phase === 'news' ? '' : nudge && phase === 'plan' ? nudge
    : phase === 'plan' ? (need ? (lv.boss ? `Kill the virus: ${many(need, 'seed')} left to plant` : `Plant ${many(need, 'more seed', 'more seeds').replace('more ', chosen.length ? 'more ' : '')}`) : 'Ready. Grow it!')
    : phase === 'look' ? 'Looking ahead…'
    : phase === 'grow' ? `Day ${day}…`
    : result.win ? ['It’s alive!', 'Beautiful!', 'Life finds a way!', 'What a colony!'][num % 4]
    : missed();

  // ---- layout ----
  const usableW = width - insets.left - insets.right;
  const usableH = height - insets.top - insets.bottom;
  const topH = 58;
  const S = Math.floor(wide ? Math.min(usableH - topH - 10, usableW * 0.52) : Math.min(usableW - 20, usableH - topH - (coachOn ? 282 : 232), 560));

  const goals = (
    <View style={styles.goals}>
      {lv.targets.length ? <Goal icon="nest" text={`${planning ? 0 : lv.targets.filter((i) => all[day].cells[i] === 1).length}/${lv.targets.length}`} label="golden nests full" done={phase === 'after' && result.alive === lv.targets.length} /> : null}
      {lv.gems.length ? <Goal icon="💎" text={`${planning ? 0 : lv.gems.filter((g) => all.some((d, k) => k <= day && d.cells[g] === 1)).length}/${lv.gems.length}`} label="crystals collected" done={phase === 'after' && result.found === lv.gems.length} /> : null}
      {lv.acid.length ? <Goal icon="🧪" text="Keep empty" label="keep the acid empty on the last day" done={phase === 'after' && !result.dirty} /> : null}
      {lv.exact ? <Goal icon="🖼️" text="Exact" label="no other cell may be left" done={phase === 'after' && !result.extra} /> : null}
      {lv.boss ? (
        <View style={styles.health} accessible accessibilityLabel={`${planning ? reds[0] : reds[day]} virus cells left`}>
          <View style={{ width: 28, height: 28 }}>
            <Cards cards={SMALL_VIRUS} size={30} width={28} height={28} />
          </View>
          <View style={styles.healthBar}>
            <LinearGradient colors={['#FF8A7A', '#D9283F', '#8E1228']} style={{ height: 12, borderRadius: 6, width: `${Math.min(100, ((planning ? reds[0] : reds[day]) / reds[0]) * 100)}%` }} />
          </View>
          <Text style={styles.goalText}>{planning ? reds[0] : reds[day]}</Text>
        </View>
      ) : reds[0] ? <Goal icon="virus" text={`${planning ? reds[0] : reds[day]} left`} label="virus cells left" done={!planning && !reds[day]} /> : null}
      {hasClock ? <Goal icon="⏱️" text={fmt(Math.ceil(left))} label="time left" hot={left < total * 0.25} /> : null}
    </View>
  );

  const timeline = (
    <View style={styles.timeline} accessible={false}>
      {Array.from({ length: last + 1 }, (_, d) => {
        const on = planning ? d === 0 : d === day;
        const open = phase === 'after' && !result.win;
        return (
          <View key={d} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {d ? <View style={[styles.dash, !planning && d <= day && { backgroundColor: C.lime }]} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={d ? `Look at day ${d}` : 'Look at today'}
              disabled={!open}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => {
                play('tap');
                setAt(d);
                setDay(d);
              }}
              style={[styles.dayDot, on && styles.dayOn, d === last && { borderColor: C.gold }]}>
              <Text style={[styles.dayText, on && { color: '#08303A' }]}>{d === 0 ? '☀' : d}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );

  const ready = need === 0;
  const tools =
    phase === 'plan' ? (
      <View style={styles.tools}>
        {coachOn ? null : (
          <>
            {last > 1 ? <Tool icon="🔬" label="Look 2 days" sub={`${looks} left`} off={!looks || !ready} onPress={() => (ready ? start(true) : undefined)} say="Microscope: look two days ahead" /> : null}
            <Tool icon="💡" label="Hint" sub="+2 tries" onPress={hint} say="Hint: one right seed, costs two tries" />
          </>
        )}
        <View style={{ flex: 1.7 }}>
          {coachOn && ready ? <PressHere /> : null}
          <Btn title="GROW!" sub={coachOn ? undefined : grows ? `Try ${spent + 1}` : undefined} disabled={!ready} onPress={() => start(false)} style={{ height: 62, paddingVertical: 4 }} />
        </View>
      </View>
    ) : phase === 'after' && !result.win ? (
      <View style={styles.tools}>
        <Btn title="Try again" onPress={again} style={{ flex: 1, height: 62 }} />
      </View>
    ) : (
      <View style={{ height: 62 }} />
    );

  const words = coachText ? (
    <Animated.View key={coachText} entering={ZoomIn.duration(200)} style={styles.coach}>
      <Text style={styles.coachText}>{nudge || coachText}</Text>
    </Animated.View>
  ) : (
    <Animated.Text key={line} entering={FadeIn.duration(180)} style={[styles.line, phase === 'after' && { color: result.win ? C.good : C.gold }]} accessibilityLiveRegion="polite">
      {line}
    </Animated.Text>
  );

  const dishView = (
    <DishView
      key={runs}
      dish={lv.dish}
      size={S}
      world={world}
      skin={save.skin}
      days={days}
      at={planning ? 0 : at}
      speed={(save.settings.fast ? 2.4 : 1.25) * (phase === 'look' ? 1.2 : 1)}
      faces={!has('blind') || phase === 'after'}
      spots={planning ? lv.spots : undefined}
      start={lv.start}
      chosen={chosen}
      targets={lv.targets}
      acid={lv.acid}
      gems={lv.gems}
      glowing={coachOn && phase === 'plan' && need ? lv.answer : undefined}
      verdict={phase === 'after' && day === last ? (result.win ? 'win' : 'lose') : null}
      onDay={onDay}
      onSquare={tapSquare}
      label={`The dish, ${lv.dish.w} by ${lv.dish.h} squares. ${line}`}
    />
  );
  const toast = found.length && !final ? (
    <Animated.View entering={ZoomIn.springify()} style={styles.toast} pointerEvents="none">
      <Text style={styles.toastSmall}>NEW CREATURE!</Text>
      <Text style={styles.toastText}>{found.join(' and ')}</Text>
    </Animated.View>
  ) : null;

  // ---- result cards ----
  const buttons = { gap: 10, alignSelf: 'stretch', flexDirection: wide ? 'row-reverse' : 'column' } as const;
  const flex = (n: number) => (wide ? { flex: n } : undefined);
  const back = <LinearGradient colors={['#1C6C76', '#0A3640']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />;
  const virus = VIRUSES[(Math.max(1, Math.floor(num / 10)) - 1) % VIRUSES.length];
  const daily = mode.kind === 'daily';
  let card = null;
  if (final?.kind === 'win') {
    const share = () => Share.share({ message: `Life Lab, dish of the day ${todayKey()}: ${'⭐'.repeat(final.stars)} in ${many(spent, 'try', 'tries')}. Can you make it live?` }).catch(() => {});
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { maxWidth: 540 }]}>
        {back}
        <View style={styles.ribbon}>
          <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ribbonText}>{coachOn ? 'YOU MADE LIFE!' : lv.boss ? `${virus.toUpperCase()} BEATEN!` : daily ? 'DISH OF THE DAY!' : num >= LEVELS ? `ALL ${LEVELS} DONE!` : 'IT’S ALIVE!'}</Text>
        </View>
        <View style={styles.starRow} accessible accessibilityLabel={`${final.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <Animated.Text key={i} entering={ZoomIn.delay(250 + i * 180).springify()} style={[styles.bigStar, i >= final.stars && styles.starOff, i === 1 && { marginTop: -8 }]}>
              ★
            </Animated.Text>
          ))}
        </View>
        <View style={styles.statRow}>
          <Stat label={spent === 1 ? 'Try' : 'Tries'} value={String(spent)} good={final.stars === 3} />
          <Stat label="Creatures" value={`${save.creatures.length}/15`} good={found.length > 0} />
        </View>
        {final.stars < 3 ? <Text style={styles.hint}>Three stars: solve it in {many(starsFor.par(lv), 'try', 'tries')} or fewer.</Text> : null}
        {daily ? <Text style={styles.hint}>🔥 Daily streak: {many(save.daily.streak, 'day')}</Text> : null}
        {found.length ? <Gift text={`🐣 New in your album: ${found.join(', ')}`} onPress={onAlbum} go="See it ›" /> : null}
        {final.gifts.map((u) => (
          <Gift key={u.name} text={`🎁 New cells: ${u.name}`} onPress={onAlbum} go="Use them ›" />
        ))}
        <View style={buttons}>
          {daily ? <Btn title="Share" onPress={share} style={flex(1.3)} /> : num < LEVELS ? <Btn title={`Level ${num + 1}  ▶`} onPress={() => onLevel(num + 1)} style={flex(1.4)} /> : null}
          <Btn title="Again" kind="light" onPress={restart} style={flex(1)} />
          <Btn title={daily ? 'Menu' : 'Levels'} kind="light" onPress={daily ? onBack : onLevels} style={flex(1)} />
        </View>
      </Animated.View>
    );
  } else if (final)
    card = (
      <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: 480 }]}>
        <LinearGradient colors={['#7A3A2C', '#35160F']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
        <Text style={[T.h2, { textAlign: 'center' }]}>The lamp went out</Text>
        <Text style={styles.hint}>Tip: look for two cells with an empty square between them. A third one makes it bloom.</Text>
        <Text style={styles.helperText}>⏱️ Next try: more time on the clock</Text>
        <View style={buttons}>
          <Btn title="Try again" onPress={restart} style={flex(1.4)} />
          <Btn title={num ? 'Levels' : 'Menu'} kind="light" onPress={num ? onLevels : onBack} style={flex(1)} />
        </View>
      </Animated.View>
    );

  const card1 = news ? NEWS[news] : null;
  return (
    <View style={styles.root}>
      <Bench world={world} width={width} height={height} />
      <View style={[styles.top, { paddingTop: insets.top + 4, paddingLeft: insets.left + 10, paddingRight: insets.right + 10 }]}>
        <IconBtn icon="❚❚" label="Pause" onPress={() => setPaused(true)} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.titleText} numberOfLines={1}>
            {num ? (lv.boss ? `BOSS · ${virus}` : `Level ${num}`) : 'Dish of the day'}
          </Text>
          {coachOn ? null : (
            <Text style={styles.stars} accessibilityLabel={`${stars} stars if you solve it now`}>
              {'★'.repeat(starsFor(lv, spent + (phase === 'plan' ? 1 : 0)))}
              <Text style={{ color: 'rgba(255,255,255,0.3)' }}>{'★'.repeat(3 - starsFor(lv, spent + (phase === 'plan' ? 1 : 0)))}</Text>
            </Text>
          )}
        </View>
        <IconBtn icon="⟳" label={wide ? 'Turn the screen upright' : 'Turn the screen sideways'} onPress={turnScreen} />
      </View>

      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingLeft: insets.left + 6, paddingRight: insets.right + 6, paddingBottom: insets.bottom + 4 }}>
          <View>
            {dishView}
            {toast}
          </View>
          <View style={{ width: Math.min(360, usableW - S - 40), gap: 12, alignItems: 'center' }}>
            {goals}
            {timeline}
            <View style={{ minHeight: 44, justifyContent: 'center' }}>{words}</View>
            {tools}
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingBottom: insets.bottom + 6 }}>
          {goals}
          <View>
            {dishView}
            {toast}
          </View>
          {timeline}
          <View style={{ minHeight: coachOn ? 94 : 28, justifyContent: 'center', paddingHorizontal: 12 }}>{words}</View>
          <View style={{ paddingHorizontal: 12, alignSelf: 'stretch', alignItems: 'center' }}>{tools}</View>
        </View>
      )}

      {phase === 'news' && card1 ? (
        <Overlay back="rgba(2,18,22,0.72)">
          <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: wide ? 580 : 400 }]}>
            {back}
            <Text style={styles.newsTag}>{lv.boss ? 'BOSS' : 'NEW'}</Text>
            <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 12, alignSelf: 'stretch' }}>
            {lv.boss ? (
              <View style={{ width: 140, height: 124 }}>
                <Cards cards={BIG_VIRUS} size={118} width={140} height={124} />
              </View>
            ) : (
              <NewsDemo about={news!} size={wide ? Math.min(170, height * 0.45) : 176} skin={save.skin} world={world} />
            )}
            <View style={{ gap: 8, alignItems: 'center', ...(wide ? { flex: 1 } : { alignSelf: 'stretch' }) }}>
            <Text style={[T.h2, { textAlign: 'center' }]}>{lv.boss ? virus : `${card1.icon} ${card1.title}`}</Text>
            <Text style={[T.body, { textAlign: 'center', lineHeight: 22 }]}>{card1.text}</Text>
            <Btn
              title={lv.boss ? 'Bring it on!' : 'Got it!'}
              onPress={() => {
                markSeen(news!);
                setPhase('plan');
              }}
              style={{ alignSelf: 'stretch' }}
            />
            </View>
            </View>
          </Animated.View>
        </Overlay>
      ) : null}

      {paused && !final ? (
        <Overlay back="rgba(2,18,22,0.96)">
          <View style={[styles.card, { maxWidth: 400 }]}>
            {back}
            <Text style={[T.h2, { textAlign: 'center' }]}>Paused</Text>
            <Text style={styles.hint}>{labOf(world).name}</Text>
            <Btn title="Resume" onPress={() => setPaused(false)} style={{ alignSelf: 'stretch' }} />
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              <Btn title="Restart" kind="light" onPress={restart} style={{ flex: 1 }} />
              <Btn title="Leave" kind="light" onPress={onBack} style={{ flex: 1 }} />
            </View>
          </View>
        </Overlay>
      ) : null}

      {card ? (
        <Overlay>
          {final?.stars === 3 ? <Confetti /> : null}
          {card}
        </Overlay>
      ) : null}
    </View>
  );
}

function Goal({ icon, text, label, done, hot }: { icon: string; text: string; label: string; done?: boolean; hot?: boolean }) {
  return (
    <View style={[styles.goal, done && { borderColor: C.good }, hot && { borderColor: C.bad, borderWidth: 2 }]} accessible accessibilityLabel={`${text} ${label}`}>
      {icon === 'nest' ? <View style={styles.nest} /> : icon === 'virus' ? <View style={{ width: 20, height: 24 }}><Cards cards={SMALL_VIRUS_GOAL} size={24} width={24} height={24} /></View> : <Text style={{ fontSize: 16 }}>{icon}</Text>}
      <Text style={styles.goalText}>{text}</Text>
      {done ? <Text style={[styles.goalText, { color: C.good }]}>✓</Text> : null}
    </View>
  );
}
function Tool({ icon, label, sub, onPress, off, say }: { icon: string; label: string; sub: string; onPress: () => void; off?: boolean; say: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${say}. ${sub}`} disabled={off} onPress={() => { vibrate.tap(); onPress(); }} style={({ pressed }) => [styles.tool, { opacity: off ? 0.5 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
      <LinearGradient colors={['#26818A', '#0F4650']} style={StyleSheet.absoluteFill} />
      <Text style={{ fontSize: 19 }}>{icon}</Text>
      <Text style={styles.toolText} numberOfLines={1}>{label}</Text>
      <Text style={styles.toolSub} numberOfLines={1}>{sub}</Text>
    </Pressable>
  );
}
function Gift({ text, go, onPress }: { text: string; go: string; onPress: () => void }) {
  return (
    <Animated.View entering={ZoomIn.delay(700)} style={styles.gift}>
      <Text style={styles.giftText}>{text}</Text>
      <Text style={styles.giftSub} onPress={onPress} accessibilityRole="button">
        {go}
      </Text>
    </Animated.View>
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
    <Animated.View style={[{ position: 'absolute', right: 12, top: 12, zIndex: 2 }, st]} pointerEvents="none">
      <Text style={{ fontSize: 30 }}>👈</Text>
    </Animated.View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 };
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgTop, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58 },
  titleText: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF', ...shadow },
  stars: { fontFamily: FONT.bold, fontSize: 17, color: C.gold, letterSpacing: 2, ...shadow },
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', minHeight: 36 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, borderRadius: 12, paddingHorizontal: 9, backgroundColor: 'rgba(4,30,36,0.82)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.16)' },
  health: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, borderRadius: 14, paddingHorizontal: 9, backgroundColor: 'rgba(4,20,26,0.85)', borderWidth: 1.5, borderColor: '#FF7A6B' },
  healthBar: { width: 150, height: 14, borderRadius: 7, padding: 1, backgroundColor: 'rgba(255,255,255,0.16)' },
  nest: { width: 19, height: 19, borderRadius: 10, borderWidth: 3.5, borderColor: '#F2B632', backgroundColor: 'rgba(255,208,74,0.25)', boxShadow: '0 1px 2px rgba(0,0,0,0.6)' },
  goalText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
  timeline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dash: { width: 12, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: 2 },
  dayDot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(4,30,36,0.82)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  dayOn: { backgroundColor: C.lime, borderColor: '#FFFFFF' },
  dayText: { fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF' },
  line: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF', textAlign: 'center', ...shadow },
  tools: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', maxWidth: 460, width: '100%', alignItems: 'center', height: 68 },
  tool: { flex: 1, height: 62, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', boxShadow: '0 4px 0 rgba(0,0,0,0.4)' },
  toolText: { fontFamily: FONT.bold, fontSize: 12.5, color: '#FFFFFF' },
  toolSub: { fontFamily: FONT.semi, fontSize: 11, color: C.soft },
  toast: { position: 'absolute', top: 14, alignSelf: 'center', backgroundColor: 'rgba(255,247,224,0.97)', borderRadius: 16, borderWidth: 2, borderColor: C.gold, paddingHorizontal: 18, paddingVertical: 6, alignItems: 'center' },
  toastSmall: { fontFamily: FONT.bold, fontSize: 11, color: '#9A6A00', letterSpacing: 1.5 },
  toastText: { fontFamily: FONT.bold, fontSize: 19, color: '#15333A' },
  coach: { alignSelf: 'center', maxWidth: 460, backgroundColor: 'rgba(255,247,224,0.98)', borderColor: C.gold, borderWidth: 2, borderRadius: 16, paddingVertical: 7, paddingHorizontal: 12 },
  coachText: { fontFamily: FONT.semi, fontSize: 15, color: '#15333A', lineHeight: 19, textAlign: 'center' },
  card: { borderRadius: 26, padding: 18, paddingTop: 14, gap: 10, width: '100%', alignItems: 'center', borderWidth: 1, borderColor: C.cardLight, backgroundColor: C.card, boxShadow: '0 14px 30px rgba(0,0,0,0.45)', marginTop: 16 },
  ribbon: { alignSelf: 'center', marginTop: -34, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 22, paddingVertical: 8, boxShadow: '0 5px 0 #1C5208', transform: [{ rotate: '-2deg' }] },
  ribbonText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(10,60,10,0.7)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  bigStar: { fontSize: 46, color: C.gold, textShadowColor: 'rgba(150,100,10,0.5)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  starOff: { color: 'rgba(255,255,255,0.18)', textShadowColor: 'transparent' },
  statRow: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  hint: { fontFamily: FONT.body, fontSize: 14, color: C.soft, textAlign: 'center' },
  gift: { alignSelf: 'stretch', borderWidth: 2, borderColor: C.gold, backgroundColor: 'rgba(255,207,74,0.14)', borderRadius: 14, padding: 8, alignItems: 'center' },
  giftText: { fontFamily: FONT.bold, fontSize: 15, color: C.gold, textAlign: 'center' },
  giftSub: { fontFamily: FONT.semi, fontSize: 14, color: '#FFFFFF', textDecorationLine: 'underline', paddingVertical: 6 },
  helperText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFE2C4', textAlign: 'center' },
  newsTag: { fontFamily: FONT.bold, fontSize: 12, color: '#08303A', backgroundColor: C.lime, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', letterSpacing: 2 },
});
