import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bird, Drift } from './scene';

const CITY = require('../../assets/city.webp'); // painted by scripts/make-art.mjs, 1400 x 230
const CLOUD = require('../../assets/cloud.webp');

/**
 * A sunny city.
 * - Always: a street of buildings along the bottom (faint behind other screens). Screens keep that strip free.
 * - Home screen held upright only: clouds and a bird in the empty band under the top buttons.
 *   Nothing ever moves behind the car park, text or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 62;
  const band = h * 0.09;
  const gh = groundHeight(w, h, home);
  const pic = gh * (1400 / 230); // width of one city picture; repeated when the screen is wider
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {[0, 1, 2].map((i) => (
            <Drift key={`c${i}`} from={-130} to={w + 40} y={top0 + band * (0.02 + i * 0.28)} ms={40000 + i * 11000} offset={i * 0.37}>
              <Image source={CLOUD} fadeDuration={0} style={{ width: 104 - i * 20, height: 44 - i * 8, opacity: 0.95 }} />
            </Drift>
          ))}
          <Drift from={w + 40} to={-60} y={top0 + band * 0.55} ms={26000} offset={0.3}>
            <Bird color="#4E5B68" size={8} />
          </Drift>
        </>
      ) : null}
      {gh > 0 ? (
        <View style={{ position: 'absolute', left: 0, top: h - gh, width: w, height: gh, overflow: 'hidden', opacity: home ? 0.9 : 0.45 }}>
          {Array.from({ length: Math.ceil(w / pic) }, (_, i) => (
            <Image key={i} source={CITY} fadeDuration={0} style={{ position: 'absolute', left: i * pic, top: 0, width: pic + 0.5, height: gh }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Height of the city strip along the bottom. Screens keep it free, so buildings never sit behind buttons. */
export function groundHeight(w: number, h: number, home: boolean) {
  if (!home && w > h) return 0; // sideways game screens use every pixel of height
  return Math.round(Math.min(h * (h > w ? 0.1 : 0.12), 90) * (home ? 1 : 0.6));
}
