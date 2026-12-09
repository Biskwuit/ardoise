import { View } from 'react-native';

import { Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import { formatNum, GradeKind } from '@/lib/grades';
import type { GradeVal } from '@/pronote/types';
import { useTheme } from '@/theme';

export function useGradeLabel() {
  const { t, locale } = useI18n();
  return (v?: GradeVal) => {
    if (!v) return '—';
    switch (v.kind) {
      case GradeKind.Grade:
        return formatNum(v.points, locale);
      case GradeKind.Absent:
        return t('grades.absent');
      case GradeKind.AbsentZero:
        return `0 (${t('grades.absent')})`;
      case GradeKind.Exempted:
        return t('grades.exempted');
      case GradeKind.NotGraded:
        return t('grades.notGraded');
      case GradeKind.Unfit:
        return t('grades.unfit');
      case GradeKind.Unreturned:
        return t('grades.unreturned');
      case GradeKind.UnreturnedZero:
        return `0 (${t('grades.unreturned')})`;
      case GradeKind.Congratulations:
        return t('grades.congrats');
      default:
        return '—';
    }
  };
}

/** Color scale for a /20 value. */
export function useGradeTone(v20?: number) {
  const { c } = useTheme();
  if (v20 === undefined) return { bg: c.surfaceContainerHighest, fg: c.onSurfaceVariant };
  if (v20 >= 14) return { bg: c.successContainer, fg: c.onSuccessContainer };
  if (v20 >= 10) return { bg: c.secondaryContainer, fg: c.onSecondaryContainer };
  if (v20 >= 8) return { bg: c.warningContainer, fg: c.onWarningContainer };
  return { bg: c.errorContainer, fg: c.onErrorContainer };
}

export function GradePill({ value, outOf, v20, big }: { value?: GradeVal; outOf?: GradeVal; v20?: number; big?: boolean }) {
  const label = useGradeLabel();
  const tone = useGradeTone(v20);
  const numeric = value?.kind === GradeKind.Grade;
  return (
    <View style={{ minWidth: big ? 64 : 48, paddingHorizontal: 8, height: big ? 40 : 30, borderRadius: 8, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}>
      <Text variant={big ? 'titleLarge' : numeric ? 'titleSmall' : 'labelSmall'} color={tone.fg} numberOfLines={1}>
        {label(value)}
      </Text>
      {numeric && outOf && outOf.points !== 20 ? (
        <Text variant="labelSmall" color={tone.fg}>
          /{outOf.points}
        </Text>
      ) : null}
    </View>
  );
}
