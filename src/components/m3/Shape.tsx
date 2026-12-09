import { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { shapePath, SHAPES, ShapeName } from './shapes';

/** A static expressive shape (cookie, clover, burst…) with centered content. */
export function Shape({ name, size, color, children }: { name: ShapeName; size: number; color: string; children?: ReactNode }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Path d={shapePath(SHAPES[name], size)} fill={color} />
      </Svg>
      {children}
    </View>
  );
}

const ORDER: ShapeName[] = ['cookie9', 'clover4', 'sunny', 'cookie6', 'flower', 'softBurst', 'pentagon', 'puffy', 'cookie12', 'clover8'];

/** Stable "random" shape for a string (subjects, avatars). */
export function shapeFor(key: string): ShapeName {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return ORDER[Math.abs(h) % ORDER.length];
}
