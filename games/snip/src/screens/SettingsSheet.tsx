import Constants from 'expo-constants';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ADS_ENABLED } from '../ads';
import { Btn, IconBtn, T } from '../components/ui';
import { syncMusic } from '../sound';
import { resetProgress, updateSettings, useSave, type Settings } from '../store';
import { C, FONT } from '../theme';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/snip/privacy';

type Toggle = Exclude<keyof Settings, 'screen'>; // the on/off switches
const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'A calm craft-table tune' },
  { key: 'sound', label: 'Sound effects', hint: 'Folding, punching and right answers' },
  { key: 'vibration', label: 'Vibration', hint: 'A tap when you punch and answer' },
  { key: 'fast', label: 'Fast folding', hint: 'The paper folds and opens twice as fast' },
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
    Alert.alert('Reset all progress?', 'Your levels, stars, papers, records and daily streak will be cleared. Settings stay as they are.', [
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
                trackColor={{ true: C.accent, false: '#5A4680' }}
                thumbColor="#FFFFFF"
                accessibilityLabel={r.label}
              />
            </View>
          ))}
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
            A sheet of paper is folded, then punched. Work out how it looks when it opens: tap the holes, pick the right picture, find the right
            folding, or punch the paper yourself to make a pattern.{'\n\n'}
            The trick: undo the folds one at a time, the last one first. Every fold is a mirror, so each hole gets a twin on the other side of
            the line, but only where there really was a second layer.{'\n\n'}
            You have 3 hearts, and a wrong answer costs one. All papers right gives three stars. A peek opens one fold for a moment and costs one
            star. Every tenth level is a boss with a burning fuse; each failed try makes the fuse burn more slowly.{'\n\n'}
            Every puzzle has exactly one right answer: the paper really is folded and opened by the game.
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
            Snip {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
          </Text>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,18,30,0.45)', justifyContent: 'flex-end' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sheet: { backgroundColor: '#2E1B52', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, maxHeight: '88%' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  label: { fontFamily: FONT.semi, fontSize: 18, color: C.ink },
  para: { marginTop: 6, lineHeight: 22 },
  choice: { marginTop: 8, padding: 12, borderRadius: 16, backgroundColor: C.card, borderWidth: 2, borderColor: 'rgba(255,255,255,0.14)' },
  choiceOn: { backgroundColor: C.accentDark, borderColor: C.accentLight },
  link: { fontFamily: FONT.semi, fontSize: 16, color: C.lime, marginTop: 8, paddingVertical: 8 },
});
