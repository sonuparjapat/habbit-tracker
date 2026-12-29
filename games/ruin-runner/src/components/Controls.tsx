import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Move } from '../engine/run';
import type { ControlMode } from '../store';
import { FONT } from '../theme';

export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'swipe', label: 'Swipe', hint: 'Swipe left, right, up (jump) and down (slide). You can keep your finger down between swipes.' },
  { key: 'tap', label: 'Tap zones', hint: 'Tap the left or right side to change lane, the middle top to jump, the middle bottom to slide' },
  { key: 'buttons', label: 'Buttons', hint: '◀ ▶ under your left thumb, ▲ ▼ under your right thumb' },
];

type Props = { mode: ControlMode; active: boolean; glow: Move | null; onMove: (m: Move) => void; top: number };

/** Every kind of control gives the game the same four moves. */
export function Controls(p: Props) {
  if (p.mode === 'swipe') return <SwipeZone {...p} />;
  if (p.mode === 'tap') return <TapZones {...p} />;
  return <Buttons {...p} />;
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

/* ---------- Swipe ---------- */
const SWIPE = 20; // pixels that make a swipe
const AGAIN = 70; // further in the SAME direction before it counts as a second swipe
function SwipeZone({ active, onMove, top }: Props) {
  const s = useRef({ on: false, x: 0, y: 0, last: null as Move | null });
  const { ref, onLayout, clear } = useFingers((f) => {
    const t = s.current;
    if (!active || f.length === 0) {
      t.on = false;
      return;
    }
    const p = f[f.length - 1]; // the newest finger
    if (!t.on) {
      s.current = { on: true, x: p.x, y: p.y, last: null };
      return;
    }
    const dx = p.x - t.x, dy = p.y - t.y;
    const m: Move = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'L' : 'R') : dy < 0 ? 'U' : 'D';
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    // the move happens as soon as the finger has gone far enough, not when it lifts
    if (far < (m === t.last ? AGAIN : SWIPE)) return;
    s.current = { on: true, x: p.x, y: p.y, last: m };
    onMove(m);
  });
  useEffect(() => {
    if (!active) clear();
  }, [active, clear]);
  return <View ref={ref} onLayout={onLayout} accessible accessibilityLabel="Play area: swipe left, right, up or down" style={[StyleSheet.absoluteFill, { top }]} />;
}

/* ---------- Tap zones ---------- */
function TapZones({ active, glow, onMove, top }: Props) {
  const zone = (m: Move, label: string, style: ViewStyle) => <Zone key={m} m={m} label={label} style={style} active={active} glow={glow === m} onMove={onMove} />;
  return (
    <View style={[StyleSheet.absoluteFill, { top }]} pointerEvents="box-none">
      {zone('L', 'Left lane', { left: 0, top: 0, bottom: 0, width: '32%' })}
      {zone('R', 'Right lane', { right: 0, top: 0, bottom: 0, width: '32%' })}
      {zone('U', 'Jump', { left: '32%', right: '32%', top: 0, height: '55%' })}
      {zone('D', 'Slide', { left: '32%', right: '32%', bottom: 0, height: '45%' })}
    </View>
  );
}
function Zone({ m, label, style, active, glow, onMove }: { m: Move; label: string; style: ViewStyle; active: boolean; glow: boolean; onMove: (m: Move) => void }) {
  const n = useRef(0);
  const { ref, onLayout, clear } = useFingers((f) => {
    const now = active ? f.length : 0;
    if (now > n.current) onMove(m);
    n.current = now;
  });
  useEffect(() => {
    if (!active) clear();
  }, [active, clear]);
  return <View ref={ref} onLayout={onLayout} accessible accessibilityRole="button" accessibilityLabel={label} style={[{ position: 'absolute' }, style, glow && styles.zoneGlow]} />;
}

/* ---------- Buttons ---------- */
function Buttons({ active, glow, onMove }: Props) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 10) + 14;
  const one = (m: Move, label: string) => <Pad key={m} m={m} label={label} active={active} glow={glow === m} onMove={onMove} />;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={[styles.pair, { bottom, left: insets.left + 14 }]} pointerEvents="box-none">
        {one('L', 'Left')}
        {one('R', 'Right')}
      </View>
      <View style={[styles.pair, { bottom, right: insets.right + 14, flexDirection: 'column' }]} pointerEvents="box-none">
        {one('U', 'Jump')}
        {one('D', 'Slide')}
      </View>
    </View>
  );
}
const TURN: Record<Move, string> = { U: '45deg', R: '135deg', D: '225deg', L: '-45deg' };
function Pad({ m, label, active, glow, onMove }: { m: Move; label: string; active: boolean; glow: boolean; onMove: (m: Move) => void }) {
  const n = useRef(0);
  const [down, setDown] = useState(false);
  const { ref, onLayout, clear } = useFingers((f) => {
    const now = active ? f.length : 0;
    if (now > n.current) onMove(m);
    n.current = now;
    setDown(now > 0);
  });
  useEffect(() => {
    if (!active) clear();
  }, [active, clear]);
  return (
    <View ref={ref} onLayout={onLayout} accessible accessibilityRole="button" accessibilityLabel={label} style={[styles.pad, down && active && { transform: [{ scale: 0.92 }] }, glow && styles.glow]}>
      <LinearGradient colors={down && active ? ['#FFD48A', '#F08A1D'] : ['#2A736A', '#0F3A3C']} style={[StyleSheet.absoluteFill, { borderRadius: 24 }]} />
      <View style={[styles.arrow, { transform: [{ rotate: TURN[m] }] }]} />
      <Text style={styles.padText}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  zoneGlow: { backgroundColor: 'rgba(255,228,92,0.16)', borderWidth: 3, borderColor: 'rgba(255,228,92,0.8)', borderRadius: 24 },
  pair: { position: 'absolute', flexDirection: 'row', gap: 12, alignItems: 'flex-end' },
  pad: { width: 76, height: 76, borderRadius: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.7)', opacity: 0.88, boxShadow: '0 5px 0 rgba(0,0,0,0.4)' },
  arrow: { width: 18, height: 18, borderTopWidth: 5, borderLeftWidth: 5, borderColor: '#FFFFFF', marginTop: 4 },
  padText: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF', letterSpacing: 1, marginTop: 4 },
  glow: { borderColor: '#FFE45C', borderWidth: 5, boxShadow: '0 0 22px #FFE45C', opacity: 1 },
});
