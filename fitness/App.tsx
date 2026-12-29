import { Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, Outfit_900Black, useFonts } from '@expo-google-fonts/outfit';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { lazy, Suspense, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { lockScreen } from './src/screen';
import { loadSkia } from './src/skia';
import { initSound, syncMusic } from './src/sound';
import { isLoaded, loadSave, useSave } from './src/store';
import { C } from './src/theme';

// The trainer is drawn with Skia, which must be ready first (in the browser preview it is fetched)
const Main = lazy(() => loadSkia().then(() => import('./src/Main')).then((m) => ({ default: m.Main })));

// Keep the splash screen up until fonts and saved data are ready (no blank flash)
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fonts] = useFonts({ Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, Outfit_900Black, ...MaterialCommunityIcons.font });
  const [round, setRound] = useState(0);
  useSave(); // render again once the saved data has loaded
  const ready = fonts && isLoaded();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  useEffect(() => {
    lockScreen('upright'); // only a workout can be turned sideways, with its own button
    initSound();
    loadSave();
    const sub = AppState.addEventListener('change', (s) => syncMusic(s === 'active'));
    return () => sub.remove();
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <ErrorBoundary onReset={() => setRound(round + 1)}>
          {ready ? (
            <Suspense fallback={null}>
              <Main key={round} />
            </Suspense>
          ) : null}
        </ErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}
