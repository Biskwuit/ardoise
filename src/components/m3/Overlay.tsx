import { ReactNode, useEffect } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';
import { Button } from './Button';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

export function Dialog({
  visible,
  onDismiss,
  icon,
  title,
  children,
  actions,
}: {
  visible: boolean;
  onDismiss: () => void;
  icon?: IconName;
  title?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const { c, shape } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={onDismiss} style={{ flex: 1, backgroundColor: withAlpha(c.scrim, 0.4), justifyContent: 'center', padding: 24 }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: c.surfaceContainerHigh, borderRadius: shape.extraLarge, padding: 24, gap: 16, maxHeight: '85%' }}>
            {icon ? (
              <View style={{ alignItems: 'center' }}>
                <Icon name={icon} color="secondary" />
              </View>
            ) : null}
            {title ? (
              <Text variant="headlineSmall" center={!!icon}>
                {title}
              </Text>
            ) : null}
            <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {actions ? <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>{actions}</View> : null}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Sheet({ visible, onDismiss, children, title }: { visible: boolean; onDismiss: () => void; children: ReactNode; title?: string }) {
  const { c, shape } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss} statusBarTranslucent>
      {visible ? (
        <View style={{ flex: 1 }}>
          <Animated.View entering={FadeIn} exiting={FadeOut} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: withAlpha(c.scrim, 0.35) }}>
            <Pressable style={{ flex: 1 }} onPress={onDismiss} />
          </Animated.View>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
            <Animated.View
              entering={SlideInDown.springify().damping(20).stiffness(200)}
              exiting={SlideOutDown.duration(180)}
              style={{
                backgroundColor: c.surfaceContainerLow,
                borderTopLeftRadius: shape.extraLarge,
                borderTopRightRadius: shape.extraLarge,
                paddingBottom: insets.bottom + 16,
                maxHeight: '90%',
              }}>
              <View style={{ alignItems: 'center', paddingVertical: 12 }}>
                <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: c.onSurfaceVariant, opacity: 0.4 }} />
              </View>
              {title ? (
                <Text variant="titleLargeEmph" style={{ paddingHorizontal: 24, marginBottom: 8 }}>
                  {title}
                </Text>
              ) : null}
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
                {children}
              </ScrollView>
            </Animated.View>
          </KeyboardAvoidingView>
        </View>
      ) : null}
    </Modal>
  );
}

type SnackState = { msg: string | null; key: number; show: (m: string) => void; clear: (key: number) => void };
export const useSnack = create<SnackState>((set) => ({
  msg: null,
  key: 0,
  show: (msg) => set((s) => ({ msg, key: s.key + 1 })),
  // only clears if no newer snack replaced it in the meantime
  clear: (key) => set((s) => (s.key === key ? { msg: null } : s)),
}));
export const snack = (m: string) => useSnack.getState().show(m);

export function SnackbarHost() {
  const { c, shape } = useTheme();
  const insets = useSafeAreaInsets();
  const { msg, key, clear } = useSnack();
  const y = useSharedValue(120);
  const o = useSharedValue(0);
  useEffect(() => {
    if (!msg) return;
    y.value = 120;
    o.value = 0;
    y.value = withSpring(0, { damping: 18, stiffness: 260 });
    o.value = withTiming(1, { duration: 150 });
    // slide down + fade out, then unmount so nothing stays on screen
    y.value = withDelay(3000, withTiming(220, { duration: 250 }));
    o.value = withDelay(3000, withTiming(0, { duration: 250 }));
    const id = setTimeout(() => clear(key), 3300);
    return () => clearTimeout(id);
  }, [key, msg, y, o, clear]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }] }));
  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 100, backgroundColor: c.inverseSurface, borderRadius: shape.medium, paddingHorizontal: 16, paddingVertical: 14, elevation: 6 }, style]}>
      <Text variant="bodyMedium" color="inverseOnSurface">
        {msg}
      </Text>
    </Animated.View>
  );
}

export { Button as DialogButton };
