import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import Animated, { FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arena, drawWorld } from '../components/Arena';
import { Confetti } from '../components/Confetti';
import { Controls, type MoveInput } from '../components/Controls';
import { COACH, coachDone, coachTrack, fresh } from '../coach';
import { Btn, T, Overlay, TurnBtn } from '../components/ui';
import {
  setView, PASSIVES, PASSIVE_MAX, WEAPONS, WEAPON_MAX, chooseUpgrade, createRun, dailySeed, nightLength, resultOf, step,
  type PassiveId, type Result, type UpgradeId, type WeaponId, type World,
} from '../engine/glow';
import { play, vibrate } from '../sound';
import { finishDaily, finishEndless, finishNight, markIntroSeen, todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

export type Puzzle = { kind: 'night'; night: number } | { kind: 'endless' } | { kind: 'daily' };

const STEP = 1 / 60;
const VIEW_H = 560; // the screen shows this many world units from top to bottom

type Hud = {
  hp: number;
  maxHp: number;
  xp: number; // 0..1
  level: number;
  time: number;
  kills: number;
  boss: number | null; // boss health 0..1 once it is on screen
  state: World['state'];
  options: UpgradeId[];
  levels: Record<string, number>; // owned weapons and passives with their levels
  msg: string;
};
const emptyHud = (): Hud => ({ hp: 100, maxHp: 100, xp: 0, level: 1, time: 0, kills: 0, boss: null, state: 'play', options: [], levels: {}, msg: '' });

/** World units to pixels: the screen always shows the same height of the world, so every phone plays alike. */
const viewScale = (screenH: number) => screenH / VIEW_H;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** What kind of run is this, as engine settings. The daily run is the same for everyone on a date. */
export function configFor(puzzle: Puzzle, meta: ReturnType<typeof useSave>['meta']) {
  if (puzzle.kind === 'night') return { mode: 'night' as const, night: puzzle.night, seed: (Date.now() & 0xffffff) + puzzle.night, meta };
  if (puzzle.kind === 'endless') return { mode: 'endless' as const, night: 1, seed: Date.now() & 0xffffff, meta };
  const seed = dailySeed(todayKey());
  return { mode: 'daily' as const, night: 4 + (seed % 6), seed, meta };
}

export function GameScreen({ puzzle, onBack, onNext, coach = false }: { puzzle: Puzzle; onBack: () => void; onNext: (night: number) => void; coach?: boolean }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const picture = useSharedValue<SkPicture>(createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1)));
  const input = useRef<MoveInput>({ mx: 0, my: 0 });
  const setMove = useCallback((mx: number, my: number) => {
    input.current.mx = mx;
    input.current.my = my;
  }, []);
  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState<Hud>(emptyHud);
  const [result, setResult] = useState<Result | null>(null);
  const [paused, setPaused] = useState(false);
  // the coached first night: tips appear one by one and move on when you have done them (-1 = no coach)
  const [tip, setTip] = useState(save.seenIntro && !coach ? -1 : 0);
  const world = useRef<World | null>(null);
  // values the game loop reads (the loop outlives a single render, so it reads them from here)
  const live = useRef({ paused: false, tip: save.seenIntro && !coach ? -1 : 0, width, height, controls: save.settings.controls, lowFx: save.settings.lowFx, meta: save.meta });
  useEffect(() => {
    live.current = { paused, tip, width, height, controls: save.settings.controls, lowFx: save.settings.lowFx, meta: live.current.meta };
  }, [paused, tip, width, height, save.settings.controls, save.settings.lowFx]);

  // ---- the game loop ----
  useEffect(() => {
    const w = createRun(configFor(puzzle, live.current.meta));
    world.current = w;
    if (process.env.EXPO_PUBLIC_DEMO) {
      // test builds only (set while exporting the browser preview): jump near the boss with a strong, tough hero
      w.t = Math.max(0, nightLength(w.cfg.night) - 3);
      w.player.maxHp = w.player.hp = 2000;
      w.weapons.spark = 6;
      w.passives.might = 5;
    }
    setView(w, live.current.width / viewScale(live.current.height) / 2, VIEW_H / 2);
    let raf = 0;
    let last = 0;
    let acc = 0;
    let frame = 0;
    let finished = false;
    let msgUntil = 0;
    let msg = '';
    let lastState: World['state'] = w.state;
    let seen = fresh(); // what the player did since the current coach tip appeared
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtReal = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const L = live.current;
      setView(w, L.width / viewScale(L.height) / 2, VIEW_H / 2); // the phone may have been turned
      let stepped = 0;
      if (!L.paused && w.state === 'play') {
        acc += dtReal;
        let n = 0;
        while (acc >= STEP && n < 4 && w.state === 'play') {
          step(w, input.current, STEP);
          acc -= STEP;
          n++;
        }
        if (n === 4) acc = 0; // fell behind (slow phone): drop time instead of rushing
        stepped = n * STEP;
      }
      // coach: move to the next tip once this one is done
      if (L.tip >= 0 && (stepped > 0 || w.events.length > 0)) {
        coachTrack(seen, input.current, stepped, w.events);
        if (coachDone(COACH[L.tip].key, seen)) {
          const nextTip = L.tip + 1 < COACH.length ? L.tip + 1 : -1;
          L.tip = nextTip;
          seen = fresh();
          // the main lessons are learned: don't start the coach again next time
          if (nextTip === -1 || nextTip >= 3) markIntroSeen();
          setTip(nextTip);
        }
      }
      // sounds and buzzes for what just happened
      for (const ev of w.events) {
        if (ev === 'shoot' || ev === 'kill' || ev === 'gem' || ev === 'pulse' || ev === 'zap' || ev === 'levelup' || ev === 'boss' || ev === 'win' || ev === 'lose') play(ev);
        if (ev === 'hit') {
          play('hit');
          vibrate.hit();
        }
        if (ev === 'boss') {
          msg = 'The boss is here!';
          msgUntil = now + 2500;
        }
        if (ev === 'win') vibrate.win();
        if (ev === 'lose') vibrate.lose();
      }
      w.events.length = 0;
      // draw
      picture.value = drawWorld(w, { w: L.width, h: L.height, scale: viewScale(L.height), lowFx: L.lowFx });
      // the screen text: a few times a second, or at once when the state changes
      frame++;
      if (frame % 6 === 0 || w.state !== lastState) {
        lastState = w.state;
        const boss = w.enemies.find((e) => e.kind === 'boss');
        const levels: Record<string, number> = {};
        (Object.keys(w.weapons) as WeaponId[]).forEach((k) => w.weapons[k] > 0 && (levels[k] = w.weapons[k]));
        (Object.keys(w.passives) as PassiveId[]).forEach((k) => w.passives[k] > 0 && (levels[k] = w.passives[k]));
        setHud({
          hp: w.player.hp,
          maxHp: w.player.maxHp,
          xp: w.player.xp / w.player.need,
          level: w.player.level,
          time: w.t,
          kills: w.kills,
          boss: boss ? boss.hp / boss.maxHp : null,
          state: w.state,
          options: w.options.slice(),
          levels,
          msg: now < msgUntil ? msg : '',
        });
      }
      // the run ended: work out the result and save it once
      if (!finished && (w.state === 'won' || w.state === 'lost')) {
        finished = true;
        const r = resultOf(w);
        if (puzzle.kind === 'night') finishNight(puzzle.night, r.stars, r.coins);
        else if (puzzle.kind === 'endless') finishEndless(r.time, r.coins);
        else finishDaily(r.kills + (r.won ? 500 : 0), r.coins);
        setResult(r);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // a new run starts when the puzzle changes or Restart is pressed
  }, [puzzle, runId, picture]);

  // pause when the app goes to the background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && world.current?.state === 'play') setPaused(true);
    });
    return () => sub.remove();
  }, []);

  const restart = () => {
    setResult(null);
    setHud(emptyHud());
    setPaused(false);
    setMove(0, 0);
    setRunId((n) => n + 1);
  };
  const pick = (i: number) => {
    if (world.current) chooseUpgrade(world.current, i);
    play('tap');
  };

  const playing = hud.state === 'play' && !paused;
  const skipCoach = () => {
    markIntroSeen();
    live.current.tip = -1;
    setTip(-1);
  };
  const tipKey = tip >= 0 ? COACH[tip].key : null;
  const title = puzzle.kind === 'night' ? `Night ${puzzle.night}` : puzzle.kind === 'endless' ? 'Endless' : 'Daily run';
  const nightLen = puzzle.kind === 'night' ? nightLength(puzzle.night) : puzzle.kind === 'daily' ? nightLength(configFor(puzzle, save.meta).night) : 0;
  const untilBoss = Math.max(0, nightLen - hud.time);

  return (
    <View style={styles.root}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bgTop }]} />
      <Arena picture={picture} />
      <Controls mode={save.settings.controls} setMove={setMove} active={playing} />

      {/* top bar */}
      <View style={[styles.top, { paddingTop: insets.top + 6, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 }]} pointerEvents="box-none">
        <View style={styles.xpTrack} accessible accessibilityLabel={`Level ${hud.level}`}>
          <View style={[styles.xpFill, { width: `${Math.min(100, hud.xp * 100)}%` }]} />
        </View>
        <View style={styles.row}>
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
          <View style={{ flex: 1, alignItems: 'center' }} pointerEvents="none">
            <Text style={styles.timer} accessibilityLabel={`Time ${fmt(hud.time)}`}>
              {fmt(hud.time)}
            </Text>
            <Text style={styles.sub}>
              {title} · Lv {hud.level}
              {nightLen > 0 && hud.boss === null && hud.state === 'play' ? ` · boss in ${fmt(untilBoss)}` : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }} pointerEvents="none">
            <Text style={styles.kills}>✕ {hud.kills}</Text>
          </View>
        </View>
        <View style={styles.hpTrack} accessible accessibilityLabel={`Health ${Math.round(hud.hp)} of ${Math.round(hud.maxHp)}`} pointerEvents="none">
          <View style={[styles.hpFill, { width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%`, backgroundColor: hud.hp / hud.maxHp < 0.3 ? C.bad : C.good }]} />
        </View>
        {hud.boss !== null ? (
          <View style={styles.bossTrack} pointerEvents="none">
            <View style={[styles.bossFill, { width: `${Math.max(0, hud.boss * 100)}%` }]} />
            <Text style={styles.bossText}>BOSS</Text>
          </View>
        ) : null}
        {/* the coach sits in the top bar, away from the hero in the middle */}
        {tipKey && hud.state === 'play' && !result ? (
          <Animated.View key={tip} entering={ZoomIn.duration(200)} style={styles.coach}>
            <Text style={styles.coachText}>💡 {COACH[tip].text(save.settings.controls)}</Text>
            <Text style={styles.coachSkip} onPress={skipCoach} accessibilityRole="button" accessibilityLabel="Skip the tips">
              Skip tips
            </Text>
          </Animated.View>
        ) : null}
        {hud.msg ? (
          <Animated.Text entering={FadeIn} style={styles.msg} pointerEvents="none">
            {hud.msg}
          </Animated.Text>
        ) : null}
      </View>

      {/* joystick: a hand shows the drag on the first tip */}
      {tipKey === 'move' && save.settings.controls === 'joystick' && playing ? <HandHint /> : null}

      {paused && hud.state === 'play' ? (
        <Overlay back="rgba(5,4,20,0.72)">
          <View style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center', marginBottom: 14 }]}>Paused</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 14 }}>
              <TurnBtn />
              <Text style={T.body}>Turn the screen</Text>
            </View>
            <Btn title="Resume" onPress={() => setPaused(false)} />
            <Btn title="Restart" kind="light" onPress={restart} style={{ marginTop: 10 }} />
            <Btn title="Leave run" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </View>
        </Overlay>
      ) : null}

      {/* level up: pick 1 of 3 */}
      {hud.state === 'levelup' && !result ? (
        <Overlay back="rgba(5,4,20,0.72)">
          <Animated.View entering={ZoomIn.duration(200)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Level {hud.level}!</Text>
            <Text style={[T.body, { textAlign: 'center', marginBottom: 10 }]}>Pick an upgrade</Text>
            {hud.options.map((id, i) => (
              <UpgradeCard key={`${id}${i}`} id={id} owned={hud.levels[id] ?? 0} onPress={() => pick(i)} />
            ))}
          </Animated.View>
        </Overlay>
      ) : null}

      {/* result */}
      {result ? (
        <Overlay back="rgba(5,4,20,0.72)">
          {result.won ? <Confetti /> : null}
          <Animated.View entering={ZoomIn.duration(300)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>{result.won ? (puzzle.kind === 'night' ? `Night ${puzzle.night} cleared!` : 'Boss defeated!') : puzzle.kind === 'endless' ? 'Run over' : 'You fell…'}</Text>
            {puzzle.kind === 'night' ? (
              <View style={styles.stars}>
                {[1, 2, 3].map((s) => (
                  <Text key={s} style={[styles.star, { color: s <= result.stars ? C.gold : '#3A3580' }]}>
                    ★
                  </Text>
                ))}
              </View>
            ) : null}
            <Text style={[T.body, { textAlign: 'center', marginBottom: 6 }]}>
              Survived {fmt(result.time)} · {result.kills} defeated · level {result.level}
            </Text>
            {puzzle.kind === 'night' && result.won && result.stars < 3 ? <Text style={[T.body, { textAlign: 'center' }]}>Finish with more health for more stars</Text> : null}
            {puzzle.kind === 'endless' && save.bestEndless > 0 ? <Text style={[T.body, { textAlign: 'center' }]}>Best: {fmt(save.bestEndless)}</Text> : null}
            <Text style={styles.coins}>+{result.coins} coins</Text>
            {puzzle.kind === 'night' && result.won && puzzle.night < 12 ? <Btn title={`Next: night ${puzzle.night + 1}`} onPress={() => onNext(puzzle.night + 1)} /> : null}
            {puzzle.kind !== 'daily' ? <Btn title={result.won && puzzle.kind === 'night' ? 'Play again' : 'Try again'} kind={result.won && puzzle.kind === 'night' && puzzle.night < 12 ? 'light' : 'primary'} onPress={restart} style={{ marginTop: 10 }} /> : null}
            <Btn title="Menu" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}
    </View>
  );
}

function UpgradeCard({ id, owned, onPress }: { id: UpgradeId; owned: number; onPress: () => void }) {
  const isWeapon = id in WEAPONS;
  const info = id === 'heal' ? { name: 'Heal', blurb: 'Restore 40 health', icon: '♥' } : isWeapon ? WEAPONS[id as WeaponId] : PASSIVES[id as PassiveId];
  const max = isWeapon ? WEAPON_MAX : PASSIVE_MAX;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${info.name}: ${info.blurb}`} onPress={onPress} style={({ pressed }) => [styles.upgrade, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <Text style={styles.upIcon}>{info.icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.upName}>
          {info.name}
          {id !== 'heal' ? (
            <Text style={styles.upTag}>  {owned === 0 ? 'NEW' : `Lv ${owned} → ${Math.min(max, owned + 1)}`}</Text>
          ) : null}
        </Text>
        <Text style={T.body}>{info.blurb}</Text>
      </View>
    </Pressable>
  );
}

/** A hand that slides back and forth below the hero, showing "touch and drag". */
function HandHint() {
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [x]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: -50 + x.value * 100 }, { translateY: -x.value * 18 }] }));
  return (
    <View pointerEvents="none" style={styles.handWrap}>
      <Animated.Text style={[styles.hand, move]}>👆</Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  coach: { marginTop: 8, alignSelf: 'center', maxWidth: 560, backgroundColor: 'rgba(20,18,60,0.92)', borderColor: '#7CF5FF', borderWidth: 2, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  coachText: { flex: 1, fontFamily: FONT.semi, fontSize: 15, color: '#FFFFFF', lineHeight: 20 },
  coachSkip: { fontFamily: FONT.semi, fontSize: 13, color: '#B9B4FF', textDecorationLine: 'underline', paddingVertical: 6 },
  handWrap: { position: 'absolute', left: 0, right: 0, top: '62%', alignItems: 'center' },
  hand: { fontSize: 46 },
  root: { flex: 1, backgroundColor: C.bgTop },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 14, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  xpTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  xpFill: { height: 8, backgroundColor: '#3DFFB0' },
  pause: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(46,41,104,0.9)', alignItems: 'center', justifyContent: 'center' },
  bar: { width: 5, height: 16, borderRadius: 2, backgroundColor: '#FFFFFF' },
  timer: { fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF' },
  sub: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  kills: { fontFamily: FONT.semi, fontSize: 16, color: C.soft, minWidth: 54, textAlign: 'right' },
  hpTrack: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  hpFill: { height: 10, borderRadius: 5 },
  bossTrack: { height: 16, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden', justifyContent: 'center' },
  bossFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#FF2E63' },
  bossText: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', textAlign: 'center', letterSpacing: 2 },
  msg: { fontFamily: FONT.bold, fontSize: 22, color: C.gold, textAlign: 'center', marginTop: 8 },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 20, width: '100%', maxWidth: 420, borderWidth: 1, borderColor: C.cardLight },
  para: { textAlign: 'center', marginVertical: 14 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 6 },
  star: { fontSize: 44 },
  coins: { fontFamily: FONT.bold, fontSize: 22, color: C.gold, textAlign: 'center', marginVertical: 10 },
  upgrade: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.cardLight, borderRadius: 18, padding: 14, marginBottom: 10 },
  upIcon: { fontSize: 30, width: 40, textAlign: 'center', color: C.hero },
  upName: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
  upTag: { fontFamily: FONT.semi, fontSize: 13, color: C.gold },
});
