import Constants from 'expo-constants';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ADS_ENABLED } from '../ads';
import { Btn, T } from '../components/ui';
import { syncMusic } from '../sound';
import { CONTROL_MODES } from '../components/Controls';
import { resetProgress, updateSettings, useSave, type Settings } from '../store';
import { C, FONT } from '../theme';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/park-pro/privacy';

type Toggle = Exclude<keyof Settings, 'screen' | 'controls'>; // the on/off switches
const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'A sunny city groove' },
  { key: 'sound', label: 'Sound effects', hint: 'Scrapes, the reversing beeper and the win chime' },
  { key: 'vibration', label: 'Vibration', hint: 'A buzz when you scrape something' },
];

/** Settings, how to play and privacy, sliding up over any screen. */
export function SettingsSheet({ onClose, onTraining }: { onClose: () => void; onTraining: () => void }) {
  const save = useSave();
  const insets = useSafeAreaInsets();

  const toggle = (key: Toggle, value: boolean) => {
    updateSettings({ [key]: value });
    if (key === 'music') syncMusic();
  };

  const confirmReset = () =>
    Alert.alert('Reset all progress?', 'Your levels, stars, best times and daily streak will be cleared. Settings stay as they are.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetProgress },
    ]);

  return (
    <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close settings" />
      <Animated.View entering={SlideInDown.duration(260)} style={[styles.sheet, { paddingBottom: insets.bottom + 20, paddingLeft: insets.left + 22, paddingRight: insets.right + 22 }]}>
        <ScrollView>
          <Text style={T.h2}>Settings</Text>
          {ROWS.map((r) => (
            <View key={r.key} style={styles.row}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.label}>{r.label}</Text>
                <Text style={T.body}>{r.hint}</Text>
              </View>
              <Switch
                value={save.settings[r.key]}
                onValueChange={(v) => toggle(r.key, v)}
                trackColor={{ true: C.accent, false: '#D6CCBD' }}
                thumbColor="#FFFFFF"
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
              trackColor={{ true: C.accent, false: '#D6CCBD' }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Play sideways"
            />
          </View>

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>Controls</Text>
          {CONTROL_MODES.map((m) => {
            const on = save.settings.controls === m.key;
            return (
              <Pressable key={m.key} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => updateSettings({ controls: m.key })} style={[styles.choice, on && styles.choiceOn]}>
                <Text style={[styles.label, on && { color: '#FFFFFF' }]}>{m.label}</Text>
                <Text style={[T.body, { fontSize: 14 }, on && { color: '#E3F3EA' }]}>{m.hint}</Text>
              </Pressable>
            );
          })}

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>How to play</Text>
          <Text style={[T.body, styles.para]}>
            Drive your red car into the blue bay and stop there, nice and straight. The arrow in the bay shows which way the car must
            face; the yellow ring fills while you stand still, and when it is full you are parked.{'\n\n'}The accelerator pedal drives forwards. The brake pedal stops
            you, then reverses (listen for the beeper). Steer and press a pedal at the same time with two thumbs. Steer with the wheel, arrow buttons or tilt, or pick the joystick and simply point where to drive
            (choose below).{'\n\n'}Touching anything is a scratch. Park with no scratches within the 3-star time for three stars. Every fifth
            level is Hard: three scratches and you start again. Timed levels give 25% more time on every new try. A robot test driver has
            parked every level, so every level can be done.{'\n\n'}Daily lot: the same car park for everyone today.
          </Text>
          <Btn title="Play the coached first level" kind="light" onPress={onTraining} style={{ marginTop: 12 }} />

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
            Park Pro {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
          </Text>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,18,30,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.bgBottom, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, maxHeight: '88%' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E4DACB' },
  label: { fontFamily: FONT.semi, fontSize: 18, color: C.ink },
  para: { marginTop: 6, lineHeight: 22 },
  choice: { marginTop: 8, padding: 12, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#E4DACB' },
  choiceOn: { backgroundColor: C.accent, borderColor: C.accentDark },
  link: { fontFamily: FONT.semi, fontSize: 16, color: C.accent, marginTop: 8, paddingVertical: 8 },
});
