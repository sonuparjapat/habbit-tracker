import Constants from 'expo-constants';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ADS_ENABLED } from '../ads';
import { Btn, T } from '../components/ui';
import { syncMusic } from '../sound';
import { resetProgress, updateSettings, useSave, type Settings } from '../store';
import { C, FONT } from '../theme';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/quiltwork/privacy';

type Toggle = Exclude<keyof Settings, 'screen'>; // the on/off switches
const ROWS: { key: Toggle; label: string; hint: string }[] = [
  { key: 'music', label: 'Music', hint: 'Cosy plucked guitar' },
  { key: 'sound', label: 'Sound effects', hint: 'Stitching, buttons and finished quilts' },
  { key: 'vibration', label: 'Vibration', hint: 'Gentle buzz when pieces land' },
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
    Alert.alert('Reset all progress?', 'Your levels, stars, endless best and daily streak will be cleared. Settings stay as they are.', [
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
          <Text style={[T.body, styles.para]}>
            Drag a piece from the tray into the hoop. When a whole row or column is filled, it is stitched away and its squares are free
            again. Pieces can’t be turned.{'\n\n'}Levels: collect every button (a button goes when its row or column is stitched away), or clear the
            whole hoop when the level says so. Some levels give a spare piece you don’t need, some hoops have dark squares that aren’t part of the
            board, and some levels have a clock (run out and you get 25% more time on the next try). Finish with no hints and at most 2 undos for
            three stars. Every fifth level is Hard. Every level is proven solvable.{'\n\n'}Endless: three pieces at a time. Stitch lines for points;
            several lines at once, or clears in a row (combo), score much more. Once per game you can rescue a stuck board with three small pieces.
            {'\n\n'}Daily quilt: the same board and pieces for everyone today.
          </Text>
          <Btn title="Play the training quilt" kind="light" onPress={onTraining} style={{ marginTop: 12 }} />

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
            Quiltwork {Constants.expoConfig?.version ?? ''} · Ajay84sia Studio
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
