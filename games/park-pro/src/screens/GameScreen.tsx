import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useSharedValue, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { coachDone, TIPS, tipText } from '../coach';
import { groundHeight } from '../components/Backdrop';
import { FloatingStick, Pedals, Steering, TouchHub } from '../components/Controls';
import { Confetti } from '../components/Confetti';
import { boardMetres, LotBoard, type CarValues } from '../components/LotBoard';
import { Btn, IconBtn, Overlay, Screen, T, TurnBtn } from '../components/ui';
import { dailyIndex, dailyLot, dailyPlan, HOLD, robotPilot, LEVELS, levelFor, newDrive, planFor, routeProgress, STEP, starsFor, step, stickToDrive, timeFor, tracePlan, VEHICLES, type Drive, type Lot, type Twist } from '../engine/park';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, getSave, markIntroSeen, todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

export type Mode = { kind: 'level'; num: number; coach?: boolean } | { kind: 'daily' };
type Props = { mode: Mode; onBack: () => void; onLevel: (num: number) => void; onLevels: () => void };

const NEWS: Record<Twist, { title: string; text: string }> = {
  rows: { title: '🅿️ Rows of bays', text: 'Cars park side by side now. Swing wide, line up with the blue bay, and drive straight in.' },
  reverse: { title: '↩️ Reverse in', text: 'The arrow in the bay shows which way your car must face. Here it points out: drive past the bay, stop, and reverse in with the brake pedal.' },
  timed: { title: '⏱ Timed level', text: 'Park before the clock runs out. The clock starts when you first move. Run out, and the next try gets 25% more time.' },
  side: { title: '➡️ Side bays', text: 'The bays run along the side now. Make a wide turn so you arrive lined up with the bay.' },
  parallel: { title: '🚗 Parallel parking', text: 'Slot into the gap along the kerb. Tip: stop next to the car in front of the gap, reverse while steering towards the kerb, then straighten up.' },
  van: { title: '🚐 Vans', text: 'Some levels give you a van: longer and wider than a car, and it needs more room to turn.' },
  lanes: { title: '🌳 Planter lanes', text: 'Planters split the car park. Zig-zag through the gaps to reach your bay.' },
  truck: { title: '🚚 Lorries', text: 'A long lorry! It turns wide and its back swings out on corners. Take it slowly.' },
  pillars: { title: '🏛 Garage pillars', text: 'Concrete pillars stand between the bays, like in a garage. Mind your corners.' },
};

/** How many times each level was tried this session (timed levels give 25% more time per try). */
const triesOf = new Map<string, number>();

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

export function GameScreen({ mode, onBack, onLevel, onLevels }: Props) {
  const save = useSave();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const controls = save.settings.controls;
  const num = mode.kind === 'level' ? mode.num : 0;

  const lot = useMemo<Lot>(() => (mode.kind === 'daily' ? dailyLot(todayKey()) : levelFor(mode.num)), [mode]);
  const [coachOn] = useState(() => mode.kind === 'level' && mode.num === 1 && (!!mode.coach || !getSave().seenIntro));
  const trail = useMemo(() => (coachOn ? tracePlan(lot, planFor(1)) : null), [coachOn, lot]);
  const [tries, setTries] = useState(() => triesOf.get(lot.id) ?? 0);
  const limit = lot.timed ? timeFor(lot, tries) : 0;

  // ---------- game state: the physics runs in refs; React state holds what the screen shows ----------
  const driveRef = useRef<Drive>(newDrive(lot));
  const input = useRef({ steer: 0, throttle: 0, sx: 0, sy: 0 });
  const started = useRef(false);
  const wideRef = useRef(wide);
  useEffect(() => {
    wideRef.current = wide;
  }, [wide]);
  const car: CarValues = {
    x: useSharedValue(lot.start.x),
    y: useSharedValue(lot.start.y),
    h: useSharedValue(lot.start.h),
    steer: useSharedValue(0),
    hold: useSharedValue(0),
    flash: useSharedValue(0),
    brake: useSharedValue(0),
    reverse: useSharedValue(0),
  };
  const [time, setTime] = useState(0);
  const [scratches, setScratches] = useState(0);
  const [end, setEnd] = useState<null | 'parked' | 'wrecked' | 'timeup'>(null);
  const [tip, setTip] = useState(0);
  const [gear, setGear] = useState<'D' | 'R' | 'P'>('P');
  const coachRef = useRef({ tip: 0, moved: 0, routeAt: 0 });
  const [notice, setNotice] = useState<Twist | null>(() => (mode.kind === 'level' && lot.news && !getSave().stars[String(num)] ? lot.news : null));

  const setSteer = useCallback((s: number) => {
    input.current.steer = s;
  }, []);
  const setThrottle = useCallback((t: number) => {
    input.current.throttle = t;
  }, []);
  const setStick = useCallback((x: number, y: number) => {
    input.current.sx = x;
    input.current.sy = y;
  }, []);

  const running = !end && !notice;

  // Dev builds on the web only: lets the browser play-test drive the real screen with the robot's moves.
  const pilotRef = useRef<ReturnType<typeof robotPilot> | null>(null);
  const restartRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!__DEV__ || Platform.OS !== 'web') return;
    const g = globalThis as unknown as { __park?: object };
    g.__park = {
      drive: () => driveRef.current,
      autopilot: () => {
        pilotRef.current = robotPilot(mode.kind === 'daily' ? dailyPlan(dailyIndex(todayKey())) : planFor(mode.num));
      },
      reset: () => restartRef.current(),
    };
    return () => {
      delete g.__park;
    };
  }, [mode]);

  // ---------- the loop: fixed physics steps, the car drawn every frame ----------
  const { x: cx, y: cy, h: ch, steer: cs, hold: chold, flash: cflash, brake: cbrake, reverse: crev } = car;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = Date.now();
    let acc = 0;
    let lastBeep = 0;
    let lastTick = 0;
    let lastUi = 0;
    const frame = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (AppState.currentState === 'active') {
        const inp = input.current;
        let steer = inp.steer, throttle = inp.throttle;
        const before = driveRef.current;
        if (controls === 'joystick') {
          // the lot is shown turned a quarter clockwise when sideways: turn the stick back
          const sx = wideRef.current ? inp.sy : inp.sx;
          const sy = wideRef.current ? -inp.sx : inp.sy;
          ({ steer, throttle } = stickToDrive(before.pose, sx, sy, before.v));
        }
        if (pilotRef.current) started.current = true;
        if (!started.current && (Math.abs(throttle) > 0.05 || Math.abs(steer) > 0.05)) started.current = true; // the clock starts with the first touch
        if (started.current) {
          let d = before;
          let hit = 0;
          acc += dt;
          while (acc >= STEP && d.state === 'driving') {
            const pilot = pilotRef.current ? pilotRef.current(d) : null; // dev play-test only
            d = pilot ? step(lot, d, pilot.steer, pilot.throttle) : step(lot, d, steer, throttle);
            hit = Math.max(hit, d.hit);
            acc -= STEP;
          }
          if (hit > 0) {
            play('scrape');
            vibrate.bad();
            cflash.value = 1;
            setScratches(d.scratches);
          }
          if (d.v < -0.15 && now - lastBeep > 550) {
            lastBeep = now;
            play('beep');
          }
          if (d.still > 0 && now - lastTick > 260) {
            lastTick = now;
            play('tick');
          }
          // coach: has the player done what the tip asks?
          if (coachOn && trail && coachRef.current.tip < TIPS.length) {
            const c = coachRef.current;
            c.moved += Math.hypot(d.pose.x - before.pose.x, d.pose.y - before.pose.y);
            c.routeAt = Math.max(c.routeAt, routeProgress(trail, d.pose));
            if (coachDone(TIPS[c.tip], { moved: c.moved, routeAt: c.routeAt, parked: d.state === 'parked' })) {
              c.tip++;
              setTip(c.tip);
            }
          }
          driveRef.current = d;
          if (d.state === 'parked') setEnd('parked');
          else if (d.state === 'wrecked') setEnd('wrecked');
          else if (limit && d.time >= limit) setEnd('timeup');
        }
        const d = driveRef.current;
        cx.value = d.pose.x;
        cy.value = d.pose.y;
        ch.value = d.pose.h;
        cs.value = d.steer;
        chold.value = Math.min(1, d.still / HOLD);
        cflash.value = Math.max(0, cflash.value - dt * 2.5);
        // brake lights while slowing against the motion; white lights while reversing
        cbrake.value = Math.abs(d.v) > 0.1 && throttle * d.v < 0 ? 1 : 0;
        crev.value = d.v < -0.05 ? 1 : 0;
        if (now - lastUi > 250) {
          lastUi = now;
          setTime(d.time);
          setGear(d.v > 0.05 ? 'D' : d.v < -0.05 ? 'R' : 'P');
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [running, lot, coachOn, trail, controls, limit, cx, cy, ch, cs, chold, cflash, cbrake, crev]);

  // ---------- finishing ----------
  const stars = starsFor(lot, time, scratches); // the time is copied from the car when the level ends
  const finished = useRef(false);
  useEffect(() => {
    if (!end || finished.current) return;
    finished.current = true;
    setTime(driveRef.current.time);
    if (end !== 'parked') {
      play('scrape');
      vibrate.bad();
      return;
    }
    play('win');
    vibrate.win();
    const t = Math.round(driveRef.current.time * 10) / 10;
    const s = starsFor(lot, driveRef.current.time, driveRef.current.scratches);
    if (mode.kind === 'level') finishLevel(mode.num, s, t);
    else finishDaily(t, s);
    if (coachOn) markIntroSeen();
    triesOf.delete(lot.id);
    // build the next lot while the player reads the card, so it opens instantly
    const next = mode.kind === 'level' && mode.num < LEVELS ? mode.num + 1 : 0;
    const id = next ? setTimeout(() => levelFor(next), 400) : undefined;
    return () => clearTimeout(id);
  }, [end, lot, mode, coachOn]);

  const restart = () => {
    if (end === 'timeup' || end === 'wrecked') {
      const n = tries + 1;
      triesOf.set(lot.id, n);
      setTries(n);
    }
    driveRef.current = newDrive(lot);
    pilotRef.current = null;
    input.current = { steer: 0, throttle: 0, sx: 0, sy: 0 };
    started.current = false;
    finished.current = false;
    cx.set(lot.start.x);
    cy.set(lot.start.y);
    ch.set(lot.start.h);
    setTime(0);
    setScratches(0);
    setEnd(null);
  };

  useEffect(() => {
    restartRef.current = restart;
  });

  const share = () => {
    Share.share({ message: `🅿️ Park Pro daily lot ${todayKey()}: parked in ${fmt(time)} with ${scratches} scratch${scratches === 1 ? '' : 'es'}. Can you park it faster?` }).catch(() => {});
  };

  // ---------- sizes ----------
  const stick = controls === 'joystick';
  const coachH = coachOn && tip < TIPS.length ? 80 : 0;
  const ground = groundHeight(width, height, false); // the city strip along the bottom stays clear
  const ZONE = 150; // height of the steering + pedals row when upright
  const metres = boardMetres(lot); // the car park plus the pavement drawn round it
  let px: number;
  if (!wide) {
    const availW = width - insets.left - insets.right - 32 - 8;
    const availH = height - insets.top - insets.bottom - 20 - 56 - 48 - (stick ? 28 : ZONE) - coachH - 30 - ground - 8;
    px = Math.min(availW / metres.w, availH / metres.h);
  } else {
    const side = stick ? 0 : 160;
    const availW = width - insets.left - insets.right - 32 - side - 250 - 24 - 8;
    const availH = height - insets.top - insets.bottom - 24 - 8;
    px = Math.min(availW / metres.h, availH / metres.w);
  }
  px = Math.max(6, Math.floor(px * 10) / 10);

  // ---------- pieces of the screen ----------
  const title = mode.kind === 'level' ? `Level ${num}` : 'Daily lot';
  const header = (
    <View style={styles.top}>
      <IconBtn icon="‹" label="Back" onPress={onBack} />
      {/* the narrow side panel stacks the HARD tag under the title so neither gets cut */}
      <View style={{ flex: 1, alignItems: 'center', flexDirection: wide ? 'column' : 'row', justifyContent: 'center', gap: wide ? 2 : 8 }}>
        <Text style={[T.h2, wide && { fontSize: 19 }]} numberOfLines={1}>
          {title}
        </Text>
        {lot.hard ? <Text style={[styles.hard, wide && { fontSize: 10, paddingVertical: 0 }]}>HARD</Text> : null}
      </View>
      <TurnBtn />
    </View>
  );
  const left = limit ? Math.max(0, limit - time) : 0;
  const info = (
    <View style={styles.info}>
      {limit ? (
        <Text style={[styles.infoText, left < 10 && { color: C.bad }]} accessibilityLabel={`${Math.ceil(left)} seconds left`}>
          ⏱ {fmt(Math.ceil(left))} <Text style={styles.par}>left</Text>
        </Text>
      ) : (
        <Text style={styles.infoText} accessibilityLabel={`Time ${Math.floor(time)} seconds, three stars within ${lot.par}`}>
          ⏱ {fmt(time)} <Text style={styles.par}>/ ★★★ {fmt(lot.par)}</Text>
        </Text>
      )}
      <Text style={styles.infoText} accessibilityLabel={`${scratches} scratches`}>
        💥 {scratches}
        {lot.maxScratches ? <Text style={styles.par}> / {lot.maxScratches}</Text> : null}
      </Text>
      <View style={styles.gear} accessibilityLabel={gear === 'D' ? 'Driving forwards' : gear === 'R' ? 'Reversing' : 'Stopped'}>
        {(['D', 'P', 'R'] as const).map((g) => (
          <Text key={g} style={[styles.gearText, gear === g && { color: g === 'R' ? '#FF8A7A' : g === 'D' ? '#7CE3A4' : '#FFFFFF' }]}>
            {g}
          </Text>
        ))}
      </View>
      <IconBtn icon="↻" label="Restart" onPress={restart} />
    </View>
  );
  const coachBox =
    coachOn && tip < TIPS.length ? (
      <View style={styles.coach} accessibilityLiveRegion="polite">
        <Text style={styles.coachText}>🟢 {tipText(TIPS[tip], controls)}</Text>
        <Text style={styles.step}>
          Step {tip + 1} of {TIPS.length}
        </Text>
      </View>
    ) : null;
  const board = (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <LotBoard lot={lot} px={px} wide={wide} car={car} trail={coachOn && tip < TIPS.length ? trail : null} />
      {stick ? <FloatingStick setStick={setStick} active={running} /> : null}
    </View>
  );
  const steering = stick ? null : <Steering key={running ? 'steer-on' : 'steer-off'} mode={controls} setSteer={setSteer} active={running} />;
  const pedals = stick ? null : <Pedals key={running ? 'pedals-on' : 'pedals-off'} setThrottle={setThrottle} active={running} size={wide ? 70 : 74} />;
  const vehicle = VEHICLES[lot.vehicle].name;

  // ---------- cards ----------
  let card: ReactNode = null;
  if (notice) {
    card = (
      <Card title={NEWS[notice].title} text={NEWS[notice].text}>
        <Btn title="Got it" onPress={() => setNotice(null)} />
      </Card>
    );
  } else if (end === 'timeup') {
    card = (
      <Card title="⏱ Time's up!" text={`The next try gives you ${fmt(timeFor(lot, tries + 1))}, 25% more time.`}>
        <Btn title="Try again" onPress={restart} />
        <Btn title="All levels" kind="light" onPress={onLevels} />
      </Card>
    );
  } else if (end === 'wrecked') {
    card = (
      <Card title="💥 Too many scratches" text={`Hard levels allow ${lot.maxScratches - 1} scratches at most. Slow down near the other cars and try again.`}>
        <Btn title="Try again" onPress={restart} />
        <Btn title="All levels" kind="light" onPress={onLevels} />
      </Card>
    );
  } else if (end === 'parked' && mode.kind === 'daily') {
    card = (
      <Card title="Daily lot parked!" stars={stars} text={`${fmt(time)} · ${scratches} scratch${scratches === 1 ? '' : 'es'}\nStreak: ${save.daily.streak} day${save.daily.streak === 1 ? '' : 's'}`}>
        <Btn title="Share my time" onPress={share} />
        <Btn title="Menu" kind="light" onPress={onBack} />
      </Card>
    );
  } else if (end === 'parked') {
    card = (
      <Card
        title={coachOn ? 'Perfectly parked! 🎉' : num >= LEVELS ? 'All 600 levels parked!' : 'Parked!'}
        stars={stars}
        text={`${fmt(time)} · ${scratches} scratch${scratches === 1 ? '' : 'es'}${stars < 3 ? `\nFor three stars: no scratches, within ${fmt(lot.par)}.` : ''}`}>
        {num < LEVELS ? <Btn title={`Level ${num + 1}`} onPress={() => onLevel(num + 1)} /> : null}
        <Btn title="Play again" kind="light" onPress={restart} />
        <Btn title="All levels" kind="light" onPress={onLevels} />
      </Card>
    );
  }

  return (
    // every touch on the game screen goes through the TouchHub, so the wheel and pedals work together
    <TouchHub style={{ flex: 1 }}>
      <Screen>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 12 }}>
          {steering ? <View style={{ width: 160, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 }}>{steering}</View> : null}
          <View style={{ flex: 1 }}>{board}</View>
          <View style={{ width: 250, gap: 8 }}>
            {header}
            {info}
            {coachBox}
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 }}>{pedals ?? <Text style={styles.stickHint}>{vehicle} · point where to drive</Text>}</View>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, gap: 8, paddingBottom: ground }}>
          {header}
          {info}
          {coachBox}
          {board}
          {stick ? (
            <Text style={styles.stickHint}>Touch the lot and point where to drive</Text>
          ) : (
            <View style={{ height: ZONE - 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
              {steering}
              {pedals}
            </View>
          )}
        </View>
      )}
      {card ? <Overlay>{card}</Overlay> : null}
      {end === 'parked' ? <Confetti /> : null}
      </Screen>
    </TouchHub>
  );
}

function Card({ title, text, children, stars }: { title: string; text: string; children: ReactNode; stars?: number }) {
  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.card}>
      <Text style={[T.h2, { textAlign: 'center' }]}>{title}</Text>
      {stars !== undefined ? (
        <View style={{ flexDirection: 'row', gap: 8 }} accessibilityLabel={`${stars} of 3 stars`}>
          {[0, 1, 2].map((k) => (
            <Animated.Text key={k} entering={ZoomIn.delay(250 + k * 220).springify()} style={{ fontSize: 44, color: k < stars ? '#F2B21B' : '#CBD3DA', textShadowColor: 'rgba(0,0,0,0.15)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 }}>
              ★
            </Animated.Text>
          ))}
        </View>
      ) : null}
      <Text style={[T.body, { textAlign: 'center', lineHeight: 22 }]}>{text}</Text>
      <View style={{ gap: 10, alignSelf: 'stretch', marginTop: 6 }}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hard: { fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF', backgroundColor: C.bad, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', flexShrink: 0 },
  info: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 18, paddingLeft: 14, paddingRight: 4, paddingVertical: 2 },
  infoText: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  par: { fontFamily: FONT.semi, fontSize: 13, color: C.gold },
  coach: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 2, borderColor: C.glow },
  coachText: { fontFamily: FONT.semi, fontSize: 15, color: C.ink, lineHeight: 20 },
  step: { fontFamily: FONT.body, fontSize: 12, color: C.soft, marginTop: 2, textAlign: 'right' },
  stickHint: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center', height: 28 },
  gear: { flexDirection: 'row', gap: 5, backgroundColor: '#23282E', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  gearText: { fontFamily: FONT.bold, fontSize: 14, color: '#5D646C' },
  card: { backgroundColor: C.bgBottom, borderRadius: 26, padding: 22, gap: 10, width: '100%', maxWidth: 420, alignItems: 'center' },
});
