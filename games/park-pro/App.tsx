import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { setLevelTable } from './src/engine/park';
import { DAILY_DATA, LEVEL_DATA } from './src/engine/levels';
import { GameScreen, type Mode } from './src/screens/GameScreen';
import { GarageScreen } from './src/screens/GarageScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LevelsScreen } from './src/screens/LevelsScreen';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { initSound, syncMusic } from './src/sound';
import { lockScreen } from './src/screen';
import { isLoaded, loadSave, useSave } from './src/store';
import { C } from './src/theme';

type Route = { name: 'home' } | { name: 'levels' } | { name: 'garage' } | { name: 'game'; mode: Mode; key: number };

// Keep the splash screen up until fonts and the saved game are ready (no blank flash)
// the stored levels (built and checked by scripts/make-levels.mjs)
setLevelTable(LEVEL_DATA, DAILY_DATA);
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
  // With tilt controls the screen stays on the side the phone is on, so a strong tilt can't flip it over.
  const screen = isLoaded() ? save.settings.screen : 'upright';
  const tiltOn = isLoaded() && save.settings.controls === 'tilt';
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

  const go = (mode: Mode) => setRoute({ name: 'game', mode, key: Date.now() });
  const back = () => setRoute(route.name === 'game' && route.mode.kind === 'level' ? { name: 'levels' } : { name: 'home' });

  // Android back button: close settings, then go back a screen, then leave the app
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsOpen) return setSettingsOpen(false), true;
      if (route.name === 'game') return back(), true;
      if (route.name === 'levels' || route.name === 'garage') return setRoute({ name: 'home' }), true;
      return false;
    });
    return () => sub.remove();
  });

  const training = () => {
    setSettingsOpen(false);
    go({ kind: 'level', num: 1, coach: true });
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
              onGarage={() => setRoute({ name: 'garage' })}
              onDaily={() => go({ kind: 'daily' })}
              onSettings={() => setSettingsOpen(true)}
              onLearn={training}
            />
          ) : route.name === 'garage' ? (
            <GarageScreen onBack={() => setRoute({ name: 'home' })} />
          ) : route.name === 'levels' ? (
            <LevelsScreen onBack={() => setRoute({ name: 'home' })} onPlay={(num) => go({ kind: 'level', num })} />
          ) : (
            // `key` gives every game a fresh screen
            <GameScreen key={route.key} mode={route.mode} onBack={back} onLevel={(num) => go({ kind: 'level', num })} onLevels={() => setRoute({ name: 'levels' })} />
          )}
          {settingsOpen && ready ? <SettingsSheet onClose={() => setSettingsOpen(false)} onTraining={training} /> : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
