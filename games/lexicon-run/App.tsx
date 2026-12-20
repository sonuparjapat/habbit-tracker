import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { HomeScreen } from './src/screens/HomeScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { RelicsScreen } from './src/screens/RelicsScreen';
import { RunScreen } from './src/screens/RunScreen';
import { TrainingScreen } from './src/screens/TrainingScreen';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { initSound, syncMusic } from './src/sound';
import { lockScreen } from './src/screen';
import { getSave, isLoaded, loadSave, startRun, useSave } from './src/store';
import { C } from './src/theme';

type Route = { name: 'home' } | { name: 'relics' } | { name: 'library' } | { name: 'run'; key: number } | { name: 'training'; key: number };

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
      if (route.name !== 'home') return setRoute({ name: 'home' }), true; // the run is saved after every move
      return false;
    });
    return () => sub.remove();
  }, [route, settingsOpen]);

  const openRun = () => setRoute({ name: 'run', key: Date.now() });
  const openTraining = () => {
    setSettingsOpen(false);
    setRoute({ name: 'training', key: Date.now() });
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: C.bgBottom }}>
        <ErrorBoundary onReset={() => setRoute({ name: 'home' })}>
        {!ready ? null : route.name === 'home' ? (
          <HomeScreen onRun={openRun} onRelics={() => setRoute({ name: 'relics' })} onSettings={() => setSettingsOpen(true)} onTraining={openTraining} onLibrary={() => setRoute({ name: 'library' })} />
        ) : route.name === 'library' ? (
          <LibraryScreen onBack={() => setRoute({ name: 'home' })} />
        ) : route.name === 'relics' ? (
          <RelicsScreen onBack={() => setRoute({ name: 'home' })} />
        ) : route.name === 'training' ? (
          <TrainingScreen
            key={route.key}
            onHome={() => setRoute({ name: 'home' })}
            onStart={() => {
              // continue a run in progress, or start a fresh one
              if (!getSave().run) startRun(false);
              openRun();
            }}
          />
        ) : (
          // `key` gives every run a fresh screen (no leftover picks or cards)
          <RunScreen
            key={route.key}
            onHome={() => setRoute({ name: 'home' })}
            onTraining={openTraining}
            onNewRun={(daily) => {
              startRun(daily);
              openRun();
            }}
          />
        )}
        {settingsOpen && ready ? <SettingsSheet onClose={() => setSettingsOpen(false)} onTraining={openTraining} /> : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
