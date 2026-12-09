import { useState } from 'react';
import { TextInput, TextInputProps, View, ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

export function TextField({
  label,
  icon,
  error,
  supporting,
  style,
  trailing,
  ...rest
}: TextInputProps & { label: string; icon?: IconName; error?: string; supporting?: string; style?: ViewStyle; trailing?: React.ReactNode }) {
  const { c, type, shape } = useTheme();
  const [focus, setFocus] = useState(false);
  const border = error ? c.error : focus ? c.primary : c.outline;
  return (
    <View style={style}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderWidth: focus ? 2 : 1,
          borderColor: border,
          borderRadius: shape.large,
          paddingHorizontal: focus ? 15 : 16,
          minHeight: 56,
          backgroundColor: c.surfaceContainerLowest,
        }}>
        {icon ? <Icon name={icon} color={focus ? 'primary' : 'onSurfaceVariant'} /> : null}
        <View style={{ flex: 1, paddingVertical: 6 }}>
          <Text variant="labelMedium" color={error ? 'error' : focus ? 'primary' : 'onSurfaceVariant'}>
            {label}
          </Text>
          <TextInput
            placeholderTextColor={c.onSurfaceVariant + '99'}
            selectionColor={c.primary}
            cursorColor={c.primary}
            {...rest}
            onFocus={(e) => {
              setFocus(true);
              rest.onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocus(false);
              rest.onBlur?.(e);
            }}
            style={[type.bodyLarge, { color: c.onSurface, padding: 0, margin: 0 }]}
          />
        </View>
        {trailing}
      </View>
      {error || supporting ? (
        <Text variant="bodySmall" color={error ? 'error' : 'onSurfaceVariant'} style={{ marginTop: 4, marginHorizontal: 16 }}>
          {error ?? supporting}
        </Text>
      ) : null}
    </View>
  );
}
