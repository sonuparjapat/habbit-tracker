import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Canvas, Picture, type SkPicture } from '@shopify/react-native-skia';
import { type SharedValue } from 'react-native-reanimated';

/** The canvas on screen: it shows whatever picture the game loop puts into `picture`. */
export function Arena({ picture, style }: { picture: SharedValue<SkPicture>; style?: StyleProp<ViewStyle> }) {
  return (
    <Canvas style={style ?? StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}
