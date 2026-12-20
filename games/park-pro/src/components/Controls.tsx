import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { AppState, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { toScreen, useScreenTurn } from '../screen';
import type { ControlMode } from '../store';
import { C, FONT } from '../theme';

export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'wheel', label: 'Steering wheel', hint: 'Turn the wheel with one thumb while the other works the accelerator and brake' },
  { key: 'buttons', label: 'Buttons', hint: 'Left and right arrows steer; accelerator and brake pedals on the other side' },
  { key: 'joystick', label: 'Joystick', hint: 'Touch the lot and point where to drive; point behind the car to reverse' },
  { key: 'tilt', label: 'Tilt', hint: 'Tilt the phone to steer; accelerator and brake pedals on the right' },
];

type Active = { active: boolean };
type Finger = { x: number; y: number }; // position inside the touch area, in pixels

/**
 * Many fingers at once.
 * React Native's usual touch "responder" lets only ONE control hold a touch, and on Android every
 * extra finger's touch events are sent to the view the FIRST finger touched. So a control can't trust
 * the touches it is sent. Instead one TouchHub around the whole game screen hears every touch,
 * looks at where each finger is on the screen, and hands it to the control it landed on.
 * A finger keeps belonging to that control until it lifts (so a thumb may slide off the wheel).
 */
type Rect = { x: number; y: number; w: number; h: number };
type Control = {
  rect: Rect | null;
  measure: () => void;
  onFingers: (f: Finger[]) => void;
};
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
      // a paused control lets go of its fingers; they stay let go until they lift
      release: (c) => {
        for (const f of fingers.current.values()) if (f.owner === c) f.owner = null;
      },
    }),
    [],
  );
  const owns = (c: Control, x: number, y: number) => {
    const r = c.rect;
    const slop = 12; // a thumb just outside the edge still counts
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
    const ne = e.nativeEvent as unknown as {
      touches?: RawTouch[];
      changedTouches?: RawTouch[];
    };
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

/* ---------- Pedals: the accelerator drives, the brake brakes and then reverses ---------- */
export function Pedals({ setThrottle, active, size = 74 }: Active & { setThrottle: (t: number) => void; size?: number }) {
  const [held, setDown] = useState({ gas: false, brake: false });
  const down = { gas: active && held.gas, brake: active && held.brake }; // a paused game shows the pedals up
  const W = size * 2 + 14;
  const { ref, onLayout, clear } = useFingers((fingers) => {
    // left half = brake, right half = accelerator (a thumb may slide from one to the other)
    const gas = active && fingers.some((f) => f.x >= W / 2);
    const brake = active && fingers.some((f) => f.x < W / 2);
    setThrottle((gas ? 1 : 0) - (brake ? 1 : 0));
    setDown((d) => (d.gas === gas && d.brake === brake ? d : { gas, brake }));
  });
  useEffect(() => {
    if (!active) {
      clear();
      setThrottle(0);
    }
  }, [active, setThrottle, clear]);
  return (
    <View ref={ref} onLayout={onLayout} style={[styles.pedals, { width: W, height: size * 1.45 }]}>
      <View pointerEvents="none" accessible accessibilityRole="button" accessibilityLabel="Brake pedal: brake, then reverse" style={[styles.pedal, { width: size, height: size * 1.05 }, down.brake && styles.pedalDown]}>
        <LinearGradient colors={down.brake ? ['#9EA5AD', '#6A7179'] : ['#DDE1E5', '#8E959D']} style={StyleSheet.absoluteFill} />
        {[0.18, 0.34, 0.5, 0.66].map((t) => (
          <View key={t} style={{ position: 'absolute', left: size * 0.12, right: size * 0.12, top: size * 1.05 * t, height: 5, borderRadius: 3, backgroundColor: 'rgba(30,34,40,0.55)' }} />
        ))}
        <BrakeIcon on={down.brake} />
      </View>
      <View pointerEvents="none" accessible accessibilityRole="button" accessibilityLabel="Accelerator pedal: drive forwards" style={[styles.pedal, { width: size * 0.82, height: size * 1.4 }, down.gas && styles.pedalDown]}>
        <LinearGradient colors={down.gas ? ['#9EA5AD', '#6A7179'] : ['#DDE1E5', '#8E959D']} style={StyleSheet.absoluteFill} />
        {[0.2, 0.36, 0.52, 0.68].map((t) => (
          <View key={t} style={{ position: 'absolute', left: size * 0.12, right: size * 0.12, top: size * 1.4 * t, height: 4, borderRadius: 2, backgroundColor: 'rgba(30,34,40,0.55)' }} />
        ))}
        <GasIcon on={down.gas} />
      </View>
    </View>
  );
}

/** The dashboard brake symbol, white on a red badge: a circle with "!" between two arcs. */
function BrakeIcon({ on }: { on: boolean }) {
  const c = '#FFFFFF';
  return (
    <View style={[styles.icon, { boxShadow: on ? '0 0 12px rgba(255,90,70,0.9)' : '0 2px 3px rgba(0,0,0,0.35)' }]}>
      <LinearGradient colors={on ? ['#FF7A66', '#D2402E'] : ['#E5574A', '#A8301F']} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: 4, width: 9, height: 22, borderRadius: 11, borderLeftWidth: 2.5, borderColor: c }} />
      <View style={{ position: 'absolute', right: 4, width: 9, height: 22, borderRadius: 11, borderRightWidth: 2.5, borderColor: c }} />
      <View style={{ width: 17, height: 17, borderRadius: 9, borderWidth: 2.5, borderColor: c, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: c, fontFamily: FONT.bold, fontSize: 10, lineHeight: 12 }}>!</Text>
      </View>
    </View>
  );
}

/** Two white chevrons pointing up on a green badge: go faster. */
function GasIcon({ on }: { on: boolean }) {
  return (
    <View style={[styles.icon, { boxShadow: on ? '0 0 12px rgba(80,230,140,0.9)' : '0 2px 3px rgba(0,0,0,0.35)' }]}>
      <LinearGradient colors={on ? ['#5BE59A', '#21985A'] : ['#3DBE74', '#1D7A45']} style={StyleSheet.absoluteFill} />
      {[0, 1].map((k) => (
        <View key={k} style={{ width: 11, height: 11, marginTop: k ? -4 : 5, borderTopWidth: 3, borderLeftWidth: 3, borderColor: '#FFFFFF', transform: [{ rotate: '45deg' }] }} />
      ))}
    </View>
  );
}

/* ---------- Steering: a wheel, two arrows, or tilt ---------- */
export function Steering({ mode, setSteer, active }: Active & { mode: ControlMode; setSteer: (s: number) => void }) {
  if (mode === 'buttons') return <SteerButtons setSteer={setSteer} active={active} />;
  if (mode === 'tilt') return <TiltSteer setSteer={setSteer} active={active} />;
  return <Wheel setSteer={setSteer} active={active} />;
}

const WHEEL = 132;
const FULL = 2.1; // radians of wheel turn that mean full lock (about 120°)

function Wheel({ setSteer, active }: Active & { setSteer: (s: number) => void }) {
  const [turn, setTurn] = useState(0);
  const g = useRef({ last: null as number | null, total: 0 });
  const angle = (f: Finger) => Math.atan2(f.x - WHEEL / 2, -(f.y - WHEEL / 2));
  const { ref, onLayout, clear } = useFingers((fingers) => {
    if (!active || !fingers.length) {
      // let go: the wheel springs back to straight
      g.current = { last: null, total: 0 };
      setTurn(0);
      setSteer(0);
      return;
    }
    const a = angle(fingers[0]);
    if (g.current.last !== null) {
      let d = a - g.current.last;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      g.current.total = Math.max(-FULL, Math.min(FULL, g.current.total + d));
    }
    g.current.last = a;
    setTurn(g.current.total);
    setSteer(g.current.total / FULL);
  });
  useEffect(() => {
    if (!active) {
      clear();
      g.current = { last: null, total: 0 };
      setSteer(0);
    }
  }, [active, setSteer, clear]);
  return (
    <View ref={ref} onLayout={onLayout} accessible accessibilityLabel="Steering wheel: touch and turn it" style={styles.wheelHit}>
      <View pointerEvents="none" style={[styles.wheel, { transform: [{ rotate: `${turn}rad` }] }]}>
        {/* finger grips round the rim */}
        {Array.from({ length: 14 }, (_, i) => (
          <View key={i} style={{ position: 'absolute', width: 6, height: 14, borderRadius: 3, backgroundColor: '#3A4048', top: WHEEL / 2 - 7 - 16, left: WHEEL / 2 - 3 - 16, transform: [{ rotate: `${(i * 360) / 14}deg` }, { translateY: -(WHEEL / 2 - 8) }] }} />
        ))}
        <View style={styles.spokeL}>
          <LinearGradient colors={['#C3C8CE', '#6B727A']} style={StyleSheet.absoluteFill} />
        </View>
        <View style={styles.spokeR}>
          <LinearGradient colors={['#C3C8CE', '#6B727A']} style={StyleSheet.absoluteFill} />
        </View>
        <View style={styles.spokeV}>
          <LinearGradient colors={['#C3C8CE', '#6B727A']} style={StyleSheet.absoluteFill} />
        </View>
        <View style={styles.hub}>
          <LinearGradient colors={['#3B424A', '#171A1E']} style={StyleSheet.absoluteFill} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>P</Text>
          </View>
        </View>
        <View style={styles.mark} />
      </View>
    </View>
  );
}

function SteerButtons({ setSteer, active }: Active & { setSteer: (s: number) => void }) {
  const [held, setDown] = useState({ l: false, r: false });
  const down = { l: active && held.l, r: active && held.r };
  const W = 72 * 2 + 12;
  const { ref, onLayout, clear } = useFingers((fingers) => {
    const l = active && fingers.some((f) => f.x < W / 2);
    const r = active && fingers.some((f) => f.x >= W / 2);
    setSteer((r ? 1 : 0) - (l ? 1 : 0));
    setDown((d) => (d.l === l && d.r === r ? d : { l, r }));
  });
  useEffect(() => {
    if (!active) {
      clear();
      setSteer(0);
    }
  }, [active, setSteer, clear]);
  const key = (k: 'l' | 'r', label: string) => (
    <View pointerEvents="none" accessible accessibilityRole="button" accessibilityLabel={label} style={[styles.arrow, down[k] && { backgroundColor: C.accent, transform: [{ translateY: 4 }] }]}>
      <View style={{ width: 20, height: 20, borderTopWidth: 5, borderLeftWidth: 5, borderColor: '#FFFFFF', borderRadius: 2, transform: [{ translateX: k === 'l' ? 4 : -4 }, { rotate: k === 'l' ? '-45deg' : '135deg' }] }} />
    </View>
  );
  return (
    <View ref={ref} onLayout={onLayout} style={[styles.arrows, { width: W }]}>
      {key('l', 'Steer left')}
      {key('r', 'Steer right')}
    </View>
  );
}

const TILT_FULL = 0.38; // g of sideways tilt that means full lock
const TILT_DEAD = 0.04;

function TiltSteer({ setSteer, active }: Active & { setSteer: (s: number) => void }) {
  const turn = useScreenTurn(); // which way the screen faces, so tilting right always means the screen's right
  const [ok, setOk] = useState<boolean | null>(null);
  const [lean, setLean] = useState(0);
  const live = useRef({ zero: null as number | null, last: 0, active });
  useEffect(() => {
    live.current.active = active;
    if (!active) setSteer(0);
  }, [active, setSteer]);
  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    let seen = -1;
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
          if (seen !== turn.current) {
            seen = turn.current;
            l.zero = null;
          }
          const { x } = toScreen(raw.x, raw.y, turn.current);
          l.last = x;
          if (l.zero === null) l.zero = x; // the way you hold the phone now counts as straight
          // Android: tilting the right edge down makes x go negative
          const f = Math.max(-1, Math.min(1, -(x - l.zero) / TILT_FULL));
          const s = Math.abs(f) < TILT_DEAD / TILT_FULL ? 0 : f;
          setLean(f);
          if (l.active) setSteer(s);
        });
        setOk(true);
      } catch {
        setOk(false);
      }
    };
    const stop = () => {
      sub?.remove();
      sub = null;
      setSteer(0);
    };
    start();
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') start();
      else stop();
    });
    return () => {
      cancelled = true;
      app.remove();
      stop();
    };
  }, [setSteer, turn]);
  if (ok === false)
    return (
      <View style={styles.tiltBox} pointerEvents="none">
        <Text style={styles.tiltText}>This phone has no tilt sensor. Choose another control in Settings.</Text>
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Centre the steering: hold the phone the way you like and tap"
      onPress={() => {
        live.current.zero = live.current.last;
      }}
      style={styles.tiltBox}>
      <View style={styles.tiltBar}>
        <View style={[styles.tiltDot, { transform: [{ translateX: lean * 44 }] }]} />
      </View>
      <Text style={styles.tiltText}>tilt to steer · tap to centre</Text>
    </Pressable>
  );
}

/* ---------- Joystick: a touch anywhere on the lot; the car drives the way you point ---------- */
const STICK = 120;
const KNOB = 52;
const REACH = (STICK - KNOB) / 2 + 10;

export function FloatingStick({ setStick, active }: Active & { setStick: (x: number, y: number) => void }) {
  const [stick, setStickView] = useState<{ x: number; y: number; kx: number; ky: number } | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const release = () => {
    setStick(0, 0);
    setStickView(null);
  };
  useEffect(() => {
    if (!active) setStick(0, 0);
  }, [active, setStick]);
  const move = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - origin.current.x;
    const dy = e.nativeEvent.pageY - origin.current.y;
    const len = Math.hypot(dx, dy);
    const k = len > REACH ? REACH / len : 1;
    const mag = Math.max(0, Math.min(1, (len - 6) / (REACH - 6)));
    setStick(len > 0 ? (dx / len) * mag : 0, len > 0 ? (dy / len) * mag : 0);
    setStickView((s) => (s ? { ...s, kx: dx * k, ky: dy * k } : s));
  };
  return (
    <View
      style={StyleSheet.absoluteFill}
      onStartShouldSetResponder={() => active}
      onMoveShouldSetResponder={() => active}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        origin.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        setStickView({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, kx: 0, ky: 0 });
      }}
      onResponderMove={move}
      onResponderRelease={release}
      onResponderTerminate={release}
      accessible
      accessibilityLabel="Car park: touch and point where to drive">
      {stick ? (
        <View pointerEvents="none" style={[styles.base, { left: stick.x - STICK / 2, top: stick.y - STICK / 2 }]}>
          <View style={[styles.knob, { transform: [{ translateX: stick.kx }, { translateY: stick.ky }] }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pedals: { flexDirection: 'row', gap: 14, alignItems: 'flex-end', justifyContent: 'center' },
  pedal: { borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', borderWidth: 2, borderColor: '#5F666E', boxShadow: '0 6px 0 #3D434A, 0 8px 10px rgba(0,0,0,0.25)' },
  pedalDown: { transform: [{ translateY: 5 }], boxShadow: '0 1px 0 #3D434A' },
  icon: { position: 'absolute', bottom: 8, width: 38, height: 32, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)' },
  wheelHit: { width: WHEEL, height: WHEEL, alignItems: 'center', justifyContent: 'center' },
  wheel: { width: WHEEL, height: WHEEL, borderRadius: WHEEL / 2, borderWidth: 16, borderColor: '#23282E', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(35,40,46,0.06)', boxShadow: '0 5px 10px rgba(0,0,0,0.35), inset 0 2px 0 rgba(255,255,255,0.12)' },
  spokeL: { position: 'absolute', left: -2, width: WHEEL / 2 - 14, height: 16, borderRadius: 8, overflow: 'hidden' },
  spokeR: { position: 'absolute', right: -2, width: WHEEL / 2 - 14, height: 16, borderRadius: 8, overflow: 'hidden' },
  spokeV: { position: 'absolute', top: WHEEL / 2 - 16, width: 16, height: WHEEL / 2 - 14, borderRadius: 8, overflow: 'hidden' },
  hub: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#8A929B' },
  badge: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.car, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#FFFFFF' },
  badgeText: { fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF' },
  mark: { position: 'absolute', top: -16, width: 12, height: 16, backgroundColor: C.glow, borderRadius: 3 },
  arrows: { flexDirection: 'row', gap: 12 },
  arrow: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#2C3239', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#5F666E', boxShadow: '0 5px 0 #15181B, 0 7px 10px rgba(0,0,0,0.3)' },
  arrowText: { fontSize: 24, color: '#FFFFFF' },
  tiltBox: { alignItems: 'center', gap: 6, maxWidth: 170 },
  tiltBar: { width: 120, height: 30, borderRadius: 15, borderWidth: 2, borderColor: 'rgba(46,123,214,0.45)', backgroundColor: 'rgba(46,123,214,0.1)', alignItems: 'center', justifyContent: 'center' },
  tiltDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.car },
  tiltText: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
  base: { position: 'absolute', width: STICK, height: STICK, borderRadius: STICK / 2, backgroundColor: 'rgba(46,123,214,0.14)', borderWidth: 2, borderColor: 'rgba(46,123,214,0.5)', alignItems: 'center', justifyContent: 'center' },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: 'rgba(46,123,214,0.7)' },
});
