import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { play, vibrate } from '../sound';
import { C, FONT } from '../theme';
import { Backdrop, bandHeight } from './Backdrop';

/** Every menu screen: the night laboratory, with a shelf of glasses along the bottom, and safe margins. */
export function Screen({ children, style, scene = 'calm' }: { children: ReactNode; style?: StyleProp<ViewStyle>; scene?: 'home' | 'calm' }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[C.bgTop, C.bgBottom]} style={{ flex: 1 }}>
      <Backdrop home={scene === 'home'} />
      <View style={[{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 6 + bandHeight(scene === 'home'), paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }, style]}>{children}</View>
    </LinearGradient>
  );
}

/** Big rounded glossy button. */
export function Btn({ title, sub, onPress, kind = 'primary', disabled, style }: { title: string; sub?: string; onPress: () => void; kind?: 'primary' | 'light'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.btn, primary && !disabled ? styles.primary : styles.light, { transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      <LinearGradient colors={disabled ? ['#3A5F62', '#23454A', '#183439'] : primary ? [C.accentLight, C.accent, C.accentDark] : ['#26818A', '#0F4650']} locations={primary || disabled ? [0, 0.55, 1] : undefined} style={StyleSheet.absoluteFill} />
      <View style={styles.shine} />
      <Text style={[styles.btnText, { color: disabled ? '#B4CCCB' : '#FFFFFF' }]}>{title}</Text>
      {sub ? <Text style={[styles.btnSub, { color: primary ? '#FFFFFF' : C.soft }]}>{sub}</Text> : null}
    </Pressable>
  );
}

/** Small round button with a symbol and a spoken label (for screen readers). */
export function IconBtn({ icon, label, onPress, badge, disabled }: { icon: string; label: string; onPress: () => void; badge?: string; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.icon, { opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
      <LinearGradient colors={['#26818A', '#0F4650']} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} />
      <Text style={styles.iconText}>{icon}</Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A dimmed layer with a centred card. It scrolls, so tall cards still fit on a phone held sideways. */
export function Overlay({ children, back = 'rgba(2,18,22,0.8)' }: { children: ReactNode; back?: string }) {
  return (
    <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, { backgroundColor: back }]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 18, paddingTop: 34 }}>{children}</ScrollView>
    </Animated.View>
  );
}

/** A little stat tile for result cards. */
export function Stat({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, good && { color: C.good }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export const T = StyleSheet.create({
  title: { fontFamily: FONT.bold, fontSize: 40, color: C.ink, textAlign: 'center' },
  h2: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  body: { fontFamily: FONT.body, fontSize: 16, color: C.soft },
});

const styles = StyleSheet.create({
  btn: { borderRadius: 22, paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center', minHeight: 54, justifyContent: 'center', overflow: 'hidden' },
  shine: { position: 'absolute', left: 12, right: 12, top: 4, height: '40%', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)' },
  primary: { backgroundColor: C.accent, boxShadow: '0 6px 0 #1C5208, 0 10px 18px rgba(0,0,0,0.3)' },
  light: { backgroundColor: C.card, boxShadow: '0 4px 0 rgba(0,0,0,0.4)' },
  btnText: { fontFamily: FONT.bold, fontSize: 20 },
  btnSub: { fontFamily: FONT.body, fontSize: 14, marginTop: 2 },
  icon: { width: 50, height: 50, borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(0,0,0,0.4)' },
  iconText: { fontSize: 22, color: C.ink, fontFamily: FONT.bold },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 12 },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: 6, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  statValue: { fontFamily: FONT.bold, fontSize: 19, color: '#FFFFFF' },
  statLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
});
