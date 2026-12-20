import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { LinearGradient } from 'expo-linear-gradient';
import { toScreen, useScreenTurn } from '../screen';
import { C, FONT } from '../theme';

/** How the player turns the room. Chosen in Settings; every option sends the same turns. */
export type ControlMode = 'buttons' | 'swipe' | 'tilt';
export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'buttons', label: 'Buttons', hint: 'Tap Turn left or Turn right' },
  { key: 'swipe', label: 'Swipe', hint: 'Swipe left or right on the pad' },
  { key: 'tilt', label: 'Tilt', hint: 'Tilt the phone left or right; level it again for the next turn' },
];

type Turn = -1 | 1;
type Props = { mode: ControlMode; disabled: boolean; glow: Turn | null; onTurn: (dir: Turn) => void; middle: React.ReactNode };

/** The bottom row of the game: turn controls on the sides (or a pad), undo and hint in the middle. */
export function TurnControls({ mode, disabled, glow, onTurn, middle }: Props) {
  if (mode === 'swipe') return <Row middle={middle}><SwipePad disabled={disabled} glow={glow} onTurn={onTurn} /></Row>;
  if (mode === 'tilt') return <Row middle={middle}><TiltPad disabled={disabled} glow={glow} onTurn={onTurn} /></Row>;
  return (
    <View style={styles.controls}>
      <TurnButton dir={-1} glow={glow === -1} disabled={disabled} onPress={() => onTurn(-1)} />
      {middle}
      <TurnButton dir={1} glow={glow === 1} disabled={disabled} onPress={() => onTurn(1)} />
    </View>
  );
}

function Row({ children, middle }: { children: React.ReactNode; middle: React.ReactNode }) {
  return (
    <View style={styles.controls}>
      {children}
      {middle}
    </View>
  );
}

/** Big turn button (anticlockwise on the left, clockwise on the right). */
function TurnButton({ dir, glow, disabled, onPress }: { dir: Turn; glow: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={dir === 1 ? 'Turn the room right' : 'Turn the room left'}
      style={({ pressed }) => [styles.turn, glow && styles.glow, { opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.93 : 1 }, { translateY: pressed ? 3 : 0 }] }]}>
      <LinearGradient colors={['#5C9BFF', C.accent, '#1D57C0']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.shine} />
      <Text style={styles.turnIcon}>{dir === 1 ? '⟳' : '⟲'}</Text>
      <Text style={styles.turnLabel}>{dir === 1 ? 'Turn right' : 'Turn left'}</Text>
    </Pressable>
  );
}

/* ---------- Swipe ---------- */
function SwipePad({ disabled, glow, onTurn }: Omit<Props, 'mode' | 'middle'>) {
  const start = useRef(0);
  const live = useRef({ onTurn, disabled });
  useEffect(() => {
    live.current = { onTurn, disabled };
  }, [onTurn, disabled]);
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e: GestureResponderEvent) => {
        start.current = e.nativeEvent.pageX;
      }}
      onResponderRelease={(e: GestureResponderEvent) => {
        const dx = e.nativeEvent.pageX - start.current;
        if (live.current.disabled || Math.abs(dx) < 30) return; // a tap does nothing
        live.current.onTurn(dx > 0 ? 1 : -1);
      }}
      accessible
      accessibilityLabel="Swipe pad: swipe right to turn the room right, left to turn it left"
      style={[styles.pad, glow !== null && styles.glow, { opacity: disabled ? 0.5 : 1 }]}>
      <Text style={styles.padIcon}>⟲ ⇆ ⟳</Text>
      <Text style={styles.padText}>{glow !== null ? `Swipe ${glow === 1 ? 'right' : 'left'}` : 'Swipe left or right'}</Text>
    </View>
  );
}

/* ---------- Tilt ---------- */
const TILT_ON = 0.35; // g: how far to tilt for a turn
const TILT_OFF = 0.12; // g: level it again before the next turn

function TiltPad({ disabled, glow, onTurn }: Omit<Props, 'mode' | 'middle'>) {
  const turn = useScreenTurn(); // which way the screen faces, so tilting right always means the screen's right
  const [ok, setOk] = useState<boolean | null>(null);
  const [lean, setLean] = useState(0);
  const live = useRef({ onTurn, disabled, zero: null as number | null, armed: true, last: 0 });
  useEffect(() => {
    live.current.onTurn = onTurn;
    live.current.disabled = disabled;
  }, [onTurn, disabled]);

  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    let seen = -1; // which way the screen was turned when the tilt was centred
    const start = async () => {
      const available = await Accelerometer.isAvailableAsync().catch(() => false);
      if (cancelled) return;
      if (!available || sub) {
        setOk(available);
        return;
      }
      try {
        Accelerometer.setUpdateInterval(60);
        sub = Accelerometer.addListener((raw) => {
          const l = live.current;
          // read the tilt the way the SCREEN is turned, and re-centre if the screen was turned
          if (seen !== turn.current) {
            seen = turn.current;
            l.zero = null;
          }
          const { x } = toScreen(raw.x, raw.y, turn.current);
          l.last = x;
          if (l.zero === null) l.zero = x; // the way you hold the phone now counts as level
          const dx = -(x - l.zero); // Android: tilting the right edge down makes x go negative
          setLean(Math.max(-1, Math.min(1, dx / 0.5)));
          if (!l.armed) {
            if (Math.abs(dx) < TILT_OFF) l.armed = true;
            return;
          }
          if (Math.abs(dx) >= TILT_ON && !l.disabled) {
            l.armed = false;
            l.onTurn(dx > 0 ? 1 : -1);
          }
        });
        setOk(true);
      } catch {
        setOk(false); // the sensor would not start: offer the other controls instead
      }
    };
    const stop = () => {
      sub?.remove();
      sub = null;
    };
    start();
    // no sensor use while the game is in the background
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') start();
      else stop();
    });
    return () => {
      cancelled = true;
      app.remove();
      stop();
    };
  }, [turn]);

  const centre = () => {
    live.current.zero = live.current.last;
    live.current.armed = true;
  };

  if (ok === false)
    return (
      <View style={[styles.pad, { borderStyle: 'solid' }]}>
        <Text style={styles.padText}>This phone has no tilt sensor. Choose another control in Settings ⚙.</Text>
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Centre the tilt: hold the phone the way you like and tap"
      onPress={centre}
      style={[styles.pad, glow !== null && styles.glow, { opacity: disabled ? 0.5 : 1 }]}>
      <View style={styles.meter}>
        <View style={[styles.meterDot, { transform: [{ translateX: lean * 46 }] }]} />
      </View>
      <Text style={styles.padText}>{glow !== null ? `Tilt ${glow === 1 ? 'right' : 'left'}` : 'Tilt left or right · tap to centre'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  turn: { flex: 1, maxWidth: 150, height: 96, borderRadius: 26, overflow: 'hidden', backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 0 #16469E, 0 10px 16px rgba(20,50,110,0.25)', borderWidth: 3, borderColor: 'transparent' },
  shine: { position: 'absolute', left: 10, right: 10, top: 4, height: '38%', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)' },
  glow: { borderColor: C.gold, boxShadow: '0 0 0 4px rgba(255,176,32,0.45)' },
  turnIcon: { fontSize: 42, color: '#FFFFFF', fontFamily: FONT.bold, lineHeight: 46, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  turnLabel: { fontSize: 15, color: '#FFFFFF', fontFamily: FONT.semi },
  pad: { userSelect: 'none', flex: 1, height: 96, borderRadius: 26, backgroundColor: C.card, borderWidth: 3, borderColor: '#B9D4F5', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
  padIcon: { fontSize: 24, color: C.accent, fontFamily: FONT.bold },
  padText: { fontFamily: FONT.semi, fontSize: 14, color: C.soft, textAlign: 'center' },
  meter: { width: 120, height: 22, borderRadius: 11, backgroundColor: '#E3EEFB', alignItems: 'center', justifyContent: 'center' },
  meterDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.accent },
});
