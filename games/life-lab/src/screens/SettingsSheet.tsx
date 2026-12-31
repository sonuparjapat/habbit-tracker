import Constants from 'expo-constants';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ADS_ENABLED } from '../ads';
import { Btn, IconBtn, T } from '../components/ui';
import { syncMusic } from '../sound';
import { resetProgress, updateSettings, useSave, type Settings } from '../store';
import { C, FONT } from '../theme';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/life-lab/privacy';

type Toggle = Exclude<keyof Settings, 'screen'>; // the on/off switches
const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'A calm laboratory tune' },
  { key: 'sound', label: 'Sound effects', hint: 'Bubbles, growing and crystals' },
  { key: 'vibration', label: 'Vibration', hint: 'A tap when you plant and win' },
  { key: 'fast', label: 'Fast growing', hint: 'The days pass twice as fast' },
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
    Alert.alert('Reset all progress?', 'Your levels, stars, creatures and daily streak will be cleared. Settings stay as they are.', [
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
                trackColor={{ true: C.accent, false: '#3B6B70' }}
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
            Plant your seeds in the marked spots and press GROW. Every day all squares change together:{'\n\n'}
            • A cell with 2 or 3 neighbours lives on. With fewer it is lonely and dies, with more it is squeezed and dies.{'\n'}
            • Where exactly 3 cells meet around an empty square, a new cell is born.{'\n\n'}
            Neighbours are the 8 squares around a cell. The faces help: a happy cell lives tomorrow, a worried one does not, and a small bud shows
            where somebody new is born.{'\n\n'}
            On the last day every golden nest needs a cell. The fewer times you grow, the more stars you get. The microscope looks one day further,
            twice in every level. Every tenth level is a virus boss: no red cell may be left.{'\n\n'}
            Every dish has been solved by the game itself, and it never gives you more seeds than you need.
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
            Life Lab {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
          </Text>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,18,30,0.45)', justifyContent: 'flex-end' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sheet: { backgroundColor: '#0A3640', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, maxHeight: '88%' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  label: { fontFamily: FONT.semi, fontSize: 18, color: C.ink },
  para: { marginTop: 6, lineHeight: 22 },
  choice: { marginTop: 8, padding: 12, borderRadius: 16, backgroundColor: C.card, borderWidth: 2, borderColor: 'rgba(255,255,255,0.14)' },
  choiceOn: { backgroundColor: C.accentDark, borderColor: C.accentLight },
  link: { fontFamily: FONT.semi, fontSize: 16, color: C.lime, marginTop: 8, paddingVertical: 8 },
});
