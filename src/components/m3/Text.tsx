import { Text as RNText, TextProps } from 'react-native';

import { useTheme } from '@/theme';
import type { ColorRole } from '@/theme/colors';
import type { TypeToken } from '@/theme/tokens';

type Props = TextProps & { variant?: TypeToken; color?: ColorRole | (string & {}); center?: boolean };

export function Text({ variant = 'bodyLarge', color = 'onSurface', center, style, ...rest }: Props) {
  const { c, type } = useTheme();
  const col = (c as Record<string, string>)[color] ?? color;
  return <RNText {...rest} style={[type[variant], { color: col }, center && { textAlign: 'center' }, style]} />;
}
