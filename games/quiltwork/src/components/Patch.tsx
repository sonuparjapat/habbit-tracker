import { memo, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SCISSORS, SHAPE } from '../engine/quilt';
import { CLOTH_ART, FABRIC_ART, PIC, WOOD_ART } from '../pictures';
import { useFabricSet, useHoop } from '../store';
import { HOOPS } from '../theme';

/** One padded square of fabric with sewn edges; `button` sews a button on it. */
export const Patch = memo(function Patch({ size, fabric, button = false, faded = false, set }: { size: number; fabric: number; button?: boolean; faded?: boolean; set?: number }) {
  const chosen = useFabricSet();
  const fabrics = FABRIC_ART[set ?? chosen] ?? FABRIC_ART[0];
  return (
    <View style={{ width: size, height: size, opacity: faded ? 0.45 : 1 }}>
      <Image source={fabrics[fabric] || fabrics[1]} style={{ width: size, height: size }} />
      {button ? <Image source={PIC.button} style={{ position: 'absolute', left: size * 0.1, top: size * 0.1, width: size * 0.8, height: size * 0.8 }} /> : null}
    </View>
  );
});

/** A whole piece drawn at a cell size (used in the tray and while dragging). */
export function PieceView({ id, size, fabric, faded, set }: { id: string; size: number; fabric: number; faded?: boolean; set?: number }) {
  const s = SHAPE[id];
  if (!s) return null;
  if (id === SCISSORS) return <Scissors size={size} faded={faded} />;
  return (
    <View style={{ width: s.w * size, height: s.h * size }}>
      {s.cells.map(([r, c]) => (
        <View key={`${r}-${c}`} style={{ position: 'absolute', left: c * size, top: r * size }}>
          <Patch size={size} fabric={fabric} faded={faded} set={set} />
        </View>
      ))}
    </View>
  );
}

/** The scissors piece: a gold badge. Drop it on any square and it snips that row and column. */
export function Scissors({ size, faded }: { size: number; faded?: boolean }) {
  const d = size * 1.4;
  return <Image source={PIC.scissors} accessibilityLabel="Scissors" style={{ width: d, height: d, margin: -size * 0.2, opacity: faded ? 0.45 : 1 }} />;
}

/** A pin through a patch: it survives one stitch, then the pin pops out. */
export function Pin({ size }: { size: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: -size * 0.04, top: -size * 0.06 }}>
      <Image source={PIC.pin} style={{ width: size * 0.62, height: size * 0.744 }} />
    </View>
  );
}

/** An empty square of linen inside the hoop. */
export const Cloth = memo(function Cloth({ size, hoop }: { size: number; hoop?: number }) {
  const chosen = useHoop();
  return <Image source={CLOTH_ART[hoop ?? chosen] ?? CLOTH_ART[0]} style={{ width: size, height: size }} />;
});

/** The wooden hoop around the linen, with brass screws. Used by the game, the menu and the basket. */
export function HoopBox({ hoop, frame, children }: { hoop: number; frame: number; children: ReactNode }) {
  const h = HOOPS[hoop] ?? HOOPS[0];
  const round = frame * 2.2;
  const screw = Math.max(9, frame * 0.8);
  const near = frame * 0.5;
  return (
    <View style={{ alignSelf: 'center', padding: frame, borderRadius: round, backgroundColor: h.wood, boxShadow: `0 5px 0 ${h.woodDark}, 0 14px 24px rgba(60,30,10,0.35)` }}>
      <Image source={WOOD_ART[hoop] ?? WOOD_ART[0]} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', borderRadius: round }]} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { borderRadius: round, boxShadow: 'inset 1px 2px 2px rgba(255,255,255,0.5), inset -1px -2px 4px rgba(0,0,0,0.35)' }]} />
      {[
        { left: near, top: near },
        { right: near, top: near },
        { left: near, bottom: near },
        { right: near, bottom: near },
      ].map((place, i) => (
        <Image key={i} source={PIC.screw} style={[{ position: 'absolute', width: screw, height: screw }, place]} />
      ))}
      {/* the linen lies a little lower than the wood */}
      <View style={{ position: 'absolute', left: frame - 2, top: frame - 2, right: frame - 2, bottom: frame - 2, borderRadius: 8, backgroundColor: h.clothLine, boxShadow: '0 0 3px rgba(40,16,4,0.7)' }} />
      {children}
    </View>
  );
}
