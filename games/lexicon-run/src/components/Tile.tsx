import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { BADGE_ART, FROST_ART, RARE_ART, SPECIAL_ART, TILE_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT, TILE_SETS } from '../theme';

/**
 * One letter tile: a painted block of the chosen material (ivory, marble, jade …), the letter, its points in the corner,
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
  const kind = TILE_SETS[set ?? save.tileSet] ? (set ?? save.tileSet) : 0;
  const k = TILE_SETS[kind];
  const rare = 'jkqxz'.includes(ch);
  const shown = ch === 'q' && label === 'qu' ? 'Qu' : ch.toUpperCase();
  const r = size * 0.2;
  const body = (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: r },
        state === 'picked' && { opacity: 0.28 },
        state === 'swap' && { borderColor: C.bad, borderWidth: 3, transform: [{ translateY: -4 }] },
        state === 'hint' && { borderColor: C.accent, borderWidth: 3, boxShadow: `0 0 12px ${C.accent}` },
        state === 'ghost' && { borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(108,63,209,0.25)' },
      ]}>
      {state === 'ghost' ? null : (
        <>
          <Image source={fx && fx !== 'ice' ? SPECIAL_ART[fx] : (rare ? RARE_ART : TILE_ART)[kind]} style={[styles.block, { width: size, height: size }]} />
          <Text style={[styles.letter, { color: fx && fx !== 'ice' ? (fx === 'bomb' ? '#FFFFFF' : '#3A2A12') : k.ink, marginTop: -size * 0.07, fontSize: size * (shown.length > 1 ? 0.4 : 0.52) }]}>{shown}</Text>
          <Text style={[styles.value, { color: fx === 'bomb' ? '#FFFFFF' : fx && fx !== 'ice' ? '#7A5600' : k.value, fontSize: Math.max(9, size * 0.2) }]}>{value}</Text>
          {fx === 'ice' ? <Image source={FROST_ART} style={[styles.block, { width: size, height: size }]} /> : null}
          {fx ? <Image source={BADGE_ART[fx]} style={[styles.badge, { width: size * 0.36, height: size * 0.36 }]} /> : null}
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
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  block: { position: 'absolute', left: 0, top: 0 },
  letter: { fontFamily: FONT.bold },
  badge: { position: 'absolute', left: '3%', top: '2%' },
  fuse: { position: 'absolute', right: -1, top: -1, minWidth: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: '#3A2A2A', alignItems: 'center' },
  fuseText: { color: '#FFFFFF', fontFamily: FONT.bold },
  value: { position: 'absolute', right: '12%', bottom: '13%', fontFamily: FONT.semi },
});
