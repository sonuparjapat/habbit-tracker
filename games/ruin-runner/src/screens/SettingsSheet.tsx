import Constants from 'expo-constants';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ADS_ENABLED } from '../ads';
import { Btn, IconBtn, T } from '../components/ui';
import { syncMusic } from '../sound';
import { CONTROL_MODES } from '../components/Controls';
import { resetProgress, updateSettings, useSave, type Settings } from '../store';
import { C, FONT } from '../theme';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/ruin-runner/privacy';

type Toggle = Exclude<keyof Settings, 'controls' | 'screen'>; // the on/off switches
const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'Jungle drums and a flute' },
  { key: 'sound', label: 'Sound effects', hint: 'Jumps, coins, corners and the giant' },
  { key: 'vibration', label: 'Vibration', hint: 'A buzz on hits, corners and the finish' },
  { key: 'lowFx', label: 'Smooth mode', hint: 'Less scenery and fewer sparks, for older phones' },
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
    Alert.alert('Reset all progress?', 'Your levels, stars, coins, heroes, records and daily streak will be cleared. Settings stay as they are.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetProgress },
    ]);

  return (
    <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close settings" />
      <Animated.View entering={SlideInDown.duration(260)} style={[styles.sheet, { paddingBottom: insets.bottom + 20, paddingLeft: insets.left + 22, paddingRight: insets.right + 22 }]}>
        {/* the title and close button stay in view while the list scrolls */}
        <View style={styles.head}>
          <Text style={T.h2}>Settings</Text>
          <IconBtn icon="✕" label="Close settings" onPress={onClose} />
        </View>
        <ScrollView>
          {ROWS.map((r) => (
            <View key={r.key} style={styles.row}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.label}>{r.label}</Text>
                <Text style={T.body}>{r.hint}</Text>
              </View>
              <Switch
                value={save.settings[r.key]}
                onValueChange={(v) => toggle(r.key, v)}
                trackColor={{ true: C.accent, false: '#3A5A58' }}
                thumbColor="#FFFFFF"
                accessibilityLabel={r.label}
              />
            </View>
          ))}
          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>Controls</Text>
          {CONTROL_MODES.map((m) => {
            const on = save.settings.controls === m.key;
            return (
              <Pressable key={m.key} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => updateSettings({ controls: m.key })} style={[styles.choice, on && styles.choiceOn]}>
                <Text style={[styles.label, on && { color: '#FFFFFF' }]}>{m.label}</Text>
                <Text style={[T.body, { fontSize: 14 }, on && { color: '#FFF6E6' }]}>{m.hint}</Text>
              </Pressable>
            );
          })}

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>Screen</Text>
          {(['upright', 'sideways'] as const).map((m) => {
            const on = save.settings.screen === m;
            return (
              <Pressable key={m} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => updateSettings({ screen: m })} style={[styles.choice, on && styles.choiceOn]}>
                <Text style={[styles.label, on && { color: '#FFFFFF' }]}>{m === 'upright' ? 'Upright' : 'Sideways'}</Text>
              </Pressable>
            );
          })}

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>How to play</Text>
          <Text style={[T.body, styles.para]}>
            Your hero never stops running. Swipe left or right to change lane, up to jump and down to slide. Swipe down in the air to land
            fast. At a corner, swipe the way the arrows point.{'\n\n'}
            You have 3 hearts, and each hit or fall costs one. Reach the golden gate for a star, with at most one hit for two, and with no hits
            and enough coins for three. Every tenth level is a boss: leave the red circles and grab every blue orb. After two tries in a row
            that run out of hearts, the next try gives one more. A robot has finished every level with three stars, so every level can be
            done.{'\n\n'}
            Coins buy heroes. Stars open trails. Missions pay extra coins, and every run counts for them, even one you lose.
          </Text>
          <Btn title="Play the coached first run" kind="light" onPress={onTraining} style={{ marginTop: 12 }} />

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
            Ruin Runner {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
          </Text>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,18,30,0.45)', justifyContent: 'flex-end' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sheet: { backgroundColor: '#0D3638', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, maxHeight: '88%' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  label: { fontFamily: FONT.semi, fontSize: 18, color: C.ink },
  para: { marginTop: 6, lineHeight: 22 },
  choice: { marginTop: 8, padding: 12, borderRadius: 16, backgroundColor: C.card, borderWidth: 2, borderColor: 'rgba(255,255,255,0.14)' },
  choiceOn: { backgroundColor: C.accentDark, borderColor: C.accentLight },
  link: { fontFamily: FONT.semi, fontSize: 16, color: C.lime, marginTop: 8, paddingVertical: 8 },
});
