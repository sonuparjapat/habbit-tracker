import Constants from 'expo-constants';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ADS_ENABLED } from '../ads';
import { Btn, T } from '../components/ui';
import { syncMusic } from '../sound';
import { resetProgress, updateSettings, useSave, type Settings } from '../store';
import { C, FONT } from '../theme';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/alibi/privacy';

type Toggle = Exclude<keyof Settings, 'screen'>; // the on/off switches
const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'Quiet mystery music' },
  { key: 'sound', label: 'Sound effects', hint: 'Pencil marks and solved cases' },
  { key: 'vibration', label: 'Vibration', hint: 'Gentle buzz on taps' },
  { key: 'autoCross', label: 'Auto-cross', hint: 'A ✓ crosses out the rest of its row and column' },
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
    Alert.alert('Reset all progress?', 'Your solved cases, stars, rank and daily streak will be cleared. Settings stay as they are.', [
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

          <Text style={[T.h2, { marginTop: 22, fontSize: 20 }]}>How to play</Text>
          <Btn title="Play the training case" sub="A coach walks you through it (1 minute)" onPress={onTraining} style={{ marginTop: 10 }} />
          <Text style={[T.body, styles.para]}>
            Something precious has been stolen. Everyone in the case was in a different room and carried a different item, and one of them is the
            thief. Every clue is true, except the ones marked 🤥: they come from a witness who always lies, so the opposite is true.{'\n\n'}Tap a square in the grid to mark ✕ (no), tap again for ✓ (yes), and again to clear it. Combine facts across
            the grids: if a person was in a room, whatever you know about that room’s item is true of theirs. Tap a clue to cross it off.{'\n\n'}When
            you know who, where and with what, press Accuse. Solve with no hints and no wrong accusation for three stars. A hint shows the next logical step,
            or a wrong mark. Every case can be solved by logic alone, with exactly one answer.{'\n\n'}Every fifth case is Hard. The daily case is the same
            for everyone, with a harder one on Sundays.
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
            Alibi {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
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
  link: { fontFamily: FONT.semi, fontSize: 16, color: C.accent, marginTop: 8, paddingVertical: 8 },
});
