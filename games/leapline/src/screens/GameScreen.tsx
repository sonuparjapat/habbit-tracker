import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import Animated, { FadeIn, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arena } from '../components/Arena';
import { Confetti } from '../components/Confetti';
import { Controls, TouchHub } from '../components/Controls';
import { Btn, Overlay, Stat, T } from '../components/ui';
import { cameraFor, drawWorld, emit } from '../components/world';
import { LAST_TEXT, LESSONS, passX, waitX } from '../coach';
import { DT, LEVELS, PRESS, RELEASE, SLIDE, WORLDS, dailyLevel, endlessLevel, extendEndless, levelFor, newRun, starsFor, step, type Run, type Twist } from '../engine/run';
import { play, vibrate } from '../sound';
import { addRun, failLevel, finishDaily, finishEndless, finishLevel, getSave, heartsFor, todayKey, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

export type Mode = { kind: 'level'; num: number; coach?: boolean } | { kind: 'daily' } | { kind: 'endless' };
type Props = { mode: Mode; onBack: () => void; onLevel: (num: number) => void; onLevels: () => void; onLocker: () => void };

const NEWS: Record<Twist, { icon: string; title: string; text: string }> = {
  gaps: { icon: '🕳️', title: 'Gaps', text: 'The track has holes now. Jump over them: fall in and you lose a heart.' },
  bars: { icon: '🚧', title: 'Low bars', text: 'Slide under low bars: tap the left side (or swipe down).' },
  tall: { icon: '📦', title: 'Tall crates', text: 'Too tall for a quick hop. Press and HOLD jump to fly higher.' },
  barrels: { icon: '🛢️', title: 'Rolling barrels', text: 'Barrels roll towards you, so they arrive sooner than you think. Jump them!' },
  birds: { icon: '🐦', title: 'Low birds', text: 'Birds fly at head height. Slide under them.' },
  wide: { icon: '↔️', title: 'Wide gaps and double hurdles', text: 'Hold jump for a long jump, or tap again in the air for a double jump.' },
  springs: { icon: '🟢', title: 'Springs', text: 'Run onto a spring and you fly high over everything. Catch the coins up there!' },
  high: { icon: '🦅', title: 'High birds', text: 'These birds fly above your head. Keep running: if you jump, you hit them!' },
  walls: { icon: '🧱', title: 'Walls', text: 'Too high for one jump. Jump, then tap again near the top for a double jump.' },
  hop2: { icon: '⚡', title: 'Hop, hop!', text: 'Two hurdles (or a hurdle and a gap) close together. Land, and jump again straight away.' },
  combo: { icon: '🔀', title: 'Jump, then slide', text: 'Moves come in pairs now: jump a hurdle and slide under the bar right after it, or the other way round.' },
  swing: { icon: '🎯', title: 'Swinging sandbags', text: 'They swing up and down. Slide under one when it is high, jump it when it is low. Watch it, then pick!' },
  cart: { icon: '🛒', title: 'Rolling carts', text: 'Long carts roll towards you. Jump early, and hold jump to clear the whole cart.' },
  flock: { icon: '🐦', title: 'Flocks', text: 'Two birds, one after the other. Slide early and stay low under both.' },
  triple: { icon: '🔥', title: 'Triple hop', text: 'Three in a row! Jump, jump, jump, each one just after you land.' },
  dive: { icon: '⤵️', title: 'Dive', text: 'A low bar right after a hurdle: jump the hurdle, then slide in the air to dive down under the bar.' },
};

type Toast = { id: number; text: string; color?: string };
type Hud = { coins: number; hearts: number; x: number; over: boolean; done: boolean };
type Final = { kind: 'win' | 'fail' | 'endless'; stars: number; coins: number; hits: number; time: number; metres: number; record: boolean; streak: number; gifts: { kind: string; name: string }[] };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

export function GameScreen({ mode, onBack, onLevel, onLevels, onLocker }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const num = mode.kind === 'level' ? mode.num : 0;
  const coachOn = mode.kind === 'level' && mode.num === 1 && (!!mode.coach || !getSave().seenIntro);
  const [runId, setRunId] = useState(0);
  const [seed] = useState(() => Date.now() % 100000);
  // the track: levels and the daily are fixed; an endless run is built as you go, so it is new each time
  const lv = useMemo(() => (mode.kind === 'level' ? levelFor(mode.num) : mode.kind === 'daily' ? dailyLevel(todayKey()) : endlessLevel((seed + runId * 7919) % 100000)), [mode, runId, seed]);
  const [hearts0, setHearts0] = useState(() => (coachOn ? 99 : mode.kind === 'level' ? heartsFor(mode.num) : 3));
  const picture = useSharedValue<SkPicture>(createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1)));
  const run = useRef<Run | null>(null);
  const [hud, setHud] = useState<Hud>({ coins: 0, hearts: hearts0, x: 0, over: false, done: false });
  const [final, setFinal] = useState<Final | null>(null);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<'news' | 'ready' | 'run'>(() => (mode.kind === 'level' && lv.news && !getSave().stars[String(num)] && !coachOn ? 'news' : 'ready'));
  const [count, setCount] = useState(3);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lesson, setLesson] = useState(coachOn ? 0 : -1);
  const [frozen, setFrozen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [starsBefore] = useState(() => totalStars(getSave()));
  const live = useRef({ paused: false, phase: 'ready' as string, width, height, lowFx: save.settings.lowFx, lesson: coachOn ? 0 : -1, frozen: false, shake: 0, look: { outfit: save.outfit, trail: save.trail, skin: save.skin } });
  useEffect(() => {
    live.current = { ...live.current, paused, phase, width, height, lowFx: save.settings.lowFx, look: { outfit: save.outfit, trail: save.trail, skin: save.skin } };
  }, [paused, phase, width, height, save.settings.lowFx, save.outfit, save.trail, save.skin]);
  const bestBefore = useRef(mode.kind === 'endless' ? getSave().endless.best : 0);

  // ---- 3, 2, 1, GO ----
  useEffect(() => {
    if (phase !== 'ready' || paused) return;
    if (coachOn) {
      const id = setTimeout(() => setPhase('run'), 600);
      return () => clearTimeout(id);
    }
    if (count === 0) {
      const id = setTimeout(() => setPhase('run'), 350);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => {
      play(count === 1 ? 'star' : 'tap');
      setCount((c) => c - 1);
    }, 520);
    return () => clearTimeout(id);
  }, [phase, count, paused, coachOn]);

  // ---- the game loop ----
  useEffect(() => {
    const r = newRun(lv, hearts0);
    run.current = r;
    // browser play-tests (dev builds only) read the run to press at the right spots
    if (__DEV__ && Platform.OS === 'web') (globalThis as { __leapRun?: { r: Run; lv: typeof lv } }).__leapRun = { r, lv };
    let raf = 0;
    let last = 0;
    let acc = 0;
    let frame = 0;
    let finished = false;
    let toastId = 0;
    const cam = { lift: 0 };
    const stats = { jumps: 0, slides: 0 };
    const addToast = (text: string, color?: string) => {
      const id = ++toastId;
      setToasts((t) => [...t.slice(-2), { id, text, color }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 1100);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtReal = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const L = live.current;
      const going = !L.paused && L.phase === 'run' && !L.frozen;
      if (going) {
        acc += dtReal;
        let n = 0;
        while (acc >= DT && n < 4) {
          // the coach stops the run right before each lesson's obstacle and waits for the player
          if (L.lesson >= 0 && L.lesson < LESSONS.length) {
            const ls = LESSONS[L.lesson];
            const wx = waitX(lv, ls);
            if (wx !== null && r.x >= wx - (lv.v * DT) / 2) {
              if (ls.second && r.jumps > 0) {
                // already double-jumped by themselves: nothing to wait for
                L.lesson++;
                setLesson(L.lesson);
              } else {
                L.frozen = true;
                setFrozen(true);
                acc = 0;
                break;
              }
            } else if (wx === null && r.x > passX(lv, ls)) {
              L.lesson++;
              setLesson(L.lesson);
            }
          }
          step(r);
          emit(r, r.events, L.look, L.lowFx);
          for (const ev of r.events) {
            if (ev.type === 'jump') {
              play('jump');
              stats.jumps++;
            } else if (ev.type === 'double') {
              play('double');
              vibrate.soft();
              stats.jumps++;
            } else if (ev.type === 'slide' || ev.type === 'dive') {
              play('slide');
              if (ev.type === 'slide') stats.slides++;
            } else if (ev.type === 'land') {
              if (ev.v > 6) play('land');
            } else if (ev.type === 'coin') play('coin');
            else if (ev.type === 'heart') {
              play('heart');
              vibrate.soft();
              addToast('+1 ♥', C.bad);
            } else if (ev.type === 'spring') {
              play('spring');
              vibrate.soft();
            } else if (ev.type === 'hit') {
              play('hit');
              vibrate.hit();
              L.shake = 1;
            } else if (ev.type === 'fall') {
              play('fall');
              vibrate.hit();
              L.shake = 1;
            } else if (ev.type === 'clear') {
              if (ev.close) {
                play('close');
                addToast('Close one!', C.lime);
              }
              if (ev.streak % 10 === 0) {
                addToast(`${ev.streak} in a row!`, C.gold);
                vibrate.soft();
              }
            } else if (ev.type === 'over') vibrate.lose();
            else if (ev.type === 'finish') {
              play('win');
              vibrate.win();
            }
          }
          extendEndless(r);
          acc -= DT;
          n++;
          if (r.done || r.over) break;
        }
        if (n === 4) acc = 0; // fell behind (slow phone): drop time instead of rushing
      } else if (L.phase !== 'run' || L.paused) acc = 0;
      // draw (the runner idles at the start line during 3-2-1)
      L.shake = Math.max(0, L.shake - dtReal * 3.5);
      if (r.done || r.over) {
        // let the finish (or the fall) play out while drawing
        if (!L.paused) {
          acc += dtReal;
          while (acc >= DT) {
            step(r);
            emit(r, r.events, L.look, L.lowFx);
            acc -= DT;
          }
        }
      }
      picture.value = drawWorld(r, cameraFor(r, L.width, L.height, cam, dtReal, L.lowFx, L.shake, mode.kind === 'endless' && bestBefore.current > 20 ? bestBefore.current : undefined), L.look);
      frame++;
      if (frame % 5 === 0) setHud((h) => (h.coins === r.coins && h.hearts === r.hearts && Math.abs(h.x - r.x) < 0.5 && h.over === !!r.over && h.done === r.done ? h : { coins: r.coins, hearts: r.hearts, x: r.x, over: !!r.over, done: r.done }));
      // ---- the end of a run: save it once, then show the card ----
      if (!finished && (r.done || r.over) && r.endT > (r.done ? 1.1 : 0.9)) {
        finished = true;
        const s = { jumps: stats.jumps, slides: stats.slides, coins: r.coins, metres: r.x };
        const base = { coins: r.coins, hits: r.hits, time: r.t - r.endT, metres: Math.floor(r.x), record: false, streak: r.bestStreak };
        if (mode.kind === 'endless') {
          const record = finishEndless(s);
          if (record) setTimeout(() => play('unlock'), 500);
          else play('lose');
          setFinal({ ...base, kind: 'endless', stars: 0, record, gifts: [] });
        } else if (r.over) {
          if (mode.kind === 'level') failLevel(mode.num);
          addRun(s);
          play('lose');
          setFinal({ ...base, kind: 'fail', stars: 0, gifts: [] });
        } else {
          const stars = starsFor(r);
          if (mode.kind === 'level') finishLevel(mode.num, stars, s);
          else finishDaily(stars, s);
          const gifts = UNLOCKS.filter((u) => u.stars > starsBefore && u.stars <= totalStars(getSave()));
          if (gifts.length) setTimeout(() => play('unlock'), 900);
          for (let i = 0; i < stars; i++) setTimeout(() => play('star'), 300 + i * 180);
          setFinal({ ...base, kind: 'win', stars, gifts });
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // a new run starts when the track changes or "Again" is pressed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lv, runId, picture]);

  // pause when the app goes to the background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && run.current && !run.current.done && !run.current.over) setPaused(true);
    });
    return () => sub.remove();
  }, []);

  // ---- input ----
  const playing = phase === 'run' && !paused && !final;
  const onJump = useCallback((down: boolean) => {
    const r = run.current;
    const L = live.current;
    if (!r) return;
    if (!down) {
      r.q.push(RELEASE);
      return;
    }
    if (L.frozen) {
      const ls = LESSONS[L.lesson];
      if (ls?.need !== 'jump') {
        setNote('That one slides. Use the glowing control!');
        return;
      }
      L.frozen = false;
      L.lesson++;
      setFrozen(false);
      setLesson(L.lesson);
      setNote(null);
    }
    r.q.push(PRESS);
  }, []);
  const onSlide = useCallback(() => {
    const r = run.current;
    const L = live.current;
    if (!r) return;
    if (L.frozen) {
      const ls = LESSONS[L.lesson];
      if (ls?.need !== 'slide') {
        setNote('That one jumps. Use the glowing control!');
        return;
      }
      L.frozen = false;
      L.lesson++;
      setFrozen(false);
      setLesson(L.lesson);
      setNote(null);
    }
    r.q.push(SLIDE);
  }, []);
  // keyboard in the browser preview: space or up to jump, down to slide
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !playing) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'ArrowUp') onJump(true);
      else if (e.key === 'ArrowDown') onSlide();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp') onJump(false);
    };
    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    return () => {
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
    };
  }, [playing, onJump, onSlide]);

  const restart = () => {
    const h = coachOn ? 99 : mode.kind === 'level' ? heartsFor(mode.num) : 3;
    setHearts0(h);
    setFinal(null);
    setHud({ coins: 0, hearts: h, x: 0, over: false, done: false });
    setToasts([]);
    setPaused(false);
    setCount(3);
    setPhase('ready');
    live.current.frozen = false;
    live.current.lesson = coachOn ? 0 : -1;
    live.current.shake = 0;
    setLesson(coachOn ? 0 : -1);
    setFrozen(false);
    setNote(null);
    setRunId((n) => n + 1);
  };
  const leave = () => {
    const r = run.current;
    if (r && !r.done && !r.over) addRun({ jumps: 0, slides: 0, coins: r.coins, metres: r.x });
    onBack();
  };

  // ---- what the coach says and which control glows ----
  const ls = lesson >= 0 && lesson < LESSONS.length ? LESSONS[lesson] : null;
  const coachText = lesson < 0 ? null : ls ? ls.text(save.settings.controls) : LAST_TEXT;
  const glow = frozen && ls?.need ? ls.need : null;

  const title = mode.kind === 'level' ? `Level ${num}` : mode.kind === 'daily' ? 'Daily track' : 'Endless';
  const place = WORLDS[lv.world];
  const progress = Number.isFinite(lv.finish) ? Math.max(0, Math.min(1, hud.x / lv.finish)) : 0;
  const hudTop = insets.top + 6;
  const row = width > height || height < 520;

  // ---- result cards ----
  let card = null;
  if (final?.kind === 'win') {
    const daily = mode.kind === 'daily';
    const share = () =>
      Share.share({ message: `Leapline daily track ${todayKey()}: ${'★'.repeat(final.stars)}${'☆'.repeat(3 - final.stars)}, ${final.coins}/${lv.coins} coins, ${final.hits} hits. Can you beat it?` }).catch(() => {});
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { maxWidth: 560 }]}>
        <LinearGradient colors={['#24388A', '#121F52']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
        <View style={styles.ribbon}>
          <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ribbonText}>{coachOn ? 'YOU DID IT!' : daily ? 'DAILY TRACK DONE!' : num >= LEVELS ? `ALL ${LEVELS} DONE!` : 'TRACK CLEAR!'}</Text>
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
          <Stat label="Time" value={fmt(final.time)} />
          {final.streak >= 5 ? <Stat label="Best streak" value={String(final.streak)} /> : null}
        </View>
        {final.stars < 3 ? <Text style={styles.hint}>For three stars: no hits and at least {lv.coinPar} coins.</Text> : null}
        {daily ? <Text style={styles.hint}>🔥 Daily streak: {save.daily.streak} day{save.daily.streak === 1 ? '' : 's'}</Text> : null}
        {final.gifts.map((u) => (
          <Animated.View key={u.name} entering={ZoomIn.delay(700)} style={styles.gift}>
            <Text style={styles.giftText}>🎁 New {u.kind.toLowerCase()} unlocked: {u.name}</Text>
            <Text style={styles.giftSub} onPress={onLocker}>
              Wear it in the Locker room ›
            </Text>
          </Animated.View>
        ))}
        <View style={{ gap: 10, alignSelf: 'stretch', flexDirection: row ? 'row-reverse' : 'column' }}>
          {daily ? <Btn title="Share" onPress={share} style={row ? { flex: 1.3 } : undefined} /> : num < LEVELS ? <Btn title={`Level ${num + 1}  ▶`} onPress={() => onLevel(num + 1)} style={row ? { flex: 1.4 } : undefined} /> : null}
          <Btn title="Again" kind="light" onPress={restart} style={row ? { flex: 1 } : undefined} />
          <Btn title={daily ? 'Menu' : 'Levels'} kind="light" onPress={daily ? onBack : onLevels} style={row ? { flex: 1 } : undefined} />
        </View>
      </Animated.View>
    );
  } else if (final?.kind === 'fail') {
    const next = mode.kind === 'level' ? heartsFor(mode.num) : 3;
    card = (
      <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: 500 }]}>
        <LinearGradient colors={['#3A2A6A', '#1A1440']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
        <Text style={[T.h2, { textAlign: 'center' }]}>Out of hearts</Text>
        <Text style={styles.hint}>You got {Math.round(progress * 100)}% of the way.</Text>
        <View style={styles.progressBig}>
          <LinearGradient colors={[C.lime, C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 12, borderRadius: 6, width: `${Math.max(4, progress * 100)}%` }} />
        </View>
        {next > hearts0 ? (
          <Animated.View entering={ZoomIn.delay(300)} style={styles.helper}>
            <Text style={styles.helperText}>❤️ Next try: {next} hearts instead of {hearts0}</Text>
          </Animated.View>
        ) : (
          <Text style={styles.hint}>Tip: jump a little before the obstacle. Hold jump for higher, tap again in the air to double jump.</Text>
        )}
        <View style={{ gap: 10, alignSelf: 'stretch', flexDirection: row ? 'row-reverse' : 'column' }}>
          <Btn title="Try again" onPress={restart} style={row ? { flex: 1.4 } : undefined} />
          <Btn title={mode.kind === 'level' ? 'Levels' : 'Menu'} kind="light" onPress={mode.kind === 'level' ? onLevels : onBack} style={row ? { flex: 1 } : undefined} />
        </View>
      </Animated.View>
    );
  } else if (final?.kind === 'endless') {
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, { maxWidth: 520 }]}>
        <LinearGradient colors={['#24388A', '#121F52']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
        <View style={styles.ribbon}>
          <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ribbonText}>RUN OVER</Text>
        </View>
        <CountUp to={final.metres} style={styles.big} suffix=" m" />
        {final.record ? <RecordBadge /> : <Text style={styles.hint}>Best: {save.endless.best} m</Text>}
        <View style={styles.statRow}>
          <Stat label="Coins" value={String(final.coins)} />
          <Stat label="Best streak" value={String(final.streak)} />
          <Stat label="Time" value={fmt(final.time)} />
        </View>
        <View style={{ gap: 10, alignSelf: 'stretch', flexDirection: row ? 'row-reverse' : 'column' }}>
          <Btn title="Run again" onPress={restart} style={row ? { flex: 1.4 } : undefined} />
          <Btn title="Menu" kind="light" onPress={onBack} style={row ? { flex: 1 } : undefined} />
        </View>
      </Animated.View>
    );
  }

  return (
    // every touch goes through the TouchHub, so both thumbs work at the same time
    <TouchHub style={styles.root}>
      <Arena picture={picture} />
      <Controls mode={save.settings.controls} active={playing} glow={glow} onJump={onJump} onSlide={onSlide} top={hudTop + 52} />

      {/* top bar */}
      <View style={[styles.top, { paddingTop: hudTop, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]} pointerEvents="box-none">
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
        <View style={styles.titleChip} pointerEvents="none">
          <Text style={styles.titleText} numberOfLines={1}>
            {title}
          </Text>
          {lv.hard ? <Text style={styles.hard}>HARD</Text> : null}
        </View>
        <View style={{ flex: 1, justifyContent: 'center' }} pointerEvents="none">
          {mode.kind === 'endless' ? (
            <Text style={styles.metres} accessibilityLabel={`${Math.floor(hud.x)} metres`}>
              {Math.floor(hud.x)} m{save.endless.best > 0 ? <Text style={styles.metresSub}>{`   best ${save.endless.best} m`}</Text> : null}
            </Text>
          ) : (
            <View style={styles.track} accessible accessibilityLabel={`${Math.round(progress * 100)} percent of the track`}>
              {/* the fill and the runner dot share one inner box, so the dot sits on the end of the fill */}
              <View style={{ height: 22, justifyContent: 'center' }}>
                <LinearGradient colors={[C.lime, '#5CF2A6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 10, borderRadius: 5, width: `${Math.max(2, progress * 100)}%` }} />
                <View style={[styles.dot, { left: `${progress * 100}%` }]} />
              </View>
              <Text style={styles.flag}>🏁</Text>
            </View>
          )}
        </View>
        {coachOn ? null : (
          <View style={styles.chip} pointerEvents="none" accessible accessibilityLabel={`${hud.hearts} hearts`}>
            <Text style={styles.heart}>♥</Text>
            <Text style={styles.chipNum}>{Math.max(0, hud.hearts)}</Text>
          </View>
        )}
        <View style={styles.chip} pointerEvents="none" accessible accessibilityLabel={`${hud.coins} coins`}>
          <View style={styles.coinDot} />
          <Text style={styles.chipNum}>{hud.coins}</Text>
        </View>
      </View>

      {/* messages under the bar */}
      <View style={[styles.msgs, { top: hudTop + (coachText && !final ? 132 : 56) }]} pointerEvents="none">
        {toasts.map((t) => (
          <Animated.Text key={t.id} entering={ZoomIn.duration(150)} exiting={FadeOut.duration(220)} style={[styles.toast, t.color ? { color: t.color } : null]}>
            {t.text}
          </Animated.Text>
        ))}
      </View>

      {/* the coach */}
      {coachText && !final ? (
        <Animated.View key={lesson} entering={ZoomIn.duration(200)} style={[styles.coach, { top: hudTop + 54 }]} pointerEvents="box-none">
          <Text style={styles.coachText}>🏃 {coachText}</Text>
          {frozen ? <TapNow /> : null}
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </Animated.View>
      ) : null}

      {/* 3, 2, 1, GO */}
      {phase === 'ready' && !paused && !coachOn ? (
        <View style={styles.center} pointerEvents="none">
          <Animated.Text key={count} entering={ZoomIn.duration(220)} style={styles.count}>
            {count > 0 ? count : 'GO!'}
          </Animated.Text>
          <Text style={styles.place}>{place}</Text>
          {hearts0 > 3 ? <Text style={styles.helperBig}>❤️ {hearts0} hearts this time</Text> : null}
        </View>
      ) : null}

      {/* a new idea in this level */}
      {phase === 'news' && lv.news ? (
        <Overlay back="rgba(5,10,30,0.55)">
          <Animated.View entering={ZoomIn.duration(240)} style={[styles.card, { maxWidth: 460 }]}>
            <LinearGradient colors={['#24388A', '#121F52']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
            <Text style={styles.newsIcon}>{NEWS[lv.news].icon}</Text>
            <Text style={styles.newsTag}>NEW</Text>
            <Text style={[T.h2, { textAlign: 'center' }]}>{NEWS[lv.news].title}</Text>
            <Text style={[T.body, { textAlign: 'center', lineHeight: 22 }]}>{NEWS[lv.news].text}</Text>
            <Btn title="Got it, run!" onPress={() => setPhase('ready')} style={{ alignSelf: 'stretch' }} />
          </Animated.View>
        </Overlay>
      ) : null}

      {/* paused */}
      {paused && !final ? (
        <Overlay>
          <View style={[styles.card, { maxWidth: 380 }]}>
            <LinearGradient colors={['#24388A', '#121F52']} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
            <Text style={[T.h2, { textAlign: 'center' }]}>Paused</Text>
            <Btn title="Resume" onPress={() => setPaused(false)} style={{ alignSelf: 'stretch' }} />
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              <Btn title="Restart" kind="light" onPress={restart} style={{ flex: 1 }} />
              <Btn title="Leave" kind="light" onPress={leave} style={{ flex: 1 }} />
            </View>
          </View>
        </Overlay>
      ) : null}

      {card ? (
        <Overlay>
          {final?.kind === 'win' && final.stars === 3 ? <Confetti /> : final?.record ? <Confetti /> : null}
          {card}
        </Overlay>
      ) : null}
    </TouchHub>
  );
}

/** "Tap now!" pulsing, while the coach waits. */
function TapNow() {
  const s = useSharedValue(1);
  useEffect(() => {
    s.set(withRepeat(withSequence(withTiming(1.12, { duration: 380 }), withTiming(1, { duration: 380 })), -1, false));
  }, [s]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View entering={FadeIn.duration(150)} style={[styles.tapNow, st]}>
      <Text style={styles.tapNowText}>NOW!</Text>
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
  root: { flex: 1, backgroundColor: C.bgTop },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pause: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(14,22,60,0.82)', alignItems: 'center', justifyContent: 'center' },
  bar: { width: 5, height: 16, borderRadius: 2, backgroundColor: '#FFFFFF' },
  titleChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(14,22,60,0.82)', borderRadius: 14, height: 44, paddingHorizontal: 12, maxWidth: 200 },
  titleText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  hard: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', backgroundColor: C.bad, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: 'hidden' },
  track: { height: 22, justifyContent: 'center', backgroundColor: 'rgba(14,22,60,0.7)', borderRadius: 11, paddingHorizontal: 6, paddingRight: 28 },
  dot: { position: 'absolute', top: 3, width: 16, height: 16, borderRadius: 8, backgroundColor: C.accent, borderWidth: 2.5, borderColor: '#FFFFFF', marginLeft: -8 },
  flag: { position: 'absolute', right: 4, fontSize: 15 },
  metres: { fontFamily: FONT.bold, fontSize: 28, color: '#FFFFFF', textAlign: 'center', ...shadow },
  metresSub: { fontFamily: FONT.semi, fontSize: 13, color: '#FFFFFF' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(14,22,60,0.82)', paddingHorizontal: 12, height: 44, borderRadius: 14, minWidth: 64, justifyContent: 'center' },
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
  ribbon: { alignSelf: 'center', marginTop: -34, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 22, paddingVertical: 8, boxShadow: '0 5px 0 #6E1E0C', transform: [{ rotate: '-2deg' }] },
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
  newsIcon: { fontSize: 40 },
  newsTag: { fontFamily: FONT.bold, fontSize: 12, color: '#1A1A24', backgroundColor: C.lime, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', letterSpacing: 2 },
});
