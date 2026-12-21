import { Text as NativeText, View } from 'react-native';
import { FONT_FAMILIES, type ThemePalette, useTheme } from '@/shared/theme';
import { Icon } from './Icon';

export type StepProgressBarProps = {
  readonly steps: readonly string[];
  readonly currentStep: number;
  readonly testID?: string;
};

function resolveStepVisual(isDone: boolean, isActive: boolean, palette: ThemePalette) {
  if (isActive) {
    return {
      badgeBg: palette.brand,
      badgeBorder: palette.brand,
      badgeText: palette.brandForeground,
      labelColor: palette.textPrimary,
      fontFamily: FONT_FAMILIES.sansBold,
    };
  }
  if (isDone) {
    return {
      badgeBg: palette.status.successText,
      badgeBorder: palette.status.successText,
      badgeText: palette.brandForeground,
      labelColor: palette.status.successText,
      fontFamily: FONT_FAMILIES.sansMedium,
    };
  }
  return {
    badgeBg: palette.surface,
    badgeBorder: palette.borderStrong,
    badgeText: palette.textMuted,
    labelColor: palette.textMuted,
    fontFamily: FONT_FAMILIES.sansMedium,
  };
}

function StepItem({
  label,
  stepNumber,
  safeCurrent,
  showConnector,
  palette,
}: {
  readonly label: string;
  readonly stepNumber: number;
  readonly safeCurrent: number;
  readonly showConnector: boolean;
  readonly palette: ThemePalette;
}) {
  const isDone = stepNumber < safeCurrent;
  const isActive = stepNumber === safeCurrent;
  const visual = resolveStepVisual(isDone, isActive, palette);
  const connectorColor = isDone || isActive ? palette.brand : palette.borderStrong;

  return (
    <View className="flex-1 flex-row items-center gap-1.5">
      {showConnector ? (
        <View className="h-0.5 w-3 rounded-full" style={{ backgroundColor: connectorColor }} />
      ) : null}
      <View
        className="h-5 w-5 items-center justify-center rounded-full border"
        style={{ backgroundColor: visual.badgeBg, borderColor: visual.badgeBorder }}
      >
        {isDone ? (
          <Icon name="checkmark" size="xs" color={visual.badgeText} />
        ) : (
          <NativeText
            style={{
              color: visual.badgeText,
              fontFamily: FONT_FAMILIES.mono,
              fontSize: 10,
              lineHeight: 12,
            }}
          >
            {stepNumber}
          </NativeText>
        )}
      </View>
      <NativeText
        numberOfLines={1}
        className="min-w-0 flex-1"
        style={{
          color: visual.labelColor,
          fontFamily: visual.fontFamily,
          fontSize: 12,
          lineHeight: 16,
        }}
      >
        {label}
      </NativeText>
    </View>
  );
}

export function StepProgressBar({ steps, currentStep, testID }: StepProgressBarProps) {
  const { palette } = useTheme();
  const safeCurrent = Math.min(Math.max(1, currentStep), Math.max(steps.length, 1));

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: steps.length, now: safeCurrent }}
      className="w-full flex-row items-center gap-2 rounded-xl border px-3 py-2.5"
      style={{
        backgroundColor: palette.marigoldSoft,
        borderColor: palette.marigold,
      }}
    >
      {steps.map((label, index) => (
        <StepItem
          key={label}
          label={label}
          stepNumber={index + 1}
          safeCurrent={safeCurrent}
          showConnector={index > 0}
          palette={palette}
        />
      ))}
    </View>
  );
}
