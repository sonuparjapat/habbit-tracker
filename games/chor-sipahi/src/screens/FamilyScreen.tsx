import { useEffect, useMemo, useState } from 'react';
import { Image, Alert, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Chit } from '../components/Chit';
import { Confetti } from '../components/Confetti';
import { Btn, IconBtn, Screen, T } from '../components/ui';
import { CHOR, dealRoles, MANTRI, RAJA, scoreRound, seatOf, SIPAHI, type Role } from '../engine/chor';
import { FAMILY_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { setNames, useSave } from '../store';
import { C, FONT, ROLE_LOOK } from '../theme';

type Step = 'setup' | 'pass' | 'peek' | 'announce' | 'accuse' | 'result' | 'final';
const ROUND_CHOICES = [4, 8, 12];

/**
 * Family game: four real people, one phone. The phone deals secret chits (pass it round, look, hide), shows the Raja
 * and the Mantri, lets the Mantri accuse, then reveals everything and keeps the score. The bluffing happens out loud.
 */
export function FamilyScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const [names, setLocalNames] = useState(save.names);
  const [rounds, setRounds] = useState(8);
  const [step, setStep] = useState<Step>('setup');
  const [round, setRound] = useState(0);
  const [who, setWho] = useState(0); // whose turn to look at their chit
  const [roles, setRoles] = useState<Role[]>([0, 1, 2, 3]);
  const [guess, setGuess] = useState<number | null>(null);
  const [points, setPoints] = useState<number[]>([0, 0, 0, 0]);
  const [found, setFound] = useState(false);
  const [totals, setTotals] = useState([0, 0, 0, 0]);
  const [looking, setLooking] = useState(false);

  const inGame = step !== 'setup' && step !== 'final';
  const leave = () => {
    if (!inGame) return onBack();
    if (Platform.OS === 'web') return onBack();
    Alert.alert('Leave this game?', 'The scores of this game will be lost.', [
      { text: 'Keep playing', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: onBack },
    ]);
  };

  useEffect(() => {
    // Back button in the middle of a game asks first, so nobody loses a game by accident
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!inGame) return false;
      leave();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inGame]);

  const nm = (s: number) => names[s]?.trim() || `Player ${s + 1}`;
  const suspects = useMemo(() => [seatOf(roles, SIPAHI), seatOf(roles, CHOR)].sort((a, b) => a - b), [roles]);
  const rajaSeat = seatOf(roles, RAJA);
  const mantriSeat = seatOf(roles, MANTRI);

  const deal = (r: number) => {
    setRoles(dealRoles(Date.now() + r * 7919 + Math.floor(Math.random() * 1e6)));
    setRound(r);
    setWho(0);
    setGuess(null);
    setLooking(false);
    setStep('pass');
  };

  const start = () => {
    setNames(names);
    setTotals([0, 0, 0, 0]);
    deal(0);
  };

  const accuse = (seat: number) => {
    const { points: p, correct } = scoreRound(roles, seat);
    setGuess(seat);
    setPoints(p);
    setFound(correct);
    setTotals((t) => t.map((v, i) => v + p[i]));
    setStep('result');
    play('drum');
    vibrate.tap();
    setTimeout(() => play(correct ? 'win' : 'wrong'), 450);
  };

  const order = [0, 1, 2, 3].sort((a, b) => totals[b] - totals[a]);

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={leave} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>Family game</Text>
          {step !== 'setup' && step !== 'final' ? (
            <Text style={T.body}>
              Round {round + 1} of {rounds}
            </Text>
          ) : null}
        </View>
        <View style={{ width: 52 }} />
      </View>

      {step === 'setup' ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 16, gap: 12 }}>
          <Text style={[T.body, { textAlign: 'center' }]}>
            Four people, one phone. Pass the phone round so each player secretly peeks at their chit, then bluff and question each other out loud!
          </Text>
          {names.map((n, i) => (
            <View key={i} style={styles.nameRow}>
              <Image source={FAMILY_ART[i]} style={{ width: 52, height: 52 }} />
              <TextInput
                value={n}
                maxLength={14}
                accessibilityLabel={`Name of player ${i + 1}`}
                onChangeText={(t) => setLocalNames((all) => all.map((x, k) => (k === i ? t : x)))}
                style={styles.input}
                placeholder={`Player ${i + 1}`}
                placeholderTextColor="#9A7C6C"
              />
            </View>
          ))}
          <Text style={[T.h2, { fontSize: 18, marginTop: 8 }]}>How many rounds?</Text>
          <View style={styles.chips}>
            {ROUND_CHOICES.map((r) => (
              <Pressable
                key={r}
                accessibilityRole="button"
                accessibilityState={{ selected: rounds === r }}
                accessibilityLabel={`${r} rounds`}
                onPress={() => {
                  play('tap');
                  setRounds(r);
                }}
                style={[styles.chip, rounds === r ? styles.chipOn : null]}>
                <Text style={[styles.chipText, rounds === r ? { color: '#FFFFFF' } : null]}>{r}</Text>
              </Pressable>
            ))}
          </View>
          <Btn title="Deal the chits" onPress={start} style={{ marginTop: 10 }} />
        </ScrollView>
      ) : null}

      {step === 'pass' ? (
        <View style={styles.center}>
          <Text style={styles.big}>Pass the phone to</Text>
          <Text style={[styles.bigName]}>{nm(who)}</Text>
          <Chit role={null} faceUp={false} width={110} />
          <Text style={[T.body, { textAlign: 'center', marginVertical: 18 }]}>Everyone else look away! Only {nm(who)} may see the next screen.</Text>
          <Btn
            title={`I am ${nm(who)}: show my chit`}
            onPress={() => {
              setLooking(true);
              setStep('peek');
              play('flip');
            }}
          />
        </View>
      ) : null}

      {step === 'peek' ? (
        <View style={styles.center}>
          <Text style={styles.big}>{nm(who)}, you are…</Text>
          <Chit role={roles[who]} faceUp={looking} width={150} />
          <Text style={[styles.roleLine, { marginTop: 18 }]}>{ROLE_LOOK[roles[who]].line}</Text>
          <Text style={[T.body, { textAlign: 'center', marginTop: 8, marginBottom: 20 }]}>
            {roles[who] === CHOR
              ? 'Keep it secret! Bluff when the Mantri asks.'
              : roles[who] === SIPAHI
                ? 'Keep it secret! Tell the truth, but the Chor will lie.'
                : roles[who] === MANTRI
                  ? 'You will have to find the Chor. Question the others!'
                  : 'You will be announced to everyone.'}
          </Text>
          <Btn
            title={who < 3 ? `Hide it and pass to ${nm(who + 1)}` : 'Hide it. Everyone has looked!'}
            onPress={() => {
              setLooking(false);
              if (who < 3) {
                setWho(who + 1);
                setStep('pass');
              } else setStep('announce');
            }}
          />
        </View>
      ) : null}

      {step === 'announce' ? (
        <View style={styles.center}>
          <Text style={styles.big}>Everybody, look up!</Text>
          <View style={{ flexDirection: 'row', gap: 22, marginVertical: 20 }}>
            <View style={{ alignItems: 'center' }}>
              <Chit role={RAJA} faceUp width={90} />
              <Text style={styles.annName}>{nm(rajaSeat)}</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Chit role={MANTRI} faceUp width={90} />
              <Text style={styles.annName}>{nm(mantriSeat)}</Text>
            </View>
          </View>
          <Text style={[T.body, { textAlign: 'center', marginBottom: 6 }]}>
            {nm(rajaSeat)} is the Raja and orders: &ldquo;{nm(mantriSeat)}, find the Chor!&rdquo;
          </Text>
          <Text style={[T.body, { textAlign: 'center', marginBottom: 22 }]}>
            {nm(mantriSeat)}, question the other two out loud. One is the Sipahi (honest), one is the Chor (lying!).
          </Text>
          <Btn title="I have decided" onPress={() => setStep('accuse')} />
        </View>
      ) : null}

      {step === 'accuse' ? (
        <View style={styles.center}>
          <Text style={styles.big}>{nm(mantriSeat)}, who is the Chor?</Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 24, alignSelf: 'stretch' }}>
            {suspects.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={`Accuse ${nm(s)}`}
                onPress={() => accuse(s)}
                style={({ pressed }) => [styles.accuse, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                <Image source={FAMILY_ART[s]} style={{ width: 92, height: 92 }} />
                <Text style={styles.accuseName} numberOfLines={1}>
                  {nm(s)}
                </Text>
                <Text style={styles.accuseCta}>Is the Chor</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {step === 'result' ? (
        <ScrollView contentContainerStyle={{ paddingVertical: 12, alignItems: 'center' }}>
          <Animated.Text entering={FadeIn} style={[styles.big, { textAlign: 'center', paddingHorizontal: 8 }]}>
            {found ? `✅ ${nm(mantriSeat)} found the Chor!` : `❌ Wrong! ${nm(seatOf(roles, CHOR))} was the Chor and steals 800.`}
          </Animated.Text>
          <View style={styles.grid}>
            {[0, 1, 2, 3].map((s) => (
              <View key={s} style={styles.resCell}>
                <Chit role={roles[s]} faceUp width={64} glow={guess === s} />
                <Text style={styles.annName} numberOfLines={1}>
                  {nm(s)}
                </Text>
                <Text style={[styles.delta, { color: points[s] >= 800 ? C.good : points[s] === 0 ? C.bad : C.soft }]}>+{points[s]}</Text>
                <Text style={T.body}>Total {totals[s]}</Text>
              </View>
            ))}
          </View>
          <Btn
            title={round + 1 >= rounds ? 'Final result' : 'Next round'}
            onPress={() => {
              if (round + 1 >= rounds) {
                setStep('final');
                play('win');
                vibrate.win();
              } else deal(round + 1);
            }}
            style={{ alignSelf: 'stretch', marginTop: 8 }}
          />
        </ScrollView>
      ) : null}

      {step === 'final' ? (
        <View style={styles.center}>
          <Confetti />
          <Animated.Text entering={ZoomIn} style={{ fontSize: 70 }}>
            🏆
          </Animated.Text>
          <Text style={styles.big}>{totals[order[0]] === totals[order[1]] ? 'A tie at the top!' : `${nm(order[0])} wins!`}</Text>
          <View style={{ alignSelf: 'stretch', marginVertical: 18 }}>
            {order.map((s, i) => (
              <View key={s} style={styles.rankRow}>
                <Text style={styles.rankName}>
                  {i + 1}. {nm(s)}
                </Text>
                <Text style={styles.rankName}>{totals[s]}</Text>
              </View>
            ))}
          </View>
          <Btn title="Play again" onPress={() => { setTotals([0, 0, 0, 0]); deal(0); }} />
          <Btn title="Menu" kind="light" onPress={onBack} style={{ marginTop: 10 }} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  big: { fontFamily: FONT.bold, fontSize: 26, color: C.ink, textAlign: 'center', marginBottom: 12 },
  bigName: { fontFamily: FONT.bold, fontSize: 38, color: C.accent, marginBottom: 20, textAlign: 'center' },
  roleLine: { fontFamily: FONT.semi, fontSize: 20, color: C.ink, textAlign: 'center' },
  annName: { fontFamily: FONT.bold, fontSize: 16, color: C.ink, marginTop: 6, maxWidth: 100, textAlign: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontFamily: FONT.semi, fontSize: 18, color: C.ink, minHeight: 52 },
  chips: { flexDirection: 'row', gap: 10 },
  chip: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, alignItems: 'center', paddingVertical: 12, borderWidth: 2, borderColor: C.paperDark },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { fontFamily: FONT.bold, fontSize: 20, color: C.ink },
  accuse: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 22, alignItems: 'center', paddingVertical: 18, boxShadow: '0 5px 0 rgba(127,31,16,0.35)', borderWidth: 2, borderColor: C.accent },
  accuseName: { fontFamily: FONT.bold, fontSize: 18, color: C.ink, marginTop: 4, maxWidth: 130 },
  accuseCta: { fontFamily: FONT.semi, fontSize: 14, color: C.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18, marginVertical: 16 },
  resCell: { alignItems: 'center', width: 120 },
  delta: { fontFamily: FONT.bold, fontSize: 15 },
  rankRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1DFCB' },
  rankName: { fontFamily: FONT.bold, fontSize: 20, color: C.ink },
});
