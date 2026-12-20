import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { FamilyScreen } from './src/screens/FamilyScreen';
import { TableScreen, type Puzzle } from './src/screens/TableScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { CourtScreen } from './src/screens/CourtScreen';
import { LevelsScreen } from './src/screens/LevelsScreen';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { initSound, syncMusic } from './src/sound';
import { lockScreen } from './src/screen';
import { isLoaded, loadSave, useSave } from './src/store';
import { C } from './src/theme';

type Route = { name: 'home' } | { name: 'levels' } | { name: 'family' } | { name: 'court' } | { name: 'game'; puzzle: Puzzle; key: number };

// Keep the splash screen up until fonts and the saved game are ready (no blank flash)
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsReady] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const save = useSave(); // re-render once the saved game has loaded
  const ready = fontsReady && isLoaded();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // The game is shown the way the player chose (turn button / Settings), never by the phone's auto-rotate.
  // Until the save has loaded it stays upright, the default.
  const screen = isLoaded() ? save.settings.screen : 'upright';
  const tiltOn = false;
  useEffect(() => {
    lockScreen(screen, tiltOn);
  }, [screen, tiltOn]);

  // Load the saved game and sounds once, then start the music (if it's switched on)
  useEffect(() => {
    initSound();
    loadSave().then(() => syncMusic());
    const sub = AppState.addEventListener('change', (s) => syncMusic(s === 'active'));
    return () => sub.remove();
  }, []);

  // Android back button: close settings, then go back a screen, then leave the app
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsOpen) return setSettingsOpen(false), true;
      if (route.name === 'game') return setRoute({ name: 'levels' }), true;
      if (route.name === 'levels' || route.name === 'family' || route.name === 'court') return setRoute({ name: 'home' }), true;
      return false;
    });
    return () => sub.remove();
  }, [route, settingsOpen]);

  const playLevel = (level: number) => setRoute({ name: 'game', puzzle: { kind: 'level', level }, key: Date.now() });

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: C.bgBottom }}>
        <ErrorBoundary onReset={() => setRoute({ name: 'home' })}>
        {!ready ? null : route.name === 'home' ? (
          <HomeScreen
            onPlay={playLevel}
            onLevels={() => setRoute({ name: 'levels' })}
            onDaily={() => setRoute({ name: 'game', puzzle: { kind: 'daily' }, key: Date.now() })}
            onFamily={() => setRoute({ name: 'family' })}
            onCourt={() => setRoute({ name: 'court' })}
            onSettings={() => setSettingsOpen(true)}
          />
        ) : route.name === 'court' ? (
          <CourtScreen onBack={() => setRoute({ name: 'home' })} />
        ) : route.name === 'family' ? (
          <FamilyScreen onBack={() => setRoute({ name: 'home' })} />
        ) : route.name === 'levels' ? (
          <LevelsScreen onBack={() => setRoute({ name: 'home' })} onPlay={playLevel} />
        ) : (
          // `key` gives every new table a fresh game screen
          <TableScreen key={route.key} puzzle={route.puzzle} onBack={() => setRoute(route.puzzle.kind === 'daily' ? { name: 'home' } : { name: 'levels' })} onNext={playLevel} />
        )}
        {settingsOpen && ready ? <SettingsSheet onClose={() => setSettingsOpen(false)} /> : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
