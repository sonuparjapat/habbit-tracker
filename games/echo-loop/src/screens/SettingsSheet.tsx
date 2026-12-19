import Constants from 'expo-constants';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ADS_ENABLED } from '../ads';
import { Btn, T } from '../components/ui';
import { syncMusic } from '../sound';
import { CONTROL_MODES } from '../components/Controls';
import { resetProgress, updateSettings, useSave, type Toggle } from '../store';
import { C, FONT } from '../theme';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/echo-loop/privacy';

const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'Calm, mysterious background music' },
  { key: 'sound', label: 'Sound effects', hint: 'Steps, plates and rewinds' },
  { key: 'vibration', label: 'Vibration', hint: 'Gentle buzz on rewinds and wins' },
  { key: 'symbols', label: 'Colour-blind symbols', hint: 'Show a shape (● ▲ ■) on every plate and door' },
];

/** Settings, how to play and privacy, sliding up over any screen. */
export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const save = useSave();
  const insets = useSafeAreaInsets();

  const toggle = (key: Toggle, value: boolean) => {
    updateSettings({ [key]: value });
    if (key === 'music') syncMusic();
  };

  const confirmReset = () =>
    Alert.alert('Reset all progress?', 'Your levels, stars and streak will be cleared. Settings stay as they are.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetProgress },
    ]);

  return (
    <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close settings" />
      <Animated.View entering={SlideInDown.duration(260)} style={[styles.sheet, { paddingBottom: insets.bottom + 20, paddingLeft: insets.left + 22, paddingRight: insets.right + 22 }]}>
        <ScrollView>
          <Text style={T.h2}>Settings</Text>
          <Text style={[styles.label, { marginTop: 14 }]}>Controls</Text>
          <Text style={T.body}>{CONTROL_MODES.find((m) => m.key === save.settings.controls)?.hint}</Text>
          <View style={styles.modes} accessibilityRole="radiogroup">
            {CONTROL_MODES.map((m) => {
              const on = save.settings.controls === m.key;
              return (
                <Pressable
                  key={m.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`Controls: ${m.label}`}
                  onPress={() => updateSettings({ controls: m.key })}
                  style={[styles.mode, on ? styles.modeOn : null]}>
                  <Text style={[styles.modeText, { color: on ? '#FFFFFF' : C.soft }]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {ROWS.map((r) => (
            <View key={r.key} style={styles.row}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.label}>{r.label}</Text>
                <Text style={T.body}>{r.hint}</Text>
              </View>
              <Switch
                value={save.settings[r.key]}
                onValueChange={(v) => toggle(r.key, v)}
                trackColor={{ true: C.accent, false: '#4A4390' }}
                thumbColor="#FFFFFF"
                {...({ activeThumbColor: "#FFFFFF" } as object)} // web preview only: keep the knob white like on Android
                accessibilityLabel={r.label}
              />
            </View>
          ))}
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.label}>Play sideways</Text>
              <Text style={T.body}>The screen turns only when you choose (here or with the phone button), never by itself, so tilting to play is safe.</Text>
            </View>
            <Switch
              value={save.settings.screen === 'sideways'}
              onValueChange={(v) => updateSettings({ screen: v ? 'sideways' : 'upright' })}
              trackColor={{ true: C.accent, false: '#4A4390' }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Play sideways"
            />
          </View>

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>How to play</Text>
          <Text style={[T.body, styles.para]}>
            You are the glowing blue blob. Each loop lasts a fixed number of ticks (the bar under the title). Every step takes one tick. Move with buttons, a joystick, swipes or by tilting the phone (choose above).{'\n\n'}Press Rewind and your
            run is saved as an echo: next loop it repeats your exact moves while you play again.{'\n\n'}A coloured plate opens the doors of its colour, but only
            while someone stands on it. So send an echo to hold a plate, and walk through the open door yourself. Reach the star ★ to win.{'\n\n'}Par is the fewest
            loops possible: solve a room in par loops, without a hint, for three stars. Undo takes back one tick, or removes the last echo. Hard rooms need
            more echoes working together.
          </Text>

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>Privacy</Text>
          <Text style={[T.body, styles.para]}>
            {ADS_ENABLED
              ? 'Your progress is saved only on this phone and is removed if you uninstall the game. Ads are provided by Google AdMob; the privacy policy explains what that involves and your choices.'
              : 'Your progress is saved only on this phone and is removed if you uninstall the game. This version collects no data.'}
          </Text>
          <Pressable onPress={() => Linking.openURL(PRIVACY_URL).catch(() => {})} accessibilityRole="link">
            <Text style={styles.link}>Read the privacy policy</Text>
          </Pressable>

          <Btn title="Reset progress" kind="light" onPress={confirmReset} style={{ marginTop: 24 }} />
          <Btn title="Done" onPress={onClose} style={{ marginTop: 12 }} />
          <Text style={[T.body, { textAlign: 'center', marginTop: 16, fontSize: 13 }]}>
            Echo Loop {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
          </Text>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  modes: { flexDirection: 'row', gap: 6, marginTop: 10, marginBottom: 6 },
  mode: { flex: 1, paddingVertical: 10, borderRadius: 14, backgroundColor: C.cardLight, alignItems: 'center' },
  modeOn: { backgroundColor: C.accent },
  modeText: { fontFamily: FONT.semi, fontSize: 14 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,30,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.bgBottom, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, maxHeight: '88%' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#3A3380' },
  label: { fontFamily: FONT.semi, fontSize: 18, color: C.ink },
  para: { marginTop: 6, lineHeight: 22 },
  link: { fontFamily: FONT.semi, fontSize: 16, color: C.accent, marginTop: 8, paddingVertical: 8 },
});
