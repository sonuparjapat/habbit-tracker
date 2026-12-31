import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";
import { GuardianLine, RelicPic } from "../components/Art";
import { Confetti } from "../components/Confetti";
import { Tile } from "../components/Tile";
import {
  Btn,
  IconBtn,
  Overlay,
  Screen,
  T,
  TurnBtn,
  useWide,
} from "../components/ui";
import { isWord } from "../engine/dict";
import {
  bestWord,
  bossGuardianOf,
  buy,
  canSwap,
  check,
  FLOORS_PER_RUN,
  HURRY_SECONDS,
  luckyOf,
  targetAt,
  timeUp,
  TWISTS,
  twistsOf,
  type FloorTwist,
  GUARDIANS,
  guardianOf,
  keepClimbing,
  MAX_RELICS,
  nextFloor,
  play as playWord,
  RELICS,
  reroll,
  scoreOf,
  sell,
  spell,
  swap,
  target,
  targetFor,
  VALUE,
  type RelicKey,
  type Run,
  type Tile as TileT,
} from "../engine/lexicon";
import { describe } from "../missions";
import { TWIST_ART } from "../pictures";
import { play, vibrate } from "../sound";
import {
  endRun,
  getSave,
  markIntroSeen,
  markTwistSeen,
  saveRun,
  todayKey,
  useSave,
  type RunEnd,
} from "../store";
import { C, FONT, LIBRARIES, TILE_SETS } from "../theme";

const clone = (r: Run) => JSON.parse(JSON.stringify(r)) as Run;
type Pop = { id: number; word: string; points: number; notes: string[] };
type Ending = { run: Run; end: RunEnd; why: string };

/** One run: floors, words, the shop between floors, and the end. */
export function RunScreen({
  onHome,
  onNewRun,
  onTraining,
}: {
  onHome: () => void;
  onNewRun: (daily: boolean) => void;
  onTraining: () => void;
}) {
  const save = useSave();
  // what the library held when this screen opened, to celebrate anything new at the end
  const [openAtStart] = useState(() => {
    const s0 = getSave();
    return { words: s0.words, floor: s0.bestFloor };
  });
  const run = save.run;
  const { width, height } = useWindowDimensions();
  const wide = useWide();
  const [picked, setPicked] = useState<number[]>([]);
  const [swapMode, setSwapMode] = useState(false);
  const [swapPick, setSwapPick] = useState<number[]>([]);
  const [hint, setHint] = useState<number[]>([]);
  const [pop, setPop] = useState<Pop | null>(null);
  const [cleared, setCleared] = useState<{
    floor: number;
    coins: number;
    points: number;
  } | null>(null);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [info, setInfo] = useState<RelicKey | null>(null);
  const [intro, setIntro] = useState(!save.seenIntro);
  const [note, setNote] = useState<string | null>(null);
  const popId = useRef(0);
  const clearPop = useCallback(() => setPop(null), []);

  // unpack the dictionary while the player reads the screen, so the first check is instant
  useEffect(() => {
    const t = setTimeout(() => isWord("warm"), 50);
    return () => clearTimeout(t);
  }, []);

  // the word being built, and what it would score
  const tiles = useMemo(
    () =>
      run
        ? picked
            .map((id) => run.hand.find((t) => t.id === id))
            .filter((t): t is TileT => !!t)
        : [],
    [run, picked],
  );
  const preview = useMemo(() => {
    if (!run || tiles.length === 0) return null;
    const c = check(run, tiles);
    const s = scoreOf(run, tiles);
    return { ok: c.ok, word: c.word, why: c.ok ? "" : c.why, s };
  }, [run, tiles]);

  // dev builds in a browser only: lets the test robot jump to a floor and pick the best word
  useEffect(() => {
    if (!__DEV__ || Platform.OS !== "web") return;
    (globalThis as unknown as { __lex: unknown }).__lex = {
      run,
      jump: (floor: number) => {
        const cur = getSave().run;
        if (!cur) return;
        const r = JSON.parse(JSON.stringify(cur)) as Run;
        r.floor = floor - 1;
        r.phase = "shop";
        nextFloor(r);
        saveRun(r);
      },
      // noBomb: leave the bomb in the hand, to see it go off
      pickBest: (noBomb = false) => {
        const cur = getSave().run;
        const b = cur ? bestWord(noBomb ? { ...cur, hand: cur.hand.filter((t) => t.fx !== "bomb") } : cur) : null;
        if (b) setPicked(b.ids);
        return b ? b.word : null;
      },
    };
  });

  // ---------- floor twists ----------
  // a NEW card the first time a twist shows up
  const newsT: FloorTwist | undefined =
    run && run.phase === "play" && !intro
      ? twistsOf(run).find((t) => !save.seenTw.includes(t))
      : undefined;
  // hurry floors: a clock on every word. It starts again after each play (and each new floor).
  const hurry = !!run && run.phase === "play" && twistsOf(run).includes("hurry");
  const playKey = run ? `${run.floor}:${run.playsLeft}:${run.phase}` : "";
  const [clockKey, setClockKey] = useState(playKey);
  const [clockLeft, setClockLeft] = useState(HURRY_SECONDS);
  if (clockKey !== playKey) {
    setClockKey(playKey);
    setClockLeft(HURRY_SECONDS);
  }
  const clockOn = hurry && !newsT && !intro && !cleared && !info && !ending;
  const leftRef = useRef(clockLeft);
  useEffect(() => {
    leftRef.current = clockLeft;
  }, [clockLeft]);
  useEffect(() => {
    if (!clockOn) return;
    const id = setInterval(() => {
      const left = leftRef.current - 1;
      leftRef.current = left;
      setClockLeft(Math.max(0, left));
      if (left > 0) {
        if (left <= 5) play("tap");
        return;
      }
      // time is up: the play is lost (saved here, in the timer, never inside a state updater)
      const cur = getSave().run;
      if (!cur) return;
      const r = JSON.parse(JSON.stringify(cur)) as Run;
      const res = timeUp(r);
      setPicked([]);
      setSwapPick([]);
      setSwapMode(false);
      play("bad");
      vibrate.bad();
      if (res.lost) {
        const end = endRun(r);
        play("lose");
        setEnding({ run: r, end, why: "The clock ran out on your last play" });
        return;
      }
      saveRun(r);
      setNote(res.boom ? `⏱️ Time's up! A play is lost, and 💥 BOOM: −${res.boom}` : "⏱️ Time's up! You lost a play");
    }, 1000);
    return () => clearInterval(id);
  }, [clockOn]);

  if (!run && !ending) {
    return (
      <Screen style={{ alignItems: "center", justifyContent: "center" }}>
        <Text style={T.h2}>No run in progress</Text>
        <Btn
          title="Back to the menu"
          onPress={onHome}
          style={{ marginTop: 16 }}
        />
      </Screen>
    );
  }

  const flash = (text: string) => {
    setNote(text);
    setTimeout(() => setNote((n) => (n === text ? null : n)), 1800);
  };

  /** Apply a change to a copy of the run and save it. Ends the run if it is over. */
  const update = (fn: (r: Run) => void) => {
    if (!run) return;
    const r = clone(run);
    fn(r);
    // stuck: no swaps left and no word can be made from the hand
    if (r.phase === "play" && r.swapsLeft === 0 && !bestWord(r)) {
      r.phase = "lost";
      finish(r, "No word can be made from these tiles");
      return;
    }
    if (r.phase === "lost") {
      finish(r, "");
      return;
    }
    saveRun(r);
  };

  const finish = (r: Run, why: string) => {
    const end = endRun(r);
    play(r.stats.floorsCleared >= FLOORS_PER_RUN ? "win" : "lose");
    vibrate.win();
    setEnding({ run: r, end, why });
  };

  const tap = (id: number) => {
    setHint([]);
    const t = run?.hand.find((x) => x.id === id);
    if (t && swapMode && !canSwap(t)) {
      play("bad");
      flash(t.fx === "bomb" ? "💣 A bomb can't be swapped. Use it in a word!" : "🧊 Frozen tiles can't be swapped");
      return;
    }
    if (t && !swapMode && t.fx === "ice") {
      play("bad");
      flash("🧊 Frozen! It thaws after your next word");
      return;
    }
    if (swapMode)
      setSwapPick((p) =>
        p.includes(id) ? p.filter((x) => x !== id) : [...p, id],
      );
    else
      setPicked((p) =>
        p.includes(id) ? p.filter((x) => x !== id) : [...p, id],
      );
  };

  const submit = () => {
    if (!run || !preview) return;
    if (!preview.ok) {
      play("bad");
      vibrate.bad();
      flash(preview.why);
      return;
    }
    let res: ReturnType<typeof playWord> | null = null;
    const before = run.coins;
    update((r) => {
      res = playWord(r, picked);
    });
    const out = res as ReturnType<typeof playWord> | null;
    setPicked([]);
    setHint([]);
    if (!out || !out.ok) return;
    play("word");
    vibrate.pour();
    if (out.boom) {
      play("bad");
      vibrate.bad();
    }
    popId.current += 1;
    setPop({
      id: popId.current,
      word: out.word,
      points: out.points,
      // the bomb and the ice speak inside the score pop, so two messages never overlap (first: only 3 notes fit)
      notes: [
        ...(out.boom ? [`💥 BOOM! −${out.boom} points`] : []),
        ...(out.thawed ? ["🧊 The ice melted!"] : []),
        ...out.score.notes,
      ],
    });
    if (out.cleared) {
      play("coin");
      const after = getSave().run;
      setCleared({
        floor: run.floor,
        coins: (after?.coins ?? before) - before,
        points: after ? after.score : 0,
      });
    }
  };

  const doSwap = () => {
    if (swapPick.length === 0) {
      setSwapMode(false);
      return;
    }
    update((r) => {
      swap(r, swapPick);
    });
    play("swap");
    setSwapPick([]);
    setSwapMode(false);
    setPicked([]);
  };

  const useHint = () => {
    if (!run || run.hintsLeft <= 0) return;
    const b = bestWord(run);
    if (!b) {
      flash("No word here. Try a swap");
      return;
    }
    update((r) => {
      r.hintsLeft--;
    });
    setPicked([]);
    setHint(b.ids);
    flash(`Try ${b.word.toUpperCase()} for ${b.points}`);
  };

  const share = (r: Run) => {
    const s = r.stats;
    const head = r.daily ? `Lexicon Run daily ${todayKey()}` : "Lexicon Run";
    Share.share({
      message: `${head}: I cleared floor ${s.floorsCleared}! Best word ${s.bestWord.toUpperCase()} for ${s.bestPoints} points.`,
    }).catch(() => {});
  };

  // ---------- the end of a run ----------
  if (ending) {
    const r = ending.run;
    const s = r.stats;
    const won = s.floorsCleared >= FLOORS_PER_RUN;
    const short = won ? 0 : Math.max(0, target(r) - r.score);
    return (
      <Screen>
        {won ? <Confetti /> : null}
        <ScrollView contentContainerStyle={styles.endWrap}>
          <Animated.View entering={ZoomIn.duration(300)} style={styles.card}>
            <Ribbon
              text={won ? "Library conquered! 👑" : "The run is over"}
              gold={won}
            />
            <Text style={[T.body, { textAlign: "center", marginTop: 4 }]}>
              {ending.why ||
                (won
                  ? `All ${FLOORS_PER_RUN} floors and more`
                  : short > 0 && short <= Math.max(10, target(r) * 0.2)
                    ? `So close: just ${short} points short!`
                    : `Out of plays on floor ${r.floor}`)}
            </Text>
            <Text style={styles.big}>{s.floorsCleared}</Text>
            <Text style={[T.body, { textAlign: "center" }]}>
              floors cleared{ending.end.newBestFloor ? " · new record!" : ""}
            </Text>
            <View style={styles.statRow}>
              <Stat
                label="Best word"
                value={
                  s.bestWord
                    ? `${s.bestWord.toUpperCase()} ${s.bestPoints}`
                    : "-"
                }
                hot={ending.end.newBestWord}
              />
              <Stat label="Words" value={String(s.words)} />
              <Stat label="Points" value={String(s.total)} />
            </View>
            {ending.end.missions.map((m) => (
              <Animated.View
                key={m.id}
                entering={FadeInDown.delay(200)}
                style={styles.done}
              >
                <Text style={styles.doneTitle}>
                  Mission complete! +{m.stars} ★
                </Text>
                <Text style={styles.doneText}>{describe(m)}</Text>
              </Animated.View>
            ))}
            {ending.end.unlockedNow.map((k) => (
              <Animated.View
                key={k}
                entering={FadeInDown.delay(300)}
                style={[
                  styles.done,
                  {
                    borderColor: C.gold,
                    backgroundColor: "rgba(232,163,61,0.12)",
                  },
                ]}
              >
                <Text style={[styles.doneTitle, { color: "#B07415" }]}>
                  New relic unlocked: {RELICS[k].icon} {RELICS[k].name}
                </Text>
                <Text style={styles.doneText}>{RELICS[k].text}</Text>
              </Animated.View>
            ))}
            {TILE_SETS.filter((t) => t.words > openAtStart.words && t.words <= save.words)
              .map((t) => `${t.name} tiles`)
              .concat(
                LIBRARIES.filter((l) => l.floor > openAtStart.floor && l.floor <= save.bestFloor).map((l) => l.name),
              )
              .map((name) => (
                <Animated.View
                  key={name}
                  entering={ZoomIn.delay(400)}
                  style={[styles.done, styles.gift]}
                >
                  <Text style={[styles.doneTitle, { color: C.accentDark }]}>
                    🎁 New in your library: {name}
                  </Text>
                  <Text style={styles.doneText}>
                    Open the Library from the menu to use it.
                  </Text>
                </Animated.View>
              ))}
            <Btn
              title={r.daily ? "Back to the menu" : "New run"}
              onPress={r.daily ? onHome : () => onNewRun(false)}
              style={{ marginTop: 14 }}
            />
            <Btn
              title="Share"
              kind="light"
              onPress={() => share(r)}
              style={{ marginTop: 10 }}
            />
            {r.daily ? null : (
              <Btn
                title="Menu"
                kind="light"
                onPress={onHome}
                style={{ marginTop: 10 }}
              />
            )}
          </Animated.View>
        </ScrollView>
      </Screen>
    );
  }

  const r = run!;
  const g = guardianOf(r);
  const bossG = bossGuardianOf(r);
  const fxList = twistsOf(r);
  const lucky = luckyOf(r, r.floor);
  const goal = target(r);
  const progress = Math.min(1, r.score / goal);

  // ---------- the shop between floors ----------
  if (r.phase === "shop" && !cleared) {
    const nextG = guardianOf(r, r.floor + 1);
    return (
      <Screen>
        <View style={styles.top}>
          <IconBtn icon="‹" label="Menu (your run is saved)" onPress={onHome} />
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={T.h2}>The shop</Text>
            <Text style={T.body}>💰 {r.coins} coins</Text>
          </View>
          <TurnBtn />
        </View>
        {wide ? (
          <View style={{ flex: 1, flexDirection: "row", gap: 16 }}>
            <ScrollView
              style={{ flex: 1.2 }}
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              <View style={styles.shopGrid}>
                {r.offers.map((o, i) => {
                  const afford = r.coins >= o.price;
                  const full =
                    o.kind === "relic" && r.relics.length >= MAX_RELICS;
                  return (
                    <Animated.View
                      key={`${o.kind}-${o.kind === "relic" ? o.relic : o.letter}-${i}`}
                      entering={FadeIn.delay(i * 60)}
                      style={styles.offer}
                    >
                      {o.kind === "relic" ? <RelicPic relic={o.relic} size={44} /> : <Tile ch={o.letter} value={VALUE[o.letter]} size={40} />}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.offerName}>
                          {o.kind === "relic"
                            ? RELICS[o.relic].name
                            : `${o.letter.toUpperCase()} +${o.amount}`}
                        </Text>
                        <Text style={styles.offerText}>
                          {o.kind === "relic"
                            ? RELICS[o.relic].text
                            : `Every ${o.letter.toUpperCase()} scores ${o.amount} more for the rest of this run`}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Buy for ${o.price} coins`}
                        disabled={!afford || full}
                        onPress={() => {
                          let err: string | null = null;
                          update((x) => {
                            err = buy(x, i);
                          });
                          if (err) flash(err);
                          else {
                            play("coin");
                            vibrate.tap();
                          }
                        }}
                        style={({ pressed }) => [
                          styles.buy,
                          {
                            opacity: !afford || full ? 0.4 : 1,
                            transform: [{ scale: pressed ? 0.95 : 1 }],
                          },
                        ]}
                      >
                        <Text style={styles.buyText}>💰 {o.price}</Text>
                      </Pressable>
                    </Animated.View>
                  );
                })}
                {r.offers.length === 0 ? (
                  <Text
                    style={[
                      T.body,
                      { textAlign: "center", marginVertical: 12 },
                    ]}
                  >
                    Sold out!
                  </Text>
                ) : null}
              </View>
              <Btn
                title={`New offers (💰 ${r.rerollCost})`}
                kind="light"
                disabled={r.coins < r.rerollCost}
                onPress={() => update((x) => void reroll(x))}
                style={{ marginTop: 8 }}
              />
            </ScrollView>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              <Text style={[styles.label, { marginTop: wide ? 0 : 18 }]}>
                Your relics ({r.relics.length}/{MAX_RELICS}) · tap one to sell
                it for half
              </Text>
              <RelicStrip run={r} onPress={setInfo} />

              <View style={styles.nextBox}>
                <Text style={styles.nextTitle}>
                  Next: floor {r.floor + 1} · target {targetAt(r, r.floor + 1)}
                </Text>
                {nextG ? (
                  <GuardianLine guardian={nextG} size={46} textStyle={styles.nextText} before="Guardian: " />
                ) : (
                  <Text style={styles.nextText}>
                    Every third floor has a guardian with a twist.
                  </Text>
                )}
                {twistsOf(r, r.floor + 1).map((t) => (
                  <Text key={t} style={styles.nextText}>
                    {TWISTS[t].icon} {TWISTS[t].name}: {TWISTS[t].text}
                  </Text>
                ))}
              </View>
              <Btn
                title={`Climb to floor ${r.floor + 1}`}
                onPress={() => {
                  update((x) => nextFloor(x));
                  setPicked([]);
                }}
                style={{ marginTop: 12 }}
              />
            </ScrollView>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
            <View style={styles.shopGrid}>
              {r.offers.map((o, i) => {
                const afford = r.coins >= o.price;
                const full =
                  o.kind === "relic" && r.relics.length >= MAX_RELICS;
                return (
                  <Animated.View
                    key={`${o.kind}-${o.kind === "relic" ? o.relic : o.letter}-${i}`}
                    entering={FadeIn.delay(i * 60)}
                    style={styles.offer}
                  >
                    {o.kind === "relic" ? <RelicPic relic={o.relic} size={44} /> : <Tile ch={o.letter} value={VALUE[o.letter]} size={40} />}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.offerName}>
                        {o.kind === "relic"
                          ? RELICS[o.relic].name
                          : `${o.letter.toUpperCase()} +${o.amount}`}
                      </Text>
                      <Text style={styles.offerText}>
                        {o.kind === "relic"
                          ? RELICS[o.relic].text
                          : `Every ${o.letter.toUpperCase()} scores ${o.amount} more for the rest of this run`}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Buy for ${o.price} coins`}
                      disabled={!afford || full}
                      onPress={() => {
                        let err: string | null = null;
                        update((x) => {
                          err = buy(x, i);
                        });
                        if (err) flash(err);
                        else {
                          play("coin");
                          vibrate.tap();
                        }
                      }}
                      style={({ pressed }) => [
                        styles.buy,
                        {
                          opacity: !afford || full ? 0.4 : 1,
                          transform: [{ scale: pressed ? 0.95 : 1 }],
                        },
                      ]}
                    >
                      <Text style={styles.buyText}>💰 {o.price}</Text>
                    </Pressable>
                  </Animated.View>
                );
              })}
              {r.offers.length === 0 ? (
                <Text
                  style={[T.body, { textAlign: "center", marginVertical: 12 }]}
                >
                  Sold out!
                </Text>
              ) : null}
            </View>
            <Btn
              title={`New offers (💰 ${r.rerollCost})`}
              kind="light"
              disabled={r.coins < r.rerollCost}
              onPress={() => update((x) => void reroll(x))}
              style={{ marginTop: 8 }}
            />

            <Text style={[styles.label, { marginTop: wide ? 0 : 18 }]}>
              Your relics ({r.relics.length}/{MAX_RELICS}) · tap one to sell it
              for half
            </Text>
            <RelicStrip run={r} onPress={setInfo} />

            <View style={styles.nextBox}>
              <Text style={styles.nextTitle}>
                Next: floor {r.floor + 1} · target {targetAt(r, r.floor + 1)}
              </Text>
              {nextG ? (
                <GuardianLine guardian={nextG} size={46} textStyle={styles.nextText} before="Guardian: " />
              ) : (
                <Text style={styles.nextText}>
                  Every third floor has a guardian with a twist.
                </Text>
              )}
              {twistsOf(r, r.floor + 1).map((t) => (
                <Text key={t} style={styles.nextText}>
                  {TWISTS[t].icon} {TWISTS[t].name}: {TWISTS[t].text}
                </Text>
              ))}
            </View>
            <Btn
              title={`Climb to floor ${r.floor + 1}`}
              onPress={() => {
                update((x) => nextFloor(x));
                setPicked([]);
              }}
              style={{ marginTop: 12 }}
            />
          </ScrollView>
        )}
        {info ? (
          <RelicInfo
            relic={info}
            onClose={() => setInfo(null)}
            onSell={() => {
              update((x) => sell(x, info));
              setInfo(null);
              play("coin");
            }}
          />
        ) : null}
        {note ? <Note text={note} /> : null}
      </Screen>
    );
  }

  // ---------- a floor ----------
  const n = r.hand.length;
  const boardW = wide ? Math.min(width * 0.52, 560) : Math.min(width - 32, 520);
  // upright: rows of 4 or 5; sideways: two rows when they fit, otherwise one long row
  const twoRows = !wide || (height - 200) / 2 - 8 >= 40;
  const perRow = wide ? (twoRows ? Math.ceil(n / 2) : n) : n <= 8 ? 4 : 5;
  const tileSize = Math.max(
    32,
    Math.min(
      wide ? Math.min(62, twoRows ? (height - 200) / 2 - 8 : height - 200) : 64,
      (boardW - (perRow - 1) * 8) / perRow,
    ),
  );
  const trayLen = Math.max(6, picked.length);
  const traySize = Math.max(
    26,
    Math.min(46, (boardW - (trayLen - 1) * 5) / trayLen),
  );

  // small phones: tighter pills, so "3 plays" stays on one line
  const chip = [styles.chip, width < 390 && { fontSize: 11, paddingHorizontal: 6 }];
  const header = (
    <View style={styles.top}>
      <IconBtn icon="‹" label="Menu (your run is saved)" onPress={onHome} />
      <View style={{ flex: 1, alignItems: "center" }}>
        <Text style={T.h2} numberOfLines={1}>
          {r.daily ? "Daily · " : ""}Floor {r.floor}
        </Text>
        <View
          style={styles.chips}
          accessible
          accessibilityLabel={`${r.coins} coins, ${r.playsLeft} plays, ${r.swapsLeft} swaps`}
        >
          <Text style={chip} numberOfLines={1}>💰 {r.coins}</Text>
          <Text style={chip} numberOfLines={1}>▶ {r.playsLeft} {r.playsLeft === 1 ? "play" : "plays"}</Text>
          <Text style={chip} numberOfLines={1}>⇄ {r.swapsLeft} swaps</Text>
        </View>
      </View>
      <TurnBtn />
    </View>
  );

  const status = (
    <View>
      <View style={styles.barRow}>
        <Text style={styles.score}>{r.score}</Text>
        <View style={styles.bar}>
          <LinearGradient
            colors={progress >= 1 ? ["#4FD18B", C.good] : ["#9A73F0", C.accent]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.fill, { width: `${Math.max(progress * 100, 3)}%` }]}
          />
          <View style={styles.barShine} />
        </View>
        <Text style={styles.goal}>{goal}</Text>
      </View>
      {g ? (
        <View
          style={styles.guardian}
          accessibilityLabel={`Guardian ${GUARDIANS[g].name}: ${GUARDIANS[g].text}`}
        >
          <GuardianLine guardian={g} size={36} textStyle={styles.guardianText} />
          {bossG ? (
            <GuardianLine guardian={bossG} size={36} textStyle={styles.guardianText} />
          ) : null}
        </View>
      ) : null}
      {fxList.length ? (
        <View style={styles.twistRow}>
          {fxList.map((t) => (
            <Text key={t} style={[styles.twistChip, t === "boss" && styles.bossChip, t === "hurry" && clockLeft <= 10 && styles.hurryChip]}>
              {TWISTS[t].icon}{" "}
              {t === "lucky" && lucky
                ? `Lucky ${lucky.toUpperCase()} ×2`
                : t === "hurry"
                  ? `0:${String(clockLeft).padStart(2, "0")}`
                  : TWISTS[t].name}
            </Text>
          ))}
        </View>
      ) : null}
      <RelicStrip run={r} onPress={setInfo} />
      {r.played.length ? (
        <View
          style={styles.played}
          accessibilityLabel={`Played on this floor: ${r.played.map((p) => p.word).join(", ")}`}
        >
          {r.played.map((p, i) => (
            <Text key={i} style={styles.playedWord}>
              {p.word.toUpperCase()}{" "}
              <Text style={{ color: C.accent }}>{p.points}</Text>
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );

  const board = (
    <View style={{ alignItems: "center", width: "100%" }}>
      {/* the word you are building */}
      <View style={[styles.tray, { minHeight: traySize + 18 }]}>
        {tiles.length === 0 ? (
          <Text style={styles.trayHint}>
            {swapMode ? "Tap tiles to swap them" : "Tap tiles to spell a word"}
          </Text>
        ) : (
          <View
            style={{
              flexDirection: "row",
              gap: 5,
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            {tiles.map((t) => (
              <Tile
                key={t.id}
                ch={t.ch}
                value={VALUE[t.ch] + (r.boosts[t.ch] ?? 0)}
                size={traySize}
                label={spell(r, [t])}
                fx={t.fx}
                n={t.n}
                onPress={() => tap(t.id)}
              />
            ))}
          </View>
        )}
      </View>
      <View style={{ minHeight: 24, justifyContent: "center" }}>
        {preview ? (
          <Text
            style={[styles.preview, { color: preview.ok ? C.good : C.soft }]}
            numberOfLines={2}
          >
            {preview.ok
              ? `${preview.word.toUpperCase()} · ${preview.s.base} × ${preview.s.mult}${preview.s.bonus ? ` + ${preview.s.bonus}` : ""} = ${preview.s.points}`
              : `${preview.word.toUpperCase()} · ${preview.why}`}
          </Text>
        ) : null}
      </View>
      {/* your hand */}
      <View
        style={[
          styles.hand,
          { width: Math.min(boardW, perRow * tileSize + (perRow - 1) * 8 + 2) },
        ]}
      >
        {r.hand.map((t) => (
          <Tile
            key={t.id}
            ch={t.ch}
            value={VALUE[t.ch] + (r.boosts[t.ch] ?? 0)}
            size={tileSize}
            label={spell(r, [t])}
            fx={t.fx}
            n={t.n}
            state={
              picked.includes(t.id)
                ? "picked"
                : swapPick.includes(t.id)
                  ? "swap"
                  : hint.includes(t.id)
                    ? "hint"
                    : "normal"
            }
            onPress={() => tap(t.id)}
          />
        ))}
      </View>
      {/* the wooden rack the tiles stand on */}
      <View
        style={[
          styles.shelf,
          { width: Math.min(boardW, perRow * tileSize + (perRow - 1) * 8 + 2) + 24 },
        ]}
      />
    </View>
  );

  const actions = swapMode ? (
    <View style={styles.actions}>
      <Btn
        title="Cancel"
        kind="light"
        onPress={() => {
          setSwapMode(false);
          setSwapPick([]);
        }}
        style={{ flex: 1 }}
      />
      <Btn
        title={swapPick.length ? `Swap ${swapPick.length}` : "Pick tiles"}
        disabled={swapPick.length === 0}
        onPress={doSwap}
        style={{ flex: 1.4 }}
      />
    </View>
  ) : (
    <View style={styles.actions}>
      <IconBtn
        icon="✦"
        label={`Hint (${r.hintsLeft} left)`}
        badge={String(r.hintsLeft)}
        disabled={r.hintsLeft <= 0}
        onPress={useHint}
      />
      <Btn
        title={`Swap (${r.swapsLeft})`}
        kind="light"
        disabled={r.swapsLeft <= 0}
        onPress={() => {
          setPicked([]);
          setSwapMode(true);
        }}
        style={{ flex: 1.15, paddingHorizontal: 8 }}
      />
      <Btn
        title="Play"
        disabled={!preview?.ok}
        onPress={submit}
        style={{ flex: 1.3 }}
      />
    </View>
  );

  return (
    <Screen>
      {header}
      {wide ? (
        <View style={{ flex: 1, flexDirection: "row", gap: 16 }}>
          <View style={{ flex: 1.15, justifyContent: "center" }}>{board}</View>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              gap: 10,
            }}
          >
            {status}
            {actions}
          </ScrollView>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, gap: 10 }}
          showsVerticalScrollIndicator={false}
        >
          {status}
          <View style={{ flex: 1, justifyContent: "center" }}>{board}</View>
          {actions}
        </ScrollView>
      )}

      {/* the score pops up over the board, then fades */}
      {pop ? <ScorePop key={pop.id} pop={pop} onDone={clearPop} /> : null}
      {note ? <Note text={note} /> : null}

      {cleared ? (
        <Overlay back="rgba(30,20,60,0.5)">
          {r.phase === "won" ? <Confetti /> : null}
          <Animated.View entering={ZoomIn.duration(280)} style={styles.card}>
            <Ribbon
              text={r.phase === "won" ? "Floor 12 conquered! 👑" : `Floor ${cleared.floor} cleared!`}
              gold={r.phase === "won"}
            />
            <View style={styles.statRow}>
              <Stat label="Points" value={String(cleared.points)} hot />
              <Stat label="Target" value={String(targetFor(cleared.floor))} />
              <Stat
                label="Extra"
                value={`+${Math.max(0, cleared.points - targetFor(cleared.floor))}`}
              />
            </View>
            <Animated.Text entering={ZoomIn.delay(250).springify()} style={styles.coins}>
              💰 +{cleared.coins} coins
            </Animated.Text>
            <Text style={[T.body, { textAlign: "center", fontSize: 13 }]}>
              4 for the floor, +1 for each unused play
              {guardianOf(r, cleared.floor) ? ", +3 for the guardian" : ""}
              {r.relics.includes("piggy") ? ", +3 Piggy Bank" : ""}
            </Text>
            {r.phase === "won" ? (
              <>
                <Text style={[T.body, { textAlign: "center", marginTop: 10 }]}>
                  You won the run! Keep climbing for a bigger record, or finish
                  here.
                </Text>
                <Btn
                  title="Keep climbing"
                  onPress={() => {
                    update((x) => keepClimbing(x));
                    setCleared(null);
                  }}
                  style={{ marginTop: 14 }}
                />
                <Btn
                  title="Finish the run"
                  kind="light"
                  onPress={() => {
                    setCleared(null);
                    finish(clone(r), "");
                  }}
                  style={{ marginTop: 10 }}
                />
              </>
            ) : (
              <Btn
                title="To the shop"
                onPress={() => setCleared(null)}
                style={{ marginTop: 14 }}
              />
            )}
          </Animated.View>
        </Overlay>
      ) : null}

      {info ? <RelicInfo relic={info} onClose={() => setInfo(null)} /> : null}

      {/* a new twist: explained once, the first time it shows up */}
      {newsT && !cleared ? (
        <Overlay>
          <Animated.View key={newsT} entering={ZoomIn.duration(260)} style={styles.newsCard}>
            <Text style={styles.newTag}>NEW!</Text>
            <Image source={TWIST_ART[newsT]} style={{ width: 92, height: 92, alignSelf: "center", marginVertical: 4 }} />
            <Text style={[T.h2, { textAlign: "center" }]}>
              {TWISTS[newsT].name}
            </Text>
            <Text style={[T.body, { textAlign: "center", marginTop: 8 }]}>
              {newsT === "lucky" && lucky ? `${TWISTS.lucky.text} This floor: ${lucky.toUpperCase()}.` : TWISTS[newsT].text}
            </Text>
            <Btn
              title="Got it!"
              onPress={() => {
                markTwistSeen(newsT);
                play("tap");
              }}
              style={{ marginTop: 14 }}
            />
          </Animated.View>
        </Overlay>
      ) : null}

      {intro ? (
        <Overlay back="rgba(30,20,60,0.5)">
          <Animated.View entering={ZoomIn.duration(250)} style={styles.card}>
            <Text style={[T.h2, { textAlign: "center" }]}>New to Lexicon Run?</Text>
            <Text style={styles.rule}>
              📖 A coach walks you through one small floor, one tap at a time.
              It takes about a minute, and this run waits for you.
            </Text>
            <Btn
              title="Show me how (1 minute)"
              onPress={onTraining}
              style={{ marginTop: 14 }}
            />
            <Btn
              title="I know how to play"
              kind="light"
              onPress={() => {
                markIntroSeen();
                setIntro(false);
              }}
              style={{ marginTop: 10 }}
            />
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}

function Stat({
  label,
  value,
  hot,
}: {
  label: string;
  value: string;
  hot?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <Text
        numberOfLines={2}
        style={[styles.statValue, value.length > 8 && { fontSize: 13, textAlign: "center" }, hot && { color: C.good }]}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** Your relics as a row of icons (tap one to read it). */
function RelicStrip({
  run,
  onPress,
}: {
  run: Run;
  onPress: (r: RelicKey) => void;
}) {
  return (
    <View style={styles.relics}>
      {Array.from({ length: MAX_RELICS }, (_, i) => {
        const k = run.relics[i];
        return k ? (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={`${RELICS[k].name}: ${RELICS[k].text}`}
            onPress={() => onPress(k)}
            style={({ pressed }) => [
              styles.relic,
              { transform: [{ scale: pressed ? 0.92 : 1 }] },
            ]}
          >
            <RelicPic relic={k} size={36} />
          </Pressable>
        ) : (
          <View key={`e${i}`} style={[styles.relic, styles.relicEmpty]} />
        );
      })}
    </View>
  );
}

function RelicInfo({
  relic,
  onClose,
  onSell,
}: {
  relic: RelicKey;
  onClose: () => void;
  onSell?: () => void;
}) {
  const r = RELICS[relic];
  return (
    <Overlay back="rgba(30,20,60,0.45)">
      <Animated.View entering={ZoomIn.duration(200)} style={styles.card}>
        <View style={{ alignItems: "center" }}>
          <RelicPic relic={relic} size={96} />
        </View>
        <Text style={[T.h2, { textAlign: "center" }]}>{r.name}</Text>
        <Text style={[T.body, { textAlign: "center", marginVertical: 10 }]}>
          {r.text}
        </Text>
        {onSell ? (
          <Btn
            title={`Sell for 💰 ${Math.floor(r.price / 2)}`}
            kind="light"
            onPress={onSell}
          />
        ) : null}
        <Btn title="Close" onPress={onClose} style={{ marginTop: 10 }} />
      </Animated.View>
    </Overlay>
  );
}

function ScorePop({ pop, onDone }: { pop: Pop; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1500);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <View pointerEvents="none" style={styles.popWrap}>
      <Animated.View entering={ZoomIn.springify()} style={styles.pop}>
        <Text style={styles.popWord}>{pop.word.toUpperCase()}</Text>
        <Text style={styles.popPts}>+{pop.points}</Text>
        {pop.notes.slice(0, 3).map((n) => (
          <Text key={n} style={styles.popNote}>
            {n}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

function Note({ text }: { text: string }) {
  return (
    <View pointerEvents="none" style={styles.noteWrap}>
      <Animated.Text entering={FadeInDown.duration(160)} style={styles.note}>
        {text}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  score: {
    fontFamily: FONT.bold,
    fontSize: 22,
    color: C.accent,
    minWidth: 44,
    textAlign: "right",
  },
  goal: { fontFamily: FONT.bold, fontSize: 18, color: C.ink, minWidth: 44 },
  bar: {
    flex: 1,
    height: 16,
    borderRadius: 8,
    backgroundColor: "rgba(108,63,209,0.14)",
    overflow: "hidden",
  },
  fill: { height: 16, borderRadius: 8 },
  barShine: {
    position: "absolute",
    left: 6,
    right: 6,
    top: 3,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  chips: { flexDirection: "row", gap: 4, marginTop: 3 },
  chip: {
    fontFamily: FONT.semi,
    fontSize: 13,
    color: C.ink,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
    overflow: "hidden",
  },
  shelf: {
    height: 12,
    borderRadius: 6,
    marginTop: 6,
    backgroundColor: "#A8743E",
    borderTopWidth: 3,
    borderTopColor: "#C99458",
    boxShadow: "0 4px 0 #7A4F22",
  },
  guardian: {
    marginTop: 8,
    backgroundColor: "rgba(214,69,69,0.1)",
    borderColor: "rgba(214,69,69,0.45)",
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  twistRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 8 },
  twistChip: { fontFamily: FONT.bold, fontSize: 13, color: "#3B2F5C", backgroundColor: "#ECE6FA", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  bossChip: { backgroundColor: "#3B2F5C", color: "#FFD86B" },
  hurryChip: { backgroundColor: "#FCE3E1", color: "#B3261E" },
  newsCard: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 22, width: "88%", maxWidth: 420 },
  newTag: { alignSelf: "center", fontFamily: FONT.bold, fontSize: 12, color: "#FFFFFF", backgroundColor: C.accent, paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999, overflow: "hidden", marginBottom: 6, letterSpacing: 1 },
  guardianText: {
    fontFamily: FONT.semi,
    fontSize: 14,
    color: "#9E2B2B",
    textAlign: "center",
  },
  relics: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 10,
  },
  relic: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 2px 0 rgba(60,40,90,0.15)",
  },
  relicEmpty: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: "rgba(108,63,209,0.2)",
    borderStyle: "dashed",
    boxShadow: "none",
  },
  tray: {
    width: "100%",
    borderRadius: 18,
    backgroundColor: "#FFFBEF",
    borderWidth: 2,
    borderColor: "#E3CF9E",
    boxShadow: "inset 0 2px 6px rgba(120,90,40,0.15), 0 2px 0 rgba(120,90,40,0.12)",
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
  },
  trayHint: { fontFamily: FONT.semi, fontSize: 15, color: C.soft },
  preview: {
    fontFamily: FONT.semi,
    fontSize: 15,
    textAlign: "center",
    marginVertical: 4,
  },
  hand: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 6,
  },
  played: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
    marginTop: 10,
  },
  playedWord: {
    fontFamily: FONT.semi,
    fontSize: 13,
    color: C.ink,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 10,
    paddingVertical: 3,
    paddingHorizontal: 8,
    overflow: "hidden",
  },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
  popWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  pop: {
    backgroundColor: "rgba(42,34,56,0.88)",
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  popWord: {
    fontFamily: FONT.bold,
    fontSize: 22,
    color: "#FFFFFF",
    letterSpacing: 2,
  },
  popPts: { fontFamily: FONT.bold, fontSize: 40, color: C.gold },
  popNote: { fontFamily: FONT.semi, fontSize: 13, color: "#E6DCFF" },
  noteWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "42%",
    alignItems: "center",
  },
  note: {
    backgroundColor: "rgba(42,34,56,0.9)",
    color: "#FFFFFF",
    fontFamily: FONT.semi,
    fontSize: 15,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    overflow: "hidden",
    maxWidth: "86%",
    textAlign: "center",
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 28,
    padding: 20,
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    boxShadow: "0 10px 30px rgba(40,20,80,0.25)",
  },
  endWrap: { flexGrow: 1, justifyContent: "center", paddingTop: 34, paddingBottom: 10 },
  ribbon: {
    alignSelf: "center",
    marginTop: -40,
    marginBottom: 6,
    borderRadius: 16,
    overflow: "hidden",
    paddingHorizontal: 22,
    paddingVertical: 10,
    boxShadow: "0 5px 0 rgba(40,20,90,0.35)",
  },
  ribbonText: {
    fontFamily: FONT.bold,
    fontSize: 20,
    color: "#FFFFFF",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.2)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },
  gift: { borderColor: C.accent, backgroundColor: "rgba(108,63,209,0.08)" },
  big: {
    fontFamily: FONT.bold,
    fontSize: 48,
    color: C.accent,
    textAlign: "center",
    marginTop: 6,
  },
  coins: {
    fontFamily: FONT.bold,
    fontSize: 22,
    color: "#B07415",
    textAlign: "center",
    marginTop: 8,
  },
  statRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  stat: {
    flex: 1,
    backgroundColor: "rgba(108,63,209,0.07)",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  statValue: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  done: {
    backgroundColor: "rgba(31,157,107,0.1)",
    borderColor: C.good,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  doneTitle: {
    fontFamily: FONT.bold,
    fontSize: 15,
    color: C.good,
    textAlign: "center",
  },
  doneText: {
    fontFamily: FONT.body,
    fontSize: 13,
    color: C.ink,
    textAlign: "center",
  },
  rule: {
    fontFamily: FONT.body,
    fontSize: 15,
    color: C.ink,
    marginTop: 10,
    lineHeight: 21,
  },
  label: {
    fontFamily: FONT.semi,
    fontSize: 14,
    color: C.soft,
    textAlign: "center",
  },
  shopGrid: { gap: 10, justifyContent: "space-between" },
  offer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 12,
    boxShadow: "0 3px 0 rgba(60,40,90,0.12)",
  },
  offerName: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  offerText: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  buy: {
    backgroundColor: C.gold,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minWidth: 64,
    alignItems: "center",
  },
  buyText: { fontFamily: FONT.bold, fontSize: 15, color: "#3A2A12" },
  nextBox: {
    marginTop: 18,
    backgroundColor: "rgba(108,63,209,0.08)",
    borderRadius: 18,
    padding: 14,
  },
  nextTitle: {
    fontFamily: FONT.bold,
    fontSize: 17,
    color: C.ink,
    textAlign: "center",
  },
  nextText: {
    fontFamily: FONT.body,
    fontSize: 14,
    color: C.soft,
    textAlign: "center",
    marginTop: 4,
  },
});

/** The bright banner that sits on the top edge of a result card. */
function Ribbon({ text, gold }: { text: string; gold?: boolean }) {
  return (
    <Animated.View entering={ZoomIn.springify()} style={styles.ribbon}>
      <LinearGradient
        colors={gold ? ["#F6C453", "#D08A1E"] : ["#9A73F0", C.accent, "#4E2A9E"]}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
      />
      <Text style={styles.ribbonText} numberOfLines={1} adjustsFontSizeToFit>
        {text}
      </Text>
    </Animated.View>
  );
}
