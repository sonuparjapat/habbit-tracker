/** Pieces shared by several screens. */
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { amountOf, LEVELS, minutesOf, type Step, type Workout } from '../engine/workouts';
import { useSave } from '../store';
import { C, FONT, KIND } from '../theme';
import { moveOf } from '../trainer/library';
import type { Move, Muscle } from '../trainer/moves';
import { Thumb } from './TrainerView';
import { Icon, Row, T, Tap } from './ui';

export const MUSCLE: Record<Muscle, string> = { legs: 'Legs', glutes: 'Glutes', core: 'Core', chest: 'Chest', shoulders: 'Shoulders', arms: 'Arms', back: 'Back' };

/** Three little bars: how hard it is. */
export function Hard({ level }: { level: number }) {
  return (
    <View accessible accessibilityLabel={`Level: ${LEVELS[level - 1]}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
      {[1, 2, 3].map((n) => (
        <View key={n} style={{ width: 5, height: 5 + n * 4, borderRadius: 2, backgroundColor: n <= level ? C.gold : 'rgba(255,255,255,0.2)' }} />
      ))}
    </View>
  );
}
export function WorkoutRow({ w, onPress }: { w: Workout; onPress: () => void }) {
  const s = useSave(), k = KIND[w.section], main = w.steps[Math.min(w.steps.length - 1, Math.floor(w.steps.length / 3))];
  return (
    <Tap onPress={onPress} label={`${w.name}, ${minutesOf(w)} minutes`} style={st.row}>
      <LinearGradient colors={[k.from, k.to]} style={st.stripe} />
      <Thumb id={main.id} trainer={s.trainer} size={76} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={T.h3}>{w.name}</Text>
        <Text style={T.small} numberOfLines={1}>{w.sub}</Text>
        <Row style={{ gap: 12, marginTop: 3 }}>
          <Text style={[T.small, { color: C.ink, fontFamily: FONT.semi }]}>{minutesOf(w)} min</Text>
          <Hard level={w.level} />
        </Row>
      </View>
      <Icon name="chevron-right" color={C.soft} />
    </Tap>
  );
}
export function MoveRow({ m, note, onPress, on }: { m: Move; note?: string; onPress: () => void; on?: boolean }) {
  const s = useSave();
  return (
    <Tap onPress={onPress} label={m.name} on={on} style={[st.row, on && { borderColor: C.good }]}>
      <Thumb id={m.id} trainer={s.trainer} size={64} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={T.h3}>{m.name}</Text>
        <Text style={T.small}>{note ?? m.muscles.map((x) => MUSCLE[x]).join(', ')}</Text>
      </View>
      {s.liked.includes(m.id) ? <Icon name="heart" size={20} color={C.accent} /> : null}
      <Icon name={on === undefined ? 'chevron-right' : on ? 'check-circle' : 'plus-circle-outline'} color={on ? C.good : C.soft} />
    </Tap>
  );
}
/** The exercises of a workout, each once, with "3 × 12 reps". */
export function StepList({ steps, onMove }: { steps: Step[]; onMove: (id: string) => void }) {
  const list = new Map<string, { sets: number; amount: string; both: boolean }>();
  for (const s of steps) {
    const have = list.get(s.id);
    if (s.other && have) have.both = true;
    else if (have) have.sets++;
    else list.set(s.id, { sets: 1, amount: amountOf(s), both: false });
  }
  return (
    <>
      {[...list].map(([id, x]) => (
        <MoveRow key={id} m={moveOf(id)} note={`${x.sets > 1 ? `${x.sets} × ` : ''}${x.amount}${x.both ? ', each side' : ''}`} onPress={() => onMove(id)} />
      ))}
    </>
  );
}
const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 22, padding: 10, paddingRight: 14, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
});
