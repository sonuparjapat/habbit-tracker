import Animated, { FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { play, vibrate } from '../sound';
import { C, FONT } from '../theme';

/** Warm festive background behind every screen, respecting the phone's notch and home bar. */
export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[C.bgTop, C.bgBottom]} style={{ flex: 1 }}>
      <View style={[{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12, paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }, style]}>{children}</View>
    </LinearGradient>
  );
}

/** Menu layout that follows the phone's rotation: upright, the picture sits above the buttons; sideways, they sit side by side. */
export function Split({ hero, actions }: { hero: ReactNode; actions: ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (width > height)
    return (
      <View style={{ flex: 1, flexDirection: 'row', gap: 20 }}>
        <View style={{ flex: 1 }}>{hero}</View>
        <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 6 }}>
          {actions}
        </ScrollView>
      </View>
    );
  return (
    <>
      {hero}
      {actions}
    </>
  );
}

/** True when the phone is held sideways. */
export function useWide() {
  const { width, height } = useWindowDimensions();
  return width > height;
}

/**
 * Game layout that follows the phone's rotation. Upright: `before`, the board, then `after`, top to bottom.
 * Sideways: the board takes the left side and everything else is stacked on the right.
 */
export function Sides({ before, board, after }: { before: ReactNode; board: ReactNode; after: ReactNode }) {
  const wide = useWide();
  if (!wide)
    return (
      <>
        {before}
        {board}
        {after}
      </>
    );
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: 16 }}>
      <View style={{ flex: 1.15 }}>{board}</View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 4 }}>
        {before}
        {after}
      </ScrollView>
    </View>
  );
}

/** A dimmed layer with a centred card. It scrolls, so tall cards still fit on a phone held sideways. */
export function Overlay({ children, back = 'rgba(20,32,52,0.45)', behind }: { children: ReactNode; back?: string; behind?: ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, { backgroundColor: back }]}>
      {behind}
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>{children}</ScrollView>
    </Animated.View>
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
      <Text style={[styles.btnText, { color: primary ? '#FFFFFF' : C.ink }]}>{title}</Text>
      {sub ? <Text style={[styles.btnSub, { color: primary ? '#FFE6D6' : C.soft }]}>{sub}</Text> : null}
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
  btn: { borderRadius: 22, paddingVertical: 16, paddingHorizontal: 22, alignItems: 'center', minHeight: 56, justifyContent: 'center' },
  primary: { backgroundColor: C.accent, boxShadow: '0 6px 0 #7F1F10' },
  light: { backgroundColor: C.card, boxShadow: '0 4px 0 rgba(90,40,20,0.18)' },
  btnText: { fontFamily: FONT.bold, fontSize: 20 },
  btnSub: { fontFamily: FONT.body, fontSize: 14, marginTop: 2 },
  icon: { width: 52, height: 52, borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(90,40,20,0.18)' },
  iconText: { fontSize: 22, color: C.ink, fontFamily: FONT.bold },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 12 },
});
