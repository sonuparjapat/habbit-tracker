import { StyleSheet } from 'react-native';
import { Canvas, Picture, type SkPicture } from '@shopify/react-native-skia';
import { type SharedValue } from 'react-native-reanimated';

export { drawWorld, type View2 } from './world';

/** The canvas on screen: it shows whatever picture the game loop puts into `picture`. */
export function Arena({ picture }: { picture: SharedValue<SkPicture> }) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

