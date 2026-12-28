import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT, TILE_SETS } from '../theme';

/**
 * One letter tile: a glossy block in the chosen tile set, the letter, its points in the corner,
 * gold for the rare letters. `set` picks a tile set by number (used for the pictures in the library).
 */
export function Tile({
  ch,
  value,
  size,
  onPress,
  state = 'normal',
  label,
  set,
  fx,
  n,
}: {
  ch: string;
  value: number;
  size: number;
  onPress?: () => void;
  state?: 'normal' | 'picked' | 'swap' | 'hint' | 'ghost';
  label?: string;
  set?: number;
  /** A special tile: gold (word ×2), bomb (with its fuse n), ice (frozen for n words), coin (+3 coins). */
  fx?: 'gold' | 'bomb' | 'ice' | 'coin';
  n?: number;
}) {
  const save = useSave();
  const k = TILE_SETS[set ?? save.tileSet] ?? TILE_SETS[0];
  const rare = 'jkqxz'.includes(ch);
  const shown = ch === 'q' && label === 'qu' ? 'Qu' : ch.toUpperCase();
  const r = size * 0.2;
  const body = (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: r, borderColor: k.edge, boxShadow: `0 ${Math.max(2, size * 0.06)}px 0 ${k.edge}` },
        state === 'picked' && { opacity: 0.28 },
        state === 'swap' && { borderColor: C.bad, borderWidth: 3, transform: [{ translateY: -4 }] },
        state === 'hint' && { borderColor: C.accent, borderWidth: 3, boxShadow: `0 0 12px ${C.accent}` },
        state === 'ghost' && { borderStyle: 'dashed', boxShadow: 'none', borderColor: 'rgba(108,63,209,0.25)' },
      ]}>
      {state === 'ghost' ? null : (
        <>
          <LinearGradient
            colors={fx === 'gold' ? ['#FFE58A', '#F0B429'] : fx === 'bomb' ? ['#FF8A7A', '#D2342B'] : fx === 'coin' ? ['#FFF2B8', '#E9C46A'] : rare ? [k.rareTop, k.rareBottom] : [k.top, k.bottom]}
            style={[StyleSheet.absoluteFill, { borderRadius: r - 2 }]}
          />
          {/* a soft shine across the top makes it look like a polished block */}
          <View style={[styles.shine, { height: size * 0.3, borderTopLeftRadius: r, borderTopRightRadius: r }]} />
          <Text style={[styles.letter, { color: k.ink, fontSize: size * (shown.length > 1 ? 0.4 : 0.52) }]}>{shown}</Text>
          <Text style={[styles.value, { color: fx === 'bomb' ? '#FFFFFF' : k.value, fontSize: Math.max(9, size * 0.2) }]}>{value}</Text>
          {fx === 'ice' ? <View style={[StyleSheet.absoluteFill, styles.ice, { borderRadius: r - 2 }]} /> : null}
          {fx ? <Text style={[styles.badge, { fontSize: Math.max(10, size * 0.24) }]}>{fx === 'gold' ? '⭐' : fx === 'bomb' ? '💣' : fx === 'ice' ? '🧊' : '🪙'}</Text> : null}
          {fx === 'bomb' && n !== undefined ? (
            <View style={[styles.fuse, n <= 1 && { backgroundColor: '#B3261E' }]}>
              <Text style={[styles.fuseText, { fontSize: Math.max(9, size * 0.2) }]}>{n}</Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
  if (!onPress) return body;
  return (
    <Animated.View entering={ZoomIn.duration(180)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${shown}, ${value} points${fx === 'gold' ? ', gold tile' : fx === 'bomb' ? `, bomb, ${n} words left` : fx === 'ice' ? ', frozen' : fx === 'coin' ? ', coin tile' : ''}${state === 'swap' ? ', marked to swap' : ''}`}
        hitSlop={2}
        onPress={() => {
          play('tap');
          vibrate.tap();
          onPress();
        }}
        style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.9 : 1 }, { translateY: pressed ? 2 : 0 }] })}>
        {body}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, overflow: 'hidden' },
  shine: { position: 'absolute', left: 2, right: 2, top: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
  letter: { fontFamily: FONT.bold },
  badge: { position: 'absolute', left: '6%', top: '2%' },
  ice: { backgroundColor: 'rgba(170,220,255,0.62)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  fuse: { position: 'absolute', right: -1, top: -1, minWidth: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: '#3A2A2A', alignItems: 'center' },
  fuseText: { color: '#FFFFFF', fontFamily: FONT.bold },
  value: { position: 'absolute', right: '9%', bottom: '5%', fontFamily: FONT.semi },
});
