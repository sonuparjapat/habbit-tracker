import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Suspect } from '../engine/alibi';
import { PEOPLE_ART, PLACE_ART, SKY, TITLE_ART } from '../pictures';
import { FONT } from '../theme';

/** A suspect: a painted portrait with the hat of their title, on their own colour, with the first letter of the name. */
export function Face({ s, size, badge = true }: { s: Suspect; size: number; badge?: boolean }) {
  const words = s.name.split(' ');
  const first = words[words.length - 1];
  const hat = words.length > 1 ? TITLE_ART[words[0]] : undefined;
  const pic = { position: 'absolute' as const, left: size * 0.03, top: size * 0.05, width: size * 0.94, height: size * 0.94 };
  const b = Math.max(12, size * 0.4);
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.round, { width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(1.5, size * 0.045) }]}>
        <LinearGradient colors={[`${s.color}99`, s.color]} style={StyleSheet.absoluteFill} />
        {PEOPLE_ART[first] ? <Image source={PEOPLE_ART[first]} style={pic} /> : null}
        {hat ? <Image source={hat} style={pic} /> : null}
      </View>
      {badge ? (
        <View style={[styles.badge, { width: b, height: b, borderRadius: b / 2, backgroundColor: s.color }]}>
          <Text style={[styles.letter, { fontSize: b * 0.68, lineHeight: b * 0.92 }]}>{s.initial}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A wide picture of a place under its own sky. Fills the box it is put in; `height` is the height of that box. */
export function Place({ setting, height, dim = false }: { setting: string; height: number; dim?: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }, dim && { opacity: 0.45 }]} pointerEvents="none">
      <LinearGradient colors={SKY[setting] ?? SKY.hotel} style={StyleSheet.absoluteFill} />
      <Image source={PLACE_ART[setting] ?? PLACE_ART.hotel} style={{ width: height * 4.29, height }} />
    </View>
  );
}

const styles = StyleSheet.create({
  round: { overflow: 'hidden', borderColor: '#FFFFFF', backgroundColor: '#FFFFFF', boxShadow: '0 2px 4px rgba(40,25,15,0.35)' },
  badge: { position: 'absolute', right: -2, bottom: -2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FFFFFF' },
  letter: { color: '#FFFFFF', fontFamily: FONT.bold, textAlign: 'center', includeFontPadding: false },
});
