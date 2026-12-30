import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { AppState, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import Animated, { FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arena, drawWorld } from '../components/Arena';
import { Confetti } from '../components/Confetti';
import { Controls, type MoveInput } from '../components/Controls';
import { COACH, coachDone, coachTrack, fresh } from '../coach';
import { Btn, T, Overlay, TurnBtn } from '../components/ui';
import {
  setView, NIGHTS, PASSIVES, PASSIVE_MAX, WEAPONS, WEAPON_MAX, chooseUpgrade, createRun, dailySeed, isHard, lengthWith, resultOf, runTwists, step, toughness, worldOf,
  type PassiveId, type Result, type UpgradeId, type WeaponId, type World,
} from '../engine/glow';
import { BOSSES, TWISTS, type Twist } from '../engine/twists';
import { BOSS_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { finishDaily, finishEndless, finishNight, markIntroSeen, markTwistSeen, todayKey, useSave } from '../store';
import { C, FONT, WORLDS, worldTheme } from '../theme';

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
  bossKind: number; // which boss (index into BOSSES)
  state: World['state'];
  options: UpgradeId[];
  levels: Record<string, number>; // owned weapons and passives with their levels
  msg: string;
};
const emptyHud = (): Hud => ({ hp: 100, maxHp: 100, xp: 0, level: 1, time: 0, kills: 0, boss: null, bossKind: 0, state: 'play', options: [], levels: {}, msg: '' });

/** World units to pixels: the screen always shows the same height of the world, so every phone plays alike. */
const viewScale = (screenH: number) => screenH / VIEW_H;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** What to shout when something happens in the night. */
const SHOUT: Record<string, string> = {
  'power-star': '⭐ UNSTOPPABLE! Run them over!',
  'power-freeze': '❄️ Everyone is frozen!',
  'power-nova': '💥 NOVA!',
  'power-magnet': '🧲 All gems to you!',
  'power-heart': '❤️ +25 health',
  imp: '💰 A gold imp! Catch it!',
  gold: '💰 Got it! +10 coins',
  stampede: '🐂 STAMPEDE! Find the gap!',
  'flip-on': '🔄 Controls are flipped!',
  'flip-off': '✅ Back to normal',
  burn: '⭕ Get back into the ring!',
};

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
  // the night's twists, and a NEW card for the first one the player has never met (the run waits for it)
  const tw = puzzle.kind === 'night' ? runTwists({ mode: 'night', night: puzzle.night, seed: 0 }) : puzzle.kind === 'daily' ? runTwists({ mode: 'daily', night: 1, seed: dailySeed(todayKey()) }) : [];
  const news: Twist | undefined = tw.find((t) => !save.seenTw.includes(t));
  // values the game loop reads (the loop outlives a single render, so it reads them from here)
  const live = useRef({ news: !!news, paused: false, tip: save.seenIntro && !coach ? -1 : 0, width, height, controls: save.settings.controls, lowFx: save.settings.lowFx, meta: save.meta, glow: WORLDS[save.glow]?.glow ?? C.hero });
  useEffect(() => {
    live.current = { news: !!news, paused, tip, width, height, controls: save.settings.controls, lowFx: save.settings.lowFx, meta: live.current.meta, glow: WORLDS[save.glow]?.glow ?? C.hero };
  }, [news, paused, tip, width, height, save.settings.controls, save.settings.lowFx, save.glow]);

  // ---- the game loop ----
  useEffect(() => {
    const w = createRun(configFor(puzzle, live.current.meta));
    world.current = w;
    if (process.env.EXPO_PUBLIC_DEMO) {
      // test builds only (set while exporting the browser preview): jump near the boss with a strong, tough hero
      w.t = Math.max(0, lengthWith(toughness(w.cfg.night), w.tw) - 3);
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
    const shout = (text: string, now: number, ms = 1900) => {
      msg = text;
      msgUntil = now + ms;
    };
    if (__DEV__ && Platform.OS === 'web') (globalThis as unknown as { __glow: unknown }).__glow = { w, input: input.current }; // for the browser test robot
    let lastState: World['state'] = w.state;
    let seen = fresh(); // what the player did since the current coach tip appeared
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtReal = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const L = live.current;
      setView(w, L.width / viewScale(L.height) / 2, VIEW_H / 2); // the phone may have been turned
      let stepped = 0;
      if (!L.paused && !L.news && w.state === 'play') {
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
          const b = w.enemies.filter((e) => e.kind === 'boss').map((e) => BOSSES[e.boss]);
          shout(b.length > 1 ? `👑 ${b.map((x) => x.name).join(' and ')}!` : `👑 ${b[0]?.name}! ${b[0]?.hint}`, now, 3200);
        }
        if (SHOUT[ev]) shout(SHOUT[ev], now);
        if (ev === 'combo' && now >= msgUntil) shout(`🔥 ${w.combo} in a row!`, now, 1300);
        if (ev === 'twist') shout(w.tw.map((t) => `${TWISTS[t].icon} ${TWISTS[t].name}`).join('  '), now, 2500);
        if (ev === 'power-star' || ev === 'gold') {
          play('levelup');
          vibrate.win();
        } else if (ev.startsWith('power-') || ev === 'boom') play('pulse');
        if (ev === 'stampede' || ev === 'flip-on') {
          play('zap');
          vibrate.hit();
        }
        if (ev === 'burn') vibrate.hit();
        if (ev === 'win') vibrate.win();
        if (ev === 'lose') vibrate.lose();
      }
      w.events.length = 0;
      // draw
      picture.value = drawWorld(w, { w: L.width, h: L.height, scale: viewScale(L.height), lowFx: L.lowFx, glow: L.glow });
      // the screen text: a few times a second, or at once when the state changes
      frame++;
      if (frame % 6 === 0 || w.state !== lastState) {
        lastState = w.state;
        // with twin bosses, the bar stays with the first one until it is beaten
        const boss = w.enemies.filter((e) => e.kind === 'boss').sort((a, b) => a.id - b.id)[0];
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
          bossKind: boss ? boss.boss : 0,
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

  const playing = hud.state === 'play' && !paused && !news;
  const skipCoach = () => {
    markIntroSeen();
    live.current.tip = -1;
    setTip(-1);
  };
  const tipKey = tip >= 0 ? COACH[tip].key : null;
  const title = puzzle.kind === 'night' ? `Night ${puzzle.night}` : puzzle.kind === 'endless' ? 'Endless' : 'Daily run';
  const nightLen = puzzle.kind === 'endless' ? 0 : lengthWith(toughness(puzzle.kind === 'night' ? puzzle.night : configFor(puzzle, save.meta).night), tw);
  const untilBoss = Math.max(0, nightLen - hud.time);
  const hard = puzzle.kind === 'night' && isHard(puzzle.night);
  const low = hud.hp / hud.maxHp < 0.3;
  // clearing the last night of a world earns that world's glow and opens the next world
  const clearedWorld = !!result?.won && puzzle.kind === 'night' && puzzle.night % 12 === 0;
  const newGlow = clearedWorld && puzzle.kind === 'night' && puzzle.night / 12 < WORLDS.length ? WORLDS[puzzle.night / 12] : null;
  const nextWorld = clearedWorld && puzzle.kind === 'night' && puzzle.night < NIGHTS ? worldTheme(worldOf(puzzle.night + 1)) : null;

  return (
    <View style={styles.root}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bgTop }]} />
      <Arena picture={picture} />
      <Controls mode={save.settings.controls} setMove={setMove} active={playing} />

      {/* top bar */}
      <View style={[styles.top, { paddingTop: insets.top + 6, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 }]} pointerEvents="box-none">
        {/* a soft shade, so the numbers stay easy to read when monsters pass behind them */}
        <View style={[StyleSheet.absoluteFill, { bottom: -24 }]} pointerEvents="none">
          <LinearGradient colors={['rgba(5,3,20,0.88)', 'rgba(5,3,20,0.6)', 'rgba(5,3,20,0)']} locations={[0, 0.6, 1]} style={{ flex: 1 }} />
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
            <Text style={styles.sub} numberOfLines={1}>
              {title}
              {tw.length ? ` ${tw.map((t) => TWISTS[t].icon).join('')}` : ''}
              {hard ? <Text style={{ color: C.bad }}> · HARD</Text> : null}
              {nightLen > 0 && hud.boss === null && hud.state === 'play' ? ` · boss in ${fmt(untilBoss)}` : ''}
            </Text>
          </View>
          <View style={styles.killChip} pointerEvents="none" accessible accessibilityLabel={`${hud.kills} defeated`}>
            <Text style={styles.killIcon}>✕</Text>
            <Text style={styles.kills}>{hud.kills}</Text>
          </View>
        </View>
        {/* level and experience */}
        <View style={styles.meterRow} pointerEvents="none" accessible accessibilityLabel={`Level ${hud.level}`}>
          <View style={styles.lvBadge}>
            <Text style={styles.lvText}>{hud.level}</Text>
          </View>
          <View style={styles.xpTrack}>
            <LinearGradient colors={['#3DFFB0', '#4FE3FF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.xpFill, { width: `${Math.min(100, hud.xp * 100)}%` }]} />
          </View>
        </View>
        {/* health */}
        <View style={styles.meterRow} pointerEvents="none" accessible accessibilityLabel={`Health ${Math.round(hud.hp)} of ${Math.round(hud.maxHp)}`}>
          <Text style={[styles.heart, low && { color: C.bad }]}>♥</Text>
          <View style={styles.hpTrack}>
            <LinearGradient colors={low ? ['#FF2E63', '#FF8A3D'] : ['#5CF2A6', '#2BD39A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.hpFill, { width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }]} />
            <View style={styles.hpShine} />
          </View>
          <Text style={styles.hpNum}>{Math.max(0, Math.round(hud.hp))}</Text>
        </View>
        {hud.boss !== null ? (
          <View style={styles.bossTrack} pointerEvents="none">
            <LinearGradient colors={['#FF2E63', '#B04FFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.bossFill, { width: `${Math.max(0, hud.boss * 100)}%` }]} />
            <Text style={styles.bossText}>{BOSSES[hud.bossKind].name.toUpperCase()}</Text>
            <Image source={BOSS_ART[hud.bossKind]} style={styles.bossFace} />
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
      {hud.state === 'levelup' && !result && !news ? (
        <Overlay back="rgba(5,4,20,0.72)">
          <Animated.View entering={ZoomIn.duration(200)} style={styles.card}>
            <LinearGradient colors={['#2C2670', '#15123A']} style={StyleSheet.absoluteFill} />
            <View style={styles.lvBig}>
              <Text style={styles.lvBigText}>LEVEL {hud.level}</Text>
            </View>
            <Text style={[T.body, { textAlign: 'center', marginBottom: 10 }]}>Pick an upgrade</Text>
            {hud.options.map((id, i) => (
              <UpgradeCard key={`${id}${i}`} id={id} owned={hud.levels[id] ?? 0} onPress={() => pick(i)} />
            ))}
          </Animated.View>
        </Overlay>
      ) : null}

      {/* a new twist: explained once, before the night starts */}
      {news && !result ? (
        <Overlay back="rgba(5,4,20,0.8)">
          <Animated.View key={news} entering={ZoomIn.duration(260)} style={styles.card}>
            <LinearGradient colors={['#2C2670', '#15123A']} style={StyleSheet.absoluteFill} />
            <Text style={styles.newTag}>NEW!</Text>
            <Text style={styles.newsIcon}>{TWISTS[news].icon}</Text>
            <Text style={[T.h2, { textAlign: 'center' }]}>{TWISTS[news].name}</Text>
            <Text style={[T.body, styles.para]}>{TWISTS[news].text}</Text>
            <Btn title="Bring it on!" onPress={() => markTwistSeen(news)} />
          </Animated.View>
        </Overlay>
      ) : null}

      {/* result */}
      {result ? (
        <Overlay back="rgba(5,4,20,0.72)">
          {result.won ? <Confetti /> : null}
          <Animated.View entering={ZoomIn.duration(300)} style={styles.card}>
            <LinearGradient colors={result.won ? ['#2C2670', '#15123A'] : ['#3A1838', '#15123A']} style={StyleSheet.absoluteFill} />
            <Text style={[styles.resultHead, { color: result.won ? C.gold : '#FF8FB0' }]}>
              {result.won ? (puzzle.kind === 'night' ? `Night ${puzzle.night} cleared!` : 'Boss defeated!') : puzzle.kind === 'endless' ? 'Run over' : 'You fell…'}
            </Text>
            {puzzle.kind === 'night' ? (
              <View style={styles.stars}>
                {[1, 2, 3].map((s) =>
                  s <= result.stars ? (
                    <Animated.Text key={s} entering={ZoomIn.delay(250 + s * 280).springify()} style={[styles.star, { color: C.gold, textShadowColor: 'rgba(255,200,61,0.8)', textShadowRadius: 14 }]}>
                      ★
                    </Animated.Text>
                  ) : (
                    <Text key={s} style={[styles.star, { color: '#3A3580' }]}>
                      ★
                    </Text>
                  ),
                )}
              </View>
            ) : null}
            <View style={styles.statRow}>
              <Stat icon="⏱" label="survived" value={fmt(result.time)} />
              <Stat icon="✕" label="defeated" value={<CountUp to={result.kills} style={styles.statValue} />} />
              <Stat icon="⬆" label="level" value={String(result.level)} />
            </View>
            {result.combo >= 25 || result.bonus > 0 ? (
              <Text style={styles.extra}>
                {result.combo >= 25 ? `🔥 Best streak ${result.combo}` : ''}
                {result.combo >= 25 && result.bonus > 0 ? '   ' : ''}
                {result.bonus > 0 ? `💰 ${result.bonus} bonus coins` : ''}
              </Text>
            ) : null}
            {puzzle.kind === 'night' && result.won && result.stars < 3 ? <Text style={[T.body, { textAlign: 'center' }]}>Finish with more health for more stars</Text> : null}
            {puzzle.kind === 'endless' && save.bestEndless > 0 ? <Text style={[T.body, { textAlign: 'center' }]}>Best: {fmt(save.bestEndless)}</Text> : null}
            {newGlow ? (
              <Animated.View entering={ZoomIn.delay(1100).springify()} style={[styles.unlock, { borderColor: newGlow.glow }]}>
                <View style={[styles.unlockDot, { backgroundColor: newGlow.glow, boxShadow: `0 0 12px ${newGlow.glow}` }]} />
                <Text style={styles.unlockText}>New hero glow: {newGlow.name}! Wear it in Upgrades</Text>
              </Animated.View>
            ) : null}
            {nextWorld ? (
              <Animated.View entering={ZoomIn.delay(1300).springify()} style={[styles.unlock, { borderColor: nextWorld.glow }]}>
                <Text style={styles.unlockText}>🌌 World {worldOf(puzzle.kind === 'night' ? puzzle.night + 1 : 1) + 1} opened: {nextWorld.name}</Text>
              </Animated.View>
            ) : null}
            <View style={styles.coinRow}>
              <View style={styles.coinDot} />
              <CountUp to={result.coins} style={styles.coins} prefix="+" />
            </View>
            {puzzle.kind === 'night' && result.won && puzzle.night < NIGHTS ? <Btn title={`Next: night ${puzzle.night + 1}`} onPress={() => onNext(puzzle.night + 1)} /> : null}
            {puzzle.kind !== 'daily' ? <Btn title={result.won && puzzle.kind === 'night' ? 'Play again' : 'Try again'} kind={result.won && puzzle.kind === 'night' && puzzle.night < NIGHTS ? 'light' : 'primary'} onPress={restart} style={{ marginTop: 10 }} /> : null}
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
  // weapons glow cyan, passives violet, healing pink: the kind is readable at a glance
  const tint = id === 'heal' ? '#FF4F7B' : isWeapon ? '#4FE3FF' : '#B98CFF';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${info.name}: ${info.blurb}`}
      onPress={onPress}
      style={({ pressed }) => [styles.upgrade, { borderColor: tint, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <View style={[styles.upIconBox, { backgroundColor: `${tint}22`, borderColor: `${tint}88` }]}>
        <Text style={[styles.upIcon, { color: tint }]}>{info.icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.upName}>
          {info.name}
          {id !== 'heal' ? <Text style={styles.upTag}>  {owned === 0 ? 'NEW' : `Lv ${owned} → ${Math.min(max, owned + 1)}`}</Text> : null}
        </Text>
        <Text style={T.body}>{info.blurb}</Text>
        {id !== 'heal' ? (
          <View style={styles.pips}>
            {Array.from({ length: max }, (_, i) => (
              <View key={i} style={[styles.pip, i < owned ? { backgroundColor: tint } : i === owned ? { backgroundColor: `${tint}77` } : null]} />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** One result number with its icon and label. */
function Stat({ icon, label, value }: { icon: string; label: string; value: ReactNode }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statIcon}>{icon}</Text>
      {typeof value === 'string' ? <Text style={styles.statValue}>{value}</Text> : value}
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** A number that counts up like a scoreboard. */
function CountUp({ to, style, prefix = '' }: { to: number; style: object; prefix?: string }) {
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
      {prefix}
      {shown}
    </Text>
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
  newTag: { alignSelf: 'center', fontFamily: FONT.bold, fontSize: 13, letterSpacing: 2, color: '#06261A', backgroundColor: '#3DFFB0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 3, overflow: 'hidden' },
  newsIcon: { fontSize: 54, textAlign: 'center', marginVertical: 4 },
  extra: { fontFamily: FONT.bold, fontSize: 15, color: C.gold, textAlign: 'center', marginBottom: 4 },
  coach: { marginTop: 8, alignSelf: 'center', maxWidth: 560, backgroundColor: 'rgba(20,18,60,0.92)', borderColor: '#7CF5FF', borderWidth: 2, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  coachText: { flex: 1, fontFamily: FONT.semi, fontSize: 15, color: '#FFFFFF', lineHeight: 20 },
  coachSkip: { fontFamily: FONT.semi, fontSize: 13, color: '#B9B4FF', textDecorationLine: 'underline', paddingVertical: 6 },
  handWrap: { position: 'absolute', left: 0, right: 0, top: '62%', alignItems: 'center' },
  hand: { fontSize: 46 },
  root: { flex: 1, backgroundColor: C.bgTop },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 14, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lvBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#1F1B4A', borderWidth: 2, borderColor: '#3DFFB0', alignItems: 'center', justifyContent: 'center' },
  lvText: { fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF' },
  xpTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  xpFill: { height: 8, borderRadius: 4 },
  pause: { width: 44, height: 44, borderRadius: 15, backgroundColor: 'rgba(46,41,104,0.9)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(79,227,255,0.4)', boxShadow: '0 3px 0 rgba(0,0,0,0.35)' },
  bar: { width: 5, height: 16, borderRadius: 2, backgroundColor: '#FFFFFF' },
  timer: { fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF' },
  sub: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  killChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(20,18,60,0.8)', borderRadius: 14, paddingHorizontal: 10, height: 34, borderWidth: 1, borderColor: 'rgba(255,79,123,0.45)', minWidth: 64, justifyContent: 'center' },
  killIcon: { fontFamily: FONT.bold, fontSize: 14, color: C.bad },
  kills: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  heart: { width: 26, textAlign: 'center', fontSize: 18, color: C.good },
  hpTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  hpFill: { height: 12, borderRadius: 6 },
  hpShine: { position: 'absolute', left: 4, right: 4, top: 2, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  hpNum: { fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF', minWidth: 30, textAlign: 'right' },
  bossTrack: { height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(255,46,99,0.6)', backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'center' },
  bossFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 9 },
  bossFace: { position: 'absolute', left: -5, top: -13, width: 42, height: 42 },
  bossText: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', textAlign: 'center', letterSpacing: 2 },
  msg: { fontFamily: FONT.bold, fontSize: 22, color: C.gold, textAlign: 'center', marginTop: 8 },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 20, width: '100%', maxWidth: 420, borderWidth: 1.5, borderColor: 'rgba(124,108,255,0.5)', overflow: 'hidden', boxShadow: '0 16px 40px rgba(0,0,0,0.5)' },
  lvBig: { alignSelf: 'center', backgroundColor: '#3DFFB0', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 4, boxShadow: '0 0 18px rgba(61,255,176,0.6)', marginBottom: 6 },
  lvBigText: { fontFamily: FONT.bold, fontSize: 22, color: '#06261A', letterSpacing: 2 },
  resultHead: { fontFamily: FONT.bold, fontSize: 28, textAlign: 'center' },
  statRow: { flexDirection: 'row', gap: 8, marginVertical: 10 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 16, paddingVertical: 8 },
  statIcon: { fontSize: 16, color: C.hero },
  statValue: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  unlock: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, marginTop: 8, backgroundColor: 'rgba(255,255,255,0.06)' },
  unlockDot: { width: 18, height: 18, borderRadius: 9 },
  unlockText: { flex: 1, fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF' },
  coinRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 10 },
  coinDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.gold, borderWidth: 3, borderColor: '#E59A00' },
  pips: { flexDirection: 'row', gap: 3, marginTop: 6 },
  pip: { flex: 1, maxWidth: 18, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)' },
  upIconBox: { width: 50, height: 50, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  para: { textAlign: 'center', marginVertical: 14 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 6 },
  star: { fontSize: 44 },
  coins: { fontFamily: FONT.bold, fontSize: 24, color: C.gold },
  upgrade: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(46,41,104,0.85)', borderRadius: 18, padding: 12, marginBottom: 10, borderWidth: 1.5 },
  upIcon: { fontSize: 26, textAlign: 'center' },
  upName: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
  upTag: { fontFamily: FONT.semi, fontSize: 13, color: C.gold },
});
