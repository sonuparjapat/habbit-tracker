import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AWNING_ART, PIC, SCENE_ART } from '../pictures';
import { THEMES, type StallTheme } from '../theme';
import { Bird, Drift, Sway } from './scene';

/**
 * The street behind the sharbat stall.
 * - Always: the stall's cloth roof in the very top strip and the street of the chosen theme along the bottom.
 * - Home screen held upright only: the sun, birds and a string of flags, in the empty band between
 *   the top buttons and the title. Nothing ever moves behind a glass, a word or a button.
 */
export function Backdrop({ home, theme }: { home: boolean; theme: StallTheme }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w && h > 740; // lower phones need the room for the title
  const kind = Math.max(0, THEMES.indexOf(theme));
  const top0 = insets.top + 72; // below the top buttons
  const band = h * 0.11; // above the title
  const wide = w > h;
  // held sideways the whole picture is shown (never cut through the middle), and faint behind a game
  const groundH = wide ? w / 4.29 : home ? Math.min(h * 0.2, 190) : Math.max(w / 4.29, Math.min(h * 0.11, 84));
  const roofH = Math.max(36, w / 25); // the picture is 25 times as wide as it is high
  const roofTop = Math.max(insets.top - roofH * 0.62, -roofH * 0.55);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* the cloth roof with its bulbs hangs above the buttons */}
      {roofTop > 0 ? <View style={{ position: 'absolute', left: 0, top: 0, right: 0, height: roofTop + 1, backgroundColor: theme.awning }} /> : null}
      <Image source={AWNING_ART[kind]} style={{ position: 'absolute', left: 0, top: roofTop, width: roofH * 25, height: roofH }} />

      {sky ? (
        <>
          <Image source={PIC.sun} style={{ position: 'absolute', left: w * 0.7, top: top0 - 12, width: 88, height: 88 }} />
          {[0, 1, 2].map((i) => (
            <Drift key={i} from={-40} to={w + 40} y={top0 + band * (0.15 + i * 0.2)} ms={26000 + i * 5000} offset={i * 0.33}>
              <Bird color="#8A5A3A" size={7 + (i % 2) * 2} />
            </Drift>
          ))}
          <Sway deg={1.2} ms={4200} style={{ left: 0, top: top0 + band * 0.75, width: w, height: 22 }}>
            <Image source={PIC.flags} style={{ width: w, height: w * 0.069 }} />
          </Sway>
        </>
      ) : null}

      {/* the street: the picture keeps its shape and is cut off at the sides */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: groundH, opacity: wide && !home ? 0.32 : 1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
        <Image source={SCENE_ART[kind]} style={{ width: Math.max(w, groundH * 4.29), height: Math.max(w / 4.29, groundH) }} />
      </View>
    </View>
  );
}
