import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { DOOR, EXIT, PLATE, WALL, type Level, type Run } from '../engine/echo';
import { C, GHOSTS, KEYS } from '../theme';

const MOVE_MS = 150;

/** A glowing dot that glides to its cell. Used for you and for every echo. */
function Sprite({ cell, level, cs, color, size, ring, eyes = false, opacity = 1 }: { cell: number; level: Level; cs: number; color: string; size: number; ring?: string; eyes?: boolean; opacity?: number }) {
  const x = (cell % level.w) * cs + (cs - size) / 2;
  const y = Math.floor(cell / level.w) * cs + (cs - size) / 2;
  const sx = useSharedValue(x);
  const sy = useSharedValue(y);
  useEffect(() => {
    sx.value = withTiming(x, { duration: MOVE_MS, easing: Easing.out(Easing.quad) });
    sy.value = withTiming(y, { duration: MOVE_MS, easing: Easing.out(Easing.quad) });
  }, [x, y, sx, sy]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: sx.value }, { translateY: sy.value }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sprite,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity, borderColor: ring ?? 'transparent', boxShadow: `0 0 ${size * 0.5}px ${color}` },
        style,
      ]}>
      {eyes ? (
        <View style={styles.eyes}>
          <View style={[styles.eye, { width: size * 0.2, height: size * 0.26 }]} />
          <View style={[styles.eye, { width: size * 0.2, height: size * 0.26 }]} />
        </View>
      ) : null}
    </Animated.View>
  );
}

/**
 * The room. `t` is the current tick: ghosts stand where they were at that tick, you stand on `runner`.
 * A plate glows while somebody stands on it, and its doors are open at that moment.
 */
export function Board({ level, ghosts, t, runner, hintRun, symbols, width }: { level: Level; ghosts: Run[]; t: number; runner: number; hintRun: Run | null; symbols: boolean; width: number }) {
  const cs = Math.floor(width / level.w);
  const held = [false, false, false]; // per colour: its doors are open
  const pressed = new Set<number>(); // the plates somebody is standing on
  for (const cell of [...ghosts.map((g) => g[Math.min(t, g.length - 1)]), runner]) {
    if (level.cells[cell] === PLATE) {
      held[level.color[cell]] = true;
      pressed.add(cell);
    }
  }

  return (
    <View style={[styles.board, { width: cs * level.w, height: cs * level.h }]} accessible accessibilityLabel={`Room, ${level.w} by ${level.h}. Tick ${t} of ${level.T}.`}>
      {level.cells.map((type, i) => {
        const left = (i % level.w) * cs;
        const top = Math.floor(i / level.w) * cs;
        const key = KEYS[level.color[i]];
        const pad = Math.max(1, cs * 0.04);
        let inner = null;
        let bg = ((i % level.w) + Math.floor(i / level.w)) % 2 ? C.floorAlt : C.floor;
        if (type === WALL) bg = C.wall;
        if (type === PLATE) {
          const on = pressed.has(i);
          inner = (
            <View style={[styles.plate, { width: cs * 0.62, height: cs * 0.62, borderRadius: cs * 0.31, borderColor: key.color, backgroundColor: on ? key.color : 'transparent', boxShadow: on ? `0 0 ${cs * 0.4}px ${key.color}` : 'none' }]}>
              {symbols ? <Text style={[styles.sym, { fontSize: cs * 0.3, color: on ? C.wall : key.color }]}>{key.symbol}</Text> : null}
            </View>
          );
        } else if (type === DOOR) {
          const open = held[level.color[i]];
          inner = (
            <View style={[styles.door, { width: cs - pad * 2, height: cs - pad * 2, borderColor: key.color, backgroundColor: open ? 'transparent' : key.color, borderStyle: open ? 'dashed' : 'solid', opacity: open ? 0.7 : 1 }]}>
              {symbols ? <Text style={[styles.sym, { fontSize: cs * 0.34, color: open ? key.color : C.wall }]}>{key.symbol}</Text> : null}
            </View>
          );
        } else if (type === EXIT) {
          inner = <Text style={[styles.exit, { fontSize: cs * 0.62 }]}>★</Text>;
        } else if (i === level.start) {
          inner = <View style={{ width: cs * 0.5, height: cs * 0.5, borderRadius: cs * 0.25, borderWidth: 2, borderColor: C.soft, opacity: 0.5 }} />;
        }
        return (
          <View key={i} style={[styles.cell, { left: left + pad, top: top + pad, width: cs - pad * 2, height: cs - pad * 2, backgroundColor: bg, borderRadius: Math.max(3, cs * 0.12) }]}>
            {inner}
          </View>
        );
      })}

      {hintRun
        ? hintRun.slice(t + 1).map((cell, k) => (
            <View
              key={`h${k}`}
              pointerEvents="none"
              style={{ position: 'absolute', left: (cell % level.w) * cs + cs * 0.4, top: Math.floor(cell / level.w) * cs + cs * 0.4, width: cs * 0.2, height: cs * 0.2, borderRadius: cs * 0.1, backgroundColor: C.gold, opacity: 0.85 }}
            />
          ))
        : null}

      {ghosts.map((g, i) => (
        <Sprite key={i} cell={g[Math.min(t, g.length - 1)]} level={level} cs={cs} color={GHOSTS[i % GHOSTS.length]} size={cs * 0.56} opacity={0.62} ring="rgba(255,255,255,0.7)" />
      ))}
      <Sprite cell={runner} level={level} cs={cs} color={C.hero} size={cs * 0.66} eyes ring="#FFFFFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  board: { backgroundColor: C.wallEdge, borderRadius: 18, overflow: 'hidden', alignSelf: 'center' },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  plate: { borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  door: { borderWidth: 3, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  sym: { fontWeight: '900' },
  exit: { color: C.gold, textShadowColor: C.gold, textShadowRadius: 10 },
  sprite: { position: 'absolute', left: 0, top: 0, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  eyes: { flexDirection: 'row', gap: 4 },
  eye: { backgroundColor: '#1A1740', borderRadius: 4 },
});
