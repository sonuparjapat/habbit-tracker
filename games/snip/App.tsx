import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Suspense, lazy, useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import type { Mode } from './src/screens/GameScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LevelsScreen } from './src/screens/LevelsScreen';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { lockScreen } from './src/screen';
import { loadSkia } from './src/skia';
import { initSound, syncMusic } from './src/sound';
import { isLoaded, loadSave, useSave } from './src/store';
import { C } from './src/theme';

type Route = { name: 'home' } | { name: 'levels' } | { name: 'papers' } | { name: 'studio' } | { name: 'game'; mode: Mode; key: number };

// These screens draw with Skia, which must be ready first (in the browser preview it is fetched)
const GameScreen = lazy(() =>
  loadSkia()
    .then(() => import('./src/screens/GameScreen'))
    .then((m) => ({ default: m.GameScreen })),
);

const PapersScreen = lazy(() =>
  loadSkia()
    .then(() => import('./src/screens/PapersScreen'))
    .then((m) => ({ default: m.PapersScreen })),
);
const StudioScreen = lazy(() =>
  loadSkia()
    .then(() => import('./src/screens/StudioScreen'))
    .then((m) => ({ default: m.StudioScreen })),
);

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
  useEffect(() => {
    lockScreen(screen);
  }, [screen]);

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
      if (route.name === 'game') return setRoute(route.mode.kind === 'level' ? { name: 'levels' } : { name: 'home' }), true;
      if (route.name !== 'home') return setRoute({ name: 'home' }), true;
      return false;
    });
    return () => sub.remove();
  }, [route, settingsOpen]);

  const play = (mode: Mode) => setRoute({ name: 'game', mode, key: Date.now() });
  // How to play: the coached first level
  const learn = () => {
    setSettingsOpen(false);
    play({ kind: 'level', num: 1, coach: true });
  };

  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <View style={{ flex: 1, backgroundColor: C.bgTop }}>
        <ErrorBoundary onReset={() => setRoute({ name: 'home' })}>
          {!ready ? null : route.name === 'home' ? (
            <HomeScreen
              onPlay={(num) => play({ kind: 'level', num })}
              onLevels={() => setRoute({ name: 'levels' })}
              onDaily={() => play({ kind: 'daily' })}
              onRush={() => play({ kind: 'rush' })}
              onStudio={() => setRoute({ name: 'studio' })}
              onPapers={() => setRoute({ name: 'papers' })}
              onSettings={() => setSettingsOpen(true)}
              onLearn={learn}
            />
          ) : route.name === 'levels' ? (
            <LevelsScreen onBack={() => setRoute({ name: 'home' })} onPlay={(num) => play({ kind: 'level', num })} />
          ) : route.name === 'papers' ? (
            <Suspense fallback={null}>
              <PapersScreen onBack={() => setRoute({ name: 'home' })} />
            </Suspense>
          ) : route.name === 'studio' ? (
            <Suspense fallback={null}>
              <StudioScreen onBack={() => setRoute({ name: 'home' })} />
            </Suspense>
          ) : (
            // `key` gives every new game a fresh game screen
            <Suspense fallback={null}>
              <GameScreen
                key={route.key}
                mode={route.mode}
                onBack={() => setRoute({ name: 'home' })}
                onLevel={(num) => play({ kind: 'level', num })}
                onLevels={() => setRoute({ name: 'levels' })}
                onPapers={() => setRoute({ name: 'papers' })}
              />
            </Suspense>
          )}
          {settingsOpen && ready ? <SettingsSheet onClose={() => setSettingsOpen(false)} onTraining={learn} /> : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
