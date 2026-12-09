import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/theme';

export function LoadingIndicator({ size = 32, color }: { size?: number; contained?: boolean; color?: string }) {
  const { c } = useTheme();
  return <ActivityIndicator size={size >= 40 ? 'large' : 'small'} color={color ?? c.primary} />;
}

export function CenteredLoader() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48 }}>
      <LoadingIndicator size={40} />
    </View>
  );
}
