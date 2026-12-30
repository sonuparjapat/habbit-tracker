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

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/hill-rush/privacy';

const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'Driving background music' },
  { key: 'sound', label: 'Sound effects', hint: 'Engine, coins and crashes' },
  { key: 'vibration', label: 'Vibration', hint: 'A buzz when you are hit and when you win' },
  { key: 'lowFx', label: 'Smooth mode', hint: 'Fewer decorations (clouds, snow, far hills): choose this if the game feels slow on your phone' },
];

/** Settings, how to play and privacy, sliding up over any screen. */
export function SettingsSheet({ onClose, onLearn }: { onClose: () => void; onLearn: () => void }) {
  const save = useSave();
  const insets = useSafeAreaInsets();

  const toggle = (key: Toggle, value: boolean) => {
    updateSettings({ [key]: value });
    if (key === 'music') syncMusic();
  };

  const confirmReset = () =>
    Alert.alert('Reset all progress?', 'Your coins, cars, upgrades and records will be cleared. Settings stay as they are.', [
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

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>How to play</Text>
          <Btn title="Take a coached drive" sub="Tips appear as you drive (1 minute)" onPress={onLearn} style={{ marginTop: 10 }} />
          <Text style={[T.body, styles.para]}>
            Hold the accelerator pedal (right) to climb hills and the brake pedal (left) to slow down. Rocks and logs are in the way: slow down or get a run-up. In the air, the accelerator tips the nose up and the brake tips it down, so you can land on your wheels.{'\n\n'}Don’t land on your head, and watch your fuel: pick up the red fuel cans. Coins buy upgrades and new cars in the Garage.{'\n\n'}Flips and big jumps earn bonus coins. Each new place opens when you reach a distance in the one before. The daily drive is the same hill for everyone today.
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
            Hill Rush {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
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
