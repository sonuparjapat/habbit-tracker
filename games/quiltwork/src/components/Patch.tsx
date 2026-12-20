import { memo } from 'react';
import { View } from 'react-native';
import { SHAPE } from '../engine/quilt';
import { useFabricSet, useHoop } from '../store';
import { FABRIC_SETS, HOOPS } from '../theme';

/** One square of fabric: a coloured patch with a stitched (dashed) edge and a little print dot. */
export const Patch = memo(function Patch({ size, fabric, button = false, faded = false, set }: { size: number; fabric: number; button?: boolean; faded?: boolean; set?: number }) {
  const chosen = useFabricSet();
  const fabrics = (FABRIC_SETS[set ?? chosen] ?? FABRIC_SETS[0]).fabrics;
  const f = fabrics[fabric] ?? fabrics[1];
  const inset = Math.max(2, size * 0.1);
  return (
    <View style={{ width: size, height: size, padding: 1.5, opacity: faded ? 0.45 : 1 }}>
      <View style={{ flex: 1, borderRadius: size * 0.16, backgroundColor: f.main, boxShadow: `0 ${Math.max(1, size * 0.05)}px 0 ${f.stitch}` }}>
        {size >= 14 ? (
          <View
            style={{ position: 'absolute', left: inset, top: inset, right: inset, bottom: inset, borderRadius: size * 0.1, borderWidth: size >= 28 ? 1.5 : 1, borderStyle: 'dashed', borderColor: f.dot }}
          />
        ) : null}
        {button ? <Button size={size} /> : size >= 20 ? <View style={{ position: 'absolute', left: size * 0.28, top: size * 0.28, width: size * 0.12, height: size * 0.12, borderRadius: size, backgroundColor: f.dot }} /> : null}
      </View>
    </View>
  );
});

/** A sewing button (four holes) sitting on a patch: collect them all to finish a level. */
function Button({ size }: { size: number }) {
  const d = size * 0.56;
  const hole = Math.max(2, d * 0.16);
  return (
    <View
      style={{
        position: 'absolute',
        left: (size - 3 - d) / 2,
        top: (size - 3 - d) / 2,
        width: d,
        height: d,
        borderRadius: d / 2,
        backgroundColor: '#FFF7E3',
        borderWidth: Math.max(1, d * 0.07),
        borderColor: '#C79A4B',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
      }}>
      <View style={{ flexDirection: 'row', gap: hole * 0.7 }}>
        <View style={{ width: hole, height: hole, borderRadius: hole, backgroundColor: '#B8873A' }} />
        <View style={{ width: hole, height: hole, borderRadius: hole, backgroundColor: '#B8873A' }} />
      </View>
      <View style={{ flexDirection: 'row', gap: hole * 0.7, marginTop: hole * 0.7 }}>
        <View style={{ width: hole, height: hole, borderRadius: hole, backgroundColor: '#B8873A' }} />
        <View style={{ width: hole, height: hole, borderRadius: hole, backgroundColor: '#B8873A' }} />
      </View>
    </View>
  );
}

/** A whole piece drawn at a cell size (used in the tray and while dragging). */
export function PieceView({ id, size, fabric, faded, set }: { id: string; size: number; fabric: number; faded?: boolean; set?: number }) {
  const s = SHAPE[id];
  if (!s) return null;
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

/** An empty square of linen inside the hoop. */
export const Cloth = memo(function Cloth({ size, hoop }: { size: number; hoop?: number }) {
  const chosen = useHoop();
  const h = HOOPS[hoop ?? chosen] ?? HOOPS[0];
  return (
    <View style={{ width: size, height: size, padding: 1.5 }}>
      <View style={{ flex: 1, borderRadius: size * 0.14, backgroundColor: h.cloth, borderWidth: 1, borderColor: h.clothLine }} />
    </View>
  );
});
