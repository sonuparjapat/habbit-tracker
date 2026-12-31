import type { ReactNode } from 'react';
import { Image, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { GUARDIANS, type GuardianKey, type RelicKey } from '../engine/lexicon';
import { GUARDIAN_ART, RELIC_ART } from '../pictures';

/** The painted picture of a relic. */
export function RelicPic({ relic, size }: { relic: RelicKey; size: number }) {
  return <Image source={RELIC_ART[relic]} style={{ width: size, height: size }} />;
}

/** A guardian's portrait with its name and rule next to it. */
export function GuardianLine({ guardian: g, size, textStyle, before = '' }: { guardian: GuardianKey; size: number; textStyle: StyleProp<TextStyle>; before?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Image source={GUARDIAN_ART[g]} style={{ width: size, height: size }} />
      <Text style={[textStyle, { flexShrink: 1 }]}>
        {before}
        {GUARDIANS[g].name}: {GUARDIANS[g].text}
      </Text>
    </View>
  );
}
