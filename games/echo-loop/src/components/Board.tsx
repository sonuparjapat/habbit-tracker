import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { CRACK, crackTick, DOOR, EXIT, GATE, gateShut, ONEWAY, PLATE, PORTAL, WALL, type Level, type Run } from '../engine/echo';
import { useSave } from '../store';
import { C, GHOSTS, HEROES, KEYS, LABS, RAINBOW, type HeroLook } from '../theme';

const MOVE_MS = 150;

/** A clock from 0 to 1 that repeats (stands still when the phone asks for reduced motion). */
function useLoop(ms: number, bounce: boolean) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!still) p.set(withRepeat(withTiming(1, { duration: ms, easing: bounce ? Easing.inOut(Easing.sin) : Easing.linear }), -1, bounce));
  }, [p, ms, bounce, still]);
  return p;
}

/** The glowing hero orb (also used, standing still, in the hero lab). */
export function HeroOrb({ look, size, eyes = true }: { look: HeroLook; size: number; eyes?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', borderWidth: 2, borderColor: '#FFFFFF', boxShadow: `0 0 ${size * 0.55}px ${look.glow}`, alignItems: 'center', justifyContent: 'center' }}>
      <LinearGradient colors={look.rainbow ? [...RAINBOW] : [look.core, look.deep]} start={{ x: 0.2, y: 0.1 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', top: size * 0.1, left: size * 0.18, width: size * 0.3, height: size * 0.2, borderRadius: size, backgroundColor: 'rgba(255,255,255,0.75)', transform: [{ rotate: '-25deg' }] }} />
      {eyes ? (
        <View style={styles.eyes}>
          <View style={[styles.eye, { width: size * 0.17, height: size * 0.25 }]} />
          <View style={[styles.eye, { width: size * 0.17, height: size * 0.25 }]} />
        </View>
      ) : null}
    </View>
  );
}

/** Glides to its cell. Used for you and for every echo. */
function Sprite({ cell, level, cs, size, children }: { cell: number; level: Level; cs: number; size: number; children: React.ReactNode }) {
  const x = (cell % level.w) * cs + (cs - size) / 2;
  const y = Math.floor(cell / level.w) * cs + (cs - size) / 2;
  const sx = useSharedValue(x);
  const sy = useSharedValue(y);
  useEffect(() => {
    sx.set(withTiming(x, { duration: MOVE_MS, easing: Easing.out(Easing.quad) }));
    sy.set(withTiming(y, { duration: MOVE_MS, easing: Easing.out(Easing.quad) }));
  }, [x, y, sx, sy]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: sx.get() }, { translateY: sy.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, style]}>
      {children}
    </Animated.View>
  );
}

/** A plate: a glowing ring. While somebody stands on it, it fills with colour and a ring pulses out. */
function Plate({ cs, color, on, symbol }: { cs: number; color: string; on: boolean; symbol: string | null }) {
  const p = useLoop(900, false);
  const pulse = useAnimatedStyle(() => ({ opacity: on ? 0.8 * (1 - p.get()) : 0, transform: [{ scale: 0.7 + p.get() * 0.6 }] }));
  const d = cs * 0.66;
  return (
    <View style={{ width: d, height: d, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: d, height: d, borderRadius: d, borderWidth: 2, borderColor: color }, pulse]} />
      <View style={[styles.plate, { width: d, height: d, borderRadius: d, borderColor: color, backgroundColor: on ? color : 'rgba(0,0,0,0.25)', boxShadow: on ? `0 0 ${cs * 0.45}px ${color}` : `0 0 ${cs * 0.15}px ${color}` }]}>
        <View style={{ width: d * 0.42, height: d * 0.42, borderRadius: d, backgroundColor: on ? 'rgba(255,255,255,0.45)' : color, opacity: on ? 1 : 0.35 }} />
        {symbol ? <Text style={[styles.sym, { position: 'absolute', fontSize: cs * 0.28, color: on ? C.wall : color }]}>{symbol}</Text> : null}
      </View>
    </View>
  );
}

/** A door: a striped energy wall when shut, a dashed outline when open. */
function Door({ cs, color, open, symbol }: { cs: number; color: string; open: boolean; symbol: string | null }) {
  const s = cs * 0.9;
  if (open)
    return (
      <View style={[styles.door, { width: s, height: s, borderColor: color, borderStyle: 'dashed', opacity: 0.75 }]}>
        {symbol ? <Text style={[styles.sym, { fontSize: cs * 0.32, color }]}>{symbol}</Text> : null}
      </View>
    );
  return (
    <View style={[styles.door, { width: s, height: s, borderColor: '#FFFFFF', overflow: 'hidden', boxShadow: `0 0 ${cs * 0.3}px ${color}` }]}>
      <LinearGradient colors={[color, color + 'AA']} style={StyleSheet.absoluteFill} />
      {[-0.5, 0, 0.5].map((k) => (
        <View key={k} style={{ position: 'absolute', width: s * 0.14, height: s * 1.6, backgroundColor: 'rgba(255,255,255,0.28)', left: s * (0.43 + k), top: -s * 0.3, transform: [{ rotate: '35deg' }] }} />
      ))}
      {symbol ? <Text style={[styles.sym, { fontSize: cs * 0.34, color: C.wall }]}>{symbol}</Text> : null}
    </View>
  );
}

/** The exit: a golden portal with a turning dashed ring around a star. */
function Portal({ cs }: { cs: number }) {
  const p = useLoop(5000, false);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${p.get() * 360}deg` }] }));
  const d = cs * 0.86;
  return (
    <View style={{ width: d, height: d, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: d * 0.8, height: d * 0.8, borderRadius: d, backgroundColor: 'rgba(255,200,61,0.25)', boxShadow: `0 0 ${cs * 0.5}px ${C.gold}` }} />
      <Animated.View style={[{ position: 'absolute', width: d, height: d, borderRadius: d, borderWidth: Math.max(2, cs * 0.06), borderColor: C.gold, borderStyle: 'dashed' }, spin]} />
      <Text style={[styles.exit, { fontSize: cs * 0.5, lineHeight: cs * 0.6 }]}>★</Text>
    </View>
  );
}

/** A one-way arrow: you may only step on it going this way. */
function Arrow({ cs, dir }: { cs: number; dir: number }) {
  const p = useLoop(900, true);
  const nudge = useAnimatedStyle(() => {
    const k = (p.get() - 0.5) * cs * 0.12;
    return { transform: [{ translateX: dir === 1 ? k : dir === 3 ? -k : 0 }, { translateY: dir === 2 ? k : dir === 0 ? -k : 0 }] };
  });
  return (
    <Animated.Text style={[styles.arrow, { fontSize: cs * 0.5, lineHeight: cs * 0.62 }, nudge]} allowFontScaling={false}>
      {'▲▶▼◀'[dir]}
    </Animated.Text>
  );
}

/** A blinking gate: red bars while shut, a green outline while open. It changes every tick. */
function Gate({ cs, shut }: { cs: number; shut: boolean }) {
  const s = cs * 0.86;
  return (
    <View style={[styles.door, { width: s, height: s, borderColor: shut ? '#FF5A6E' : '#5BE38C', borderStyle: shut ? 'solid' : 'dashed', backgroundColor: shut ? 'rgba(255,90,110,0.28)' : 'transparent', boxShadow: shut ? `0 0 ${cs * 0.3}px #FF5A6E` : 'none' }]}>
      {shut ? [0.28, 0.5, 0.72].map((k) => <View key={k} style={{ position: 'absolute', left: s * k - 2, top: 3, bottom: 3, width: 4, borderRadius: 2, backgroundColor: '#FFD0D6' }} />) : null}
    </View>
  );
}

/** A warp portal (purple, so it never looks like the gold exit): step in, come out of its twin. */
function Warp({ cs }: { cs: number }) {
  const p = useLoop(2400, false);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${-p.get() * 360}deg` }] }));
  const d = cs * 0.78;
  return (
    <View style={{ width: d, height: d, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: d * 0.7, height: d * 0.7, borderRadius: d, backgroundColor: 'rgba(176,108,255,0.45)', boxShadow: `0 0 ${cs * 0.45}px #B06CFF` }} />
      <Animated.View style={[{ position: 'absolute', width: d, height: d, borderRadius: d, borderWidth: Math.max(2, cs * 0.07), borderColor: '#C9A2FF', borderTopColor: 'transparent', borderBottomColor: 'transparent' }, spin]} />
    </View>
  );
}

/** Cracked floor: shows how many ticks are left, then caves in. */
function Crack({ cs, left }: { cs: number; left: number }) {
  if (left <= 0) return <View style={{ width: cs * 0.8, height: cs * 0.8, borderRadius: cs * 0.2, backgroundColor: '#07060F', borderWidth: 2, borderColor: 'rgba(255,255,255,0.08)' }} />;
  return (
    <View style={{ width: cs * 0.86, height: cs * 0.86, alignItems: 'center', justifyContent: 'center' }}>
      {[-30, 25, 70].map((r) => <View key={r} style={{ position: 'absolute', width: cs * 0.7, height: 2, backgroundColor: 'rgba(255,200,140,0.55)', transform: [{ rotate: `${r}deg` }] }} />)}
      <Text style={[styles.crackNum, { fontSize: cs * 0.3 }]}>{left}</Text>
    </View>
  );
}

/**
 * The room. `t` is the current tick: ghosts stand where they were at that tick, you stand on `runner`.
 * A plate glows while somebody stands on it, and its doors are open at that moment.
 */
export function Board({ level, ghosts, t, runner, hintRun, symbols, width, dark = false }: { level: Level; ghosts: Run[]; t: number; runner: number; hintRun: Run | null; symbols: boolean; width: number; dark?: boolean }) {
  const save = useSave();
  const lab = LABS[save.lab] ?? LABS[0];
  const hero = HEROES[save.hero] ?? HEROES[0];
  const cs = Math.floor((width - 8) / level.w); // 8 = the glowing frame
  const held = [false, false, false]; // per colour: its doors are open
  const pressed = new Set<number>(); // the plates somebody is standing on
  for (const cell of [...ghosts.map((g) => g[Math.min(t, g.length - 1)]), runner]) {
    if (level.cells[cell] === PLATE) {
      held[level.color[cell]] = true;
      pressed.add(cell);
    }
  }
  // lights out: you and your echoes light up the squares right around you
  const lights = dark ? [...ghosts.map((g) => g[Math.min(t, g.length - 1)]), runner] : [];
  const lit = (i: number) => lights.some((c) => Math.max(Math.abs((c % level.w) - (i % level.w)), Math.abs(Math.floor(c / level.w) - Math.floor(i / level.w))) <= 1);

  return (
    <View style={[styles.board, { width: cs * level.w + 8, height: cs * level.h + 8, backgroundColor: lab.edge, borderColor: lab.glow + '88', boxShadow: `0 0 26px ${lab.glow}55` }]} accessible accessibilityLabel={`Room, ${level.w} by ${level.h}. Tick ${t} of ${level.T}.`}>
      <View style={{ width: cs * level.w, height: cs * level.h }}>
        {level.cells.map((type, i) => {
          const left = (i % level.w) * cs;
          const top = Math.floor(i / level.w) * cs;
          const key = KEYS[level.color[i]];
          const pad = Math.max(1, cs * 0.04);
          let inner = null;
          let bg = ((i % level.w) + Math.floor(i / level.w)) % 2 ? lab.floorAlt : lab.floor;
          if (type === WALL) bg = lab.wall;
          if (type === PLATE) inner = <Plate cs={cs} color={key.color} on={pressed.has(i)} symbol={symbols ? key.symbol : null} />;
          else if (type === DOOR) inner = <Door cs={cs} color={key.color} open={held[level.color[i]]} symbol={symbols ? key.symbol : null} />;
          else if (type === EXIT) inner = <Portal cs={cs} />;
          else if (type === ONEWAY) inner = <Arrow cs={cs} dir={level.color[i]} />;
          else if (type === GATE) inner = <Gate cs={cs} shut={gateShut(level, i, t)} />;
          else if (type === PORTAL) inner = <Warp cs={cs} />;
          else if (type === CRACK) inner = <Crack cs={cs} left={crackTick(level) - 1 - t} />;
          else if (i === level.start) inner = <View style={{ width: cs * 0.5, height: cs * 0.5, borderRadius: cs * 0.25, borderWidth: 2, borderColor: hero.glow, borderStyle: 'dashed', opacity: 0.6 }} />;
          return (
            <View
              key={i}
              style={[
                styles.cell,
                { left: left + pad, top: top + pad, width: cs - pad * 2, height: cs - pad * 2, backgroundColor: bg, borderRadius: Math.max(3, cs * 0.14) },
                type === WALL ? styles.wall : styles.floorEdge,
              ]}>
              {inner}
              {dark && !lit(i) ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#05040C', opacity: type === EXIT ? 0.55 : 0.93, borderRadius: Math.max(3, cs * 0.14) }]} /> : null}
            </View>
          );
        })}

        {hintRun
          ? hintRun.slice(t + 1).map((cell, k) => (
              <View
                key={`h${k}`}
                pointerEvents="none"
                style={{ position: 'absolute', left: (cell % level.w) * cs + cs * 0.4, top: Math.floor(cell / level.w) * cs + cs * 0.4, width: cs * 0.2, height: cs * 0.2, borderRadius: cs * 0.1, backgroundColor: C.gold, opacity: 0.85, boxShadow: `0 0 6px ${C.gold}` }}
              />
            ))
          : null}

        {ghosts.map((g, i) => {
          const size = cs * 0.56;
          const color = GHOSTS[i % GHOSTS.length];
          return (
            <Sprite key={i} cell={g[Math.min(t, g.length - 1)]} level={level} cs={cs} size={size}>
              <View style={[styles.ghost, { width: size, height: size, borderRadius: size, backgroundColor: color, boxShadow: `0 0 ${size * 0.5}px ${color}` }]}>
                <Text style={[styles.ghostNum, { fontSize: size * 0.44 }]}>{i + 1}</Text>
              </View>
            </Sprite>
          );
        })}
        <Sprite cell={runner} level={level} cs={cs} size={cs * 0.68}>
          <HeroOrb look={hero} size={cs * 0.68} />
        </Sprite>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: 20, overflow: 'hidden', alignSelf: 'center', padding: 2, borderWidth: 2 },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  wall: { borderTopWidth: 2, borderTopColor: 'rgba(255,255,255,0.08)', borderBottomWidth: 2, borderBottomColor: 'rgba(0,0,0,0.35)' },
  floorEdge: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)' },
  plate: { borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  door: { borderWidth: 2.5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sym: { fontWeight: '900' },
  arrow: { color: '#7FE7FF', fontWeight: '900', textShadowColor: '#2FB8E0', textShadowRadius: 8 },
  crackNum: { fontWeight: '900', color: '#FFD9A8', textShadowColor: '#000000', textShadowRadius: 4 },
  exit: { color: '#FFF4C8', textShadowColor: C.gold, textShadowRadius: 10 },
  ghost: { opacity: 0.66, borderWidth: 2, borderColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  ghostNum: { fontWeight: '900', color: 'rgba(20,16,50,0.75)' },
  eyes: { flexDirection: 'row', gap: 4 },
  eye: { backgroundColor: '#1A1740', borderRadius: 4 },
});
