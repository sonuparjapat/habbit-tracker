import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { CaseScreen, type Puzzle } from './src/screens/CaseScreen';
import { CasesScreen } from './src/screens/CasesScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OfficeScreen } from './src/screens/OfficeScreen';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { initSound, syncMusic } from './src/sound';
import { lockScreen } from './src/screen';
import { isLoaded, loadSave, useSave } from './src/store';
import { C } from './src/theme';

type Route = { name: 'home' } | { name: 'cases' } | { name: 'office' } | { name: 'case'; puzzle: Puzzle; key: number };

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
      if (route.name === 'case') return setRoute(route.puzzle.kind === 'case' ? { name: 'cases' } : { name: 'home' }), true;
      if (route.name === 'cases' || route.name === 'office') return setRoute({ name: 'home' }), true;
      return false;
    });
    return () => sub.remove();
  }, [route, settingsOpen]);

  const playCase = (num: number) => setRoute({ name: 'case', puzzle: { kind: 'case', num }, key: Date.now() });
  const playTraining = () => {
    setSettingsOpen(false);
    setRoute({ name: 'case', puzzle: { kind: 'training' }, key: Date.now() });
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: C.bgBottom }}>
        <ErrorBoundary onReset={() => setRoute({ name: 'home' })}>
        {!ready ? null : route.name === 'home' ? (
          <HomeScreen
            onPlay={playCase}
            onCases={() => setRoute({ name: 'cases' })}
            onDaily={() => setRoute({ name: 'case', puzzle: { kind: 'daily' }, key: Date.now() })}
            onSettings={() => setSettingsOpen(true)}
            onTraining={playTraining}
            onOffice={() => setRoute({ name: 'office' })}
          />
        ) : route.name === 'office' ? (
          <OfficeScreen onBack={() => setRoute({ name: 'home' })} />
        ) : route.name === 'cases' ? (
          <CasesScreen onBack={() => setRoute({ name: 'home' })} onPlay={playCase} />
        ) : (
          // `key` gives every case a fresh screen
          <CaseScreen
            key={route.key}
            puzzle={route.puzzle}
            onBack={() => setRoute(route.puzzle.kind === 'case' ? { name: 'cases' } : { name: 'home' })}
            onNext={playCase}
            onTraining={playTraining}
          />
        )}
        {settingsOpen && ready ? <SettingsSheet onClose={() => setSettingsOpen(false)} onTraining={playTraining} /> : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
