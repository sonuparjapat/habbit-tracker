import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../components/Confetti';
import { Grid, type Cell } from '../components/Grid';
import { Btn, IconBtn, Overlay, Screen, T, TurnBtn, useWide } from '../components/ui';
import { accuse, CASES, caseFor, dailyCase, intro, nextHint, reveal, starsFor, type Case, type Marks } from '../engine/alibi';
import { play, vibrate } from '../sound';
import { finishCase, finishDaily, markIntroSeen, progressFor, saveProgress, todayKey, useSave, type Progress } from '../store';
import { C, FONT } from '../theme';

export type Puzzle = { kind: 'case'; num: number } | { kind: 'daily' };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const copy = (p: Progress): Progress => JSON.parse(JSON.stringify(p)) as Progress;

/** One case: read the clues, fill in the grid, then accuse who, where and with what. */
export function CaseScreen({ puzzle, onBack, onNext }: { puzzle: Puzzle; onBack: () => void; onNext: (num: number) => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = useWide();
  // the case itself never changes while this screen is open
  const [c] = useState<Case>(() => (puzzle.kind === 'daily' ? dailyCase(todayKey(), new Date().getDay()) : caseFor(puzzle.num)));
  const [p, setP] = useState<Progress>(() => progressFor(c.id, c.n));
  const [undo, setUndo] = useState<Marks[]>([]);
  const [hint, setHint] = useState<{ cell: Cell; text: string; clue: number | null; wrong: boolean } | null>(null);
  const [accusing, setAccusing] = useState(false);
  const [pick, setPick] = useState<{ who: number; where: number; what: number }>({ who: -1, where: -1, what: -1 });
  const [note, setNote] = useState<string | null>(null);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [solved, setSolved] = useState<{ stars: number; seconds: number } | null>(null);
  const [intro1, setIntro1] = useState(!save.seenIntro);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(true);
  const [story, setStory] = useState(false); // the full story text is shown on tap
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // the clock runs only while you are working on the case (not behind a card, not in the background)
  const running = !solved && !intro1 && !paused && active;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setP((prev) => {
        const next = { ...prev, seconds: prev.seconds + 1 };
        if (next.seconds % 5 === 0) saveProgress(next);
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(
    () => () => {
      if (noteTimer.current) clearTimeout(noteTimer.current);
    },
    [],
  );

  const flash = (text: string) => {
    setNote(text);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 2200);
  };

  const change = (fn: (q: Progress) => void) => {
    const next = copy(p);
    fn(next);
    setP(next);
    saveProgress(next);
  };

  const tap = (cell: Cell) => {
    const n = c.n;
    const i = cell.a * n + cell.b;
    const v = p.marks[cell.g][i];
    const nv = v === 0 ? -1 : v === -1 ? 1 : 0; // empty → ✕ → ✓ → empty
    setUndo((u) => [...u.slice(-49), JSON.parse(JSON.stringify(p.marks)) as Marks]);
    if (hint && hint.cell.g === cell.g && hint.cell.a === cell.a && hint.cell.b === cell.b) setHint(null);
    change((q) => {
      const m = q.marks[cell.g];
      m[i] = nv;
      // auto-cross: a ✓ crosses out the rest of its row and column in that block
      if (nv === 1 && save.settings.autoCross) {
        for (let x = 0; x < n; x++) {
          if (x !== cell.b && m[cell.a * n + x] === 0) m[cell.a * n + x] = -1;
          if (x !== cell.a && m[x * n + cell.b] === 0) m[x * n + cell.b] = -1;
        }
      }
    });
    play(nv === 1 ? 'check' : nv === -1 ? 'cross' : 'tap');
    vibrate.tap();
  };

  const doUndo = () => {
    const last = undo[undo.length - 1];
    if (!last) return;
    setUndo((u) => u.slice(0, -1));
    change((q) => {
      q.marks = last;
    });
    play('tap');
  };

  const askHint = () => {
    const h = nextHint(c, p.marks);
    if (!h) {
      flash('The grid is complete. Time to accuse!');
      return;
    }
    // a wrong mark is pointed out for free; real help costs a star
    if (!h.wrong) change((q) => void (q.hints += 1));
    const m = /^Clue (\d+):/.exec(h.text);
    setHint({ cell: { g: h.g, a: h.a, b: h.b }, text: h.wrong ? h.text : `${h.v === 1 ? '✓' : '✕'} here. ${h.text}`, clue: m ? Number(m[1]) - 1 : null, wrong: h.wrong });
    play('page');
  };

  const submit = () => {
    const res = accuse(c, pick.who, pick.where, pick.what);
    if (res.solved) {
      const stars = starsFor(p.mistakes, p.hints);
      setAccusing(false);
      setHint(null);
      setSolved({ stars, seconds: p.seconds });
      if (puzzle.kind === 'daily') finishDaily(stars, p.seconds);
      else finishCase(puzzle.num, stars, p.seconds);
      play('win');
      vibrate.win();
    } else {
      change((q) => void (q.mistakes += 1));
      play('bad');
      vibrate.bad();
      setWrongMsg(res.right === 2 ? 'Not quite: two of the three are right.' : res.right === 1 ? 'Not quite: only one of the three is right.' : 'None of the three is right. Check the clues again.');
    }
  };

  const share = () => {
    const stars = solved ? '⭐'.repeat(solved.stars) : '';
    const what = puzzle.kind === 'daily' ? `the Alibi daily case (${todayKey()})` : `Alibi case ${c.number}`;
    Share.share({ message: `I solved ${what} in ${clock(solved?.seconds ?? p.seconds)} ${stars}. Can you crack it?` }).catch(() => {});
  };

  // ---------- sizes ----------
  const pad = 16;
  const gridBoxW = wide ? width * 0.5 - pad : width - pad * 2;
  // sideways the grid gets the right-hand side; upright it takes at most about half the height, so the clues stay readable
  const gridBoxH = wide ? height - 95 : (height - 170) * 0.5;
  const units = 2 * c.n + 1.25 + 0.15; // cells across (rooms + items + the row heading)
  const unitsDown = 2 * c.n + 1.25 + 0.15;
  const size = Math.max(24, Math.min(46, Math.floor(gridBoxW / units), Math.floor(gridBoxH / unitsDown)));
  const title = puzzle.kind === 'daily' ? 'Daily case' : `Case ${c.number}`;
  const mode = c.mode === 'hard' ? 'Hard' : c.mode === 'medium' ? 'Medium' : 'Easy';

  const header = (
    <View style={styles.top}>
      <IconBtn icon="‹" label="Back (your progress is saved)" onPress={onBack} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={T.h2} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {c.setting.icon} {mode} · ⏱ {clock(p.seconds)}
          {p.mistakes ? ` · ✕ ${p.mistakes}` : ''}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TurnBtn />
        <IconBtn icon="⏸" label="Pause" onPress={() => setPaused(true)} />
      </View>
    </View>
  );

  const legend = (
    <View style={styles.legend}>
      <Pressable accessibilityRole="button" accessibilityLabel={intro(c)} onPress={() => setStory(!story)}>
        <Text style={styles.story} numberOfLines={story ? undefined : 2}>
          {intro(c)}
        </Text>
      </Pressable>
      <View style={styles.legendRow}>
        {c.suspects.map((s, i) => (
          <View key={i} style={styles.chip}>
            <View style={[styles.dot, { backgroundColor: s.color }]}>
              <Text style={styles.dotText}>{s.initial}</Text>
            </View>
            <Text style={styles.chipText}>{s.name}</Text>
          </View>
        ))}
      </View>
      <View style={styles.legendRow}>
        {c.rooms.map((r, i) => (
          <Text key={i} style={styles.chipText}>
            {r.icon} {r.name}
          </Text>
        ))}
      </View>
      <View style={styles.legendRow}>
        {c.items.map((t, i) => (
          <Text key={i} style={styles.chipText}>
            {t.icon} {t.name}
          </Text>
        ))}
      </View>
    </View>
  );

  const clues = (
    <View style={styles.clues}>
      <Text style={styles.cluesTitle}>Clues · tap one to cross it off</Text>
      {c.texts.map((t, i) => {
        const struck = p.struck.includes(i);
        const lit = hint?.clue === i;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Clue ${i + 1}: ${t}${struck ? ' (crossed off)' : ''}`}
            onPress={() => {
              change((q) => {
                q.struck = struck ? q.struck.filter((x) => x !== i) : [...q.struck, i];
              });
              play('tap');
            }}
            style={[styles.clue, lit && styles.clueLit]}>
            <Text style={styles.clueNum}>{i + 1}</Text>
            <Text style={[styles.clueText, struck && styles.struck]}>{t}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  const tools = (
    <View style={styles.tools}>
      <IconBtn icon="↶" label="Undo" onPress={doUndo} disabled={undo.length === 0} />
      <IconBtn icon="?" label="Hint (costs a star)" onPress={askHint} />
      <Btn
        title="Accuse"
        onPress={() => {
          setWrongMsg(null);
          setAccusing(true);
        }}
        style={{ flex: 1 }}
      />
    </View>
  );

  const hintBox = hint ? (
    <Animated.View entering={FadeInDown.duration(180)} style={[styles.hintBox, hint.wrong && { borderColor: C.bad }]}>
      <Text style={styles.hintText}>{hint.text}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Close hint" hitSlop={10} onPress={() => setHint(null)}>
        <Text style={styles.hintClose}>✕</Text>
      </Pressable>
    </Animated.View>
  ) : null;

  const grid = <Grid c={c} marks={p.marks} hint={hint?.cell ?? null} size={size} onTap={tap} />;

  return (
    <Screen>
      {header}
      {wide ? (
        // sideways: story, clues, hint and buttons on the left; the grid gets the whole height on the right
        <View style={{ flex: 1, flexDirection: 'row', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8, gap: 10 }}>
              {legend}
              {clues}
            </ScrollView>
            {hintBox ? <View style={{ paddingTop: 6 }}>{hintBox}</View> : null}
            {tools}
          </View>
          <View style={{ width: gridBoxW, justifyContent: 'center' }}>{grid}</View>
        </View>
      ) : (
        <>
          {/* upright: the story and clues scroll; the grid stays in place right above the buttons */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8, gap: 10 }} showsVerticalScrollIndicator={false}>
            {legend}
            {clues}
          </ScrollView>
          <View style={{ paddingTop: 8, gap: 6 }}>
            {hintBox}
            {grid}
          </View>
          {tools}
        </>
      )}

      {note ? (
        <View pointerEvents="none" style={styles.noteWrap}>
          <Animated.Text entering={FadeInDown.duration(160)} style={styles.note}>
            {note}
          </Animated.Text>
        </View>
      ) : null}

      {/* who, where, with what */}
      {accusing ? (
        <Overlay back="rgba(20,18,30,0.55)">
          <Animated.View entering={ZoomIn.duration(220)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Make your accusation</Text>
            <Text style={styles.pickLabel}>Who took {c.treasure}?</Text>
            <View style={styles.pickRow}>
              {c.suspects.map((s, i) => (
                <Choice key={i} on={pick.who === i} label={s.name} onPress={() => {
                    setWrongMsg(null);
                    setPick({ ...pick, who: i });
                  }} dot={s.color} />
              ))}
            </View>
            <Text style={styles.pickLabel}>Where were they?</Text>
            <View style={styles.pickRow}>
              {c.rooms.map((r, i) => (
                <Choice key={i} on={pick.where === i} label={`${r.icon} ${r.name}`} onPress={() => {
                    setWrongMsg(null);
                    setPick({ ...pick, where: i });
                  }} />
              ))}
            </View>
            <Text style={styles.pickLabel}>What did they carry?</Text>
            <View style={styles.pickRow}>
              {c.items.map((t, i) => (
                <Choice key={i} on={pick.what === i} label={`${t.icon} ${t.name}`} onPress={() => {
                    setWrongMsg(null);
                    setPick({ ...pick, what: i });
                  }} />
              ))}
            </View>
            {wrongMsg ? (
              <Animated.Text key={p.mistakes} entering={ZoomIn.duration(180)} style={styles.wrong}>
                {wrongMsg}
              </Animated.Text>
            ) : null}
            <Btn title="Accuse!" disabled={pick.who < 0 || pick.where < 0 || pick.what < 0} onPress={submit} style={{ marginTop: 14 }} />
            <Btn title="Keep investigating" kind="light" onPress={() => setAccusing(false)} style={{ marginTop: 10 }} />
            <Text style={[T.body, { textAlign: 'center', fontSize: 13, marginTop: 8 }]}>A wrong accusation costs a star.</Text>
          </Animated.View>
        </Overlay>
      ) : null}

      {/* paused */}
      {paused ? (
        <Overlay back="rgba(20,18,30,0.55)">
          <Animated.View entering={ZoomIn.duration(200)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center', marginBottom: 12 }]}>Paused</Text>
            <Btn title="Resume" onPress={() => setPaused(false)} />
            <Btn
              title="Clear the grid"
              kind="light"
              onPress={() => {
                setUndo((u) => [...u.slice(-49), JSON.parse(JSON.stringify(p.marks)) as Marks]);
                change((q) => {
                  q.marks = { sr: q.marks.sr.map(() => 0), st: q.marks.st.map(() => 0), rt: q.marks.rt.map(() => 0) };
                  q.struck = [];
                });
                setHint(null);
                setPaused(false);
              }}
              style={{ marginTop: 10 }}
            />
            <Btn title="Leave the case" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
            <Text style={[T.body, { textAlign: 'center', fontSize: 13, marginTop: 10 }]}>Your marks are saved, so you can come back any time.</Text>
          </Animated.View>
        </Overlay>
      ) : null}

      {/* solved */}
      {solved ? (
        <Overlay back="rgba(20,18,30,0.6)">
          <Confetti />
          <Animated.View entering={ZoomIn.duration(300)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>Case closed!</Text>
            <Text style={styles.stars}>{'★'.repeat(solved.stars)}<Text style={{ color: C.line }}>{'★'.repeat(3 - solved.stars)}</Text></Text>
            <Text style={styles.reveal}>{reveal(c)}</Text>
            <Text style={[T.body, { textAlign: 'center' }]}>
              Solved in {clock(solved.seconds)}
              {p.mistakes ? ` · ${p.mistakes} wrong accusation${p.mistakes > 1 ? 's' : ''}` : ''}
              {p.hints ? ` · ${p.hints} hint${p.hints > 1 ? 's' : ''}` : ''}
            </Text>
            {solved.stars < 3 ? <Text style={[T.body, { textAlign: 'center', fontSize: 13, marginTop: 4 }]}>Solve with no hints and no wrong accusation for 3 stars.</Text> : null}
            {puzzle.kind === 'case' && puzzle.num < CASES ? <Btn title={`Next case (${puzzle.num + 1})`} onPress={() => onNext(puzzle.num + 1)} style={{ marginTop: 14 }} /> : null}
            <Btn title="Share" kind="light" onPress={share} style={{ marginTop: 10 }} />
            <Btn title={puzzle.kind === 'daily' ? 'Menu' : 'All cases'} kind="light" onPress={onBack} style={{ marginTop: 10 }} />
          </Animated.View>
        </Overlay>
      ) : null}

      {/* first time: how to play */}
      {intro1 ? (
        <Overlay back="rgba(20,18,30,0.55)">
          <Animated.View entering={FadeIn.duration(250)} style={styles.card}>
            <Text style={[T.h2, { textAlign: 'center' }]}>How to solve a case</Text>
            <Text style={styles.rule}>🕵️ Everyone was in a different room and carried a different item. One of them is the thief.</Text>
            <Text style={styles.rule}>📝 Every clue is true. Tap a square in the grid to mark ✕ (no), tap again for ✓ (yes).</Text>
            <Text style={styles.rule}>🔗 Combine facts: if Ava was in the Kitchen and the camera was in the Kitchen, Ava had the camera.</Text>
            <Text style={styles.rule}>⚖️ When you know who, where and with what, press Accuse.</Text>
            <Text style={styles.rule}>⭐ No hints and no wrong accusation for 3 stars. Every case can be solved by logic alone.</Text>
            <Btn
              title="Start investigating"
              onPress={() => {
                markIntroSeen();
                setIntro1(false);
              }}
              style={{ marginTop: 12 }}
            />
          </Animated.View>
        </Overlay>
      ) : null}
    </Screen>
  );
}

function Choice({ on, label, onPress, dot }: { on: boolean; label: string; onPress: () => void; dot?: string }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={() => {
        play('tap');
        onPress();
      }}
      style={[styles.choice, on && styles.choiceOn]}>
      {dot ? <View style={[styles.choiceDot, { backgroundColor: dot }]} /> : null}
      <Text style={[styles.choiceText, on && { color: '#FFFFFF' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  sub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  legend: { backgroundColor: C.paper, borderRadius: 16, padding: 12, gap: 6, borderWidth: 1, borderColor: C.line },
  story: { fontFamily: FONT.body, fontSize: 14, color: C.ink, lineHeight: 20 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dotText: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 11 },
  chipText: { fontFamily: FONT.semi, fontSize: 13, color: C.ink },
  clues: { backgroundColor: C.card, borderRadius: 16, padding: 10, gap: 2 },
  cluesTitle: { fontFamily: FONT.semi, fontSize: 12, color: C.soft, marginBottom: 2, marginLeft: 4 },
  clue: { flexDirection: 'row', gap: 8, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 10 },
  clueLit: { backgroundColor: 'rgba(58,111,216,0.12)' },
  clueNum: { fontFamily: FONT.bold, fontSize: 14, color: C.accent, width: 20, textAlign: 'right' },
  clueText: { flex: 1, fontFamily: FONT.body, fontSize: 15, color: C.ink, lineHeight: 21 },
  struck: { textDecorationLine: 'line-through', color: '#A29C93' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  hintBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#EEF3FF', borderColor: C.hint, borderWidth: 1.5, borderRadius: 14, padding: 10 },
  hintText: { flex: 1, fontFamily: FONT.semi, fontSize: 14, color: C.ink, lineHeight: 19 },
  hintClose: { fontFamily: FONT.bold, fontSize: 16, color: C.soft },
  noteWrap: { position: 'absolute', left: 0, right: 0, top: '40%', alignItems: 'center' },
  note: { backgroundColor: 'rgba(31,36,51,0.92)', color: '#FFFFFF', fontFamily: FONT.semi, fontSize: 15, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 14, overflow: 'hidden', maxWidth: '86%', textAlign: 'center' },
  card: { backgroundColor: C.card, borderRadius: 26, padding: 20, width: '100%', maxWidth: 460, alignSelf: 'center' },
  pickLabel: { fontFamily: FONT.semi, fontSize: 15, color: C.soft, marginTop: 12, marginBottom: 6 },
  pickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#F1ECE3', minHeight: 40 },
  choiceOn: { backgroundColor: C.accent },
  choiceDot: { width: 12, height: 12, borderRadius: 6 },
  choiceText: { fontFamily: FONT.semi, fontSize: 14, color: C.ink },
  stars: { fontSize: 40, color: C.gold, textAlign: 'center', marginVertical: 6, letterSpacing: 4 },
  reveal: { fontFamily: FONT.semi, fontSize: 16, color: C.ink, textAlign: 'center', marginBottom: 8, lineHeight: 22 },
  wrong: { fontFamily: FONT.bold, fontSize: 15, color: C.bad, textAlign: 'center', marginTop: 12 },
  rule: { fontFamily: FONT.body, fontSize: 15, color: C.ink, marginTop: 10, lineHeight: 21 },
});
