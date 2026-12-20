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
}: {
  ch: string;
  value: number;
  size: number;
  onPress?: () => void;
  state?: 'normal' | 'picked' | 'swap' | 'hint' | 'ghost';
  label?: string;
  set?: number;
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
          <LinearGradient colors={rare ? [k.rareTop, k.rareBottom] : [k.top, k.bottom]} style={[StyleSheet.absoluteFill, { borderRadius: r - 2 }]} />
          {/* a soft shine across the top makes it look like a polished block */}
          <View style={[styles.shine, { height: size * 0.3, borderTopLeftRadius: r, borderTopRightRadius: r }]} />
          <Text style={[styles.letter, { color: k.ink, fontSize: size * (shown.length > 1 ? 0.4 : 0.52) }]}>{shown}</Text>
          <Text style={[styles.value, { color: k.value, fontSize: Math.max(9, size * 0.2) }]}>{value}</Text>
        </>
      )}
    </View>
  );
  if (!onPress) return body;
  return (
    <Animated.View entering={ZoomIn.duration(180)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${shown}, ${value} points${state === 'swap' ? ', marked to swap' : ''}`}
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
  value: { position: 'absolute', right: '9%', bottom: '5%', fontFamily: FONT.semi },
});
