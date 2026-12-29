import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { play, vibrate } from '../sound';
import { C, FONT } from '../theme';

export function Icon({ name, size = 24, color = C.ink }: { name: string; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name as ComponentProps<typeof MaterialCommunityIcons>['name']} size={size} color={color} />;
}
/** Everything that can be pressed: a tap sound, a small vibration and a little squeeze. */
export function Tap({ onPress, children, style, label, on, disabled }: { onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string; on?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={on === undefined ? undefined : { selected: on }}
      disabled={disabled}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [style, { opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      {children}
    </Pressable>
  );
}
/** A page that scrolls, with safe margins and an optional title row with a back arrow. */
export function Page({ children, title, onBack, right, bottom = 24 }: { children: ReactNode; title?: string; onBack?: () => void; right?: ReactNode; bottom?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[C.bg2, C.bg]} locations={[0, 0.5]} style={{ flex: 1 }}>
      {title ? (
        <View style={[S.head, { paddingTop: insets.top + 8, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 }]}>
          {onBack ? <IconBtn icon="arrow-left" label="Back" onPress={onBack} /> : null}
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[T.h1, { flex: 1 }]}>{title}</Text>
          {right}
        </View>
      ) : null}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: title ? 6 : insets.top + 10, paddingBottom: insets.bottom + bottom, paddingLeft: insets.left + 16, paddingRight: insets.right + 16, gap: 14, width: '100%', maxWidth: 720, alignSelf: 'center' }}>{children}</ScrollView>
    </LinearGradient>
  );
}
export function IconBtn({ icon, label, onPress, on, big, color = C.ink, disabled }: { icon: string; label: string; onPress: () => void; on?: boolean; big?: boolean; color?: string; disabled?: boolean }) {
  return (
    <Tap onPress={onPress} label={label} on={on} disabled={disabled} style={[S.icon, big && { width: 58, height: 58, borderRadius: 29 }, on && { backgroundColor: C.accent }]}>
      <Icon name={icon} size={big ? 30 : 24} color={on ? C.dark : color} />
    </Tap>
  );
}
/** The big action button, in the colours of the kind of training. */
export function Btn({ title, onPress, icon, from = C.accent, to = C.accent2, quiet, disabled, style }: { title: string; onPress: () => void; icon?: string; from?: string; to?: string; quiet?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Tap onPress={onPress} disabled={disabled} label={title} style={[S.btn, quiet && { backgroundColor: C.card2 }, style]}>
      {quiet ? null : <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
      {icon ? <Icon name={icon} size={24} color={quiet ? C.ink : C.dark} /> : null}
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: FONT.bold, fontSize: 19, color: quiet ? C.ink : C.dark, flexShrink: 1 }}>{title}</Text>
    </Tap>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[S.card, style]}>{children}</View>;
}
/** A small choice pill. */
export function Chip({ text, on, onPress, icon }: { text: string; on: boolean; onPress: () => void; icon?: string }) {
  return (
    <Tap onPress={onPress} label={text} on={on} style={[S.chip, on && { backgroundColor: C.ink, borderColor: C.ink }]}>
      {icon ? <Icon name={icon} size={18} color={on ? C.dark : C.soft} /> : null}
      <Text style={{ fontFamily: FONT.semi, fontSize: 15, color: on ? C.dark : C.soft }}>{text}</Text>
    </Tap>
  );
}
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>{children}</View>;
export const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
/** One big choice in a list, with a tick when chosen. */
export function Choice({ title, sub, on, onPress, icon }: { title: string; sub?: string; on: boolean; onPress: () => void; icon?: string }) {
  return (
    <Tap onPress={onPress} label={title} on={on} style={[S.choice, on && { borderColor: C.accent, backgroundColor: C.card2 }]}>
      {icon ? <Icon name={icon} size={28} color={on ? C.accent : C.soft} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={T.h3}>{title}</Text>
        {sub ? <Text style={T.small}>{sub}</Text> : null}
      </View>
      <Icon name={on ? 'check-circle' : 'circle-outline'} color={on ? C.accent : C.soft} />
    </Tap>
  );
}
export const T = StyleSheet.create({
  big: { fontFamily: FONT.black, fontSize: 38, lineHeight: 42, color: C.ink },
  h1: { fontFamily: FONT.black, fontSize: 27, color: C.ink },
  h2: { fontFamily: FONT.bold, fontSize: 21, color: C.ink },
  h3: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  body: { fontFamily: FONT.body, fontSize: 16, lineHeight: 23, color: C.soft },
  small: { fontFamily: FONT.body, fontSize: 14, lineHeight: 19, color: C.soft },
});
const S = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 8 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(28,35,80,0.85)' },
  btn: { minHeight: 58, borderRadius: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  card: { backgroundColor: C.card, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: C.line, gap: 10, overflow: 'hidden' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, paddingHorizontal: 15, borderRadius: 21, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, minHeight: 64, borderRadius: 20, borderWidth: 2, borderColor: 'transparent', backgroundColor: C.card },
});
