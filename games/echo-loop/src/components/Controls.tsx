import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { toScreen, useScreenTurn } from '../screen';
import { C, FONT } from '../theme';

/** How the player moves. Chosen in Settings; every option sends the same moves. */
export type ControlMode = 'buttons' | 'joystick' | 'swipe' | 'tilt';
export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'buttons', label: 'Buttons', hint: 'Tap the arrows' },
  { key: 'joystick', label: 'Joystick', hint: 'Push the stick; hold to keep walking' },
  { key: 'swipe', label: 'Swipe', hint: 'Swipe on the pad; tap it to wait' },
  { key: 'tilt', label: 'Tilt', hint: 'Tilt the phone; level it again for the next step' },
];

// Moves, same numbers as the engine: 0 up, 1 right, 2 down, 3 left, 4 wait
type Props = { mode: ControlMode; disabled: boolean; onMove: (dir: number) => void };

/** Turn a push (dx, dy) into a direction, or -1 if it is too small. */
function dirOf(dx: number, dy: number, min: number) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return -1;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
}

export function Controls({ mode, disabled, onMove }: Props) {
  if (mode === 'joystick') return <Joystick disabled={disabled} onMove={onMove} />;
  if (mode === 'swipe') return <SwipePad disabled={disabled} onMove={onMove} />;
  if (mode === 'tilt') return <TiltPad disabled={disabled} onMove={onMove} />;
  return <ArrowPad disabled={disabled} onMove={onMove} />;
}

/** Touch handlers for a drag area: reports how far the finger moved from where it went down. */
function useDrag(onDrag: (dx: number, dy: number) => void, onEnd: (dx: number, dy: number) => void, onCancel: () => void = () => {}) {
  const start = useRef({ x: 0, y: 0 });
  const delta = (e: GestureResponderEvent) => ({ dx: e.nativeEvent.pageX - start.current.x, dy: e.nativeEvent.pageY - start.current.y });
  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false, // keep the finger while dragging
    onResponderGrant: (e: GestureResponderEvent) => {
      start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const { dx, dy } = delta(e);
      onDrag(dx, dy);
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      const { dx, dy } = delta(e);
      onEnd(dx, dy);
    },
    onResponderTerminate: () => onCancel(), // the system took the touch away: no move
  };
}

/* ---------- Buttons ---------- */
function ArrowPad({ disabled, onMove }: Omit<Props, 'mode'>) {
  return (
    <View style={styles.pad}>
      <View style={styles.gap} />
      <Arrow label="Move up" icon="▲" onPress={() => onMove(0)} disabled={disabled} />
      <View style={styles.gap} />
      <Arrow label="Move left" icon="◀" onPress={() => onMove(3)} disabled={disabled} />
      <Arrow label="Wait one tick" icon="wait" onPress={() => onMove(4)} disabled={disabled} small />
      <Arrow label="Move right" icon="▶" onPress={() => onMove(1)} disabled={disabled} />
      <View style={styles.gap} />
      <Arrow label="Move down" icon="▼" onPress={() => onMove(2)} disabled={disabled} />
      <View style={styles.gap} />
    </View>
  );
}

function Arrow({ icon, label, onPress, disabled, small }: { icon: string; label: string; onPress: () => void; disabled?: boolean; small?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, small ? { backgroundColor: C.card } : null, { opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] }]}>
      {small ? null : <LinearGradient colors={['#A58BFF', C.accent, '#4B34C9']} style={StyleSheet.absoluteFill} />}
      <Text style={[styles.arrowText, small ? { fontSize: 15, color: C.soft, fontFamily: FONT.semi } : null]}>{icon}</Text>
    </Pressable>
  );
}

/* ---------- Joystick ---------- */
const BASE = 140;
const KNOB = 56;
const REACH = (BASE - KNOB) / 2;
const REPEAT_MS = 260; // holding the stick keeps walking, one step at this pace

function Joystick({ disabled, onMove }: Omit<Props, 'mode'>) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  // the latest values, for the gesture handlers and the repeat timer (they outlive a single render)
  const live = useRef({ onMove, disabled, dir: -1, timer: null as ReturnType<typeof setInterval> | null });
  useEffect(() => {
    live.current.onMove = onMove;
    live.current.disabled = disabled;
  }, [onMove, disabled]);
  useEffect(() => {
    const l = live.current;
    return () => {
      if (l.timer) clearInterval(l.timer);
    };
  }, []);

  const stop = () => {
    const l = live.current;
    if (l.timer) clearInterval(l.timer);
    l.timer = null;
    l.dir = -1;
  };
  const steer = (dx: number, dy: number) => {
    const len = Math.hypot(dx, dy);
    const k = len > REACH ? REACH / len : 1;
    setKnob({ x: dx * k, y: dy * k });
    const l = live.current;
    const d = dirOf(dx, dy, REACH * 0.45);
    if (d === l.dir) return;
    stop();
    if (d < 0 || l.disabled) return;
    l.dir = d;
    l.onMove(d); // first step straight away
    l.timer = setInterval(() => {
      if (!live.current.disabled) live.current.onMove(d);
    }, REPEAT_MS);
  };
  const release = () => {
    stop();
    setKnob({ x: 0, y: 0 });
  };
  const drag = useDrag(steer, release, release);

  return (
    <View style={styles.row}>
      <View
        {...drag}
        accessible
        accessibilityLabel="Joystick: push it the way you want to walk"
        style={[styles.base, { opacity: disabled ? 0.5 : 1 }]}>
        {['▲', '▶', '▼', '◀'].map((a, i) => (
          <Text key={a} style={[styles.baseArrow, [{ top: 6 }, { right: 10 }, { bottom: 6 }, { left: 10 }][i]]}>
            {a}
          </Text>
        ))}
        <View style={[styles.knob, { transform: [{ translateX: knob.x }, { translateY: knob.y }] }]} />
      </View>
      <WaitButton disabled={disabled} onMove={onMove} />
    </View>
  );
}

/* ---------- Swipe ---------- */
function SwipePad({ disabled, onMove }: Omit<Props, 'mode'>) {
  const live = useRef({ onMove, disabled });
  useEffect(() => {
    live.current = { onMove, disabled };
  }, [onMove, disabled]);
  const drag = useDrag(
    () => {},
    (dx, dy) => {
      if (live.current.disabled) return;
      const d = dirOf(dx, dy, 24);
      live.current.onMove(d < 0 ? 4 : d); // a tap means wait
    },
  );
  return (
    <View {...drag} accessible accessibilityLabel="Swipe pad: swipe to walk, tap to wait" style={[styles.swipe, { opacity: disabled ? 0.5 : 1 }]}>
      <Text style={styles.swipeIcon}>⇆</Text>
      <Text style={styles.swipeText}>Swipe to walk{'\n'}tap to wait</Text>
    </View>
  );
}

/* ---------- Tilt ---------- */
const TILT_ON = 0.3; // g: how far to tilt for a step
const TILT_OFF = 0.12; // g: level again before the next step

function TiltPad({ disabled, onMove }: Omit<Props, 'mode'>) {
  const turn = useScreenTurn(); // which way the screen faces, so tilting right always means the screen's right
  const [ok, setOk] = useState<boolean | null>(null);
  const [dot, setDot] = useState({ x: 0, y: 0 });
  const live = useRef({ onMove, disabled, zero: null as { x: number; y: number } | null, armed: true, last: { x: 0, y: 0 } });
  useEffect(() => {
    live.current.onMove = onMove;
    live.current.disabled = disabled;
  }, [onMove, disabled]);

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
        const { x, y } = toScreen(raw.x, raw.y, turn.current);
        l.last = { x, y };
        if (!l.zero) l.zero = { x, y }; // the way you hold the phone now counts as level
        // Android: tilting the right edge down makes x go negative; tilting the top edge down makes y go negative
        const dx = -(x - l.zero.x);
        const dy = -(y - l.zero.y);
        setDot({ x: Math.max(-1, Math.min(1, dx / 0.5)), y: Math.max(-1, Math.min(1, dy / 0.5)) });
        const size = Math.max(Math.abs(dx), Math.abs(dy));
        if (!l.armed) {
          if (size < TILT_OFF) l.armed = true;
          return;
        }
        const d = dirOf(dx, -dy, TILT_ON); // tilting the top edge down walks up
        if (d >= 0 && !l.disabled) {
          l.armed = false;
          l.onMove(d);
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
    live.current.zero = { ...live.current.last };
    live.current.armed = true;
  };

  if (ok === false)
    return (
      <View style={styles.row}>
        <Text style={[styles.swipeText, { flex: 1 }]}>This phone has no tilt sensor. Choose another control in Settings ⚙.</Text>
      </View>
    );
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Centre the tilt: hold the phone the way you like and tap" onPress={centre} style={[styles.base, { opacity: disabled ? 0.5 : 1 }]}>
        <View style={[styles.tiltDot, { transform: [{ translateX: dot.x * REACH }, { translateY: -dot.y * REACH }] }]} />
        <Text style={styles.tiltText}>tap to{'\n'}centre</Text>
      </Pressable>
      <WaitButton disabled={disabled} onMove={onMove} />
    </View>
  );
}

function WaitButton({ disabled, onMove }: Omit<Props, 'mode'>) {
  return <Arrow label="Wait one tick" icon="wait" onPress={() => onMove(4)} disabled={disabled} small />;
}

const styles = StyleSheet.create({
  pad: { width: 184, flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  gap: { width: 56, height: 56 },
  arrow: { width: 56, height: 56, borderRadius: 18, overflow: 'hidden', backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 0 #3A27A0' },
  arrowText: { fontSize: 22, color: '#FFFFFF' },
  row: { width: 184 + 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  base: { userSelect: 'none', width: BASE, height: BASE, borderRadius: BASE, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLight, alignItems: 'center', justifyContent: 'center' },
  baseArrow: { position: 'absolute', color: C.soft, fontSize: 12 },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB, backgroundColor: C.accent, boxShadow: '0 4px 0 #4B34C9' },
  swipe: { userSelect: 'none', width: 184, height: 176, borderRadius: 26, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLight, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6 },
  swipeIcon: { fontSize: 34, color: C.hero },
  swipeText: { fontFamily: FONT.body, fontSize: 14, color: C.soft, textAlign: 'center' },
  tiltDot: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: C.hero, boxShadow: `0 0 12px ${C.hero}` },
  tiltText: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
});
