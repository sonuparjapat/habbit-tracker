import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { play, vibrate } from '../sound';
import { C, FONT } from '../theme';
import { Backdrop } from './Backdrop';

/** Warm festive background behind every screen, respecting the phone's notch and home bar. */
/** Every screen: the background colour, the scenery (`home` shows the full scene, others a calm one) and safe margins. */
export function Screen({ children, style, scene = 'calm' }: { children: ReactNode; style?: StyleProp<ViewStyle>; scene?: 'home' | 'calm' }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[C.bgTop, C.bgBottom]} style={{ flex: 1 }}>
      <Backdrop home={scene === 'home'} />
      <View style={[{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12, paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }, style]}>{children}</View>
    </LinearGradient>
  );
}

/** Big rounded button. */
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
      style={({ pressed }) => [styles.btn, primary ? styles.primary : styles.light, { opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      {/* glossy face: a gradient with a soft shine across the top */}
      <LinearGradient colors={primary ? ['#FFA25C', '#F2621F', '#C8460C'] : ['#2E4AA0', '#1A2B63']} style={[StyleSheet.absoluteFill, { borderRadius: 22 }]} />
      <View style={styles.shine} />
      <Text style={[styles.btnText, { color: primary ? '#FFFFFF' : C.ink }]}>{title}</Text>
      {sub ? <Text style={[styles.btnSub, { color: primary ? '#FFE3D1' : C.soft }]}>{sub}</Text> : null}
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
      <Text style={styles.iconText}>{icon}</Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export const T = StyleSheet.create({
  title: { fontFamily: FONT.bold, fontSize: 40, color: C.ink, textAlign: 'center' },
  h2: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  body: { fontFamily: FONT.body, fontSize: 16, color: C.soft },
});

const styles = StyleSheet.create({
  btn: { borderRadius: 22, paddingVertical: 16, paddingHorizontal: 22, alignItems: 'center', minHeight: 56, justifyContent: 'center', overflow: 'hidden' },
  shine: { position: 'absolute', left: 12, right: 12, top: 4, height: '40%', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.13)' },
  primary: { backgroundColor: C.btn, boxShadow: '0 6px 0 #6E2505' },
  light: { backgroundColor: C.card, boxShadow: '0 4px 0 rgba(0,0,0,0.35)' },
  btnText: { fontFamily: FONT.bold, fontSize: 20 },
  btnSub: { fontFamily: FONT.body, fontSize: 14, marginTop: 2 },
  icon: { width: 52, height: 52, borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(0,0,0,0.35)' },
  iconText: { fontSize: 22, color: C.ink, fontFamily: FONT.bold },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 12 },
});
