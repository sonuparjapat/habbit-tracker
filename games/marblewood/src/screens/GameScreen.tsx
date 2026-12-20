import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, useSharedValue, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { coachDone, TIPS, tipText } from '../coach';
import { groundHeight } from '../components/Backdrop';
import { Controls } from '../components/Controls';
import { MazeBoard } from '../components/MazeBoard';
import { Btn, IconBtn, Overlay, Screen, T, TurnBtn } from '../components/ui';
import { dailyLevel, LEVELS, levelFor, newPlay, routeIndex, STEP, starsFor, step, transpose, type Built, type Play, type Twist } from '../engine/maze';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, getSave, markIntroSeen, todayKey, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

export type Mode = { kind: 'level'; num: number; coach?: boolean } | { kind: 'daily' };
type Props = { mode: Mode; onBack: () => void; onLevel: (num: number) => void; onLevels: () => void };

const NEWS: Record<Twist, { title: string; text: string }> = {
  holes: { title: '🕳️ Holes', text: 'Some dead ends now hide a hole. Roll into one and the marble goes back to the start. Go gently near them.' },
  corners: { title: '↪️ Tricky corners', text: 'Small holes now sit on the outside of some bends. Slow down before a turn and hug the inside.' },
  keys: { title: '🔑 Keys and doors', text: 'A coloured door blocks the way. Roll over the key of the same colour first, and the door opens.' },
  mud: { title: '🟫 Mud', text: 'Brown patches are mud: the marble slows right down. Handy for braking, slow for racing.' },
  loops: { title: '🔁 Loops', text: 'Mazes now have more than one way round. Find the shortest one for three stars.' },
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

export function GameScreen({ mode, onBack, onLevel, onLevels }: Props) {
  const save = useSave();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const controls = save.settings.controls;
  const num = mode.kind === 'level' ? mode.num : 0;

  // The maze is built in its upright shape; sideways it is shown turned (x and y swapped).
  const base = useMemo<Built>(() => (mode.kind === 'daily' ? dailyLevel(todayKey()) : levelFor(mode.num)), [mode]);
  const shown = useMemo(() => (wide ? transpose(base) : base), [base, wide]);
  const [coachOn] = useState(() => mode.kind === 'level' && mode.num === 1 && (!!mode.coach || !getSave().seenIntro));

  // ---------- game state: the physics runs in refs; React state holds what the screen shows ----------
  const playRef = useRef<Play>(newPlay(base));
  const input = useRef({ x: 0, y: 0 });
  const started = useRef(false);
  const wideRef = useRef(wide);
  useEffect(() => {
    wideRef.current = wide;
  }, [wide]);
  const bx = useSharedValue(wide ? base.start.y : base.start.x);
  const by = useSharedValue(wide ? base.start.x : base.start.y);
  const scale = useSharedValue(1);
  const [time, setTime] = useState(0);
  const [falls, setFalls] = useState(0);
  const [starsBefore] = useState(() => totalStars(getSave())); // to celebrate what this maze opens
  const [keys, setKeys] = useState<boolean[]>(() => base.keys.map(() => false));
  const [won, setWon] = useState(false);
  const [tip, setTip] = useState(0);
  const coachRef = useRef({ tip: 0, moved: 0, routeAt: 0 });
  const [notice, setNotice] = useState<Twist | null>(() => (mode.kind === 'level' && base.news && !getSave().stars[String(num)] ? base.news : null));

  const setMove = useCallback((x: number, y: number) => {
    input.current = { x, y };
  }, []);

  const running = !won && !notice;

  // ---------- the loop: fixed physics steps, the marble drawn every frame ----------
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = Date.now();
    let acc = 0;
    let lastBump = 0;
    let lastUi = 0;
    const frame = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (AppState.currentState === 'active') {
        let { x, y } = input.current;
        if (wideRef.current) [x, y] = [y, x]; // the screen is turned, so are its directions
        if (!started.current && Math.hypot(x, y) > 0.08) started.current = true; // the clock starts with the first tilt
        if (started.current) {
          const before = playRef.current;
          let p = before;
          acc += dt;
          while (acc >= STEP && p.state !== 'won') {
            p = step(base, p, x, y);
            acc -= STEP;
          }
          if (p.bump > 1.3 && now - lastBump > 110) {
            lastBump = now;
            play('bump');
            if (p.bump > 3) vibrate.tap();
          }
          if (p.gotKey) {
            play('key');
            vibrate.mark();
            setKeys(p.keys);
          }
          if (p.state === 'fell' && before.state !== 'fell') {
            play('fall');
            vibrate.bad();
            setFalls(p.falls);
          }
          p = { ...p, bump: 0, gotKey: 0 };
          // coach: has the player done what the tip asks?
          if (coachOn && coachRef.current.tip < TIPS.length) {
            const c = coachRef.current;
            c.moved += Math.hypot(p.ball.x - before.ball.x, p.ball.y - before.ball.y);
            c.routeAt = Math.max(c.routeAt, routeIndex(base, p.ball));
            if (coachDone(TIPS[c.tip], { moved: c.moved, routeAt: c.routeAt, routeLen: base.route.length, won: p.state === 'won' })) {
              c.tip++;
              setTip(c.tip);
            }
          }
          playRef.current = p;
          if (p.state === 'won') {
            setTime(p.time);
            setWon(true);
          }
        }
        const p = playRef.current;
        bx.value = wideRef.current ? p.ball.y : p.ball.x;
        by.value = wideRef.current ? p.ball.x : p.ball.y;
        scale.value = p.state === 'fell' ? Math.max(0.05, p.fallT / 0.6) : 1;
        if (now - lastUi > 250) {
          lastUi = now;
          setTime(p.time);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [running, base, coachOn, bx, by, scale]);

  // turning the screen mid-game moves the marble to its turned place straight away
  useEffect(() => {
    const p = playRef.current.ball;
    bx.set(wide ? p.y : p.x);
    by.set(wide ? p.x : p.y);
  }, [wide, bx, by]);

  // ---------- finishing ----------
  const stars = starsFor(base, time, falls);
  const finished = useRef(false);
  useEffect(() => {
    if (!won || finished.current) return;
    finished.current = true;
    play('win');
    vibrate.win();
    const t = playRef.current.time;
    const s = starsFor(base, t, playRef.current.falls);
    if (mode.kind === 'level') finishLevel(mode.num, s, Math.round(t * 10) / 10);
    else finishDaily(Math.round(t * 10) / 10, s);
    if (coachOn) markIntroSeen();
    // build the next maze while the player reads the card, so it opens instantly
    const next = mode.kind === 'level' && mode.num < LEVELS ? mode.num + 1 : 0;
    const id = next ? setTimeout(() => levelFor(next), 400) : undefined;
    return () => clearTimeout(id);
  }, [won, base, mode, coachOn]);

  const restart = () => {
    playRef.current = newPlay(base);
    started.current = false;
    finished.current = false;
    setTime(0);
    setFalls(0);
    setKeys(base.keys.map(() => false));
    setWon(false);
  };

  const share = () => {
    Share.share({ message: `🟢 Marblewood daily maze ${todayKey()}: ${fmt(time)} with ${falls} fall${falls === 1 ? '' : 's'}. Can you roll it faster?` }).catch(() => {});
  };

  // ---------- sizes ----------
  const zone = controls === 'buttons' ? 206 : controls === 'tilt' ? 128 : 36; // room for the controls
  const coachH = coachOn && tip < TIPS.length ? 76 : 0;
  const ground = groundHeight(width, height, false); // the forest strip along the bottom stays clear
  let cell: number;
  if (!wide) {
    const availW = width - insets.left - insets.right - 32;
    const availH = height - insets.top - insets.bottom - 20 - 56 - 44 - zone - coachH - 24 - ground;
    cell = Math.min(availW / (shown.w + 0.64), availH / (shown.h + 0.64));
  } else {
    const availH = height - insets.top - insets.bottom - 24;
    const availW = (width - insets.left - insets.right - 32) * 0.6;
    cell = Math.min(availW / (shown.w + 0.64), availH / (shown.h + 0.64));
  }
  cell = Math.max(14, Math.floor(cell));

  // ---------- pieces of the screen ----------
  const title = mode.kind === 'level' ? `Level ${num}` : 'Daily maze';
  const header = (
    <View style={styles.top}>
      <IconBtn icon="‹" label="Back" onPress={onBack} />
      <View style={{ flex: 1, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        <Text style={T.h2}>{title}</Text>
        {base.hard ? <Text style={styles.hard}>HARD</Text> : null}
      </View>
      <TurnBtn />
    </View>
  );
  const info = (
    <View style={styles.info}>
      <Text style={styles.infoText} accessibilityLabel={`Time ${Math.floor(time)} seconds, three stars within ${base.par}`}>
        ⏱ {fmt(time)} <Text style={styles.par}>/ ★★★ {fmt(base.par)}</Text>
      </Text>
      <Text style={styles.infoText}>🕳️ {falls}</Text>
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
  const pad = controls === 'joystick' ? null : <Controls mode={controls} setMove={setMove} active={running} />;
  const board = (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <MazeBoard level={shown} cell={cell} bx={bx} by={by} scale={scale} keysTaken={keys} trail={coachOn && tip < TIPS.length ? shown.route : null} />
      {controls === 'joystick' ? <Controls mode="joystick" setMove={setMove} active={running} /> : null}
    </View>
  );

  // ---------- cards ----------
  let card: ReactNode = null;
  if (notice) {
    card = (
      <Card title={NEWS[notice].title} text={NEWS[notice].text}>
        <Btn title="Got it" onPress={() => setNotice(null)} />
      </Card>
    );
  } else if (won && mode.kind === 'daily') {
    card = (
      <Card title="Daily maze done!" text={`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}\n${fmt(time)} · ${falls} fall${falls === 1 ? '' : 's'}\nStreak: ${save.daily.streak} day${save.daily.streak === 1 ? '' : 's'}`}>
        <Btn title="Share my time" onPress={share} />
        <Btn title="Menu" kind="light" onPress={onBack} />
      </Card>
    );
  } else if (won) {
    const row = wide || height < 520; // sideways: buttons side by side so the card fits
    const gifts = UNLOCKS.filter((u) => u.stars > starsBefore && u.stars <= totalStars(save));
    card = (
      <Animated.View entering={ZoomIn.duration(260)} style={[styles.card, styles.winCard, wide && { maxWidth: 560, padding: 16 }]}>
        <View style={styles.ribbon}>
          <LinearGradient colors={['#4FA37D', C.accent, C.accentDark]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <Text style={styles.ribbonText}>{coachOn ? 'YOU DID IT!' : num >= LEVELS ? 'ALL 600 ROLLED!' : 'MAZE DONE!'}</Text>
        </View>
        <View style={styles.starRow} accessible accessibilityLabel={`${stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <Animated.Text key={i} entering={ZoomIn.delay(250 + i * 180).springify()} style={[styles.bigStar, i >= stars && styles.starOff, i === 1 && { marginTop: -8 }]}>
              ★
            </Animated.Text>
          ))}
        </View>
        <View style={styles.statRow}>
          <Stat label="Time" value={fmt(time)} good={time <= base.par} />
          <Stat label="Par" value={fmt(base.par)} />
          <Stat label="Falls" value={String(falls)} good={falls === 0} />
        </View>
        {stars < 3 ? <Text style={[T.body, { textAlign: 'center', fontSize: 13 }]}>For three stars: no falls, within {fmt(base.par)}.</Text> : null}
        {gifts.map((u) => (
          <Animated.View key={u.name} entering={ZoomIn.delay(700)} style={styles.gift}>
            <Text style={styles.giftText}>🎁 New {u.kind.toLowerCase()} unlocked: {u.name}</Text>
            <Text style={styles.giftSub}>Pick it in the Marble bag from the menu</Text>
          </Animated.View>
        ))}
        <View style={{ gap: 10, alignSelf: 'stretch', flexDirection: row ? 'row-reverse' : 'column' }}>
          {num < LEVELS ? <Btn title={`Level ${num + 1}  ▶`} onPress={() => onLevel(num + 1)} style={row ? { flex: 1.4 } : undefined} /> : null}
          <Btn title="Again" kind="light" onPress={restart} style={row ? { flex: 1 } : undefined} />
          <Btn title="Levels" kind="light" onPress={onLevels} style={row ? { flex: 1 } : undefined} />
        </View>
      </Animated.View>
    );
  }

  return (
    <Screen>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1.5 }}>{board}</View>
          <View style={{ flex: 1, gap: 10, justifyContent: 'flex-start' }}>
            {header}
            {info}
            {coachBox}
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{pad}</View>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, gap: 8, paddingBottom: ground }}>
          {header}
          {info}
          {coachBox}
          {board}
          {pad ? <View style={{ height: zone - 8, alignItems: 'center', justifyContent: 'center' }}>{pad}</View> : <Text style={styles.stickHint}>Touch the board and drag to tip it</Text>}
        </View>
      )}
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
  hard: { fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF', backgroundColor: C.bad, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  info: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 18, paddingLeft: 14, paddingRight: 4, paddingVertical: 2 },
  infoText: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  par: { fontFamily: FONT.semi, fontSize: 13, color: C.gold },
  coach: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 2, borderColor: C.glow },
  coachText: { fontFamily: FONT.semi, fontSize: 15, color: C.ink, lineHeight: 20 },
  step: { fontFamily: FONT.body, fontSize: 12, color: C.soft, marginTop: 2, textAlign: 'right' },
  stickHint: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center', height: 28 },
  winCard: { marginTop: 24, paddingTop: 8 },
  ribbon: { alignSelf: 'center', marginTop: -34, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 22, paddingVertical: 8, boxShadow: '0 5px 0 #123A2B', transform: [{ rotate: '-2deg' }] },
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
