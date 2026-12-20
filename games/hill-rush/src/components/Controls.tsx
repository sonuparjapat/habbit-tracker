import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { toScreen, useScreenTurn } from '../screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ControlMode } from '../store';
import { C, FONT } from '../theme';

export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'pedals', label: 'Pedals', hint: 'GAS on the right, BRAKE on the left' },
  { key: 'slide', label: 'Slide', hint: 'Touch the lower screen and slide right for gas, left for brake' },
  { key: 'tilt', label: 'Tilt', hint: 'Tilt the phone right for gas, left for brake; tap the dot to centre' },
];

type Props = { mode: ControlMode; setPedal: (p: number) => void; active: boolean; glow?: 'gas' | 'brake' | null };

/** The controls give the game one number: -1 (full brake) to +1 (full gas). In the air the same number tips the car. */
export function Controls({ mode, setPedal, active, glow = null }: Props) {
  if (mode === 'slide') return <SlideZone setPedal={setPedal} active={active} />;
  if (mode === 'tilt') return <TiltDot setPedal={setPedal} active={active} />;
  return <Pedals setPedal={setPedal} active={active} glow={glow} />;
}

/* ---------- Pedals: BRAKE (left) and GAS (right), each held with a thumb ---------- */
function Pedals({ setPedal, active, glow }: Omit<Props, 'mode'>) {
  const insets = useSafeAreaInsets();
  const held = useRef({ gas: false, brake: false });
  const update = () => setPedal((held.current.gas ? 1 : 0) - (held.current.brake ? 1 : 0));
  useEffect(() => {
    if (!active) {
      held.current = { gas: false, brake: false };
      setPedal(0);
    }
  }, [active, setPedal]);
  const pedal = (k: 'gas' | 'brake', label: string, style: object) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => {
        held.current[k] = true;
        update();
      }}
      onPressOut={() => {
        held.current[k] = false;
        update();
      }}
      style={({ pressed }) => [styles.pedal, style, glow === k && styles.glow, pressed && { transform: [{ scale: 0.95 }], opacity: 0.85 }]}>
      <Text style={styles.pedalText}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={[styles.pedals, { left: insets.left + 14, right: insets.right + 14, bottom: Math.max(insets.bottom, 12) + 10 }]} pointerEvents="box-none">
      {pedal('brake', 'BRAKE', { backgroundColor: 'rgba(255,79,123,0.85)', borderColor: '#FFB3C6' })}
      {pedal('gas', 'GAS', { backgroundColor: 'rgba(92,242,166,0.88)', borderColor: '#D3FFE9', width: 150 })}
    </View>
  );
}

/* ---------- Slide: touch the lower screen, then slide right (gas) or left (brake) ---------- */
const SLIDE_REACH = 70;
function SlideZone({ setPedal, active }: Omit<Props, 'mode'>) {
  const [t, setT] = useState<{ x: number; k: number } | null>(null);
  const originX = useRef(0);
  useEffect(() => {
    if (!active) {
      setPedal(0);
    }
  }, [active, setPedal]);
  const move = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - originX.current;
    const v = Math.max(-1, Math.min(1, dx / SLIDE_REACH));
    setPedal(Math.abs(v) < 0.12 ? 0 : v);
    setT((s) => (s ? { ...s, k: v * SLIDE_REACH } : s));
  };
  const release = () => {
    setPedal(0);
    setT(null);
  };
  return (
    <View
      style={styles.slideZone}
      onStartShouldSetResponder={() => active}
      onMoveShouldSetResponder={() => active}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        originX.current = e.nativeEvent.pageX;
        setT({ x: e.nativeEvent.locationX, k: 0 });
      }}
      onResponderMove={move}
      onResponderRelease={release}
      onResponderTerminate={release}
      accessible
      accessibilityLabel="Drive zone: slide right for gas, left for brake">
      <Text style={styles.slideHint} pointerEvents="none">
        {t && active ? '' : '\u25C0 BRAKE    slide here    GAS \u25B6'}
      </Text>
      {t && active ? (
        <View pointerEvents="none" style={[styles.slideTrack, { left: t.x - SLIDE_REACH - 26 }]}>
          <View style={[styles.slideKnob, { transform: [{ translateX: t.k }], backgroundColor: t.k > 8 ? C.good : t.k < -8 ? C.bad : C.soft }]} />
        </View>
      ) : null}
    </View>
  );
}

/* ---------- Tilt: the phone is the joystick ---------- */
const TILT_FULL = 0.3; // g of tilt that means full gas or full brake
const TILT_DEAD = 0.05;

function TiltDot({ setPedal, active }: Omit<Props, 'mode'>) {
  const turn = useScreenTurn(); // which way the screen faces, so tilting right always means the screen's right
  const insets = useSafeAreaInsets();
  const [ok, setOk] = useState<boolean | null>(null);
  const [dot, setDot] = useState(0);
  const live = useRef({ zero: null as { x: number; y: number } | null, last: { x: 0, y: 0 }, active });
  useEffect(() => {
    live.current.active = active;
    if (!active) setPedal(0);
  }, [active, setPedal]);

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
          // Android: tilting the right edge down makes x go negative, so that is "gas"
          const f = Math.max(-1, Math.min(1, -(x - l.zero.x) / TILT_FULL));
          const p = Math.abs(f) < TILT_DEAD / TILT_FULL ? 0 : f;
          setDot(f);
          if (l.active) setPedal(p);
        });
        setOk(true);
      } catch {
        setOk(false);
      }
    };
    const stop = () => {
      sub?.remove();
      sub = null;
      setPedal(0);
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
  }, [setPedal, turn]);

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
        <View style={[styles.tiltDot, { transform: [{ translateX: dot * 30 }] }]} />
      </View>
      <Text style={styles.tiltText}>tap to centre</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glow: { borderColor: '#FFE45C', borderWidth: 6, boxShadow: '0 0 18px #FFE45C' },
  pedals: { position: 'absolute', left: 14, right: 14, bottom: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  pedal: { width: 120, height: 96, borderRadius: 28, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  pedalText: { fontFamily: FONT.bold, fontSize: 22, color: '#10203F', letterSpacing: 1 },
  slideZone: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%', justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 34 },
  slideHint: { fontFamily: FONT.semi, fontSize: 15, color: 'rgba(255,255,255,0.7)', letterSpacing: 1 },
  slideTrack: { position: 'absolute', bottom: 40, width: SLIDE_REACH * 2 + 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' },
  slideKnob: { width: 44, height: 44, borderRadius: 22 },
  tiltBox: { position: 'absolute', left: 14, bottom: 22, alignItems: 'center', gap: 4, maxWidth: 220 },
  tiltRing: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderColor: 'rgba(255,255,255,0.45)', backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  tiltDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.accent },
  tiltText: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
});
