import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { vibrate } from '../sound';
import { Accelerometer } from 'expo-sensors';
import { toScreen, useScreenTurn } from '../screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ControlMode } from '../store';
import { C, FONT } from '../theme';

export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'joystick', label: 'Joystick', hint: 'Touch anywhere and drag: the stick appears under your thumb' },
  { key: 'buttons', label: 'Buttons', hint: 'A direction pad at the bottom; slide your thumb between two arrows for diagonals' },
  { key: 'tilt', label: 'Tilt', hint: 'Tilt the phone to steer; tap the dot to centre' },
];

/** The movement the game reads every frame (each -1..1). The controls call setMove; the game loop reads what they set. */
export type MoveInput = { mx: number; my: number };

type Props = { mode: ControlMode; setMove: (mx: number, my: number) => void; active: boolean };

export function Controls({ mode, setMove, active }: Props) {
  if (mode === 'buttons') return <DPad setMove={setMove} active={active} />;
  if (mode === 'tilt') return <TiltDot setMove={setMove} active={active} />;
  return <FloatingStick setMove={setMove} active={active} />;
}

const STICK = 120; // base size
const KNOB = 52;
const REACH = (STICK - KNOB) / 2 + 10;

/* ---------- Floating joystick: a touch anywhere below the top bar ---------- */
function FloatingStick({ setMove, active }: Omit<Props, 'mode'>) {
  const [stick, setStick] = useState<{ x: number; y: number; kx: number; ky: number } | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const release = () => {
    setMove(0, 0);
    setStick(null);
  };
  // when the game pauses or ends, let go of the stick
  useEffect(() => {
    if (!active) setMove(0, 0);
  }, [active, setMove]);
  const move = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - origin.current.x;
    const dy = e.nativeEvent.pageY - origin.current.y;
    const len = Math.hypot(dx, dy);
    const k = len > REACH ? REACH / len : 1;
    // a little dead zone in the middle, then full speed by the edge
    const mag = Math.max(0, Math.min(1, (len - 6) / (REACH - 6)));
    setMove(len > 0 ? (dx / len) * mag : 0, len > 0 ? (dy / len) * mag : 0);
    setStick((s) => (s ? { ...s, kx: dx * k, ky: dy * k } : s));
  };
  return (
    <View
      style={StyleSheet.absoluteFill}
      onStartShouldSetResponder={() => active}
      onMoveShouldSetResponder={() => active}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        origin.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        setStick({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, kx: 0, ky: 0 });
      }}
      onResponderMove={move}
      onResponderRelease={release}
      onResponderTerminate={release}
      accessible
      accessibilityLabel="Play area: touch and drag to move your hero">
      {stick ? (
        <View pointerEvents="none" style={[styles.base, { left: stick.x - STICK / 2, top: stick.y - STICK / 2 }]}>
          <View style={[styles.knob, { transform: [{ translateX: stick.kx }, { translateY: stick.ky }] }]} />
        </View>
      ) : null}
    </View>
  );
}

/* ---------- Buttons: one D-pad your thumb rolls across ----------
   It is a single touch area (not four buttons), so diagonals need just one finger:
   Android sends a second finger to the first button it touched, so two separate buttons could never work together. */
const PAD = 190;
function DPad({ setMove, active }: Omit<Props, 'mode'>) {
  const insets = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const rect = useRef({ x: 0, y: 0 });
  const [held, setHeld] = useState({ x: 0, y: 0 });
  const last = useRef({ x: 0, y: 0 });
  const dir = active ? held : { x: 0, y: 0 }; // when the game pauses, the pad shows nothing pressed
  useEffect(() => {
    if (!active) setMove(0, 0);
  }, [active, setMove]);
  const measure = () => ref.current?.measure((_x, _y, _w, _h, pageX, pageY) => (rect.current = { x: pageX, y: pageY }));
  const at = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - rect.current.x - PAD / 2;
    const dy = e.nativeEvent.pageY - rect.current.y - PAD / 2;
    if (Math.hypot(dx, dy) < 16) return { x: 0, y: 0 }; // the middle: stand still
    // eight directions: the nearest of the 8 compass points
    const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    return { x: Math.round(Math.cos(a)), y: Math.round(Math.sin(a)) };
  };
  const press = (e: GestureResponderEvent) => {
    const d = at(e);
    if (d.x === last.current.x && d.y === last.current.y) return;
    last.current = d;
    vibrate.tap(); // a small click each time the direction changes
    setHeld(d);
    setMove(d.x, d.y);
  };
  const release = () => {
    last.current = { x: 0, y: 0 };
    setHeld({ x: 0, y: 0 });
    setMove(0, 0);
  };
  const arrow = (x: number, y: number, icon: string, pos: object) => {
    const on = (x !== 0 && dir.x === x) || (y !== 0 && dir.y === y);
    return (
      <View style={[styles.arrow, pos, on && styles.arrowOn]} pointerEvents="none">
        <Text style={[styles.arrowText, on && { color: '#06261A' }]}>{icon}</Text>
      </View>
    );
  };
  return (
    <View
      ref={ref}
      onLayout={measure}
      style={[styles.dpad, { left: insets.left + 14 }]}
      onStartShouldSetResponder={() => active}
      onMoveShouldSetResponder={() => active}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        measure();
        press(e);
      }}
      onResponderMove={press}
      onResponderRelease={release}
      onResponderTerminate={release}
      accessible
      accessibilityLabel="Direction pad: press an arrow, or between two arrows for a diagonal">
      <View style={styles.padRing} pointerEvents="none" />
      {arrow(0, -1, '▲', { top: 6, left: PAD / 2 - 31 })}
      {arrow(0, 1, '▼', { bottom: 6, left: PAD / 2 - 31 })}
      {arrow(-1, 0, '◀', { left: 6, top: PAD / 2 - 31 })}
      {arrow(1, 0, '▶', { right: 6, top: PAD / 2 - 31 })}
      <View style={[styles.nub, { transform: [{ translateX: dir.x * 14 }, { translateY: dir.y * 14 }] }]} pointerEvents="none" />
    </View>
  );
}

/* ---------- Tilt: the phone is the joystick ---------- */
const TILT_FULL = 0.45; // g of tilt that means full speed
const TILT_DEAD = 0.05;

function TiltDot({ setMove, active }: Omit<Props, 'mode'>) {
  const turn = useScreenTurn(); // which way the screen faces, so tilting right always means the screen's right
  const insets = useSafeAreaInsets();
  const [ok, setOk] = useState<boolean | null>(null);
  const [dot, setDot] = useState({ x: 0, y: 0 });
  const live = useRef({ zero: null as { x: number; y: number } | null, last: { x: 0, y: 0 }, active });
  useEffect(() => {
    live.current.active = active;
    if (!active) setMove(0, 0);
  }, [active, setMove]);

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
        Accelerometer.setUpdateInterval(33);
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
          const fx = Math.max(-1, Math.min(1, -(x - l.zero.x) / TILT_FULL));
          const fy = Math.max(-1, Math.min(1, (y - l.zero.y) / TILT_FULL));
          const mx = Math.abs(fx) < TILT_DEAD / TILT_FULL ? 0 : fx;
          const my = Math.abs(fy) < TILT_DEAD / TILT_FULL ? 0 : fy;
          setDot({ x: fx, y: fy });
          if (l.active) setMove(mx, my); // top edge tilted away (y goes negative) walks up the screen
        });
        setOk(true);
      } catch {
        setOk(false);
      }
    };
    const stop = () => {
      sub?.remove();
      sub = null;
      setMove(0, 0);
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
  }, [setMove, turn]);

  if (ok === false)
    return (
      <View style={[styles.tiltBox, { left: insets.left + 14 }]} pointerEvents="none">
        <Text style={styles.tiltText}>This phone has no tilt sensor. Choose another control in Settings.</Text>
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Centre the tilt: hold the phone the way you like and tap"
      onPress={() => {
        live.current.zero = { ...live.current.last };
      }}
      style={[styles.tiltBox, { left: insets.left + 14 }]}>
      <View style={styles.tiltRing}>
        <View style={[styles.tiltDot, { transform: [{ translateX: dot.x * 30 }, { translateY: dot.y * 30 }] }]} />
      </View>
      <Text style={styles.tiltText}>tap to centre</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { position: 'absolute', width: STICK, height: STICK, borderRadius: STICK / 2, backgroundColor: 'rgba(79,227,255,0.12)', borderWidth: 2, borderColor: 'rgba(79,227,255,0.45)', alignItems: 'center', justifyContent: 'center' },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: 'rgba(79,227,255,0.65)' },
  dpad: { position: 'absolute', left: 14, bottom: 22, width: PAD, height: PAD },
  padRing: { position: 'absolute', left: 8, top: 8, right: 8, bottom: 8, borderRadius: PAD, backgroundColor: 'rgba(20,18,60,0.55)', borderWidth: 2, borderColor: 'rgba(79,227,255,0.25)' },
  arrow: { position: 'absolute', width: 62, height: 62, borderRadius: 20, backgroundColor: 'rgba(46,41,104,0.92)', borderWidth: 2, borderColor: 'rgba(79,227,255,0.4)', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(0,0,0,0.35)' },
  arrowOn: { backgroundColor: '#3DFFB0', borderColor: '#BFFFE6', boxShadow: '0 0 16px rgba(61,255,176,0.7)' },
  arrowText: { fontSize: 22, color: '#FFFFFF' },
  nub: { position: 'absolute', left: PAD / 2 - 16, top: PAD / 2 - 16, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(79,227,255,0.35)', borderWidth: 2, borderColor: 'rgba(79,227,255,0.7)' },
  tiltBox: { position: 'absolute', left: 14, bottom: 22, alignItems: 'center', gap: 4, maxWidth: 220 },
  tiltRing: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderColor: 'rgba(79,227,255,0.45)', backgroundColor: 'rgba(79,227,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  tiltDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.hero },
  tiltText: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
});
