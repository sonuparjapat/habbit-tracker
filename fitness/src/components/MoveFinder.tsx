/** Search and filter all exercises. Used by the Train page and when adding to my plan. */
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { canDo, isMany } from '../engine/workouts';
import { useSave } from '../store';
import { C, FONT, KIND } from '../theme';
import { MOVES } from '../trainer/library';
import type { Muscle, Section } from '../trainer/moves';
import { MoveRow, MUSCLE } from './parts';
import { Btn, Chip, Icon, T, Wrap } from './ui';

const PAGE = 24; // rows shown at once, so the list opens fast
type Filter = Muscle | 'liked' | 'many' | 'can' | null;
export function MoveFinder({ kind: fixed, onMove, chosen }: { kind?: Section | 'all'; onMove: (id: string) => void; chosen?: string[] }) {
  const s = useSave();
  const [own, setOwn] = useState<Section | 'all'>('all');
  const [filter, setFilter] = useState<Filter>(null);
  const [text, setText] = useState('');
  const [rows, setRows] = useState(PAGE);
  const kind = fixed ?? own, word = text.trim().toLowerCase();
  const list = MOVES.filter((m) => {
    if (kind !== 'all' && m.section !== kind) return false;
    if (word && !m.name.toLowerCase().includes(word)) return false;
    if (filter === 'liked') return s.liked.includes(m.id);
    if (filter === 'many') return isMany(m);
    if (filter === 'can') return canDo(m, s.tools);
    return !filter || m.muscles.includes(filter);
  });
  const pick = (f: Filter) => {
    setFilter(filter === f ? null : f);
    setRows(PAGE);
  };
  return (
    <>
      <View style={st.search}>
        <Icon name="magnify" color={C.soft} />
        <TextInput value={text} onChangeText={(t) => { setText(t); setRows(PAGE); }} placeholder="Find an exercise" placeholderTextColor={C.soft} style={st.input} accessibilityLabel="Find an exercise" />
      </View>
      {fixed ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {(['all', 'home', 'gym', 'yoga', 'stretch'] as const).map((x) => <Chip key={x} text={x === 'all' ? 'All' : KIND[x].name} on={own === x} onPress={() => { setOwn(x); setRows(PAGE); }} />)}
        </ScrollView>
      )}
      <Wrap>
        <Chip text="Many muscles" icon="star-four-points" on={filter === 'many'} onPress={() => pick('many')} />
        {(Object.keys(MUSCLE) as Muscle[]).map((m) => <Chip key={m} text={MUSCLE[m]} on={filter === m} onPress={() => pick(m)} />)}
        <Chip text="My equipment" on={filter === 'can'} onPress={() => pick('can')} />
        <Chip text="Favourites" icon="heart" on={filter === 'liked'} onPress={() => pick('liked')} />
      </Wrap>
      <Text style={T.small}>{list.length} {list.length === 1 ? 'exercise' : 'exercises'}</Text>
      {list.slice(0, rows).map((m) => <MoveRow key={m.id} m={m} on={chosen?.includes(m.id)} onPress={() => onMove(m.id)} />)}
      {list.length > rows ? <Btn quiet title={`Show more (${list.length - rows})`} onPress={() => setRows(rows + PAGE)} /> : null}
      {list.length ? null : <Text style={T.body}>{filter === 'liked' ? 'Press the heart on an exercise to keep it here.' : 'Nothing found. Try another word.'}</Text>}
    </>
  );
}
const st = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, height: 52 },
  input: { flex: 1, fontFamily: FONT.body, fontSize: 17, color: C.ink, height: 52 },
});
