import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { AppState, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { toScreen, useScreenTurn } from '../screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ControlMode } from '../store';
import { C, FONT } from '../theme';

export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'pedals', label: 'Pedals', hint: 'Accelerator pedal on the right, brake pedal on the left' },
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

/**
 * Many fingers at once.
 * React Native's usual touch "responder" lets only ONE control hold a touch, and on Android every
 * extra finger's touch events are sent to the view the FIRST finger touched. So one TouchHub around
 * the whole game screen hears every touch, looks at where each finger is on the screen, and hands it
 * to the control it landed on. A finger keeps belonging to that control until it lifts.
 */
type Finger = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
type Control = { rect: Rect | null; measure: () => void; onFingers: (f: Finger[]) => void };
type Hub = { add: (c: Control) => () => void; release: (c: Control) => void };
const HubContext = createContext<Hub | null>(null);
type RawTouch = { identifier: number | string; pageX: number; pageY: number };

export function TouchHub({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const controls = useRef(new Set<Control>());
  const fingers = useRef(new Map<string, { x: number; y: number; owner: Control | null }>());
  const hub = useMemo<Hub>(
    () => ({
      add: (c) => {
        controls.current.add(c);
        return () => {
          controls.current.delete(c);
          for (const f of fingers.current.values()) if (f.owner === c) f.owner = null;
        };
      },
      release: (c) => {
        for (const f of fingers.current.values()) if (f.owner === c) f.owner = null;
      },
    }),
    [],
  );
  const owns = (c: Control, x: number, y: number) => {
    const r = c.rect;
    const slop = 14; // a thumb just outside the edge still counts
    return !!r && x >= r.x - slop && x <= r.x + r.w + slop && y >= r.y - slop && y <= r.y + r.h + slop;
  };
  const tell = () => {
    for (const c of controls.current) {
      const list: Finger[] = [];
      for (const f of fingers.current.values()) if (f.owner === c && c.rect) list.push({ x: f.x - c.rect.x, y: f.y - c.rect.y });
      c.onFingers(list);
    }
  };
  const update = (e: GestureResponderEvent, ended: boolean) => {
    const ne = e.nativeEvent as unknown as { touches?: RawTouch[]; changedTouches?: RawTouch[] };
    const changed = ne.changedTouches ?? [];
    if (ended) {
      for (const t of changed) fingers.current.delete(String(t.identifier));
    } else {
      const all = [...(ne.touches ?? []), ...changed];
      for (const t of all) {
        const id = String(t.identifier);
        const had = fingers.current.get(id);
        if (had) {
          had.x = t.pageX;
          had.y = t.pageY;
        } else {
          let owner: Control | null = null;
          for (const c of controls.current) if (owns(c, t.pageX, t.pageY)) owner = c;
          fingers.current.set(id, { x: t.pageX, y: t.pageY, owner });
        }
      }
      // a finger the phone no longer lists has lifted somewhere we did not hear about
      if (ne.touches) {
        const live = new Set(all.map((t) => String(t.identifier)));
        for (const id of [...fingers.current.keys()]) if (!live.has(id)) fingers.current.delete(id);
      }
    }
    tell();
  };
  return (
    <HubContext.Provider value={hub}>
      <View
        style={style}
        onTouchStart={(e) => {
          for (const c of controls.current) c.measure(); // keep each control's place on screen fresh
          update(e, false);
        }}
        onTouchMove={(e) => update(e, false)}
        onTouchEnd={(e) => update(e, true)}
        onTouchCancel={() => {
          fingers.current.clear();
          tell();
        }}>
        {children}
      </View>
    </HubContext.Provider>
  );
}

/** Joins a control to the TouchHub. Spread `ref` and `onLayout` onto the control's touch area. */
function useFingers(onFingers: (f: Finger[]) => void) {
  const hub = useContext(HubContext);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const latest = useRef(onFingers);
  useEffect(() => {
    latest.current = onFingers;
  });
  const control = useMemo<Control>(() => {
    const c: Control = {
      rect: null,
      measure: () =>
        ref.current?.measure((_x, _y, w, h, pageX, pageY) => {
          if (w > 0 && h > 0) c.rect = { x: pageX, y: pageY, w, h };
        }),
      onFingers: (f) => latest.current(f),
    };
    return c;
  }, []);
  useEffect(() => hub?.add(control), [hub, control]);
  const onLayout = useCallback(() => control.measure(), [control]);
  const clear = useCallback(() => hub?.release(control), [hub, control]);
  return { ref, onLayout, clear };
}

/* ---------- Pedals: brake (left) and accelerator (right), drawn as real pedals, both thumbs at once ---------- */
function Pedals({ setPedal, active, glow }: Omit<Props, 'mode'>) {
  const insets = useSafeAreaInsets();
  const held = useRef({ gas: false, brake: false });
  const [shown, setShown] = useState({ gas: false, brake: false });
  const update = () => {
    setPedal((held.current.gas ? 1 : 0) - (held.current.brake ? 1 : 0));
    setShown((d) => (d.gas === held.current.gas && d.brake === held.current.brake ? d : { ...held.current }));
  };
  const brake = useFingers((f) => {
    held.current.brake = active && f.length > 0;
    update();
  });
  const gas = useFingers((f) => {
    held.current.gas = active && f.length > 0;
    update();
  });
  const { clear: clearB } = brake, { clear: clearG } = gas;
  useEffect(() => {
    if (!active) {
      clearB();
      clearG();
      held.current = { gas: false, brake: false };
      setPedal(0);
    }
  }, [active, setPedal, clearB, clearG]);
  const down = { gas: active && shown.gas, brake: active && shown.brake };
  const pedal = (k: 'gas' | 'brake') => {
    const isGas = k === 'gas';
    const w = isGas ? 104 : 118, h = isGas ? 138 : 104;
    const f = isGas ? gas : brake;
    return (
      <View
        ref={f.ref}
        onLayout={f.onLayout}
        accessible
        accessibilityRole="button"
        accessibilityLabel={isGas ? 'Accelerator pedal' : 'Brake pedal'}
        style={[styles.pedal, { width: w, height: h }, down[k] && styles.pedalDown, glow === k && styles.glow]}>
        <LinearGradient pointerEvents="none" colors={down[k] ? ['#9EA5AD', '#5F666E'] : ['#E4E8EC', '#8E959D']} style={StyleSheet.absoluteFill} />
        {[0.16, 0.3, 0.44, 0.58].map((t) => (
          <View key={t} pointerEvents="none" style={{ position: 'absolute', left: w * 0.13, right: w * 0.13, top: h * t, height: 5, borderRadius: 3, backgroundColor: 'rgba(30,34,40,0.5)' }} />
        ))}
        <View pointerEvents="none" style={[styles.badge, { boxShadow: down[k] ? `0 0 14px ${isGas ? 'rgba(80,230,140,0.95)' : 'rgba(255,90,70,0.95)'}` : '0 2px 3px rgba(0,0,0,0.35)' }]}>
          <LinearGradient colors={isGas ? (down[k] ? ['#5BE59A', '#21985A'] : ['#3DBE74', '#1D7A45']) : down[k] ? ['#FF7A66', '#D2402E'] : ['#E5574A', '#A8301F']} style={StyleSheet.absoluteFill} />
          {isGas ? (
            [0, 1].map((n) => <View key={n} style={{ width: 13, height: 13, marginTop: n ? -5 : 6, borderTopWidth: 3.5, borderLeftWidth: 3.5, borderColor: '#FFFFFF', transform: [{ rotate: '45deg' }] }} />)
          ) : (
            <>
              <View style={{ position: 'absolute', left: 5, width: 10, height: 24, borderRadius: 12, borderLeftWidth: 2.5, borderColor: '#FFFFFF' }} />
              <View style={{ position: 'absolute', right: 5, width: 10, height: 24, borderRadius: 12, borderRightWidth: 2.5, borderColor: '#FFFFFF' }} />
              <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 11, lineHeight: 13 }}>!</Text>
              </View>
            </>
          )}
        </View>
      </View>
    );
  };
  return (
    <View style={[styles.pedals, { left: insets.left + 14, right: insets.right + 14, bottom: Math.max(insets.bottom, 12) + 10 }]} pointerEvents="box-none">
      {pedal('brake')}
      {pedal('gas')}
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
  pedal: { borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10, borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)', boxShadow: '0 6px 0 rgba(20,24,30,0.55), 0 10px 16px rgba(0,0,0,0.35)' },
  pedalDown: { transform: [{ translateY: 5 }, { scale: 0.97 }], boxShadow: '0 1px 0 rgba(20,24,30,0.55)' },
  badge: { width: 44, height: 36, borderRadius: 11, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)' },
  slideZone: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%', justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 34 },
  slideHint: { fontFamily: FONT.semi, fontSize: 15, color: 'rgba(255,255,255,0.7)', letterSpacing: 1 },
  slideTrack: { position: 'absolute', bottom: 40, width: SLIDE_REACH * 2 + 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' },
  slideKnob: { width: 44, height: 44, borderRadius: 22 },
  tiltBox: { position: 'absolute', left: 14, bottom: 22, alignItems: 'center', gap: 4, maxWidth: 220 },
  tiltRing: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderColor: 'rgba(255,255,255,0.45)', backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  tiltDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.accent },
  tiltText: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
});
