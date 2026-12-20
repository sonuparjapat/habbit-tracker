import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { LEVEL_DATA } from './src/engine/levels';
import { setLevelTable } from './src/engine/quilt';
import { GameScreen, type Mode } from './src/screens/GameScreen';
import { BasketScreen } from './src/screens/BasketScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LevelsScreen } from './src/screens/LevelsScreen';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { initSound, syncMusic } from './src/sound';
import { lockScreen } from './src/screen';
import { isLoaded, loadSave, useSave } from './src/store';
import { C } from './src/theme';

// The 600 levels were built and proven solvable ahead of time (scripts/make-levels.mjs); the phone only unpacks them.
setLevelTable(LEVEL_DATA);

type Route = { name: 'home' } | { name: 'levels' } | { name: 'basket' } | { name: 'game'; mode: Mode; key: number };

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

  const go = (mode: Mode) => setRoute({ name: 'game', mode, key: Date.now() });
  const back = () => setRoute(route.name === 'game' && route.mode.kind === 'level' ? { name: 'levels' } : { name: 'home' });

  // Android back button: close settings, then go back a screen, then leave the app
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsOpen) return setSettingsOpen(false), true;
      if (route.name === 'game') return back(), true;
      if (route.name === 'levels' || route.name === 'basket') return setRoute({ name: 'home' }), true;
      return false;
    });
    return () => sub.remove();
  });

  const training = () => {
    setSettingsOpen(false);
    go({ kind: 'training' });
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: C.bgBottom }}>
        <ErrorBoundary onReset={() => setRoute({ name: 'home' })}>
          {!ready ? null : route.name === 'home' ? (
            <HomeScreen
              onPlay={(num) => go({ kind: 'level', num })}
              onLevels={() => setRoute({ name: 'levels' })}
              onEndless={() => go({ kind: 'endless' })}
              onDaily={() => go({ kind: 'daily' })}
              onSettings={() => setSettingsOpen(true)}
              onLearn={training}
              onBasket={() => setRoute({ name: 'basket' })}
            />
          ) : route.name === 'basket' ? (
            <BasketScreen onBack={() => setRoute({ name: 'home' })} />
          ) : route.name === 'levels' ? (
            <LevelsScreen onBack={() => setRoute({ name: 'home' })} onPlay={(num) => go({ kind: 'level', num })} />
          ) : (
            // `key` gives every game a fresh screen
            <GameScreen key={route.key} mode={route.mode} onBack={back} onLevel={(num) => go({ kind: 'level', num })} onLevels={() => setRoute({ name: 'levels' })} onTraining={training} />
          )}
          {settingsOpen && ready ? <SettingsSheet onClose={() => setSettingsOpen(false)} onTraining={training} /> : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
