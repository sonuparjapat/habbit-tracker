import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Chit } from '../components/Chit';
import { Confetti } from '../components/Confetti';
import { Btn, IconBtn, Overlay, Screen, T, useWide, TurnBtn } from '../components/ui';
import {
  botFace,
  botGuess,
  CHOR,
  dailyInfo,
  extendedLimit,
  FACE_NAMES,
  FACES,
  learn,
  levelInfo,
  MANTRI,
  newMemory,
  RAJA,
  rankOf,
  scoreRound,
  seatOf,
  SIPAHI,
  starsFor,
  suspicion,
  type Memory,
} from '../engine/chor';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, todayKey, useSave } from '../store';
import { C, FONT, ROLE_LOOK } from '../theme';

export type Puzzle = { kind: 'level'; level: number } | { kind: 'daily' };
type Phase = 'deal' | 'raja' | 'mantri' | 'faces' | 'guess' | 'botguess' | 'reveal' | 'end';

const ordinal = (n: number) => ['', '1st', '2nd', '3rd', '4th'][n] ?? `${n}th`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** One match against three computer players: a number of rounds, then your finishing place decides the stars. */
export function TableScreen({ puzzle, onBack, onNext }: { puzzle: Puzzle; onBack: () => void; onNext: (level: number) => void }) {
  const save = useSave();
  const { width } = useWindowDimensions();
  const wide = useWide(); // phone held sideways: seats on the left, actions on the right
  const info = useMemo(() => (puzzle.kind === 'daily' ? dailyInfo(todayKey()) : levelInfo(puzzle.level)), [puzzle]);
  const { table, spec } = info;
  const tutorial = puzzle.kind === 'level' && puzzle.level <= 2;

  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>('deal');
  const [shown, setShown] = useState({ me: false, raja: false, mantri: false, all: false });
  const [faces, setFaces] = useState<(number | null)[]>([null, null, null, null]);
  const [facesOut, setFacesOut] = useState(false);
  const [accused, setAccused] = useState<number | null>(null);
  const [roundPoints, setRoundPoints] = useState<number[] | null>(null);
  const [found, setFound] = useState(false);
  const [totals, setTotals] = useState([0, 0, 0, 0]);
  const [usedHint, setUsedHint] = useState(false);
  const [hintSeat, setHintSeat] = useState<number | null>(null);
  const [notebook, setNotebook] = useState(false);
  const [memory, setMemory] = useState<Memory>(newMemory);
  const [timesUp, setTimesUp] = useState(0);
  const [left, setLeft] = useState(-1); // seconds left while you accuse on a timed table
  const [slow, setSlow] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clockId = useRef<ReturnType<typeof setInterval> | null>(null);
  const leftRef = useRef(0);
  const savedResult = useRef(false);

  const roles = table.roles[Math.min(round, spec.rounds - 1)];
  const rajaSeat = seatOf(roles, RAJA);
  const mantriSeat = seatOf(roles, MANTRI);
  const suspects = ([seatOf(roles, SIPAHI), seatOf(roles, CHOR)] as number[]).sort((x, y) => x - y);
  const iAmSuspect = suspects.includes(0);
  const myRole = roles[0];
  const limit = info.limit === null ? null : extendedLimit(info.limit, timesUp);

  // The steps below run from timeouts, so they read the newest values through this box (updated after every render)
  const live = useRef({ roles, faces, memory, round, suspects, limit, mantriSeat, iAmSuspect, totals, usedHint });
  useEffect(() => {
    live.current = { roles, faces, memory, round, suspects, limit, mantriSeat, iAmSuspect, totals, usedHint };
  });

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  const stopClock = useCallback(() => {
    if (clockId.current) clearInterval(clockId.current);
    clockId.current = null;
  }, []);
  const clearAll = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.length = 0;
    stopClock();
  }, [stopClock]);
  useEffect(() => clearAll, [clearAll]);

  /* ---------------------------------------------------------------- the round, step by step */

  const resolve = (guess: number, tooSlow = false) => {
    stopClock();
    const L = live.current;
    const { points, correct } = scoreRound(L.roles, guess);
    const nextMemory = L.memory.map((seat) => seat.map((row) => [...row]));
    learn(nextMemory, L.roles, L.faces);
    setMemory(nextMemory);
    setAccused(guess);
    setSlow(tooSlow);
    setFound(correct);
    setRoundPoints(points);
    setTotals(L.totals.map((v, i) => v + points[i]));
    setShown((x) => ({ ...x, all: true }));
    setPhase('reveal');
    play('drum');
    vibrate.tap();
    const good = points[0] >= 800;
    later(450, () => {
      play(good ? 'win' : 'wrong');
      if (good) vibrate.win();
    });
  };

  const startBotGuess = () => {
    setPhase('botguess');
    later(1700, () => {
      const L = live.current;
      const [x, y] = L.suspects;
      resolve(botGuess(table, L.round, L.memory, x, L.faces[x] ?? 0, y, L.faces[y] ?? 0));
    });
  };

  const startGuess = () => {
    setPhase('guess');
    const lim = live.current.limit;
    if (lim === null) return;
    leftRef.current = lim;
    setLeft(lim);
    clockId.current = setInterval(() => {
      leftRef.current -= 1;
      setLeft(leftRef.current);
      if (leftRef.current <= 0) {
        stopClock();
        setTimesUp((n) => n + 1);
        resolve(live.current.suspects[Math.floor(Math.random() * 2)], true);
      }
    }, 1000);
  };

  const showFaces = (mine: number | null) => {
    const L = live.current;
    const next: (number | null)[] = [null, null, null, null];
    for (const s of L.suspects) next[s] = s === 0 ? mine : botFace(table, L.round, s, L.roles[s]);
    live.current.faces = next; // the steps after this read it straight away
    setFaces(next);
    setFacesOut(true);
    play('flip');
    later(1100, () => (live.current.mantriSeat === 0 ? startGuess() : startBotGuess()));
  };

  const startFaces = () => {
    setPhase('faces');
    if (!live.current.iAmSuspect) later(900, () => showFaces(null));
  };
  const startMantri = () => {
    setPhase('mantri');
    setShown((x) => ({ ...x, mantri: true }));
    play('flip');
    later(1500, startFaces);
  };
  const startRaja = () => {
    setPhase('raja');
    setShown((x) => ({ ...x, raja: true }));
    play('drum');
    later(1500, startMantri);
  };

  const flipMine = () => {
    if (phase !== 'deal' || shown.me) return;
    setShown((x) => ({ ...x, me: true }));
    play('flip');
    vibrate.tap();
    later(1300, startRaja);
  };

  const accuse = (seat: number) => {
    if (phase === 'guess') resolve(seat);
  };

  const giveHint = () => {
    if (phase !== 'guess') return;
    const [x, y] = suspects;
    setUsedHint(true);
    setHintSeat(suspicion(memory, x, faces[x] ?? 0) >= suspicion(memory, y, faces[y] ?? 0) ? x : y);
  };

  const rank = rankOf(totals, 0);
  const stars = Math.min(starsFor(rank, totals[0], spec.target), usedHint ? 2 : 3);

  const nextRound = () => {
    if (round + 1 >= spec.rounds) {
      // The match is over: remember the result once
      if (!savedResult.current) {
        savedResult.current = true;
        if (stars >= 1) {
          if (puzzle.kind === 'daily') finishDaily();
          else finishLevel(puzzle.level, stars);
          play('win');
          vibrate.win();
        } else play('wrong');
      }
      setPhase('end');
      return;
    }
    setRound(round + 1);
    setPhase('deal');
    setShown({ me: false, raja: false, mantri: false, all: false });
    setFaces([null, null, null, null]);
    setFacesOut(false);
    setAccused(null);
    setRoundPoints(null);
    setHintSeat(null);
    setSlow(false);
    setLeft(-1);
  };

  const restart = () => {
    clearAll();
    savedResult.current = false;
    setMemory(newMemory());
    setRound(0);
    setPhase('deal');
    setShown({ me: false, raja: false, mantri: false, all: false });
    setFaces([null, null, null, null]);
    setFacesOut(false);
    setAccused(null);
    setRoundPoints(null);
    setTotals([0, 0, 0, 0]);
    setUsedHint(false);
    setHintSeat(null);
    setSlow(false);
    setNotebook(false);
    setLeft(-1);
  };

  /* ---------------------------------------------------------------- what to say */

  const name = (s: number) => (s === 0 ? 'You' : table.names[s]);
  const lines: Record<Phase, string> = {
    deal: tutorial && round === 0 ? 'Four chits were dealt. Tap YOUR chit to peek at your role.' : 'Tap your chit to see who you are this round.',
    raja: `${ROLE_LOOK[RAJA].icon} ${name(rajaSeat)}${rajaSeat === 0 ? ' are' : ' is'} the Raja!  "Mantri, find the Chor!"`,
    mantri:
      mantriSeat === 0
        ? `${ROLE_LOOK[MANTRI].icon} You are the Mantri. One of the other two is the Chor!`
        : `${ROLE_LOOK[MANTRI].icon} ${name(mantriSeat)} is the Mantri and must find the Chor.`,
    faces: iAmSuspect
      ? myRole === CHOR
        ? 'You are the Chor! Pick a face to look innocent. The Mantri is watching.'
        : 'You are the Sipahi. Pick a face. The bots learn from every face you show!'
      : 'The two suspects make a face…',
    guess: tutorial
      ? 'Who is the Chor? Nervous 😅 or smug 😏 faces often give a bluffer away.'
      : 'Who is the Chor? Read the faces, and check your notebook 📓',
    botguess: `${name(mantriSeat)} is thinking…`,
    reveal: '',
    end: '',
  };
  const revealLine = () => {
    const m = name(mantriSeat);
    const chorName = name(seatOf(roles, CHOR));
    if (slow) return `⏱ Too slow! A random guess was made. ${found ? 'Lucky: ' : ''}${chorName} was the Chor.`;
    if (found) return `✅ ${m} found the Chor: ${chorName}! ${m === 'You' ? 'You keep' : `${m} keeps`} 800.`;
    return `❌ Wrong! ${chorName} was the Chor and steals the 800. ${m === 'You' ? 'You get' : `${m} gets`} 0.`;
  };

  /* ---------------------------------------------------------------- drawing */

  const seatW = wide ? Math.min(110, (width * 0.52 - 40) / 4) : Math.min(120, (width - 32 - 20) / 3);
  const seatView = (s: number) => {
    const r = roles[s];
    const up = shown.all || (s === 0 && shown.me) || (s === rajaSeat && shown.raja) || (s === mantriSeat && shown.mantri);
    const face = facesOut ? faces[s] : null;
    const isAccused = accused === s && phase === 'reveal';
    return (
      <View key={s} style={[styles.seat, { width: s === 0 && !wide ? 150 : seatW }, isAccused ? styles.accused : null, hintSeat === s ? styles.hinted : null]}>
        <View style={styles.faceSlot}>
          {face !== null && face !== undefined ? (
            <Animated.Text entering={ZoomIn.springify()} style={styles.face} accessibilityLabel={`${name(s)} shows a ${FACE_NAMES[face]} face`}>
              {FACES[face]}
            </Animated.Text>
          ) : null}
        </View>
        <Text style={styles.avatar}>{table.avatars[s]}</Text>
        <Text style={styles.seatName} numberOfLines={1}>
          {name(s)}
        </Text>
        {s === 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Look at your chit" disabled={phase !== 'deal' || shown.me} onPress={flipMine}>
            <Chit role={r} faceUp={up} width={72} glow={phase === 'deal' && !shown.me} />
          </Pressable>
        ) : (
          <Chit role={r} faceUp={up} width={Math.min(58, seatW * 0.5)} />
        )}
        <Text style={styles.total}>{totals[s]}</Text>
        {roundPoints ? (
          <Animated.Text entering={FadeIn.delay(300)} style={[styles.delta, { color: roundPoints[s] >= 800 ? C.good : roundPoints[s] === 0 ? C.bad : C.soft }]}>
            +{roundPoints[s]}
          </Animated.Text>
        ) : (
          <Text style={styles.delta}> </Text>
        )}
      </View>
    );
  };

  const book = (s: number) => {
    const m = memory[s];
    const fmt = (arr: number[]) => (arr.some((n) => n > 0) ? arr.map((n, f) => (n > 0 ? `${FACES[f]}×${n}` : '')).filter(Boolean).join(' ') : '–');
    return (
      <View key={s} style={styles.bookRow}>
        <Text style={styles.bookName}>
          {table.avatars[s]} {table.names[s]}
        </Text>
        <Text style={T.body}>As Chor: {fmt(m[1])}</Text>
        <Text style={T.body}>As Sipahi: {fmt(m[0])}</Text>
      </View>
    );
  };

  const middle = (
    <>

        <View style={styles.stage}>
          {phase === 'reveal' ? (
            <Animated.Text entering={FadeIn} style={styles.stageText}>
              {revealLine()}
            </Animated.Text>
          ) : (
            <Text style={styles.stageText}>{lines[phase]}</Text>
          )}
        </View>

        {phase === 'faces' && iAmSuspect && !facesOut ? (
          <View style={styles.faceRow}>
            {FACES.map((f, i) => (
              <Pressable
                key={f}
                accessibilityRole="button"
                accessibilityLabel={`Show a ${FACE_NAMES[i]} face`}
                onPress={() => {
                  play('tap');
                  vibrate.tap();
                  showFaces(i);
                }}
                style={({ pressed }) => [styles.faceBtn, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                <Text style={{ fontSize: 34 }}>{f}</Text>
                <Text style={styles.faceLabel}>{FACE_NAMES[i]}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {phase === 'guess' ? (
          <View style={styles.faceRow}>
            {suspects.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={`Accuse ${name(s)}, who shows a ${FACE_NAMES[faces[s] ?? 0]} face`}
                onPress={() => accuse(s)}
                style={({ pressed }) => [styles.accuse, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                <Text style={{ fontSize: 40 }}>{FACES[faces[s] ?? 0]}</Text>
                <Text style={styles.accuseName}>
                  {table.avatars[s]} {name(s)}
                </Text>
                <Text style={styles.accuseCta}>Is the Chor</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {phase === 'reveal' ? (
          <Btn title={round + 1 >= spec.rounds ? 'See result' : 'Next round'} onPress={nextRound} style={{ marginTop: 8 }} />
        ) : null}

    </>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>{puzzle.kind === 'daily' ? 'Daily table' : `Table ${puzzle.level}`}</Text>
          <Text style={T.body} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            Round {Math.min(round + 1, spec.rounds)} of {spec.rounds} · 3★ at {spec.target}+
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TurnBtn />
          <IconBtn icon="⟳" label="Restart table" onPress={restart} />
        </View>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.toolSide}>{save.settings.notebook ? <IconBtn icon="📓" label="Detective notebook" onPress={() => setNotebook(true)} /> : null}</View>
      <View style={styles.badges}>
        {spec.hard ? <Text style={[styles.badge, styles.hard]}>Hard table</Text> : null}
        {phase === 'guess' && limit !== null ? <Text style={[styles.badge, left <= 5 ? styles.low : styles.timer]} accessibilityLabel={`Time left ${left} seconds`}>⏱ {clock(left)}</Text> : null}
        {limit !== null && phase !== 'guess' && phase !== 'end' ? <Text style={[styles.badge, styles.timer]}>⏱ {limit}s to accuse</Text> : null}
      </View>
        <View style={styles.toolSide}>
          <IconBtn icon="✦" label="Hint: who looks like the Chor" onPress={giveHint} disabled={phase !== 'guess' || usedHint} />
        </View>
      </View>

      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16 }}>
          <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
            <View style={styles.row}>{[1, 2, 3, 0].map(seatView)}</View>
          </ScrollView>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
            {middle}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <View style={styles.row}>{[1, 2, 3].map(seatView)}</View>
          {middle}
          <View style={[styles.row, { justifyContent: 'center', marginTop: 'auto', paddingTop: 12 }]}>{seatView(0)}</View>
        </ScrollView>
      )}

      {notebook ? (
        <Overlay back="rgba(58,24,16,0.5)">
          <Animated.View entering={ZoomIn.duration(250)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>📓 Detective notebook</Text>
            <Text style={[T.body, { textAlign: 'center', marginVertical: 8 }]}>Faces each player showed after their chit was revealed. Every bot has a tell it shows more when bluffing.</Text>
            {[1, 2, 3].map(book)}
            <Btn title="Close" onPress={() => setNotebook(false)} style={{ marginTop: 12 }} />
          </Animated.View>
        </Overlay>
      ) : null}

      {phase === 'end' ? (
        <Overlay back="rgba(58,24,16,0.5)">
          {stars >= 1 ? <Confetti /> : null}
          <Animated.View entering={ZoomIn.duration(320)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>
              {stars >= 1 ? (rank === 1 ? 'You win the table! 👑' : 'Table cleared!') : 'Not this time'}
            </Text>
            <Text style={[T.body, { textAlign: 'center', marginBottom: 6 }]}>You finished {ordinal(rank)}</Text>
            <View style={styles.stars}>
              {[1, 2, 3].map((s) => (
                <Animated.Text key={s} entering={ZoomIn.delay(150 * s).springify()} style={[styles.star, { color: s <= stars ? C.gold : '#E7D5C4' }]}>
                  ★
                </Animated.Text>
              ))}
            </View>
            {[0, 1, 2, 3]
              .sort((a, b) => totals[b] - totals[a])
              .map((s) => (
                <View key={s} style={styles.rankRow}>
                  <Text style={styles.rankName}>
                    {table.avatars[s]} {name(s)}
                  </Text>
                  <Text style={styles.rankScore}>{totals[s]}</Text>
                </View>
              ))}
            <Text style={[T.body, { textAlign: 'center', marginVertical: 12 }]}>
              {stars === 3
                ? 'Perfect!'
                : stars >= 1
                  ? `Finish 1st with ${spec.target}+ for three stars${usedHint ? ' (no hints)' : ''}.`
                  : 'Finish in the top two to clear it. Tip: show the SAME kind of faces as Chor and as Sipahi, so the bots cannot learn you.'}
            </Text>
            {puzzle.kind === 'level' && stars >= 1 ? <Btn title={`Next: table ${puzzle.level + 1}`} onPress={() => onNext(puzzle.level + 1)} /> : null}
            <Btn title="Play again" kind={stars >= 1 ? 'light' : 'primary'} onPress={restart} style={{ marginTop: 10 }} />
            <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toolbar: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  toolSide: { width: 52, height: 52 },
  badges: { flex: 1, minHeight: 34, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  badge: { fontFamily: FONT.bold, fontSize: 14, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, overflow: 'hidden', color: '#FFFFFF' },
  hard: { backgroundColor: '#C2262E' },
  timer: { backgroundColor: '#FFFFFF', color: C.ink },
  low: { backgroundColor: '#C2262E' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  seat: { alignItems: 'center', paddingVertical: 6, borderRadius: 20, borderWidth: 3, borderColor: 'transparent' },
  accused: { borderColor: '#C2262E', backgroundColor: 'rgba(194,38,46,0.1)' },
  hinted: { borderColor: C.gold, backgroundColor: 'rgba(242,169,0,0.18)' },
  faceSlot: { height: 44, justifyContent: 'center' },
  face: { fontSize: 34 },
  avatar: { fontSize: 28 },
  seatName: { fontFamily: FONT.semi, fontSize: 14, color: C.ink, marginBottom: 4 },
  total: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 4 },
  delta: { fontFamily: FONT.bold, fontSize: 13, height: 18 },
  stage: { backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 20, padding: 14, marginTop: 10, minHeight: 74, justifyContent: 'center' },
  stageText: { fontFamily: FONT.semi, fontSize: 17, color: C.ink, textAlign: 'center', lineHeight: 24 },
  faceRow: { flexDirection: 'row', gap: 10, marginTop: 10, justifyContent: 'center' },
  faceBtn: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, alignItems: 'center', paddingVertical: 10, boxShadow: '0 3px 0 rgba(90,40,20,0.18)', minHeight: 70 },
  faceLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  accuse: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 22, alignItems: 'center', paddingVertical: 14, boxShadow: '0 5px 0 rgba(127,31,16,0.35)', borderWidth: 2, borderColor: C.accent },
  accuseName: { fontFamily: FONT.bold, fontSize: 17, color: C.ink, marginTop: 4 },
  accuseCta: { fontFamily: FONT.semi, fontSize: 14, color: C.accent },
  card: { backgroundColor: '#FFFFFF', borderRadius: 28, padding: 22, width: '100%', maxWidth: 420 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 8 },
  star: { fontSize: 46 },
  rankRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#F1DFCB' },
  rankName: { fontFamily: FONT.semi, fontSize: 17, color: C.ink },
  rankScore: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  bookRow: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F1DFCB' },
  bookName: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
});
