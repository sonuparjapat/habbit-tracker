import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StallTheme } from '../theme';
import { Bird, Bob, Box, Drift, hash, Sway, Tri } from './scene';

/**
 * The street behind the sharbat stall.
 * - Always: a striped awning in the very top strip and a soft bazaar skyline along the bottom.
 * - Home screen held upright only: the sun, birds and a string of flags, in the empty band between
 *   the top buttons and the title. Nothing ever moves behind a glass, a word or a button.
 */
export function Backdrop({ home, theme }: { home: boolean; theme: StallTheme }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 72; // below the top buttons
  const band = h * 0.11; // above the title
  const groundH = Math.min(h * (h > w ? 0.12 : 0.09), 110) * (home ? 1 : 0.7); // lower on game screens
  const scallop = 18;
  const FLAG = ['#E8542F', '#FFB627', '#2BB673', '#3FA7F5', '#C04ACD'];
  const flags = Math.max(6, Math.floor(w / 46));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* striped awning in the top strip (above the buttons) */}
      <View style={{ position: 'absolute', left: 0, top: 0, right: 0, height: insets.top + 2, backgroundColor: theme.awning, opacity: 0.55 }} />
      {Array.from({ length: Math.ceil(w / scallop) + 1 }, (_, i) => (
        <Box key={i} x={i * scallop - 1} y={insets.top - scallop / 2 + 2} w={scallop + 2} h={scallop} r={scallop / 2} color={i % 2 ? '#FFFFFF' : theme.awning} o={0.6} />
      ))}
      {/* little glowing bulbs hanging from the awning */}
      {Array.from({ length: Math.ceil(w / (scallop * 2)) }, (_, i) => (
        <View
          key={`b${i}`}
          style={{ position: 'absolute', left: i * scallop * 2 + scallop - 3, top: insets.top - 5, width: 6, height: 7, borderRadius: 3, backgroundColor: theme.lights[i % theme.lights.length], boxShadow: `0 0 6px ${theme.lights[i % theme.lights.length]}` }}
        />
      ))}

      {sky ? (
        <>
          <Box x={w * 0.72} y={top0 + band * 0.05} w={56} h={56} r={28} color="#FFD27A" o={0.35} />
          <Box x={w * 0.72 + 10} y={top0 + band * 0.05 + 10} w={36} h={36} r={18} color="#FFC44D" o={0.55} />
          {[0, 1, 2].map((i) => (
            <Drift key={i} from={-40} to={w + 40} y={top0 + band * (0.15 + i * 0.2)} ms={26000 + i * 5000} offset={i * 0.33}>
              <Bird color="#8A5A3A" size={7 + (i % 2) * 2} />
            </Drift>
          ))}
          <Sway deg={1.2} ms={4200} style={{ left: 0, top: top0 + band * 0.75, width: w, height: 22 }}>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 1.5, backgroundColor: '#8A5A3A', opacity: 0.35 }} />
            {Array.from({ length: flags }, (_, i) => (
              <Tri key={i} x={(i + 0.5) * (w / flags) - 8} y={1} w={16} h={17} color={FLAG[i % FLAG.length]} down />
            ))}
          </Sway>
        </>
      ) : null}

      {/* bazaar skyline */}
      <View style={{ position: 'absolute', left: 0, top: h - groundH, width: w, height: groundH, opacity: home ? 0.2 : 0.13 }}>
        {Array.from({ length: Math.ceil(w / 70) + 1 }, (_, i) => {
          const x = i * 70 + hash(i) * 20 - 10;
          const tall = groundH * (0.35 + hash(i * 3.3) * 0.45);
          const top = groundH - tall;
          const kind = Math.floor(hash(i * 7.1) * 4);
          return (
            <View key={i}>
              <Box x={x} y={top} w={52} h={tall} color={theme.skyline} />
              {kind === 0 ? <Box x={x + 10} y={top - 15} w={32} h={32} r={16} color={theme.skyline} /> : null}
              {kind === 1 ? <Tri x={x - 4} y={top - 16} w={60} h={16} color={theme.skyline} /> : null}
              {kind === 2 ? <Box x={x + 21} y={top - 30} w={10} h={30} color={theme.skyline} /> : null}
              {kind === 3 ? (
                <>
                  <Box x={x + 44} y={top - 26} w={5} h={26 + tall} color="#8A5A3A" />
                  <Bob amp={1.5} ms={3000 + i * 200} style={{ left: x + 30, top: top - 36 }}>
                    <Box x={0} y={0} w={34} h={14} r={7} color="#5BA35B" />
                  </Bob>
                </>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}
