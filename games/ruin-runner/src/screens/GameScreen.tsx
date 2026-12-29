import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import Animated, { FadeIn, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ARROW, LAST_TEXT, lessonsFor } from '../coach';
import { Arena } from '../components/Arena';
import { Confetti } from '../components/Confetti';
import { Controls, TouchHub } from '../components/Controls';
import { DemoRun } from '../components/DemoRun';
import { Btn, Overlay, Stat, T } from '../components/ui';
import { drawWorld, emit, resetWorld } from '../components/world';
import { DT, FLY_T, LEVELS, MAGNET_T, WORLDS, dailyLevel, endlessLevel, extendEndless, levelFor, newRun, placeOf, starsFor, step, zoneAt, type Move, type Run } from '../engine/run';
import { noStats, type Stats } from '../missions';
import { NEWS } from '../news';
import { play, vibrate } from '../sound';
import { addRun, failLevel, finishDaily, finishEndless, finishLevel, getSave, heartsFor, markSeen, todayKey, totalStars, turnScreen, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

export type Mode = { kind: 'level'; num: number; coach?: boolean } | { kind: 'daily' } | { kind: 'endless' };
type Props = { mode: Mode; onBack: () => void; onLevel: (num: number) => void; onLevels: () => void; onHeroes: () => void };
type Toast = { id: number; text: string; color?: string };
type Hud = { coins: number; hearts: number; z: number; magnet: number; fly: number; shield: boolean; orbs: number; near: boolean };
type Final = { kind: 'win' | 'fail' | 'endless'; stars: number; coins: number; hits: number; time: number; metres: number; record: boolean; streak: number; orbs: number; paid: number; gifts: { kind: string; name: string }[] };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

export function GameScreen({ mode, onBack, onLevel, onLevels, onHeroes }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const num = mode.kind === 'level' ? mode.num : 0;
  const coachOn = mode.kind === 'level' && mode.num === 1 && (!!mode.coach || !getSave().seenIntro);
  const [runId, setRunId] = useState(0);
  const [seed] = useState(() => Date.now() % 100000);
  // levels and the daily are fixed; an endless path is built as you go, so it is new each time
  const lv = useMemo(() => (mode.kind === 'level' ? levelFor(mode.num) : mode.kind === 'daily' ? dailyLevel(todayKey()) : endlessLevel((seed + runId * 7919) % 100000)), [mode, runId, seed]);
  const lessons = useMemo(() => lessonsFor(lv), [lv]);
  const [hearts0, setHearts0] = useState(() => (coachOn ? 99 : mode.kind === 'level' ? heartsFor(mode.num) : 3));
  const picture = useSharedValue<SkPicture>(createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1)));
  const run = useRef<Run | null>(null);
  const [hud, setHud] = useState<Hud>({ coins: 0, hearts: hearts0, z: 0, magnet: 0, fly: 0, shield: false, orbs: 0, near: false });
  const [final, setFinal] = useState<Final | null>(null);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<'news' | 'ready' | 'run'>(() => (mode.kind === 'level' && lv.news && !getSave().seen.includes(lv.news) ? 'news' : 'ready'));
  const [count, setCount] = useState(3);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lesson, setLesson] = useState(coachOn ? 0 : -1);
  const [frozen, setFrozen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [starsBefore] = useState(() => totalStars(getSave()));
  const [bestBefore, setBestBefore] = useState(() => getSave().endless.best);
  const live = useRef({ paused: false, phase: 'ready' as string, width, height, lowFx: save.settings.lowFx, lesson: coachOn ? 0 : -1, frozen: false, shake: 0, look: { hero: save.hero, trail: save.trail, skin: save.skin } });
  const stats = useRef<Stats>(noStats());
  useEffect(() => {
    live.current = { ...live.current, paused, phase, width, height, lowFx: save.settings.lowFx, look: { hero: save.hero, trail: save.trail, skin: save.skin } };
  }, [paused, phase, width, height, save.settings.lowFx, save.hero, save.trail, save.skin]);

  // ---- 3, 2, 1, GO ----
  useEffect(() => {
    if (phase !== 'ready' || paused) return;
    const id = setTimeout(
      () => {
        if (coachOn || count === 0) return setPhase('run');
        play(count === 1 ? 'star' : 'tap');
        setCount(count - 1);
      },
      coachOn ? 600 : count === 0 ? 350 : 480,
    );
    return () => clearTimeout(id);
  }, [phase, count, paused, coachOn]);

  // ---- the game loop ----
  useEffect(() => {
    const r = newRun(lv, hearts0);
    run.current = r;
    resetWorld();
    stats.current = noStats();
    // browser play-tests (dev builds only) read the run
    if (__DEV__ && Platform.OS === 'web') (globalThis as { __ruin?: { r: Run; lv: typeof lv } }).__ruin = { r, lv };
    let raf = 0;
    let last = 0;
    let acc = 0;
    let frame = 0;
    let finished = false;
    let toastId = 0;
    let cursed = false;
    let pace = 1 / 60; // the usual time between two pictures
    let light = false; // the lighter view, switched on by itself when the phone can't keep up
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, f: () => void) => {
      const id = setTimeout(() => {
        timers.delete(id);
        f();
      }, ms);
      timers.add(id);
    };
    const addToast = (text: string, color?: string) => {
      const id = ++toastId;
      setToasts((t) => [...t.slice(-1), { id, text, color }]);
      later(1200, () => setToasts((t) => t.filter((x) => x.id !== id)));
    };
    const react = () => {
      const L = live.current;
      const st = stats.current;
      for (const ev of r.events) {
        const t = ev.type;
        if (t === 'coin') play('coin');
        else if (t === 'jump') {
          play('jump');
          st.jumps++;
        } else if (t === 'slide') {
          play('slide');
          st.slides++;
        } else if (t === 'lane') play('lane');
        else if (t === 'turn') {
          play('turn');
          vibrate.soft();
          st.turns++;
        } else if (t === 'land' || t === 'roof') play('land');
        else if (t === 'pad') {
          play('spring');
          vibrate.soft();
        } else if (t === 'magnet' || t === 'shield' || t === 'wings' || t === 'heart') {
          play(t === 'wings' ? 'wings' : t === 'heart' ? 'heart' : 'power');
          vibrate.soft();
          st.powers++;
          addToast({ magnet: 'Coin magnet!', shield: 'Shield up!', wings: 'FLY!', heart: '+1 ♥' }[t], t === 'heart' ? C.bad : C.lime);
        } else if (t === 'orb') {
          play('orb');
          vibrate.soft();
          st.powers++;
          addToast(r.orbs === lv.orbs ? 'The giant is beaten!' : ['Take that!', 'Smash!', 'Right in the core!'][r.orbs % 3], '#7CF2FF');
        } else if (t === 'block') {
          play('block');
          vibrate.hit();
          addToast('Shield saved you!', '#7CE8FF');
        } else if (t === 'hit') {
          play('hit');
          vibrate.hit();
          L.shake = 1;
          if (lv.beast) later(150, () => play('roar'));
          if (ev.k === 'turn') addToast('Swipe at the corner!', C.accentLight);
        } else if (t === 'bite') addToast('It got you! −2 ♥', C.bad);
        else if (t === 'bump') {
          play('land');
          L.shake = 0.5;
        } else if (t === 'fall') play('fall');
        else if (t === 'drop') play('stone');
        else if (t === 'near') {
          play('close');
          st.near++;
          addToast('Close one!', C.lime);
        } else if (t === 'clear') {
          if (ev.streak % 10 === 0) addToast(`${ev.streak} in a row!`, C.gold);
        } else if (t === 'over') vibrate.lose();
        else if (t === 'finish') {
          play('win');
          vibrate.win();
        }
      }
      const now = zoneAt(r, 'cursed');
      if (now !== cursed) {
        cursed = now;
        play('power');
        addToast(now ? 'CURSED: left is right!' : 'The curse is gone', '#D9A8FF');
      }
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtReal = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const L = live.current;
      if (L.phase === 'run' && dtReal > 0 && dtReal < 0.1) pace += (dtReal - pace) * 0.015;
      if (pace > 1 / 42) light = true;
      const ended = r.won || r.over;
      if (!L.paused && !L.frozen && (L.phase === 'run' || ended)) {
        acc += dtReal;
        let n = 0;
        while (acc >= DT && n < 5) {
          // the coach stops the run right before each obstacle and waits for the player
          const ls = L.lesson >= 0 ? lessons[L.lesson] : undefined;
          if (ls && r.z >= lv.script[ls.step].z) {
            if (ls.wait) {
              L.frozen = true;
              setFrozen(true);
              acc = 0;
              break;
            }
            if (r.z > lv.script[ls.step].z + 9) {
              L.lesson++;
              setLesson(L.lesson);
            }
          }
          step(r);
          emit(r, r.events, L.look, L.lowFx || light, DT);
          react();
          extendEndless(r);
          acc -= DT;
          n++;
        }
        if (n === 5) acc = 0; // fell behind (slow phone): drop time instead of rushing
      } else acc = 0;
      L.shake = Math.max(0, L.shake - dtReal * 3);
      picture.value = drawWorld(r, { w: L.width, h: L.height, lowFx: L.lowFx || light, shake: L.paused ? 0 : L.shake, flagZ: mode.kind === 'endless' && bestBefore > 60 ? bestBefore : undefined }, L.look);
      if (++frame % 6 === 0) {
        const h: Hud = { coins: r.coins, hearts: r.hearts, z: r.z, magnet: r.magnet, fly: r.fly, shield: r.shield, orbs: r.orbs, near: r.near > 0 };
        setHud((o) => (o.coins === h.coins && o.hearts === h.hearts && Math.abs(o.z - h.z) < 0.5 && o.shield === h.shield && o.near === h.near ? o : h));
      }
      // ---- the end of a run: save it once, then show the card ----
      if (!finished && ended && r.endT > (r.won ? 1.2 : 0.9)) {
        finished = true;
        const s: Stats = { ...stats.current, coins: r.coins, metres: Math.floor(r.z) };
        const base = { coins: r.coins, hits: r.hits, time: r.t - r.endT, metres: s.metres, record: false, streak: r.bestStreak, orbs: r.orbs, stars: 0, gifts: [] };
        if (mode.kind === 'endless') {
          const { record, paid } = finishEndless(s);
          if (record) later(500, () => play('unlock'));
          else play('lose');
          setFinal({ ...base, kind: 'endless', record, paid });
        } else if (r.over) {
          if (mode.kind === 'level') failLevel(mode.num);
          play('lose');
          setFinal({ ...base, kind: 'fail', paid: addRun(s) });
        } else {
          const stars = starsFor(r);
          const paid = mode.kind === 'level' ? finishLevel(mode.num, stars, s) : finishDaily(stars, s);
          const gifts = UNLOCKS.filter((u) => u.stars > starsBefore && u.stars <= totalStars(getSave()));
          if (gifts.length || paid) later(900, () => play('unlock'));
          for (let i = 0; i < stars; i++) later(300 + i * 180, () => play('star'));
          setFinal({ ...base, kind: 'win', stars, gifts, paid });
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
    // a new run starts when the level changes or "Again" is pressed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lv, runId, picture]);

  // pause when the app goes to the background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && run.current && !run.current.won && !run.current.over) setPaused(true);
    });
    return () => sub.remove();
  }, []);

  // ---- input ----
  const playing = phase === 'run' && !paused && !final;
  const onMove = useCallback(
    (m: Move) => {
      const r = run.current;
      const L = live.current;
      if (!r) return;
      if (L.frozen) {
        const want = lv.script[lessons[L.lesson].step].m;
        if (m !== want) {
          setNote('Not that way: follow the glowing arrow!');
          return;
        }
        L.frozen = false;
        L.lesson++;
        setFrozen(false);
        setLesson(L.lesson);
        setNote(null);
      } else if (L.lesson >= 0 && lessons[L.lesson]?.wait) return; // the coach has not reached the next move yet
      r.q.push(m);
    },
    [lv, lessons],
  );
  // arrow keys in the browser preview
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !playing) return;
    const keys: Record<string, Move> = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', ' ': 'U' };
    const down = (e: KeyboardEvent) => {
      if (!e.repeat && keys[e.key]) onMove(keys[e.key]);
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [playing, onMove]);

  const restart = () => {
    const h = coachOn ? 99 : mode.kind === 'level' ? heartsFor(mode.num) : 3;
    const r = run.current;
    if (r && !final) addRun({ ...stats.current, coins: r.coins, metres: Math.floor(r.z) });
    setBestBefore(getSave().endless.best);
    setHearts0(h);
    setFinal(null);
    setHud({ coins: 0, hearts: h, z: 0, magnet: 0, fly: 0, shield: false, orbs: 0, near: false });
    setToasts([]);
    setPaused(false);
    setCount(3);
    setPhase('ready');
    Object.assign(live.current, { frozen: false, lesson: coachOn ? 0 : -1, shake: 0 });
    setLesson(coachOn ? 0 : -1);
    setFrozen(false);
    setNote(null);
    setRunId((n) => n + 1);
  };
  const leave = () => {
    const r = run.current;
    if (r && !final) addRun({ ...stats.current, coins: r.coins, metres: Math.floor(r.z) });
    onBack();
  };

  // ---- what the coach says and which control glows ----
  const ls = lesson >= 0 ? lessons[lesson] : undefined;
  const coachText = lesson < 0 ? null : ls ? ls.text(save.settings.controls) : LAST_TEXT;
  const need = frozen && ls ? lv.script[ls.step].m : null;

  const title = mode.kind === 'level' ? `Level ${num}` : mode.kind === 'daily' ? 'Daily path' : 'Endless';
  const progress = Number.isFinite(lv.finish) ? Math.max(0, Math.min(1, hud.z / lv.finish)) : 0;
  const hudTop = insets.top + 6;
  const wide = width > height;
  const buttons = { gap: 10, alignSelf: 'stretch', flexDirection: wide ? 'row-reverse' : 'column' } as const;
  const flex = (n: number) => (wide ? { flex: n } : undefined);
  const back = <LinearGradient colors={['#17595A', '#0A3336']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />;
  const paidLine = final?.paid ? (
    <Animated.View entering={ZoomIn.delay(600)} style={styles.paid}>
      <Text style={[styles.giftText, { color: C.lime }]}>🎯 Missions complete: +{final.paid} coins</Text>
    </Animated.View>
  ) : null;

  // ---- result cards ----
  let card = null;
  if (final?.kind === 'win') {
    const daily = mode.kind === 'daily';
    const share = () => Share.share({ message: `Ruin Runner daily path ${todayKey()}: ${'★'.repeat(final.stars)}${'☆'.repeat(3 - final.stars)}, ${final.coins} coins, ${final.hits} hits. Can you beat it?` }).catch(() => {});
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { maxWidth: 560 }]}>
        {back}
        <View style={styles.ribbon}>
          <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ribbonText}>{coachOn ? 'YOU DID IT!' : lv.boss ? 'GIANT ESCAPED!' : daily ? 'DAILY PATH DONE!' : num >= LEVELS ? `ALL ${LEVELS} DONE!` : 'YOU MADE IT!'}</Text>
        </View>
        <View style={styles.starRow} accessible accessibilityLabel={`${final.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <Animated.Text key={i} entering={ZoomIn.delay(250 + i * 180).springify()} style={[styles.bigStar, i >= final.stars && styles.starOff, i === 1 && { marginTop: -8 }]}>
              ★
            </Animated.Text>
          ))}
        </View>
        <View style={styles.statRow}>
          <Stat label="Coins" value={`${final.coins}/${lv.coins}`} good={final.coins >= lv.coinPar} />
          <Stat label="Hits" value={String(final.hits)} good={final.hits === 0} />
          {lv.orbs ? <Stat label="Orbs" value={`${final.orbs}/${lv.orbs}`} good={final.orbs >= lv.orbs} /> : <Stat label="Best streak" value={String(final.streak)} />}
        </View>
        {final.stars < 3 ? <Text style={styles.hint}>Three stars: no hits, {lv.coinPar} coins{lv.orbs ? ' and every blue orb' : ''}.</Text> : null}
        {daily ? <Text style={styles.hint}>🔥 Daily streak: {save.daily.streak} day{save.daily.streak === 1 ? '' : 's'}</Text> : null}
        {paidLine}
        {final.gifts.map((u) => (
          <Animated.View key={u.name} entering={ZoomIn.delay(700)} style={styles.gift}>
            <Text style={styles.giftText}>🎁 New {u.kind.toLowerCase()}: {u.name}</Text>
            <Text style={styles.giftSub} onPress={onHeroes}>
              Try it in Heroes ›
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
    const next = mode.kind === 'level' ? heartsFor(mode.num) : 3;
    const pct = Math.round(progress * 100);
    card = (
      <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: 500 }]}>
        <LinearGradient colors={['#5A2A3A', '#24101E']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
        <Text style={[T.h2, { textAlign: 'center' }]}>{pct >= 75 ? 'So close!' : 'Out of hearts'}</Text>
        <Text style={styles.hint}>You got {pct}% of the way and kept your {final.coins} coins.</Text>
        <View style={styles.progressBig}>
          <LinearGradient colors={[C.lime, C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 12, borderRadius: 6, width: `${Math.max(4, pct)}%` }} />
        </View>
        {next > hearts0 ? (
          <Animated.View entering={ZoomIn.delay(300)} style={styles.helper}>
            <Text style={styles.helperText}>❤️ Next try: {next} hearts instead of {hearts0}</Text>
          </Animated.View>
        ) : null}
        {paidLine}
        <View style={buttons}>
          <Btn title="Try again" onPress={restart} style={flex(1.4)} />
          <Btn title={mode.kind === 'level' ? 'Levels' : 'Menu'} kind="light" onPress={mode.kind === 'level' ? onLevels : onBack} style={flex(1)} />
        </View>
      </Animated.View>
    );
  } else if (final?.kind === 'endless') {
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { maxWidth: 520 }]}>
        {back}
        <View style={styles.ribbon}>
          <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ribbonText}>RUN OVER</Text>
        </View>
        <CountUp to={final.metres} style={styles.big} suffix=" m" />
        {final.record ? <RecordBadge /> : <Text style={styles.hint}>{save.endless.best - final.metres} m short of your best ({save.endless.best} m)</Text>}
        <View style={styles.statRow}>
          <Stat label="Coins" value={String(final.coins)} />
          <Stat label="Best streak" value={String(final.streak)} />
          <Stat label="Time" value={fmt(final.time)} />
        </View>
        {paidLine}
        <View style={buttons}>
          <Btn title="Run again" onPress={restart} style={flex(1.4)} />
          <Btn title="Menu" kind="light" onPress={onBack} style={flex(1)} />
        </View>
      </Animated.View>
    );
  }

  const news = lv.news ? NEWS[lv.news] : null;
  const demoH = Math.min(wide ? height * 0.42 : 210, 230);
  return (
    <TouchHub style={styles.root}>
      <Arena picture={picture} />
      <Controls mode={save.settings.controls} active={playing} glow={need} onMove={onMove} top={hudTop + 52} />

      {/* top bar */}
      <View style={[styles.top, { paddingTop: hudTop, paddingLeft: insets.left + 10, paddingRight: insets.right + 10, gap: 7 }]} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pause"
          onPress={() => {
            play('tap');
            setPaused(true);
          }}
          style={styles.pause}>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <View style={styles.bar} />
            <View style={styles.bar} />
          </View>
        </Pressable>
        <View style={{ flex: 1, justifyContent: 'center', gap: 2 }} pointerEvents="none">
          {mode.kind === 'endless' ? (
            <Text style={styles.metres} numberOfLines={1} accessibilityLabel={`${Math.floor(hud.z)} metres`}>
              {Math.floor(hud.z)} m
            </Text>
          ) : (
            <>
              <Text style={[styles.titleText, shadow, { textAlign: 'center' }]} numberOfLines={1}>
                {title}
                {lv.boss ? ' · BOSS' : ''}
              </Text>
              <View style={styles.track} accessible accessibilityLabel={`${Math.round(progress * 100)} percent of the path`}>
                <View style={{ height: 22, justifyContent: 'center' }}>
                  <LinearGradient colors={[C.lime, C.good]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 10, borderRadius: 5, width: `${Math.max(2, progress * 100)}%` }} />
                  <View style={[styles.dot, { left: `${progress * 100}%` }]} />
                </View>
                <Text style={styles.flag}>🏁</Text>
              </View>
            </>
          )}
        </View>
        {coachOn ? null : (
          <View style={[styles.chip, hud.near && { backgroundColor: '#8C1C2E' }]} pointerEvents="none" accessible accessibilityLabel={`${hud.hearts} hearts`}>
            <Text style={styles.heart}>♥</Text>
            <Text style={styles.chipNum}>{Math.max(0, hud.hearts)}</Text>
          </View>
        )}
        <View style={styles.chip} pointerEvents="none" accessible accessibilityLabel={`${hud.coins} coins`}>
          <View style={styles.coinDot} />
          <Text style={styles.chipNum}>{hud.coins}</Text>
        </View>
      </View>

      {/* powers at work, and the giant's health */}
      {!final && !coachOn ? (
        <View style={{ position: 'absolute', top: hudTop + 54, left: insets.left + 10, gap: 5, alignItems: 'flex-start' }} pointerEvents="none">
          {lv.orbs ? <PowerBar icon="🗿" part={1 - hud.orbs / lv.orbs} color="#FF6A6A" /> : null}
          {hud.magnet > 0 ? <PowerBar icon="🧲" part={hud.magnet / MAGNET_T} color="#FF8A8F" /> : null}
          {hud.fly > 0 ? <PowerBar icon="🕊️" part={hud.fly / FLY_T} color="#FFFFFF" /> : null}
          {hud.shield ? <PowerBar icon="🛡️" part={1} color="#4FC3FF" /> : null}
        </View>
      ) : null}

      {/* messages */}
      <View style={[styles.msgs, { top: hudTop + (coachText && !final ? 140 : 66) }]} pointerEvents="none">
        {toasts.map((t) => (
          <Animated.Text key={t.id} entering={ZoomIn.duration(150)} exiting={FadeOut.duration(200)} style={[styles.toast, t.color ? { color: t.color } : null]}>
            {t.text}
          </Animated.Text>
        ))}
      </View>

      {/* the coach */}
      {coachText && !final ? (
        <Animated.View key={lesson} entering={ZoomIn.duration(200)} style={[styles.coach, { top: hudTop + 58, maxWidth: Math.min(520, width - 24) }]} pointerEvents="none">
          <Text style={styles.coachText}>{coachText}</Text>
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </Animated.View>
      ) : null}
      {need ? (
        <View style={[styles.center, { justifyContent: 'flex-end', paddingBottom: height * 0.1 }]} pointerEvents="none">
          <SwipeHint m={need} />
        </View>
      ) : null}

      {/* 3, 2, 1, GO */}
      {phase === 'ready' && !paused && !coachOn ? (
        <View style={styles.center} pointerEvents="none">
          <Animated.Text key={count} entering={ZoomIn.duration(220)} style={styles.count}>
            {count > 0 ? count : 'GO!'}
          </Animated.Text>
          <Text style={styles.place}>{mode.kind === 'endless' ? WORLDS[placeOf(lv.world)] : WORLDS[lv.world]}</Text>
          {lv.tw.length ? <Text style={styles.place}>{lv.tw.map((t) => `${NEWS[t].icon} ${NEWS[t].title}`).slice(0, mode.kind === 'endless' ? 0 : 3).join('   ')}</Text> : null}
          {hearts0 > 3 ? <Text style={styles.helperBig}>❤️ {hearts0} hearts this time</Text> : null}
        </View>
      ) : null}

      {/* something new: the card shows it live */}
      {phase === 'news' && news ? (
        <Overlay back="rgba(3,18,20,0.7)">
          <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: wide ? 620 : 420 }]}>
            {back}
            <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12, alignItems: 'center', alignSelf: 'stretch' }}>
              <DemoRun width={wide ? 260 : Math.min(300, width - 90)} height={demoH} level={num} from={lv.boss ? 40 : lv.v * 2} />
              <View style={{ gap: 8, alignItems: 'center', ...(wide ? { flex: 1 } : { alignSelf: 'stretch' }) }}>
                <Text style={styles.newsTag}>{lv.boss ? 'BOSS' : 'NEW'}</Text>
                <Text style={[T.h2, { textAlign: 'center' }]}>
                  {news.icon} {news.title}
                </Text>
                <Text style={[T.body, { textAlign: 'center', lineHeight: 22 }]}>{news.text}</Text>
                <Btn
                  title="Got it, run!"
                  onPress={() => {
                    markSeen(lv.news!);
                    setPhase('ready');
                  }}
                  style={{ alignSelf: 'stretch' }}
                />
              </View>
            </View>
          </Animated.View>
        </Overlay>
      ) : null}

      {/* paused */}
      {paused && !final ? (
        <Overlay>
          <View style={[styles.card, { maxWidth: 400 }]}>
            {back}
            <Text style={[T.h2, { textAlign: 'center' }]}>Paused</Text>
            <Btn title="Resume" onPress={() => setPaused(false)} style={{ alignSelf: 'stretch' }} />
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              <Btn title="Restart" kind="light" onPress={restart} style={{ flex: 1 }} />
              <Btn title="Leave" kind="light" onPress={leave} style={{ flex: 1 }} />
            </View>
            <Btn title={save.settings.screen === 'upright' ? '⟳  Turn sideways' : '⟳  Turn upright'} kind="light" onPress={turnScreen} style={{ alignSelf: 'stretch' }} />
          </View>
        </Overlay>
      ) : null}

      {card ? (
        <Overlay>
          {(final?.kind === 'win' && final.stars === 3) || final?.record ? <Confetti /> : null}
          {card}
        </Overlay>
      ) : null}
    </TouchHub>
  );
}

function PowerBar({ icon, part, color }: { icon: string; part: number; color: string }) {
  return (
    <View style={styles.power}>
      <Text style={{ fontSize: 14 }}>{icon}</Text>
      <View style={styles.powerBar}>
        <View style={{ height: 7, borderRadius: 4, backgroundColor: color, width: `${Math.max(0, Math.min(1, part)) * 100}%` }} />
      </View>
    </View>
  );
}

/** A big arrow that glides the way the player should swipe, again and again. */
function SwipeHint({ m }: { m: Move }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withRepeat(withSequence(withTiming(0, { duration: 1 }), withTiming(1, { duration: 750 })), -1, false));
  }, [p]);
  const dx = m === 'L' ? -1 : m === 'R' ? 1 : 0, dy = m === 'U' ? -1 : m === 'D' ? 1 : 0;
  const st = useAnimatedStyle(() => ({ opacity: 1 - p.value * 0.7, transform: [{ translateX: dx * p.value * 90 }, { translateY: dy * p.value * 70 }] }));
  return (
    <Animated.View entering={FadeIn.duration(150)}>
      <Animated.Text style={[styles.swipeArrow, st]}>{ARROW[m]}</Animated.Text>
    </Animated.View>
  );
}

/** A number that counts up like a scoreboard. */
function CountUp({ to, style, suffix = '' }: { to: number; style: object; suffix?: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / 900);
      setShown(Math.round(to * (1 - (1 - k) * (1 - k))));
      if (k >= 1) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, [to]);
  return (
    <Text style={style}>
      {shown}
      {suffix}
    </Text>
  );
}

/** A glowing "NEW RECORD" badge that gently pulses. */
function RecordBadge() {
  const s = useSharedValue(1);
  useEffect(() => {
    s.set(withRepeat(withSequence(withTiming(1.08, { duration: 450 }), withTiming(1, { duration: 450 })), -1, false));
  }, [s]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View entering={ZoomIn.delay(900).springify()} style={[styles.recordBadge, st]}>
      <Text style={styles.recordText}>🏆 NEW RECORD</Text>
    </Animated.View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 };
const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: C.bgTop },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pause: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(6,30,32,0.82)', alignItems: 'center', justifyContent: 'center' },
  bar: { width: 5, height: 16, borderRadius: 2, backgroundColor: '#FFFFFF' },
  titleChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(6,30,32,0.82)', borderRadius: 14, height: 44, paddingHorizontal: 12, maxWidth: 200 },
  titleText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  hard: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', backgroundColor: C.bad, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: 'hidden' },
  track: { height: 22, justifyContent: 'center', backgroundColor: 'rgba(6,30,32,0.7)', borderRadius: 11, paddingHorizontal: 6, paddingRight: 28 },
  dot: { position: 'absolute', top: 3, width: 16, height: 16, borderRadius: 8, backgroundColor: C.accent, borderWidth: 2.5, borderColor: '#FFFFFF', marginLeft: -8 },
  flag: { position: 'absolute', right: 4, fontSize: 15 },
  metres: { fontFamily: FONT.bold, fontSize: 28, color: '#FFFFFF', textAlign: 'center', ...shadow },
  metresSub: { fontFamily: FONT.semi, fontSize: 13, color: '#FFFFFF' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(6,30,32,0.82)', paddingHorizontal: 12, height: 44, borderRadius: 14, minWidth: 64, justifyContent: 'center' },
  chipNum: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
  heart: { fontSize: 18, color: C.bad, fontFamily: FONT.bold },
  coinDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFD23D', borderWidth: 3, borderColor: '#E8A21C' },
  msgs: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 2 },
  toast: { fontFamily: FONT.bold, fontSize: 22, color: C.gold, textAlign: 'center', ...shadow },
  coach: { position: 'absolute', alignSelf: 'center', maxWidth: 560, backgroundColor: 'rgba(255,247,224,0.97)', borderColor: '#F2B53A', borderWidth: 2, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14, alignItems: 'center', gap: 4 },
  coachText: { fontFamily: FONT.semi, fontSize: 16, color: '#2A2238', lineHeight: 21, textAlign: 'center' },
  note: { fontFamily: FONT.body, fontSize: 13, color: '#B8362A' },
  tapNow: { backgroundColor: C.accent, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 2 },
  tapNowText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF', letterSpacing: 2 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: FONT.bold, fontSize: 84, color: '#FFFFFF', ...shadow },
  place: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF', ...shadow },
  helperBig: { fontFamily: FONT.bold, fontSize: 16, color: '#FFD9E2', marginTop: 4, ...shadow },
  card: { borderRadius: 26, padding: 18, paddingTop: 14, gap: 10, width: '100%', alignItems: 'center', overflow: 'visible', borderWidth: 1, borderColor: C.cardLight, backgroundColor: C.card, boxShadow: '0 14px 30px rgba(0,0,0,0.45)', marginTop: 16 },
  ribbon: { alignSelf: 'center', marginTop: -34, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 22, paddingVertical: 8, boxShadow: '0 5px 0 #6A3004', transform: [{ rotate: '-2deg' }] },
  ribbonText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF', letterSpacing: 1.5 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  bigStar: { fontSize: 46, color: C.gold, textShadowColor: 'rgba(150,100,10,0.5)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  starOff: { color: 'rgba(255,255,255,0.18)', textShadowColor: 'transparent' },
  statRow: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  hint: { fontFamily: FONT.body, fontSize: 13, color: C.soft, textAlign: 'center' },
  gift: { alignSelf: 'stretch', borderWidth: 2, borderColor: C.gold, backgroundColor: 'rgba(255,200,61,0.14)', borderRadius: 14, padding: 8, alignItems: 'center' },
  giftText: { fontFamily: FONT.bold, fontSize: 15, color: C.gold, textAlign: 'center' },
  giftSub: { fontFamily: FONT.semi, fontSize: 13, color: '#FFFFFF', textDecorationLine: 'underline', paddingVertical: 2 },
  progressBig: { alignSelf: 'stretch', height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  helper: { backgroundColor: 'rgba(255,79,123,0.16)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1.5, borderColor: C.bad },
  helperText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFD9E2' },
  big: { fontFamily: FONT.bold, fontSize: 48, color: '#FFFFFF', textAlign: 'center', lineHeight: 54 },
  recordBadge: { backgroundColor: C.gold, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 4, boxShadow: '0 0 16px rgba(255,200,61,0.8)' },
  recordText: { fontFamily: FONT.bold, fontSize: 16, color: '#3A2400', letterSpacing: 1 },
  newsIcon: { fontSize: 34 },
  swipeArrow: { fontFamily: FONT.bold, fontSize: 76, color: '#FFE45C', ...shadow },
  power: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(6,30,32,0.82)', borderRadius: 12, paddingHorizontal: 8, height: 26 },
  powerBar: { width: 56, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  powerText: { fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF' },
  paid: { alignSelf: 'stretch', borderWidth: 2, borderColor: C.lime, backgroundColor: 'rgba(92,242,208,0.14)', borderRadius: 14, padding: 8, alignItems: 'center' },
  newsTag: { fontFamily: FONT.bold, fontSize: 12, color: '#1A1A24', backgroundColor: C.lime, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', letterSpacing: 2 },
});
