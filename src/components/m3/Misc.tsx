import { ReactNode, useEffect } from 'react';
import { View, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { router } from 'expo-router';

import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Icon, IconName } from './Icon';
import type { ShapeName } from './shapes';
import { Text } from './Text';

export function Divider({ inset = 0, style }: { inset?: number; style?: ViewStyle }) {
  const { c } = useTheme();
  return <View style={[{ height: 1, backgroundColor: c.outlineVariant, marginLeft: inset }, style]} />;
}

export function Badge({ count }: { count?: number }) {
  const { c } = useTheme();
  if (count === 0) return null;
  const small = count === undefined;
  return (
    <View
      style={{
        minWidth: small ? 6 : 16,
        height: small ? 6 : 16,
        borderRadius: 8,
        paddingHorizontal: small ? 0 : 4,
        backgroundColor: c.error,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {!small ? (
        <Text variant="labelSmall" color="onError" style={{ lineHeight: 14 }}>
          {count! > 99 ? '99+' : count}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionHeader({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: ViewStyle }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 16, marginBottom: 4, minHeight: 36 }, style]}>
      <Text variant="labelMedium" color="onSurfaceVariant" style={{ textTransform: 'uppercase', letterSpacing: 0.7, marginLeft: 16 }}>
        {title}
      </Text>
      {action ? <Button label={action} variant="text" size="xs" onPress={onAction} /> : null}
    </View>
  );
}

export function EmptyState({ icon = 'information-outline', title, body, action }: { icon?: IconName; title: string; body?: string; shape?: ShapeName; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 32, gap: 8 }}>
      <Icon name={icon} size={40} color="onSurfaceVariant" />
      <Text variant="titleMedium" center>
        {title}
      </Text>
      {body ? (
        <Text variant="bodyMedium" color="onSurfaceVariant" center>
          {body}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  const msg = error instanceof Error ? error.message : String(error);
  const relogin = msg === 'relogin';
  return (
    <EmptyState
      icon={relogin ? 'account-lock-outline' : 'cloud-alert-outline'}
      shape="softBurst"
      title={relogin ? t('auth.error.relogin') : t('common.error')}
      body={relogin ? undefined : msg}
      action={
        relogin ? (
          <Button label={t('auth.relogin')} icon="login" onPress={() => router.push('/(auth)/method')} />
        ) : onRetry ? (
          <Button label={t('common.retry')} icon="refresh" variant="tonal" onPress={onRetry} />
        ) : null
      }
    />
  );
}

const APath = Animated.createAnimatedComponent(Path);

/** M3 Expressive wavy linear progress indicator. */
export function WavyProgress({ value, width, height = 10, color, track }: { value: number; width: number; height?: number; color?: string; track?: string }) {
  const { c } = useTheme();
  const phase = useSharedValue(0);
  const v = useSharedValue(0);
  useEffect(() => {
    phase.value = withRepeat(withTiming(Math.PI * 2, { duration: 1400, easing: Easing.linear }), -1, false);
  }, [phase]);
  useEffect(() => {
    v.value = withSpring(Math.max(0, Math.min(1, value)), { damping: 20, stiffness: 120 });
  }, [value, v]);
  const amp = height / 2 - 2;
  const mid = height / 2;
  const waveProps = useAnimatedProps(() => {
    const end = Math.max(0, v.value * width - 4);
    let d = `M 2 ${mid}`;
    for (let x = 2; x <= end; x += 2) {
      const y = mid + Math.sin(x / 6 - phase.value) * amp * (v.value < 1 ? 1 : 0.0);
      d += ` L ${x} ${y.toFixed(2)}`;
    }
    return { d };
  });
  const trackProps = useAnimatedProps(() => {
    const start = Math.min(width - 2, v.value * width + 6);
    return { d: start >= width - 3 ? '' : `M ${start} ${mid} L ${width - 2} ${mid}` };
  });
  return (
    <Svg width={width} height={height}>
      <APath animatedProps={trackProps} stroke={track ?? c.secondaryContainer} strokeWidth={4} strokeLinecap="round" fill="none" />
      <APath animatedProps={waveProps} stroke={color ?? c.primary} strokeWidth={4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** Circular progress ring (static, springy). */
export function Ring({ value, size = 56, stroke = 6, color, track, children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const { c } = useTheme();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  const gap = v > 0 && v < 1 ? 8 : 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? c.secondaryContainer} strokeWidth={stroke} fill="none"
          strokeDasharray={`${Math.max(0, len * (1 - v) - gap * 2)} ${len}`} strokeDashoffset={-(len * v + gap)} strokeLinecap="round" />
        {v > 0 ? (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color ?? c.primary} strokeWidth={stroke} fill="none"
            strokeDasharray={`${len * v} ${len}`} strokeLinecap="round" />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}
