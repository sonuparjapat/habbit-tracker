import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { play, vibrate } from '../sound';
import { C, FONT } from '../theme';

/** One letter tile: the letter, its points in the corner, gold for the rare letters. */
export function Tile({
  ch,
  value,
  size,
  onPress,
  state = 'normal',
  label,
}: {
  ch: string;
  value: number;
  size: number;
  onPress?: () => void;
  state?: 'normal' | 'picked' | 'swap' | 'hint' | 'ghost';
  label?: string;
}) {
  const rare = 'jkqxz'.includes(ch);
  const shown = ch === 'q' && label === 'qu' ? 'Qu' : ch.toUpperCase();
  const body = (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.2, backgroundColor: rare ? C.rare : C.tile },
        state === 'picked' && { opacity: 0.28 },
        state === 'swap' && { borderColor: C.bad, borderWidth: 3, transform: [{ translateY: -4 }] },
        state === 'hint' && { borderColor: C.accent, borderWidth: 3 },
        state === 'ghost' && { backgroundColor: 'transparent', borderStyle: 'dashed', boxShadow: 'none' },
      ]}>
      {state === 'ghost' ? null : (
        <>
          <Text style={[styles.letter, { fontSize: size * (shown.length > 1 ? 0.4 : 0.52) }]}>{shown}</Text>
          <Text style={[styles.value, { fontSize: Math.max(9, size * 0.2) }]}>{value}</Text>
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
        style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.92 : 1 }] })}>
        {body}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.tileEdge, boxShadow: '0 3px 0 #C8A86A' },
  letter: { fontFamily: FONT.bold, color: C.tileInk },
  value: { position: 'absolute', right: '9%', bottom: '5%', fontFamily: FONT.semi, color: '#8A6A3A' },
});
