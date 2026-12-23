import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ControlMode } from '../store';
import { C, FONT } from '../theme';

export const CONTROL_MODES: { key: ControlMode; label: string; hint: string }[] = [
  { key: 'split', label: 'Two thumbs', hint: 'Tap the right half to jump (hold for higher), the left half to slide' },
  { key: 'buttons', label: 'Buttons', hint: 'A JUMP button on the right and a SLIDE button on the left' },
  { key: 'swipe', label: 'Swipe', hint: 'Tap or swipe up to jump (hold for higher), swipe down to slide' },
];

type Props = { mode: ControlMode; active: boolean; glow: 'jump' | 'slide' | null; onJump: (down: boolean) => void; onSlide: () => void; top: number };

/** The controls give the game two things: the jump button going down or up, and a slide. */
export function Controls(p: Props) {
  if (p.mode === 'swipe') return <SwipeZone {...p} />;
  return <Pads {...p} big={p.mode === 'split'} />;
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


/** A glossy round badge with an arrow: up for jump, down for slide. */
function Badge({ kind, down, glow, size }: { kind: 'jump' | 'slide'; down: boolean; glow: boolean; size: number }) {
  const jump = kind === 'jump';
  const arrow = size * 0.2;
  return (
    <View pointerEvents="none" style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }, down && styles.badgeDown, glow && styles.glow]}>
      <LinearGradient colors={jump ? (down ? ['#FFB08A', '#FF5A3C'] : ['#FF8A5C', '#C2361C']) : down ? ['#9FE0FF', '#3E8AD8'] : ['#5FB4F0', '#2456A8']} style={StyleSheet.absoluteFill} />
      <View style={styles.badgeShine} />
      <View style={{ width: arrow, height: arrow, borderTopWidth: 5, borderLeftWidth: 5, borderColor: '#FFFFFF', transform: [{ rotate: jump ? '45deg' : '225deg' }], marginTop: jump ? arrow * 0.5 : -arrow * 0.3 }} />
      <Text style={[styles.badgeText, { fontSize: Math.max(11, size * 0.14) }]}>{jump ? 'JUMP' : 'SLIDE'}</Text>
    </View>
  );
}

/* ---------- Two thumbs (each half of the screen) or two buttons in the corners ---------- */
function Pads({ active, glow, onJump, onSlide, top, big }: Props & { big: boolean }) {
  const insets = useSafeAreaInsets();
  const held = useRef(0);
  const taps = useRef(0);
  const [down, setDown] = useState({ jump: false, slide: false });
  const { ref: jumpRef, onLayout: jumpLayout, clear: clearJ } = useFingers((f) => {
    const n = active ? f.length : 0;
    if (n > 0 && held.current === 0) onJump(true);
    if (n === 0 && held.current > 0) onJump(false);
    held.current = n;
    setDown((d) => (d.jump === n > 0 ? d : { ...d, jump: n > 0 }));
  });
  const { ref: slideRef, onLayout: slideLayout, clear: clearS } = useFingers((f) => {
    const n = active ? f.length : 0;
    if (n > taps.current) onSlide();
    taps.current = n;
    setDown((d) => (d.slide === n > 0 ? d : { ...d, slide: n > 0 }));
  });
  useEffect(() => {
    if (!active) {
      clearJ();
      clearS();
      if (held.current > 0) onJump(false);
      held.current = 0;
      taps.current = 0;
    }
  }, [active, clearJ, clearS, onJump]);
  const shown = { jump: active && down.jump, slide: active && down.slide };
  const size = big ? 74 : 104;
  const pad = { bottom: Math.max(insets.bottom, 10) + 12 };
  if (big)
    return (
      <View style={[StyleSheet.absoluteFill, { top }]} pointerEvents="box-none">
        <View ref={slideRef} onLayout={slideLayout} accessible accessibilityRole="button" accessibilityLabel="Slide: tap the left half" style={[styles.half, { left: 0 }]}>
          <View style={[styles.corner, pad, { left: insets.left + 16 }]}>
            <Badge kind="slide" down={shown.slide} glow={glow === 'slide'} size={size} />
          </View>
        </View>
        <View ref={jumpRef} onLayout={jumpLayout} accessible accessibilityRole="button" accessibilityLabel="Jump: tap the right half, hold for higher" style={[styles.half, { right: 0 }]}>
          <View style={[styles.corner, pad, { right: insets.right + 16 }]}>
            <Badge kind="jump" down={shown.jump} glow={glow === 'jump'} size={size} />
          </View>
        </View>
        {glow ? <View pointerEvents="none" style={[styles.halfGlow, glow === 'jump' ? { right: 0 } : { left: 0 }]} /> : null}
      </View>
    );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View ref={slideRef} onLayout={slideLayout} accessible accessibilityRole="button" accessibilityLabel="Slide button" style={[styles.corner, pad, { left: insets.left + 16 }]}>
        <Badge kind="slide" down={shown.slide} glow={glow === 'slide'} size={size} />
      </View>
      <View ref={jumpRef} onLayout={jumpLayout} accessible accessibilityRole="button" accessibilityLabel="Jump button, hold for higher" style={[styles.corner, pad, { right: insets.right + 16 }]}>
        <Badge kind="jump" down={shown.jump} glow={glow === 'jump'} size={size} />
      </View>
    </View>
  );
}

/* ---------- Swipe: tap or swipe up to jump, swipe down to slide ---------- */
const SWIPE = 18; // pixels of movement that make a swipe
const WAIT_MS = 90; // a touch that does not move this long is a jump
function SwipeZone({ active, glow, onJump, onSlide, top }: Props) {
  const s = useRef({ on: false, x: 0, y: 0, jumped: false, slid: false, timer: 0 as ReturnType<typeof setTimeout> | 0 });
  const jumpNow = () => {
    const t = s.current;
    if (t.jumped || t.slid || !t.on) return;
    t.jumped = true;
    onJump(true);
  };
  const { ref: zoneRef, onLayout: zoneLayout, clear } = useFingers((f) => {
    const t = s.current;
    if (!active) return;
    if (f.length > 0 && !t.on) {
      Object.assign(t, { on: true, x: f[0].x, y: f[0].y, jumped: false, slid: false });
      t.timer = setTimeout(jumpNow, WAIT_MS);
      return;
    }
    if (f.length > 0 && t.on) {
      const dy = f[0].y - t.y;
      if (dy > SWIPE && !t.jumped && !t.slid) {
        t.slid = true;
        onSlide();
      } else if (dy < -SWIPE) jumpNow();
      return;
    }
    if (f.length === 0 && t.on) {
      if (t.timer) clearTimeout(t.timer);
      // a quick tap that never waited long enough still jumps
      if (!t.jumped && !t.slid) {
        onJump(true);
        t.jumped = true;
      }
      if (t.jumped) onJump(false);
      t.on = false;
    }
  });
  useEffect(() => {
    if (!active) {
      clear();
      const t = s.current;
      if (t.timer) clearTimeout(t.timer);
      if (t.on && t.jumped) onJump(false);
      t.on = false;
    }
  }, [active, clear, onJump]);
  useEffect(() => () => {
    const t = s.current;
    if (t.timer) clearTimeout(t.timer);
  }, []);
  return (
    <View ref={zoneRef} onLayout={zoneLayout} accessible accessibilityLabel="Play area: tap or swipe up to jump, swipe down to slide" style={[StyleSheet.absoluteFill, { top }]}>
      <Text pointerEvents="none" style={[styles.swipeHint, glow && { color: '#FFE45C', opacity: 1 }]}>
        {glow === 'slide' ? '▼  swipe down to slide' : glow === 'jump' ? '▲  tap or swipe up to jump' : '▲ jump   ·   ▼ slide'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  half: { position: 'absolute', top: 0, bottom: 0, width: '50%' },
  halfGlow: { position: 'absolute', top: 0, bottom: 0, width: '50%', backgroundColor: 'rgba(255,228,92,0.12)', borderWidth: 3, borderColor: 'rgba(255,228,92,0.7)', borderRadius: 24 },
  corner: { position: 'absolute' },
  badge: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.75)', boxShadow: '0 5px 0 rgba(0,0,0,0.35), 0 8px 14px rgba(0,0,0,0.3)', opacity: 0.92 },
  badgeDown: { transform: [{ translateY: 4 }, { scale: 0.95 }], boxShadow: '0 1px 0 rgba(0,0,0,0.35)' },
  badgeShine: { position: 'absolute', left: '18%', right: '18%', top: 4, height: '34%', borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.22)' },
  badgeText: { fontFamily: FONT.bold, color: '#FFFFFF', letterSpacing: 1, marginTop: 2 },
  glow: { borderColor: '#FFE45C', borderWidth: 5, boxShadow: '0 0 22px #FFE45C', opacity: 1 },
  swipeHint: { position: 'absolute', bottom: 18, alignSelf: 'center', fontFamily: FONT.semi, fontSize: 15, color: C.ink, opacity: 0.55, letterSpacing: 1 },
});
