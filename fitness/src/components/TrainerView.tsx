import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Canvas, createPicture, ImageFormat, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { flip, poseAt, type Move, type Muscle, type Section } from '../trainer/moves';
import { frameFor, TRAINERS } from '../trainer/shape';
import { moveOf } from '../trainer/library';
import { C } from '../theme';
import { matOf, platePicture, ringPicture, roomPicture, trainerPicture } from './paint';

const FPS = 24;
const empty = () => createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1));

type Props = {
  move: Move;
  trainer: number;
  width: number;
  height: number;
  room?: Section; // the place behind the trainer (nothing = clear background)
  playing?: boolean;
  other?: boolean; // the other side
  restart?: string | number; // a new value starts the movement from the beginning
  speed?: number;
  muscles?: Muscle[]; // glowing muscles (normally the ones this exercise trains)
  turnable?: boolean; // drag to look from every side
  spin?: number; // turns by itself, degrees a second
  onTurned?: () => void;
  top?: number; // room kept free for buttons above and text below the trainer
  bottom?: number;
};

/**
 * The 3D trainer. A movement repeats, so every picture is drawn once and then used again:
 * that keeps the animation smooth on simple phones.
 */
export function TrainerView({ move, trainer, width, height, room, playing = true, other = false, restart = 0, speed = 1, muscles, turnable, spin = 0, onTurned, top = 0, bottom = 0 }: Props) {
  const picture = useSharedValue<SkPicture>(empty());
  const angle = useRef(0); // how far the user turned the trainer
  const drag = useRef({ from: 0, moved: 0 });
  const cache = useRef(new Map<number, SkPicture>());
  const time = useRef(0);
  const calls = useRef(onTurned);
  useEffect(() => {
    calls.current = onTurned;
  });
  useEffect(() => {
    time.current = 0;
  }, [restart, move, other]);
  useEffect(() => {
    angle.current = 0;
  }, [move]);
  const back = useMemo(() => (room ? roomPicture(room, width, height) : null), [room, width, height]);

  useEffect(() => {
    cache.current.clear();
    const poses = move.keys.map((k) => (other ? flip(k.p) : k.p)), view = other ? -move.view : move.view;
    const total = move.keys.reduce((a, k) => a + k.s, 0), frames = Math.max(1, Math.round(total * FPS));
    const look = TRAINERS[trainer]?.look ?? TRAINERS[0].look, mat = matOf(room ?? move.section);
    let raf = 0, last = 0, shown = -1, turned = NaN;
    const frame = (turn: number) => {
      const c = frameFor(poses, turn, width, Math.max(60, height - top - bottom));
      return { ...c, cy: c.cy + top };
    };
    let cam = frame(view);
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
      last = now;
      if (playing) time.current += dt * speed;
      if (spin) angle.current += dt * spin;
      const a = Math.round(angle.current);
      if (a !== turned) {
        // seen from a new side: all pictures must be drawn again
        turned = a;
        cache.current.clear();
        cam = frame(view + a);
        shown = -1;
      }
      const f = Math.round(((time.current % total) / total) * frames) % frames;
      if (f === shown) return;
      shown = f;
      let pic = cache.current.get(f);
      if (!pic) {
        const p = poseAt(move, (f / frames) * total);
        pic = trainerPicture(other ? flip(p) : p, cam, look, muscles ?? move.muscles, move.gear, width, height, mat);
        if (!spin) cache.current.set(f, pic);
      }
      picture.value = pic;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [move, trainer, width, height, room, playing, other, speed, muscles, spin, top, bottom, picture]);

  return (
    <View
      style={{ width, height, overflow: 'hidden' }}
      accessible
      accessibilityLabel={`${TRAINERS[trainer]?.name ?? 'The trainer'} shows: ${move.name}`}
      onStartShouldSetResponder={() => !!turnable}
      onMoveShouldSetResponder={() => !!turnable}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        drag.current = { from: e.nativeEvent.pageX, moved: 0 };
      }}
      onResponderMove={(e) => {
        const dx = e.nativeEvent.pageX - drag.current.from;
        drag.current.from = e.nativeEvent.pageX;
        drag.current.moved += Math.abs(dx);
        angle.current += dx * 0.7;
        if (drag.current.moved > 60) {
          drag.current.moved = 0;
          calls.current?.();
        }
      }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {/* the room stands still, so it has its own canvas and is painted only once */}
        {back ? <Canvas style={StyleSheet.absoluteFill}><Picture picture={back} /></Canvas> : null}
        <Canvas style={StyleSheet.absoluteFill}>
          <Picture picture={picture} />
        </Canvas>
      </View>
    </View>
  );
}

/** A ring that fills up. */
export function Ring({ size, part, color = C.accent, thick = 10, children, style }: { size: number; part: number; color?: string; thick?: number; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const pic = useMemo(() => ringPicture(size, part, color, thick), [size, part, color, thick]);
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Picture picture={pic} />
        </Canvas>
      </View>
      {children}
    </View>
  );
}
export function Plate({ size, lit }: { size: number; lit: string[] }) {
  const key = lit.join(' ');
  const pic = useMemo(() => platePicture(size, key.split(' ')), [size, key]);
  return (
    <View pointerEvents="none" style={{ width: size, height: size }} accessible accessibilityLabel="Half vegetables and fruit, a quarter whole grains, a quarter protein">
      <Canvas style={{ width: size, height: size }}>
        <Picture picture={pic} />
      </Canvas>
    </View>
  );
}

/* ---- little still pictures for lists: drawn once into an image, so a long list stays light ---- */
const done = new Map<string, string>();
const queue: (() => void)[] = [];
let busy = false;
function work() {
  const job = queue.shift();
  if (!job) {
    busy = false;
    return;
  }
  busy = true;
  job();
  setTimeout(work, 12); // one at a time, so scrolling never stops
}
function paintThumb(key: string, id: string, trainer: number, size: number): string | null {
  const px = Math.round(size * Math.min(3, PixelRatio.get())), m = moveOf(id);
  const at = m.hold ? 0 : m.keys[0].s + (m.keys[1]?.s ?? 0) * 0.999;
  const pic = trainerPicture(poseAt(m, at), frameFor(m.keys.map((k) => k.p), m.view, px, px), TRAINERS[trainer].look, m.muscles, m.gear, px, px, matOf(m.section));
  const surface = Skia.Surface.Make(px, px);
  if (!surface) return null;
  surface.getCanvas().drawPicture(pic);
  surface.flush();
  const uri = `data:image/png;base64,${surface.makeImageSnapshot().encodeToBase64(ImageFormat.PNG, 100)}`;
  done.set(key, uri);
  return uri;
}
/** A small picture of an exercise. */
export function Thumb({ id, trainer, size = 72, color = '#2A3370' }: { id: string; trainer: number; size?: number; color?: string }) {
  const key = `${id} ${trainer} ${size}`;
  const [, redraw] = useState(0);
  useEffect(() => {
    if (done.has(key)) return;
    let alive = true;
    queue.push(() => {
      if (!alive) return;
      if (done.has(key) || paintThumb(key, id, trainer, size)) redraw((n) => n + 1);
    });
    if (!busy) work();
    return () => {
      alive = false;
    };
  }, [key, id, trainer, size]);
  const uri = done.get(key);
  return <View style={{ width: size, height: size, borderRadius: size * 0.24, overflow: 'hidden', backgroundColor: color }}>{uri ? <Image source={{ uri }} style={{ width: size, height: size }} accessibilityIgnoresInvertColors /> : null}</View>;
}
