import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Suspense, lazy, useEffect, useState } from 'react';
import { AppState, BackHandler, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import type { Puzzle } from './src/screens/GameScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { NightsScreen } from './src/screens/NightsScreen';
import { ShopScreen } from './src/screens/ShopScreen';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { initSound, syncMusic } from './src/sound';
import { lockScreen } from './src/screen';
import { isLoaded, loadSave, useSave } from './src/store';
import { C } from './src/theme';

type Route = { name: 'home' } | { name: 'nights' } | { name: 'shop' } | { name: 'game'; puzzle: Puzzle; key: number; coach?: boolean };

// The game screen draws with Skia. On a phone it loads at once; in the browser preview Skia's engine must be fetched first.
const GameScreen = lazy(async () => {
  if (Platform.OS === 'web') {
    const { LoadSkiaWeb } = await import('@shopify/react-native-skia/lib/module/web');
    await LoadSkiaWeb({ locateFile: (f: string) => '/' + f });
  }
  const m = await import('./src/screens/GameScreen');
  return { default: m.GameScreen };
});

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
  const tiltOn = save.settings.controls === 'tilt';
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
      if (route.name === 'game') return setRoute({ name: 'home' }), true;
      if (route.name !== 'home') return setRoute({ name: 'home' }), true;
      return false;
    });
    return () => sub.remove();
  }, [route, settingsOpen]);

  const play = (puzzle: Puzzle) => setRoute({ name: 'game', puzzle, key: Date.now() });
  const playNight = (night: number) => play({ kind: 'night', night });
  // How to play: a coached night 1
  const learn = () => {
    setSettingsOpen(false);
    setRoute({ name: 'game', puzzle: { kind: 'night', night: 1 }, key: Date.now(), coach: true });
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: C.bgBottom }}>
        <ErrorBoundary onReset={() => setRoute({ name: 'home' })}>
        {!ready ? null : route.name === 'home' ? (
          <HomeScreen
            onPlay={playNight}
            onNights={() => setRoute({ name: 'nights' })}
            onEndless={() => play({ kind: 'endless' })}
            onDaily={() => play({ kind: 'daily' })}
            onShop={() => setRoute({ name: 'shop' })}
            onSettings={() => setSettingsOpen(true)}
            onLearn={learn}
          />
        ) : route.name === 'nights' ? (
          <NightsScreen onBack={() => setRoute({ name: 'home' })} onPlay={playNight} />
        ) : route.name === 'shop' ? (
          <ShopScreen onBack={() => setRoute({ name: 'home' })} />
        ) : (
          // `key` gives every new run a fresh game screen
          <Suspense fallback={null}>
            <GameScreen key={route.key} puzzle={route.puzzle} coach={route.coach} onBack={() => setRoute(route.puzzle.kind === 'night' ? { name: 'nights' } : { name: 'home' })} onNext={playNight} />
          </Suspense>
        )}
        {settingsOpen && ready ? <SettingsSheet onClose={() => setSettingsOpen(false)} onLearn={learn} /> : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
