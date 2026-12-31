import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Chit } from '../components/Chit';
import { Confetti } from '../components/Confetti';
import { Player } from '../components/Player';
import { Btn, IconBtn, Overlay, Screen, T, useWide, TurnBtn } from '../components/ui';
import {
  beatBoss,
  BOSS_SEAT,
  botFace,
  botFace2,
  botGuess,
  CHOR,
  dailyInfo,
  extendedLimit,
  FACE_NAMES,
  FACES,
  lean,
  learn,
  levelInfo,
  MANTRI,
  maskedSeat,
  newMemory,
  parrotSays,
  RAJA,
  rankOf,
  roleBeforeWind,
  scoreRound,
  seatOf,
  SIPAHI,
  starsFor,
  startTotals,
  type Memory,
} from '../engine/chor';
import { HEAD_START, TWISTS } from '../engine/twists';
import { CARPET_ART, CROWN_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { finishDaily, finishLevel, getSave, markTwistSeen, todayKey, totalStars, useSave } from '../store';
import { C, CLOTHS, FONT, ROLE_LOOK, UNLOCKS, type TableCloth } from '../theme';

export type Puzzle = { kind: 'level'; level: number } | { kind: 'daily' };
type Phase = 'deal' | 'raja' | 'mantri' | 'faces' | 'guess' | 'botguess' | 'reveal' | 'end';

/** The colour of the little word under each face: calm, nervous, smug, innocent. */
const FACE_COLOR = ['#5E6E86', '#1F6FD1', '#B8541E', '#B83A78'];
const ordinal = (n: number) => ['', '1st', '2nd', '3rd', '4th'][n] ?? `${n}th`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** One match against three computer players: a number of rounds, then your finishing place decides the stars. */
export function TableScreen({ puzzle, onBack, onNext }: { puzzle: Puzzle; onBack: () => void; onNext: (level: number) => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = useWide();
  const short = height < 520; // phone held sideways: a more compact result card // phone held sideways: seats on the left, actions on the right
  const info = useMemo(() => (puzzle.kind === 'daily' ? dailyInfo(todayKey()) : levelInfo(puzzle.level)), [puzzle]);
  const { table, spec } = info;
  const tutorial = puzzle.kind === 'level' && puzzle.level <= 2;

  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>('deal');
  const [shown, setShown] = useState({ me: false, raja: false, mantri: false, all: false });
  const [faces, setFaces] = useState<(number | null)[]>([null, null, null, null]);
  const [faces2, setFaces2] = useState<(number | null)[]>([null, null, null, null]);
  const [firstFace, setFirstFace] = useState<number | null>(null); // "two faces": the first one you picked
  const [blown, setBlown] = useState(false); // "naughty wind": the chits have been mixed
  const [candleOut, setCandleOut] = useState(false); // "lights out": the faces can't be seen any more
  const [facesOut, setFacesOut] = useState(false);
  const [accused, setAccused] = useState<number | null>(null);
  const [roundPoints, setRoundPoints] = useState<number[] | null>(null);
  const [found, setFound] = useState(false);
  const [totals, setTotals] = useState(() => startTotals(spec));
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
  const [starsBefore] = useState(() => totalStars(getSave())); // for the "new in your court" line at the end

  const roles = table.roles[Math.min(round, spec.rounds - 1)];
  const rajaSeat = seatOf(roles, RAJA);
  const mantriSeat = seatOf(roles, MANTRI);
  const suspects = ([seatOf(roles, SIPAHI), seatOf(roles, CHOR)] as number[]).sort((x, y) => x - y);
  const iAmSuspect = suspects.includes(0);
  const twist = table.rounds[Math.min(round, spec.rounds - 1)];
  const masked = twist === 'mask' ? maskedSeat(table, round, suspects) : -1;
  const parrot = twist === 'parrot' ? parrotSays(table, round, roles) : -1;
  const myRole = twist === 'swap' && !blown ? roleBeforeWind(table, round) : roles[0]; // what YOUR chit shows right now
  const limit = info.limit === null ? null : extendedLimit(info.limit, timesUp);
  const cloth = CLOTHS[save.cloth] ?? CLOTHS[0];

  // The steps below run from timeouts, so they read the newest values through this box (updated after every render)
  const live = useRef({ twist, faces2, roles, faces, memory, round, suspects, limit, mantriSeat, iAmSuspect, totals, usedHint });
  useEffect(() => {
    live.current = { twist, faces2, roles, faces, memory, round, suspects, limit, mantriSeat, iAmSuspect, totals, usedHint };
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
    const { points, correct } = scoreRound(L.roles, guess, L.twist);
    const nextMemory = L.memory.map((seat) => seat.map((row) => [...row]));
    learn(nextMemory, L.roles, L.faces);
    if (L.twist === 'twoface') learn(nextMemory, L.roles, L.faces2);
    setCandleOut(false);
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
      resolve(botGuess(table, L.round, x, y, lean(table, L.round, L.memory, L.roles, x, y, L.faces, L.faces2)));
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

  const showFaces = (mine: number | null, second: number | null = null) => {
    const L = live.current;
    const next: (number | null)[] = [null, null, null, null];
    for (const s of L.suspects) next[s] = s === 0 ? mine : botFace(table, L.round, s, L.roles[s]);
    const next2: (number | null)[] = [null, null, null, null];
    if (L.twist === 'twoface') for (const s of L.suspects) next2[s] = s === 0 ? second : botFace2(table, L.round, s, L.roles[s]);
    live.current.faces2 = next2;
    setFaces2(next2);
    live.current.faces = next; // the steps after this read it straight away
    setFaces(next);
    setFacesOut(true);
    play('flip');
    // lights out: a short look, then the candle goes out
    const dark = L.twist === 'dark';
    if (dark)
      later(1500, () => {
        setCandleOut(true);
        play('drum');
      });
    later(dark ? 1900 : 1100, () => (live.current.mantriSeat === 0 ? startGuess() : startBotGuess()));
  };
  const pickFace = (i: number) => {
    if (twist !== 'twoface') showFaces(i);
    else if (firstFace === null) setFirstFace(i);
    else showFaces(firstFace, i);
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
    if (twist !== 'swap') later(1300, startRaja);
    else {
      // the wind: you see one role, then the chits are mixed and it becomes another
      later(1500, () => {
        setBlown(true);
        play('drum');
        vibrate.win();
      });
      later(3300, startRaja);
    }
  };

  const accuse = (seat: number) => {
    if (phase === 'guess') resolve(seat);
  };

  const giveHint = () => {
    if (phase !== 'guess') return;
    const [x, y] = suspects;
    setUsedHint(true);
    setHintSeat(lean(table, round, memory, roles, x, y, faces, faces2) >= 0 ? x : y);
  };

  const rank = rankOf(totals, 0);
  const stars = Math.min(starsFor(rank, totals[0], spec.target, beatBoss(spec, totals)), usedHint ? 2 : 3);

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
    setFaces2([null, null, null, null]);
    setFirstFace(null);
    setBlown(false);
    setCandleOut(false);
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
    setFaces2([null, null, null, null]);
    setFirstFace(null);
    setBlown(false);
    setCandleOut(false);
    setFacesOut(false);
    setAccused(null);
    setRoundPoints(null);
    setTotals(startTotals(spec));
    setUsedHint(false);
    setHintSeat(null);
    setSlow(false);
    setNotebook(false);
    setLeft(-1);
  };

  // a new special round (or a boss) is explained once, just before it is played; the round waits for your tap
  const fresh = twist && phase === 'deal' && !shown.me && !save.seenTw.includes(twist) ? twist : null;
  const bossKey = spec.boss ? `boss:${spec.boss.name}` : '';
  const card =
    spec.boss && !save.seenTw.includes(bossKey)
      ? { key: bossKey, boss: true, icon: spec.boss.avatar, title: spec.boss.name, text: `${spec.boss.line} Starts ${HEAD_START} points ahead. Finish above the boss to clear the table!` }
      : fresh
        ? { key: fresh as string, boss: false, icon: TWISTS[fresh].icon, title: TWISTS[fresh].name, text: TWISTS[fresh].text }
        : null;

  // browser play-tests only
  useEffect(() => {
    if (__DEV__ && Platform.OS === 'web') (globalThis as { __chor?: unknown }).__chor = { table, round, phase, suspects, roles };
  });

  /* ---------------------------------------------------------------- what to say */

  const name = (s: number) => (s === 0 ? 'You' : table.names[s]);
  const lines: Record<Phase, string> = {
    deal: phase === 'deal' && shown.me && twist === 'swap' ? (blown ? `🌪️ Whoosh! Now you are the ${ROLE_LOOK[roles[0]].name}!` : `You are the ${ROLE_LOOK[myRole].name}... but here comes the wind!`) : tutorial && round === 0 ? 'Four chits were dealt. Tap YOUR chit to peek at your role.' : 'Tap your chit to see who you are this round.',
    raja: `${ROLE_LOOK[RAJA].icon} ${name(rajaSeat)}${rajaSeat === 0 ? ' are' : ' is'} the Raja!  "Mantri, find the Chor!"`,
    mantri:
      mantriSeat === 0
        ? `${ROLE_LOOK[MANTRI].icon} You are the Mantri. One of the other two is the Chor!`
        : `${ROLE_LOOK[MANTRI].icon} ${name(mantriSeat)} is the Mantri and must find the Chor.`,
    faces: twist === 'twoface' && iAmSuspect && !facesOut
      ? firstFace === null
        ? `You are the ${ROLE_LOOK[myRole].name}. Pick your FIRST face…`
        : `${FACES[firstFace]} Now pick your SECOND face!`
      : iAmSuspect
      ? myRole === CHOR
        ? 'You are the Chor! Pick a face to look innocent. The Mantri is watching.'
        : 'You are the Sipahi. Pick a face. The bots learn from every face you show!'
      : 'The two suspects make a face…',
    guess: twist === 'parrot'
      ? `🦜 "${name(parrot)} is the Chor!" squawks the parrot. It is right 3 times out of 4. Who do you accuse?`
      : twist === 'mask'
      ? `🎭 ${name(masked)} hides behind a mask. Who is the Chor?`
      : twist === 'dark'
      ? '🕯️ The candle is out! Do you remember their faces? Who is the Chor?'
      : tutorial
      ? 'Who is the Chor? Nervous 😅 or smug 😏 faces often give a bluffer away.'
      : 'Who is the Chor? Read the faces, and check your notebook 📓',
    botguess: twist === 'parrot' ? `🦜 "It is ${parrot === 0 ? 'YOU' : name(parrot)}!" squawks the parrot. ${name(mantriSeat)} is thinking…` : `${name(mantriSeat)} is thinking…`,
    reveal: '',
    end: '',
  };
  const revealLine = () => {
    const m = name(mantriSeat);
    const chorName = name(seatOf(roles, CHOR));
    if (slow) return `⏱ Too slow! A random guess was made. ${found ? 'Lucky: ' : ''}${chorName} was the Chor.`;
    const prize = twist === 'double' ? 1600 : 800;
    if (found) return `✅ ${m} found the Chor: ${chorName}! ${m === 'You' ? 'You keep' : `${m} keeps`} ${prize}.`;
    const chorIsYou = chorName === 'You';
    const loot = twist === 'heist' ? `${chorIsYou ? 'steal' : 'steals'} 800 AND 300 from the Raja! 💰` : `${chorIsYou ? 'steal' : 'steals'} the ${prize}.`;
    return `${chorIsYou ? '😎 Fooled them! You were the Chor and' : `❌ Wrong! ${chorName} was the Chor and`} ${loot} ${m === 'You' ? 'You get' : `${m} gets`} 0.`;
  };

  /* ---------------------------------------------------------------- drawing */

  const seatW = wide ? Math.min(110, (width * 0.52 - 40) / 4) : Math.min(120, (width - 32 - 20) / 3);
  const seatView = (s: number) => {
    const r = s === 0 ? myRole : roles[s];
    const up = shown.all || (s === 0 && shown.me) || (s === rajaSeat && shown.raja) || (s === mantriSeat && shown.mantri);
    const face = facesOut ? faces[s] : null;
    const face2 = facesOut ? faces2[s] : null;
    const hide = phase === 'reveal' || phase === 'end' ? undefined : s === masked ? ('mask' as const) : candleOut ? ('dark' as const) : undefined; // the mask comes off (and the candle is lit) at the reveal
    const boss = spec.boss && s === BOSS_SEAT;
    const isAccused = accused === s && phase === 'reveal';
    const best = Math.max(...totals);
    const leader = best > 0 && totals[s] === best; // a little crown over whoever leads
    const portrait = (
      <>
        <View style={styles.portrait}>
          {/* the face appears on the player; in a "two faces" round both stand side by side */}
          <Animated.View key={`${face}`} entering={ZoomIn.springify()} style={{ flexDirection: 'row' }}>
            <Player who={table.avatars[s]} face={face ?? 0} size={face2 !== null && !hide ? seatW * 0.52 : 76} hide={face !== null ? hide : undefined} />
            {face2 !== null && !hide ? <Player who={table.avatars[s]} face={face2} size={seatW * 0.52} /> : null}
          </Animated.View>
          {face !== null && face !== undefined ? (
            <Text style={[styles.faceTag, { backgroundColor: hide ? C.soft : FACE_COLOR[face] }]} numberOfLines={1} accessibilityLabel={hide ? `${name(s)}'s face is hidden` : `${name(s)} shows a ${FACE_NAMES[face]} face`}>
              {hide ? 'hidden' : FACE_NAMES[face] + (face2 !== null ? ` + ${FACE_NAMES[face2]}` : '')}
            </Text>
          ) : null}
          {leader ? (
            <Animated.View entering={ZoomIn.springify()} style={styles.crown}>
              <Image source={CROWN_ART} style={{ width: 28, height: 28 }} />
            </Animated.View>
          ) : null}
        </View>
        <View style={[styles.namePlate, s === 0 && styles.namePlateMe, boss && styles.namePlateBoss]}>
          <Text style={[styles.seatName, (s === 0 || boss) && { color: '#FFFFFF' }]} numberOfLines={1}>
            {name(s)}
          </Text>
        </View>
      </>
    );
    const chit = s === 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Look at your chit" disabled={phase !== 'deal' || shown.me} onPress={flipMine}>
            <Chit role={r} faceUp={up} width={wide ? 62 : 72} glow={phase === 'deal' && !shown.me} />
          </Pressable>
        ) : (
          <Chit role={r} faceUp={up} width={Math.min(58, seatW * 0.5)} />
        );
    const score = (
      <>
        <View style={styles.scorePill}>
          <Text style={styles.total}>{totals[s]}</Text>
        </View>
        {roundPoints ? (
          <Animated.Text entering={ZoomIn.delay(300).springify()} style={[styles.delta, { color: roundPoints[s] >= 800 ? C.good : roundPoints[s] === 0 ? C.bad : C.soft }]}>
            +{roundPoints[s]}
          </Animated.Text>
        ) : (
          <Text style={styles.delta}> </Text>
        )}
      </>
    );
    // your own seat lies on its side when the phone is upright: face, chit, points. That saves a lot of height.
    if (s === 0 && !wide)
      return (
        <View key={s} style={[styles.seat, styles.mySeat, isAccused ? styles.accused : null, hintSeat === s ? styles.hinted : null]}>
          <View style={styles.mySide}>{portrait}</View>
          {chit}
          <View style={styles.mySide}>{score}</View>
        </View>
      );
    return (
      <View key={s} style={[styles.seat, { width: seatW }, isAccused ? styles.accused : null, hintSeat === s ? styles.hinted : null]}>
        {portrait}
        {chit}
        {score}
      </View>
    );
  };

  const book = (s: number) => {
    const m = memory[s];
    const fmt = (arr: number[]) => (arr.some((n) => n > 0) ? arr.map((n, f) => (n > 0 ? `${FACES[f]}×${n}` : '')).filter(Boolean).join(' ') : '–');
    return (
      <View key={s} style={styles.bookRow}>
        <Player who={table.avatars[s]} size={58} />
        <View style={{ flex: 1 }}>
        <Text style={styles.bookName}>{table.names[s]}</Text>
        <Text style={T.body}>As Chor: {fmt(m[1])}</Text>
        <Text style={T.body}>As Sipahi: {fmt(m[0])}</Text>
        </View>
      </View>
    );
  };

  const middle = (
    <>

        {/* while you accuse, the words and the round dots already say it, and the room is needed for the two suspects */}
        {twist && phase !== 'guess' ? (
          <Animated.View key={`tw${round}`} entering={ZoomIn.duration(260)} style={styles.twistBar} accessible accessibilityLabel={`Special round: ${TWISTS[twist].name}. ${TWISTS[twist].text}`}>
            <Text style={styles.twistIcon}>{TWISTS[twist].icon}</Text>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.twistName}>{TWISTS[twist].name}</Text>
              {phase === 'deal' ? <Text style={styles.twistText}>{TWISTS[twist].text}</Text> : null}
            </View>
          </Animated.View>
        ) : null}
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
                  pickFace(i);
                }}
                style={({ pressed }) => [styles.faceBtn, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                <Player who={table.avatars[0]} face={i} size={62} />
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
                accessibilityLabel={`Accuse ${name(s)}, ${s === masked || candleOut ? 'whose face is hidden' : `who shows a ${FACE_NAMES[faces[s] ?? 0]} face`}`}
                onPress={() => accuse(s)}
                style={({ pressed }) => [styles.accuse, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Player who={table.avatars[s]} face={faces[s] ?? 0} size={faces2[s] !== null ? 62 : 84} hide={s === masked ? 'mask' : candleOut ? 'dark' : undefined} />
                  {faces2[s] !== null && s !== masked && !candleOut ? <Player who={table.avatars[s]} face={faces2[s] ?? 0} size={62} /> : null}
                  {s === parrot ? <Text style={{ fontSize: 28 }}>🦜</Text> : null}
                </View>
                <Text style={styles.accuseName}>{name(s)}</Text>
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
          <View style={styles.dots} accessibilityLabel={`Round ${Math.min(round + 1, spec.rounds)} of ${spec.rounds}, three stars at ${spec.target} points or more`}>
            {/* special rounds show their icon, so you can see what is coming */}
            {table.rounds.map((tw, k) =>
              tw ? (
                <View key={k} style={[styles.dotTw, k < round && styles.dotDone, k === round && phase !== 'end' && styles.dotTwNow]}>
                  <Text style={styles.dotIcon}>{TWISTS[tw].icon}</Text>
                </View>
              ) : (
                <View key={k} style={[styles.dot, k < round && styles.dotDone, k === round && phase !== 'end' && styles.dotNow]} />
              ),
            )}
            <Text style={styles.target}>3★ {spec.target}+</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TurnBtn />
          <IconBtn icon="⟳" label="Restart table" onPress={restart} />
        </View>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.toolSide}>{save.settings.notebook ? <IconBtn icon="📓" label="Detective notebook" onPress={() => setNotebook(true)} /> : null}</View>
      <View style={styles.badges}>
        {spec.boss ? <Text style={[styles.badge, styles.bossBadge]}>BOSS · {spec.boss.name}</Text> : spec.hard ? <Text style={[styles.badge, styles.hard]}>Hard table</Text> : null}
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
            <Carpet cloth={cloth}>
              <View style={styles.row}>{[1, 2, 3, 0].map(seatView)}</View>
            </Carpet>
          </ScrollView>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
            {middle}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <Carpet cloth={cloth} grow>
            <View style={styles.row}>{[1, 2, 3].map(seatView)}</View>
            {middle}
            <View style={[styles.row, { justifyContent: 'center', marginTop: 'auto', paddingTop: 12 }]}>{seatView(0)}</View>
          </Carpet>
        </ScrollView>
      )}

      {card ? (
        <Overlay back="rgba(58,24,16,0.6)">
          <Animated.View key={card.key} entering={ZoomIn.duration(260)} style={[styles.card, { alignItems: 'center', gap: 6 }]}>
            <Text style={styles.newTag}>{card.boss ? 'BOSS TABLE' : 'NEW'}</Text>
            {card.boss ? <Player who={card.icon} face={2} size={150} /> : <Text style={{ fontSize: 58 }}>{card.icon}</Text>}
            <Text style={[T.h2, { textAlign: 'center' }]}>{card.title}</Text>
            <Text style={[T.body, { textAlign: 'center', marginBottom: 8 }]}>{card.text}</Text>
            <Btn title={card.boss ? 'Bring it on!' : 'Got it!'} onPress={() => markTwistSeen(card.key)} style={{ alignSelf: 'stretch' }} />
          </Animated.View>
        </Overlay>
      ) : null}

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
          <Animated.View entering={ZoomIn.duration(320)} style={[styles.card, styles.endCard, short && { maxWidth: 560, padding: 14, paddingTop: 0 }]}>
            <View style={[styles.ribbon, short && { paddingVertical: 8 }]}>
              <LinearGradient colors={stars >= 1 ? ['#E0583A', C.accent, '#8E2412'] : ['#8A7A70', '#6E5E55']} style={StyleSheet.absoluteFill} />
              <Text style={styles.ribbonText}>
                {stars >= 1 ? (rank === 1 ? 'You win the table! 👑' : 'Table cleared!') : 'Not this time'}
                {short ? ` · ${ordinal(rank)}` : ''}
              </Text>
            </View>
            <View style={styles.stars}>
              {[1, 2, 3].map((s) => (
                <Animated.Text key={s} entering={ZoomIn.delay(150 * s).springify()} style={[styles.star, short && { fontSize: 32 }, s <= stars ? { color: C.gold, textShadowColor: 'rgba(242,169,0,0.7)', textShadowRadius: 12 } : { color: '#E7D5C4' }]}>
                  ★
                </Animated.Text>
              ))}
            </View>
            {short ? null : <Text style={[T.body, { textAlign: 'center', marginTop: -4, marginBottom: 4 }]}>You finished {ordinal(rank)}</Text>}
            <Podium order={[0, 1, 2, 3].sort((a, b) => totals[b] - totals[a])} totals={totals} avatars={table.avatars} name={name} compact={short} />
            <Text style={[T.body, { textAlign: 'center', marginVertical: short ? 4 : 8 }]}>
              {stars === 3
                ? 'Perfect! First place with a royal score.'
                : stars >= 1
                  ? `Finish 1st with ${spec.target}+ for three stars${usedHint ? ' (no hints)' : ''}.`
                  : spec.boss && !beatBoss(spec, totals)
                    ? `${spec.boss.name} finished above you. Beat the boss to clear this table!`
                  : 'Finish in the top two to clear it. Tip: show the SAME kind of faces as Chor and as Sipahi, so the bots cannot learn you.'}
            </Text>
            <Unlocks before={starsBefore} after={totalStars(save)} />
            <View style={[{ gap: 10, marginTop: 10 }, short && { flexDirection: 'row-reverse' }]}>
              {puzzle.kind === 'level' && stars >= 1 ? <Btn title={`Next: table ${puzzle.level + 1}`} onPress={() => onNext(puzzle.level + 1)} style={short ? { flex: 1.3, paddingHorizontal: 8 } : undefined} /> : null}
              <View style={{ flexDirection: 'row', gap: 10, flex: short ? 2 : undefined }}>
                <Btn title="Play again" kind={stars >= 1 ? 'light' : 'primary'} onPress={restart} style={{ flex: 1, paddingHorizontal: 8 }} />
                <Btn title={puzzle.kind === 'daily' ? 'Done' : 'Menu'} kind="light" onPress={onBack} style={{ flex: 1, paddingHorizontal: 8 }} />
              </View>
            </View>
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}

/** The carpet the four players sit around: a soft gradient, a border and a row of dots along the edge. */
function Carpet({ cloth, grow, children }: { cloth: TableCloth; grow?: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.carpet, { borderColor: cloth.border }, grow && { flexGrow: 1 }]}>
      <Image source={CARPET_ART[CLOTHS.indexOf(cloth)]} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', borderRadius: 24 }} />
      <View pointerEvents="none" style={[styles.carpetLine, { borderColor: cloth.border }]} />
      <View pointerEvents="none" style={styles.carpetDots}>
        {Array.from({ length: 9 }, (_, k) => (
          <View key={k} style={[styles.carpetDot, { backgroundColor: cloth.dots }]} />
        ))}
      </View>
      {children}
    </View>
  );
}

/** The top three on little steps (1st in the middle and tallest), then 4th place underneath. */
function Podium({ order, totals, avatars, name, compact }: { order: number[]; totals: number[]; avatars: string[]; name: (s: number) => string; compact?: boolean }) {
  const steps = [order[1], order[0], order[2]];
  const heights = compact ? [22, 30, 16] : [44, 62, 32];
  const colours = ['#C9CED6', C.gold, '#D99A5B'];
  const places = ['2', '1', '3'];
  return (
    <View>
      <View style={styles.podium}>
        {steps.map((s, k) => (
          <Animated.View key={s} entering={FadeInDown.delay(250 + k * 120)} style={styles.podiumCol} accessible accessibilityLabel={`Place ${places[k]}: ${name(s)}, ${totals[s]} points`}>
            <Player who={avatars[s]} size={(k === 1 ? 72 : 58) * (compact ? 0.6 : 1)} />
            <Text style={[styles.podiumName, s === 0 && { color: C.accent }]} numberOfLines={1}>
              {name(s)}
            </Text>
            <Text style={styles.podiumScore}>{totals[s]}</Text>
            <View style={[styles.step, { height: heights[k], backgroundColor: colours[k] }]}>
              <Text style={styles.stepText}>{places[k]}</Text>
            </View>
          </Animated.View>
        ))}
      </View>
      <View style={styles.fourth} accessible accessibilityLabel={`Place 4: ${name(order[3])}, ${totals[order[3]]} points`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.podiumName, order[3] === 0 && { color: C.accent }]}>4th · {name(order[3])}</Text>
          <Player who={avatars[order[3]]} face={1} size={compact ? 26 : 38} />
        </View>
        <Text style={styles.podiumScore}>{totals[order[3]]}</Text>
      </View>
    </View>
  );
}

/** At the end of a table: a new chit design or cloth just opened, or how close the next one is. */
function Unlocks({ before, after }: { before: number; after: number }) {
  const opened = UNLOCKS.filter((x) => x.stars > before && x.stars <= after);
  const next = UNLOCKS.find((x) => x.stars > after);
  if (opened.length)
    return (
      <Animated.View entering={ZoomIn.delay(900).springify()} style={styles.newItem}>
        <Text style={styles.newItemText}>🎁 New in your royal court: {opened.map((o) => o.name).join(', ')}!</Text>
        <Text style={styles.newItemSub}>Choose it on the home screen → Royal court</Text>
      </Animated.View>
    );
  if (!next) return null;
  const prev = [...UNLOCKS].reverse().find((x) => x.stars <= after)?.stars ?? 0;
  const k = Math.max(0.04, (after - prev) / (next.stars - prev));
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`Next: ${next.name} at ${next.stars} stars, you have ${after}`}>
      <Text style={styles.nextText}>
        Next: <Text style={{ color: C.accent }}>{next.name}</Text> · ★ {after}/{next.stars}
      </Text>
      <View style={styles.track}>
        <LinearGradient colors={['#FFC83D', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${k * 100}%` }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toolbar: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  toolSide: { width: 52, height: 52 },
  badges: { flex: 1, minHeight: 34, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  badge: { fontFamily: FONT.bold, fontSize: 14, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, overflow: 'hidden', color: '#FFFFFF' },
  hard: { backgroundColor: '#C2262E' },
  bossBadge: { backgroundColor: '#4B1494' },
  namePlateBoss: { backgroundColor: '#4B1494' },
  dotTw: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#E8C98E', alignItems: 'center', justifyContent: 'center' },
  dotTwNow: { borderColor: C.accent, transform: [{ scale: 1.15 }] },
  dotIcon: { fontSize: 12 },
  twistBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#4B1494', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, marginTop: 8 },
  twistIcon: { fontSize: 24 },
  twistName: { fontFamily: FONT.bold, fontSize: 16, color: '#FFE7A8' },
  twistText: { fontFamily: FONT.body, fontSize: 14, color: '#FFFFFF' },
  newTag: { fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF', backgroundColor: C.accent, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 14, paddingVertical: 4, letterSpacing: 1 },
  timer: { backgroundColor: '#FFFFFF', color: C.ink },
  low: { backgroundColor: '#C2262E' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  mySeat: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  mySide: { width: 92, alignItems: 'center' },
  seat: { alignItems: 'center', paddingVertical: 6, borderRadius: 20, borderWidth: 3, borderColor: 'transparent' },
  portrait: { height: 80, alignItems: 'center', justifyContent: 'flex-end' },
  faceTag: { position: 'absolute', bottom: -3, fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', borderRadius: 8, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 1 },
  crown: { position: 'absolute', top: -7, right: -8, transform: [{ rotate: '18deg' }] },
  namePlate: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1, marginTop: 4, marginBottom: 5, maxWidth: '100%' },
  namePlateMe: { backgroundColor: C.accent },
  scorePill: { backgroundColor: '#3A1810', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 1, marginTop: 6 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, flexWrap: 'wrap', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: 'rgba(58,24,16,0.15)' },
  dotDone: { backgroundColor: C.gold },
  dotNow: { backgroundColor: C.accent, width: 18 },
  target: { fontFamily: FONT.semi, fontSize: 12, color: C.soft, marginLeft: 6 },
  carpet: { borderRadius: 28, borderWidth: 3, padding: 8, paddingBottom: 4, marginTop: 4 },
  carpetLine: { position: 'absolute', left: 6, right: 6, top: 6, bottom: 6, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', opacity: 0.45 },
  carpetDots: { position: 'absolute', left: 24, right: 24, bottom: 1, flexDirection: 'row', justifyContent: 'space-between' },
  carpetDot: { width: 4, height: 4, borderRadius: 2, opacity: 0.5 },
  accused: { borderColor: '#C2262E', backgroundColor: 'rgba(194,38,46,0.1)' },
  hinted: { borderColor: C.gold, backgroundColor: 'rgba(242,169,0,0.18)' },
  seatName: { fontFamily: FONT.semi, fontSize: 13, color: C.ink },
  total: { fontFamily: FONT.bold, fontSize: 14, color: '#FFE7A8' },
  delta: { fontFamily: FONT.bold, fontSize: 15, height: 20, marginTop: 2 },
  stage: { backgroundColor: '#FFF8E8', borderRadius: 18, padding: 10, marginTop: 8, minHeight: 66, justifyContent: 'center', borderWidth: 2, borderColor: '#E8C98E', boxShadow: '0 3px 0 rgba(90,40,20,0.15)' },
  stageText: { fontFamily: FONT.semi, fontSize: 17, color: C.ink, textAlign: 'center', lineHeight: 24 },
  faceRow: { flexDirection: 'row', gap: 10, marginTop: 10, justifyContent: 'center' },
  faceBtn: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, alignItems: 'center', paddingVertical: 10, boxShadow: '0 3px 0 rgba(90,40,20,0.18)', minHeight: 70 },
  faceLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  accuse: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 22, alignItems: 'center', paddingVertical: 9, boxShadow: '0 5px 0 rgba(127,31,16,0.35)', borderWidth: 2, borderColor: C.accent },
  accuseName: { fontFamily: FONT.bold, fontSize: 17, color: C.ink, marginTop: 4 },
  accuseCta: { fontFamily: FONT.semi, fontSize: 14, color: C.accent },
  card: { backgroundColor: '#FFFFFF', borderRadius: 28, padding: 22, width: '100%', maxWidth: 420 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 8 },
  star: { fontSize: 46 },
  endCard: { paddingTop: 0, overflow: 'hidden' },
  ribbon: { marginHorizontal: -22, paddingVertical: 14, alignItems: 'center', overflow: 'hidden', marginBottom: 6 },
  ribbonText: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 6, marginTop: 4 },
  podiumCol: { flex: 1, alignItems: 'center', maxWidth: 110 },
  podiumName: { fontFamily: FONT.semi, fontSize: 14, color: C.ink },
  podiumScore: { fontFamily: FONT.bold, fontSize: 14, color: C.soft, marginBottom: 3 },
  step: { alignSelf: 'stretch', borderTopLeftRadius: 10, borderTopRightRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 2 },
  fourth: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 2, borderTopColor: '#F1DFCB', paddingTop: 6, paddingHorizontal: 4 },
  newItem: { backgroundColor: '#FFF4D6', borderRadius: 14, padding: 10, borderWidth: 2, borderColor: C.gold },
  newItemText: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, textAlign: 'center' },
  newItemSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#F1E4D8', overflow: 'hidden' },
  rankRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#F1DFCB' },
  rankName: { fontFamily: FONT.semi, fontSize: 17, color: C.ink },
  rankScore: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F1DFCB' },
  bookName: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
});
