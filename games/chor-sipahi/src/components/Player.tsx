import { Image, StyleSheet, Text, View } from 'react-native';
import { MASK_ART, PLAYER_ART } from '../pictures';
import { FONT } from '../theme';

/**
 * A player's portrait. `who` is the sign the engine uses for the player, `face` one of the four faces.
 * `hide`: 'mask' puts the masked-ball mask over the face, 'dark' leaves only a shadow (the candle is out).
 */
export function Player({ who, face = 0, size, hide }: { who: string; face?: number; size: number; hide?: 'mask' | 'dark' }) {
  const art = (PLAYER_ART[who] ?? PLAYER_ART['🙂'])[hide ? 0 : face];
  return (
    <View style={{ width: size, height: size }}>
      <Image source={art} style={[{ width: size, height: size }, hide === 'dark' ? { tintColor: '#2A1826' } : null]} />
      {hide === 'mask' ? <Image source={MASK_ART} style={{ position: 'absolute', left: 0, top: size * 0.02, width: size, height: size }} /> : null}
      {hide === 'dark' ? <Text style={[styles.ask, { fontSize: size * 0.42, lineHeight: size * 0.54, top: size * 0.32 }]}>?</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ask: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: FONT.bold, color: '#FFE7A8' },
});
