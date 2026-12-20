import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import Animated, { FadeIn, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arena, drawWorld } from '../components/Arena';
import { Confetti } from '../components/Confetti';
import { Controls, TouchHub } from '../components/Controls';
import { COACH, coachDone, coachTrack, fresh } from '../coach';
import { Btn, T } from '../components/ui';
import { describe, type Mission } from '../missions';
import { STAGES, STAGE_KEYS, createRun, isStageOpen, dailySeed, resultOf, speedOf, step, type EndReason, type Run, type StageKey } from '../engine/hill';
import { engineStop, engineUpdate, play, vibrate } from '../sound';
import { finishDaily, finishRun, getSave, markIntroSeen, todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

export type Drive = { kind: 'free'; stage: StageKey } | { kind: 'daily' };

const STEP = 1 / 60;
const VIEW_W = 13; // metres across (held upright)
const VIEW_H = 8; // metres top to bottom (held sideways) // metres the screen shows from left to right

type Toast = { id: number; text: string };
type Hud = { metres: number; coins: number; fuel: number; speed: number; over: EndReason | null };
const emptyHud = (): Hud => ({ metres: 0, coins: 0, fuel: 1, speed: 0, over: null });
type Final = ReturnType<typeof resultOf> & { record: boolean; best: number; opened: string | null; missions: Mission[] };

const WHY: Record<EndReason, string> = { fuel: 'Out of fuel', crash: 'Crashed!', stuck: 'Stuck on the hill' };

export function GameScreen({ drive, onBack, onGarage, coach = false }: { drive: Drive; onBack: () => void; onGarage: () => void; coach?: boolean }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const picture = useSharedValue<SkPicture>(createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1)));
  const pedal = useRef(0);
  const setPedal = useCallback((p: number) => {
    pedal.current = p;
  }, []);
  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState<Hud>(emptyHud);
  const [final, setFinal] = useState<Final | null>(null);
  const [paused, setPaused] = useState(false);
  // the coached first drive: tips appear one by one and move on when you have done them (-1 = no coach)
  const [tip, setTip] = useState(save.seenIntro && !coach ? -1 : 0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const run = useRef<Run | null>(null);
  const hudH = useRef(120); // height of the top bar + messages, so the camera keeps the car below it
  const live = useRef({ paused: false, tip: save.seenIntro && !coach ? -1 : 0, width, height, lowFx: save.settings.lowFx, levels: save.levels, vehicle: save.vehicle, bestBefore: 0 });
  useEffect(() => {
    live.current = { ...live.current, paused, tip, width, height, lowFx: save.settings.lowFx };
  }, [paused, tip, width, height, save.settings.lowFx]);

  const stageKey: StageKey = drive.kind === 'free' ? drive.stage : 'hills';
  const dailyKey = todayKey();

  // ---- the game loop ----
  useEffect(() => {
    const L0 = live.current;
    const daily = drive.kind === 'daily';
    // the daily drive uses the same jeep and the same hill for everyone; your upgrades still count
    const r = createRun({ seed: daily ? dailySeed(dailyKey) : (Date.now() & 0xffffff) + 7, stage: stageKey, vehicle: daily ? 'jeep' : L0.vehicle, levels: L0.levels, mode: daily ? 'daily' : 'free' });
    run.current = r;
    L0.bestBefore = daily ? getDailyScore() : getBest(stageKey);
    let raf = 0;
    let last = 0;
    let acc = 0;
    let frame = 0;
    let finished = false;
    let camX = r.chassis.getPosition().x + 3;
    let camY = r.chassis.getPosition().y;
    let toastId = 0;
    let seen = fresh(); // what the player did since the current coach tip appeared
    const addToast = (text: string) => {
      const id = ++toastId;
      setToasts((t) => [...t.slice(-2), { id, text }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 1400);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtReal = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const L = live.current;
      const driving = !L.paused;
      if (driving) {
        acc += dtReal;
        let n = 0;
        while (acc >= STEP && n < 4) {
          step(r, pedal.current, STEP);
          for (const ev of r.events) {
            if (ev.type === 'coin') play('gem');
            else if (ev.type === 'gold') play('gold');
            else if (ev.type === 'fuel') {
              play('fuel');
              vibrate.tap();
              addToast('Fuel!');
            } else if (ev.type === 'flip') {
              play('levelup');
              vibrate.win();
              addToast(`FLIP! +${ev.n}`);
            } else if (ev.type === 'air') addToast(`Big air! +${ev.n}`);
            else if (ev.type === 'land') {
              play('land');
              vibrate.tap();
            } else if (ev.type === 'low') {
              play('low');
              addToast('Low fuel!');
            } else if (ev.type === 'crash') {
              play('hit');
              vibrate.hit();
            } else if (ev.type === 'over') vibrate.lose();
          }
          // coach: move to the next tip once this one is done
          if (L.tip >= 0 && !r.over) {
            coachTrack(seen, pedal.current, STEP, r.events);
            if (coachDone(COACH[L.tip].key, seen)) {
              const nextTip = L.tip + 1 < COACH.length ? L.tip + 1 : -1;
              L.tip = nextTip;
              seen = fresh();
              // the main lessons (gas, brake, jumps) are learned: don't start the coach again next time
              if (nextTip === -1 || nextTip >= 3) markIntroSeen();
              if (nextTip !== -1) play('gem');
              setTip(nextTip);
            }
          }
          acc -= STEP;
          n++;
        }
        if (n === 4) acc = 0; // fell behind (slow phone): drop time instead of rushing
      }
      // engine hum
      if (driving && !r.over) engineUpdate(Math.abs(speedOf(r)) / 30, pedal.current > 0.05);
      else engineStop();
      // camera: look ahead of the car, follow its height smoothly
      const k = Math.min(L.width / VIEW_W, L.height / VIEW_H); // sideways, the view gets wider but the car stays a sensible size
      const p = r.chassis.getPosition();
      camX += (p.x + 0.22 * (L.width / k) + Math.max(0, speedOf(r)) * 0.2 - camX) * Math.min(1, dtReal * 6);
      // the car rides a little below the middle, so jumps have room and never reach the top bar
      camY += (p.y + (0.1 * L.height) / k - camY) * Math.min(1, dtReal * 5);
      const carY = (camY - p.y) * k + L.height / 2;
      const minY = Math.min(hudH.current + 1.2 * k, L.height * 0.6);
      const maxY = L.height - 1.0 * k;
      if (carY < minY) camY = p.y + (minY - L.height / 2) / k;
      else if (carY > maxY) camY = p.y + (maxY - L.height / 2) / k;
      picture.value = drawWorld(r, { w: L.width, h: L.height, k, camX, camY, lowFx: L.lowFx });
      frame++;
      if (frame % 6 === 0) setHud({ metres: Math.floor(r.dist), coins: r.coins, fuel: r.fuel / r.maxFuel, speed: Math.abs(speedOf(r)), over: r.over });
      // the car is down: let the crash play for a moment, then show the result and save it once
      if (!finished && r.over && r.overAt > 1.3) {
        finished = true;
        engineStop();
        const res = resultOf(r);
        const record = res.metres > L.bestBefore;
        if (record) play('win');
        else play('lose');
        // did this drive open the next place?
        const nextKey = STAGE_KEYS[STAGE_KEYS.indexOf(stageKey) + 1];
        const before = getSave().best;
        let opened: string | null = null;
        if (!daily && nextKey && !isStageOpen(nextKey, before) && isStageOpen(nextKey, { ...before, [stageKey]: res.metres })) opened = STAGES[nextKey].name;
        const stats = { stage: stageKey, metres: res.metres, coins: r.coins, flips: res.flips, bestAir: r.bestAir, fuels: r.fuels, boosts: r.boosts, daily };
        const missions = daily ? finishDaily(stats, res.coins) : finishRun(stageKey, stats, res.coins);
        if (missions.length) setTimeout(() => play('levelup'), 700);
        setHud({ metres: res.metres, coins: r.coins, fuel: 0, speed: 0, over: r.over });
        setFinal({ ...res, record, best: Math.max(L.bestBefore, res.metres), opened, missions });
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      engineStop();
    };
    // a new run starts when the drive changes or Drive again is pressed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drive, runId, picture]);

  // pause when the app goes to the background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && run.current && !run.current.over) setPaused(true);
    });
    return () => sub.remove();
  }, []);

  const restart = () => {
    setFinal(null);
    setHud(emptyHud());
    setToasts([]);
    setPaused(false);
    setPedal(0);
    // pick up upgrades bought in the garage in the meantime
    live.current.levels = getLevels();
    live.current.vehicle = getVehicle();
    setRunId((n) => n + 1);
  };

  const playing = !paused && !hud.over;
  const skipCoach = () => {
    markIntroSeen();
    live.current.tip = -1;
    setTip(-1);
  };
  const tipKey = tip >= 0 ? COACH[tip].key : null;
  const stage = STAGES[stageKey];
  const title = drive.kind === 'daily' ? 'Daily drive' : stage.name;
  const best = drive.kind === 'daily' ? save.daily.score : save.best[stageKey] ?? 0;

  const wide = width > height; // sideways: the fuel gauge sits in the top row and leaves the sky free
  const fuelBar = (
    <View style={styles.fuelRow} accessible accessibilityLabel={`Fuel ${Math.round(hud.fuel * 100)} percent`} pointerEvents="none">
      <Text style={styles.fuelIcon}>⛽</Text>
      <View style={styles.fuelTrack}>
        <View style={[styles.fuelFill, { width: `${Math.max(0, Math.min(100, hud.fuel * 100))}%`, backgroundColor: hud.fuel < 0.25 ? C.bad : C.good }]} />
      </View>
    </View>
  );

  return (
    // every touch goes through the TouchHub, so both pedals work at the same time
    <TouchHub style={styles.root}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: stage.sky1 }]} />
      <Arena picture={picture} />
      <Controls mode={save.settings.controls} setPedal={setPedal} active={playing} glow={tipKey === 'gas' || tipKey === 'brake' ? tipKey : null} />

      {/* top bar */}
      <View
        style={[styles.top, { paddingTop: insets.top + 6, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 }]}
        pointerEvents="box-none"
        onLayout={(e) => {
          hudH.current = e.nativeEvent.layout.height;
        }}>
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
          {wide ? <View style={{ width: Math.min(220, width * 0.24) }}>{fuelBar}</View> : null}
          <View style={{ flex: 1, alignItems: 'center' }} pointerEvents="none">
            <Text style={styles.dist} accessibilityLabel={`${hud.metres} metres`}>
              {hud.metres} m
            </Text>
            <Text style={styles.sub}>
              {title}
              {best > 0 ? ` · best ${best} m` : ''}
            </Text>
          </View>
          <View style={styles.coinBox} pointerEvents="none">
            <View style={styles.coinDot} />
            <Text style={styles.coinNum}>{hud.coins}</Text>
          </View>
        </View>
        {wide ? null : fuelBar}
        <View pointerEvents="none" style={styles.toasts}>
          {toasts.map((t) => (
            <Animated.Text key={t.id} entering={ZoomIn.duration(150)} exiting={FadeOut.duration(250)} style={styles.toast}>
              {t.text}
            </Animated.Text>
          ))}
        </View>
        {/* the coach sits in the top bar, so the camera keeps the car below it */}
        {tipKey && !hud.over ? (
          <Animated.View key={tip} entering={ZoomIn.duration(200)} style={styles.coach}>
            <Text style={styles.coachText}>
              🧭 {COACH[tip].text(save.settings.controls)}
            </Text>
            <Text style={styles.coachSkip} onPress={skipCoach} accessibilityRole="button" accessibilityLabel="Skip the tips">
              Skip tips
            </Text>
          </Animated.View>
        ) : null}
        {hud.over && !final ? (
          <Animated.Text entering={ZoomIn.duration(200)} style={[styles.toast, { color: C.bad, fontSize: 30 }]} pointerEvents="none">
            {WHY[hud.over]}
          </Animated.Text>
        ) : null}
      </View>

      {/* paused */}
      {paused && !hud.over ? (
        <Overlay>
          <View style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center', marginBottom: 14 }]}>Paused</Text>
            <Btn title="Resume" onPress={() => setPaused(false)} />
            <Btn title="Restart" kind="light" onPress={restart} style={{ marginTop: 10 }} />
            <Btn title="Leave drive" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </View>
        </Overlay>
      ) : null}

      {/* result */}
      {final ? (
        <Overlay>
          {final.record ? <Confetti /> : null}
          <Animated.View entering={ZoomIn.duration(300)} style={styles.card}>
            <LinearGradient colors={['#24388A', '#121F52']} style={StyleSheet.absoluteFill} />
            {/* results on the left, buttons on the right, so the card never needs scrolling sideways */}
            <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <Text style={[T.h2, { textAlign: 'center' }]}>{final.why ? WHY[final.why] : 'Drive over'}</Text>
              <CountUp to={final.metres} style={styles.big} suffix=" m" />
              {final.record ? <RecordBadge /> : <Text style={[T.body, { textAlign: 'center' }]}>Best: {final.best} m</Text>}
              <Text style={[T.body, { textAlign: 'center' }]}>
                {final.flips > 0 ? `${final.flips} flip${final.flips > 1 ? 's' : ''} · ` : ''}longest air {final.bestAir}s
              </Text>
              <View style={styles.coinsRow}>
                <View style={styles.coinDot} />
                <CountUp to={final.coins} style={styles.coins} prefix="+" />
              </View>
              {final.missions.map((m, i) => (
                <Animated.View key={i} entering={FadeIn.delay(400 + i * 250)} style={styles.missionDone}>
                  <Text style={styles.missionDoneTitle}>✓ +{m.reward}</Text>
                  <Text style={styles.missionDoneText} numberOfLines={1}>
                    {describe(m)}
                  </Text>
                </Animated.View>
              ))}
              {final.opened ? (
                <Animated.View entering={ZoomIn.delay(700).springify()} style={styles.opened}>
                  <Text style={styles.openedText}>🔓 {final.opened} unlocked!</Text>
                </Animated.View>
              ) : (
                <NextPlace stageKey={stageKey} best={save.best} daily={drive.kind === 'daily'} />
              )}
              {drive.kind === 'daily' ? <Text style={[T.body, { textAlign: 'center' }]}>Today’s best: {Math.max(save.daily.score, final.metres)} m</Text> : null}
            </View>
            <View style={{ width: 210, justifyContent: 'center' }}>
              <Btn title="Drive again" onPress={restart} />
              <Btn title="Garage" kind="light" onPress={onGarage} style={{ marginTop: 10 }} />
              <Btn title="Menu" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
            </View>
          </Animated.View>
        </Overlay>
      ) : null}
    </TouchHub>
  );
}

/** A number that counts up like a scoreboard. */
function CountUp({ to, style, prefix = '', suffix = '' }: { to: number; style: object; prefix?: string; suffix?: string }) {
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

/** How far it is to opening the next place. */
function NextPlace({ stageKey, best, daily }: { stageKey: StageKey; best: Partial<Record<StageKey, number>>; daily: boolean }) {
  const next = STAGE_KEYS[STAGE_KEYS.indexOf(stageKey) + 1];
  if (daily || !next || isStageOpen(next, best)) return null;
  const need = STAGES[next].unlockAt;
  const have = best[stageKey] ?? 0;
  return (
    <View style={styles.nextPlace}>
      <Text style={styles.nextText}>
        Next place: <Text style={{ color: '#FFFFFF' }}>{STAGES[next].name}</Text> · {have}/{need} m
      </Text>
      <View style={styles.nextTrack}>
        <LinearGradient colors={['#FFC83D', '#FF8A3D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, Math.min(100, (have / need) * 100))}%` }} />
      </View>
    </View>
  );
}

/** A dimmed layer with a centred card. It scrolls, so tall cards still fit on a phone held sideways. */
function Overlay({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.overlayIn}>{children}</ScrollView>
    </Animated.View>
  );
}

// read the latest save without re-rendering
const getBest = (s: StageKey) => getSave().best[s] ?? 0;
const getDailyScore = () => (getSave().daily.last === todayKey() ? getSave().daily.score : 0);
const getLevels = () => getSave().levels;
const getVehicle = () => getSave().vehicle;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgTop },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pause: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(14,27,64,0.85)', alignItems: 'center', justifyContent: 'center' },
  bar: { width: 5, height: 16, borderRadius: 2, backgroundColor: '#FFFFFF' },
  dist: { fontFamily: FONT.bold, fontSize: 30, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
  sub: { fontFamily: FONT.semi, fontSize: 12, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  coinBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(14,27,64,0.85)', paddingHorizontal: 12, height: 42, borderRadius: 14, minWidth: 70, justifyContent: 'center' },
  coinDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFD23D', borderWidth: 3, borderColor: '#FF9F1C' },
  coinNum: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
  coach: { marginTop: 8, alignSelf: 'center', maxWidth: 560, backgroundColor: 'rgba(255,247,224,0.96)', borderColor: '#F2B53A', borderWidth: 2, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  coachText: { flex: 1, fontFamily: FONT.semi, fontSize: 15, color: '#2A2238', lineHeight: 20 },
  coachSkip: { fontFamily: FONT.semi, fontSize: 13, color: '#6E6284', textDecorationLine: 'underline', paddingVertical: 6 },
  fuelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(14,27,64,0.75)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  fuelIcon: { fontSize: 16 },
  fuelTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  fuelFill: { height: 12, borderRadius: 6 },
  toasts: { alignItems: 'center', gap: 2, minHeight: 34 },
  toast: { fontFamily: FONT.bold, fontSize: 21, color: C.gold, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5,10,30,0.72)' },
  overlayIn: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 18, width: '100%', maxWidth: 720, borderWidth: 1, borderColor: C.cardLight, overflow: 'hidden', flexDirection: 'row', gap: 18, boxShadow: '0 14px 30px rgba(0,0,0,0.45)' },
  coinsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,200,61,0.14)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, marginTop: 2 },
  recordBadge: { backgroundColor: C.gold, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 4, boxShadow: '0 0 16px rgba(255,200,61,0.8)' },
  recordText: { fontFamily: FONT.bold, fontSize: 16, color: '#3A2400', letterSpacing: 1 },
  opened: { backgroundColor: 'rgba(92,242,166,0.18)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: C.good },
  openedText: { fontFamily: FONT.bold, fontSize: 16, color: C.good },
  nextPlace: { alignSelf: 'stretch', gap: 4, marginTop: 4 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  nextTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  para: { textAlign: 'center', marginVertical: 14 },
  big: { fontFamily: FONT.bold, fontSize: 48, color: '#FFFFFF', textAlign: 'center', lineHeight: 54 },
  record: { fontFamily: FONT.bold, fontSize: 20, color: C.good, textAlign: 'center' },
  coins: { fontFamily: FONT.bold, fontSize: 22, color: C.gold, textAlign: 'center' },
  missionDone: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', backgroundColor: 'rgba(92,242,166,0.14)', borderColor: C.good, borderWidth: 1.5, borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10 },
  missionDoneTitle: { fontFamily: FONT.bold, fontSize: 14, color: C.good },
  missionDoneText: { flex: 1, fontFamily: FONT.body, fontSize: 13, color: '#FFFFFF' },
});
