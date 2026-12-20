import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import type { VehicleDef, VehicleKey } from '../engine/hill';

/**
 * A small drawing of a car for menus, built from the same sizes the physics uses,
 * so the monster truck really has the biggest wheels. `size` is the drawing's width in pixels.
 */
export function MiniCar({ id, def, size }: { id: VehicleKey; def: VehicleDef; size: number }) {
  const u = size / 2.9; // pixels per metre
  const w = def.hw * 2 * u;
  const h = Math.max(def.hh * 2 * u, 10);
  const r = def.wheelR * u;
  const left = (size - w) / 2;
  const bodyTop = Math.max(r * 0.9, h + 4); // room above the body for the cabin
  const wheelTop = bodyTop + h - r * 0.55;
  const height = wheelTop + r * 2 + 2;
  const wheelLeft = (dx: number) => size / 2 + dx * u - r;
  return (
    <View style={{ width: size, height }} importantForAccessibility="no-hide-descendants">
      {/* ground shadow */}
      <View style={[styles.shadow, { left: size * 0.12, right: size * 0.12, top: height - 6, height: 8 }]} />
      {/* cabin: an open cage for the buggy, a panel for the rover, glass for the rest */}
      {id === 'buggy' ? (
        <View style={[styles.cage, { left: left + w * 0.28, width: w * 0.42, top: bodyTop - h * 1.1, height: h * 1.15, borderColor: def.trim }]} />
      ) : (
        <View style={[styles.cabin, { left: left + w * 0.24, width: w * 0.5, top: bodyTop - h * 0.95, height: h, borderTopLeftRadius: h * 0.5, borderTopRightRadius: h * 0.35 }]}>
          <LinearGradient colors={[def.trim, def.color]} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={id === 'rover' ? ['#1E3A6E', '#3D6AB8'] : ['#BEE6FF', '#4A7FB5']} style={[styles.glass, { borderTopLeftRadius: h * 0.4 }]} />
        </View>
      )}
      {id === 'rover' ? <View style={[styles.antenna, { left: left + w * 0.82, top: bodyTop - h * 1.3, height: h * 1.3 }]} /> : null}
      {/* body with a shine and a stripe */}
      <View style={[styles.body, { left, width: w, top: bodyTop, height: h, borderRadius: h * 0.45 }]}>
        <LinearGradient colors={['#FFFFFF', def.color, def.color, '#00000055']} locations={[0, 0.3, 0.7, 1]} style={StyleSheet.absoluteFill} />
        <View style={[styles.stripe, { top: h * 0.48, height: Math.max(2, h * 0.16), backgroundColor: def.trim }]} />
        <View style={[styles.head, { width: h * 0.28, height: h * 0.28, top: h * 0.2 }]} />
      </View>
      {/* wheels: dark tyre, silver rim, hub */}
      {[-def.wheelX, def.wheelX].map((dx) => (
        <View key={dx} style={[styles.tyre, { left: wheelLeft(dx), top: wheelTop, width: r * 2, height: r * 2, borderRadius: r, borderWidth: Math.max(2, r * 0.28) }]}>
          <LinearGradient colors={['#F2F4F8', '#8C93A3']} style={{ width: r * 0.95, height: r * 0.95, borderRadius: r, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: r * 0.32, height: r * 0.32, borderRadius: r, backgroundColor: '#3B404C' }} />
          </LinearGradient>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.35)' },
  cabin: { position: 'absolute', overflow: 'hidden' },
  glass: { position: 'absolute', left: '14%', right: '14%', top: '18%', bottom: '8%', borderRadius: 3 },
  cage: { position: 'absolute', borderWidth: 3, borderBottomWidth: 0, borderTopLeftRadius: 10, borderTopRightRadius: 6 },
  antenna: { position: 'absolute', width: 2, backgroundColor: '#D5F6FF' },
  body: { position: 'absolute', overflow: 'hidden' },
  stripe: { position: 'absolute', left: '6%', right: '6%', opacity: 0.85 },
  head: { position: 'absolute', right: '3%', borderRadius: 10, backgroundColor: '#FFF6B8' },
  tyre: { position: 'absolute', backgroundColor: '#22232B', borderColor: '#17171D', alignItems: 'center', justifyContent: 'center' },
});
