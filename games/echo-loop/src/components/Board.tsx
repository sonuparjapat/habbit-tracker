import { useEffect, useRef } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { CRACK, crackTick, DOOR, EXIT, GATE, gateShut, ONEWAY, PLATE, PORTAL, WALL, type Level, type Run } from '../engine/echo';
import { DOOR_ART, FLOOR_ART, GATE_ART, GHOST_ART, HERO_ART, PLATE_ART, ROOM, WALL_ART } from '../pictures';
import { useSave } from '../store';
import { C, GHOSTS, KEYS, LABS } from '../theme';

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

/** The robot hero, or one of his echoes. `size` is his height. */
export function Robot({ art, size }: { art: number; size: number }) {
  return <Image source={art} style={{ width: (size * 200) / 220, height: size }} />;
}

/** Glides to its cell with a small hop. Used for you and for every echo. The feet stand just below the middle of the cell. */
function Sprite({ cell, level, cs, size, children }: { cell: number; level: Level; cs: number; size: number; children: React.ReactNode }) {
  const x = (cell % level.w) * cs + (cs - (size * 200) / 220) / 2;
  const y = Math.floor(cell / level.w) * cs + cs * 0.88 - size;
  const sx = useSharedValue(x);
  const sy = useSharedValue(y);
  const hop = useSharedValue(0);
  const from = useRef(cell);
  useEffect(() => {
    sx.set(withTiming(x, { duration: MOVE_MS, easing: Easing.out(Easing.quad) }));
    sy.set(withTiming(y, { duration: MOVE_MS, easing: Easing.out(Easing.quad) }));
    if (from.current !== cell) hop.set(withSequence(withTiming(1, { duration: MOVE_MS * 0.5 }), withTiming(0, { duration: MOVE_MS * 0.6 })));
    from.current = cell;
  }, [x, y, cell, sx, sy, hop]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: sx.get() }, { translateY: sy.get() - hop.get() * cs * 0.13 }, { scaleY: 1 + hop.get() * 0.06 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      {children}
    </Animated.View>
  );
}

/** A picture that stands up out of its cell: 16/128 wider on each side, 32/128 higher and 16/128 lower than the cell. */
function Stand({ art, cs, children }: { art: number; cs: number; children?: React.ReactNode }) {
  return (
    <View style={{ position: 'absolute', left: -cs * 0.125, top: -cs * 0.25, width: cs * 1.25, height: cs * 1.375 }}>
      <Image source={art} style={{ width: cs * 1.25, height: cs * 1.375 }} />
      {children}
    </View>
  );
}
/** The sign of a colour (for players who cannot tell the colours apart), in the middle of the cell. */
const Sign = ({ cs, text, color, y = 0.5 }: { cs: number; text: string | null; color: string; y?: number }) =>
  text ? (
    <Text allowFontScaling={false} style={[styles.sym, { left: 0, width: cs, top: cs * (y - 0.24), fontSize: cs * 0.32, lineHeight: cs * 0.48, color }]}>
      {text}
    </Text>
  ) : null;

/** A plate: while somebody stands on it, it is pressed down, full of light, and a ring runs out of it. */
function Plate({ cs, k, on, symbol }: { cs: number; k: number; on: boolean; symbol: string | null }) {
  const p = useLoop(900, false);
  const pulse = useAnimatedStyle(() => ({ opacity: on ? 0.9 * (1 - p.get()) : 0, transform: [{ scale: 0.8 + p.get() * 0.5 }] }));
  return (
    <>
      <Stand art={PLATE_ART[k][on ? 1 : 0]} cs={cs} />
      <Animated.View style={[{ position: 'absolute', left: cs * 0.12, top: cs * 0.12, width: cs * 0.76, height: cs * 0.76, borderRadius: cs, borderWidth: 2, borderColor: KEYS[k].color }, pulse]} />
      <Sign cs={cs} text={symbol} color={on ? '#1A1740' : '#FFFFFF'} />
    </>
  );
}

/** A ring in the floor with a turning swirl of light: the golden exit (with a star over it) or a purple warp portal. */
function Portal({ cs, warp = false }: { cs: number; warp?: boolean }) {
  const p = useLoop(warp ? 2400 : 5000, false);
  const float = useLoop(1100, true);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${(warp ? -360 : 360) * p.get()}deg` }] }));
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: (0.5 - float.get()) * cs * 0.1 }] }));
  const d = cs * 0.7;
  return (
    <>
      <Stand art={warp ? ROOM.warp : ROOM.exit} cs={cs} />
      <Animated.View style={[{ position: 'absolute', left: (cs - d) / 2, top: (cs - d) / 2 }, spin]}>
        <Image source={warp ? ROOM.purple : ROOM.gold} style={{ width: d, height: d }} />
      </Animated.View>
      {warp ? null : (
        <Animated.View style={[{ position: 'absolute', left: cs * 0.14, top: cs * 0.06 }, lift]}>
          <Image source={ROOM.star} style={{ width: cs * 0.72, height: cs * 0.72 }} />
        </Animated.View>
      )}
    </>
  );
}

/** A one-way belt: you may only step on it going this way. */
function Arrow({ cs, dir }: { cs: number; dir: number }) {
  const p = useLoop(900, true);
  const nudge = useAnimatedStyle(() => ({ opacity: 0.72 + p.get() * 0.28 }));
  return (
    <Animated.View style={nudge}>
      <Image source={ROOM.arrow} style={{ width: cs, height: cs, transform: [{ rotate: `${dir * 90}deg` }] }} />
    </Animated.View>
  );
}

/** Cracked floor: shows how many ticks are left, then caves in. */
function Crack({ cs, left }: { cs: number; left: number }) {
  return (
    <>
      <Image source={left <= 0 ? ROOM.hole : ROOM.crack} style={{ width: cs, height: cs }} />
      {left > 0 ? <Text allowFontScaling={false} style={[styles.sym, styles.crackNum, { left: 0, width: cs, top: cs * 0.24, fontSize: cs * 0.36, lineHeight: cs * 0.52 }]}>{left}</Text> : null}
    </>
  );
}

/** Which floor panel lies on a cell: two colours like a chess board, and now and then one with a grille. */
const floorOf = (i: number, w: number) => ((i * 37) % 11 === 3 ? 2 : ((i % w) + Math.floor(i / w)) % 2);

/**
 * The room. `t` is the current tick: ghosts stand where they were at that tick, you stand on `runner`.
 * A plate glows while somebody stands on it, and its doors are open at that moment.
 */
export function Board({ level, ghosts, t, runner, hintRun, symbols, width, dark = false }: { level: Level; ghosts: Run[]; t: number; runner: number; hintRun: Run | null; symbols: boolean; width: number; dark?: boolean }) {
  const save = useSave();
  const lab = LABS[save.lab] ?? LABS[0];
  const floors = FLOOR_ART[save.lab] ?? FLOOR_ART[0];
  const walls = WALL_ART[save.lab] ?? WALL_ART[0];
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
        {/* first the whole floor, then everything that stands on it, row by row */}
        {level.cells.map((type, i) => (
          <Image key={`f${i}`} source={floors[floorOf(i, level.w)]} style={{ position: 'absolute', left: (i % level.w) * cs, top: Math.floor(i / level.w) * cs, width: cs, height: cs }} />
        ))}
        {level.cells.map((type, i) => {
          const k = level.color[i];
          const symbol = symbols && KEYS[k] ? KEYS[k].symbol : null;
          let inner = null;
          if (type === WALL) inner = <Stand art={walls[(i * 7) % 3 === 0 ? 1 : 0]} cs={cs} />;
          else if (type === PLATE) inner = <Plate cs={cs} k={k} on={pressed.has(i)} symbol={symbol} />;
          else if (type === DOOR)
            inner = (
              <>
                <Stand art={DOOR_ART[k][held[k] ? 1 : 0]} cs={cs} />
                <Sign cs={cs} text={symbol} color="#FFFFFF" y={held[k] ? 0.32 : 0.41} />
              </>
            );
          else if (type === EXIT) inner = <Portal cs={cs} />;
          else if (type === ONEWAY) inner = <Arrow cs={cs} dir={k} />;
          else if (type === GATE) inner = <Stand art={GATE_ART[gateShut(level, i, t) ? 1 : 0]} cs={cs} />;
          else if (type === PORTAL) inner = <Portal cs={cs} warp />;
          else if (type === CRACK) inner = <Crack cs={cs} left={crackTick(level) - 1 - t} />;
          else if (i === level.start) inner = <Image source={ROOM.start} style={{ width: cs, height: cs }} />;
          if (!inner || (dark && !lit(i) && type === WALL)) return null; // in the dark no wall may stick out
          return (
            <View key={i} style={{ position: 'absolute', left: (i % level.w) * cs, top: Math.floor(i / level.w) * cs, width: cs, height: cs }}>
              {inner}
            </View>
          );
        })}
        {dark
          ? level.cells.map((type, i) =>
              lit(i) ? null : <View key={`d${i}`} pointerEvents="none" style={{ position: 'absolute', left: (i % level.w) * cs, top: Math.floor(i / level.w) * cs, width: cs + 0.5, height: cs + 0.5, backgroundColor: '#05040C', opacity: type === EXIT ? 0.5 : 0.94 }} />,
            )
          : null}

        {hintRun
          ? hintRun.slice(t + 1).map((cell, k) => (
              <View
                key={`h${k}`}
                pointerEvents="none"
                style={{ position: 'absolute', left: (cell % level.w) * cs + cs * 0.4, top: Math.floor(cell / level.w) * cs + cs * 0.4, width: cs * 0.2, height: cs * 0.2, borderRadius: cs * 0.1, backgroundColor: C.gold, opacity: 0.85, boxShadow: `0 0 6px ${C.gold}` }}
              />
            ))
          : null}

        {ghosts.map((g, i) => (
          <Sprite key={i} cell={g[Math.min(t, g.length - 1)]} level={level} cs={cs} size={cs * 0.84}>
            <Robot art={GHOST_ART[i % GHOST_ART.length]} size={cs * 0.84} />
            <View style={[styles.ghostNum, { width: cs * 0.32, height: cs * 0.32, borderRadius: cs, right: -cs * 0.08, top: cs * 0.02, backgroundColor: GHOSTS[i % GHOSTS.length] }]}>
              <Text allowFontScaling={false} style={[styles.ghostText, { fontSize: cs * 0.22, lineHeight: cs * 0.3 }]}>{i + 1}</Text>
            </View>
          </Sprite>
        ))}
        <Sprite cell={runner} level={level} cs={cs} size={cs}>
          <Robot art={HERO_ART[save.hero] ?? HERO_ART[0]} size={cs} />
        </Sprite>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: 14, alignSelf: 'center', padding: 2, borderWidth: 2 },
  sym: { position: 'absolute', textAlign: 'center', fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 3 },
  crackNum: { color: '#FFE3BE', textShadowColor: '#000000', textShadowRadius: 5 },
  ghostNum: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ghostText: { fontWeight: '900', color: '#14102E' },
});
