import type { ReactNode } from 'react';
import { Text as NativeText, View } from 'react-native';
import { analogFilmPalette, FONT_FAMILIES, type ThemePalette, useTheme } from '@/shared/theme';
import { Icon, type IconName } from './Icon';

export type FilmStripStepState = 'done' | 'current' | 'upcoming' | 'cancelled';

export type FilmStripStep = {
  readonly key: string;
  readonly label: string;
  readonly state: FilmStripStepState;
  readonly at?: string | null;
  readonly note?: string | null;
  readonly overdue?: boolean;
  readonly testID?: string;
};

export type MiniFilmStripProps = {
  readonly steps: readonly FilmStripStep[];
  readonly halted?: boolean;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
};

export type FilmStripProps = {
  readonly steps: readonly FilmStripStep[];
  readonly halted?: boolean;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
};

function SprocketRow({
  holeColor,
  count,
  large = false,
}: {
  readonly holeColor: string;
  readonly count: number;
  readonly large?: boolean;
}) {
  const keys = Array.from({ length: count }, (_, idx) => `hole-${idx}`);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={
        large
          ? 'flex-row items-center justify-between px-2 py-1'
          : 'flex-row items-center justify-between px-1.5'
      }
    >
      {keys.map((key) => (
        <View
          key={key}
          style={{
            width: large ? 10 : 6,
            height: large ? 6 : 3,
            borderRadius: large ? 2 : 1,
            backgroundColor: holeColor,
          }}
        />
      ))}
    </View>
  );
}

function resolveMiniFrameColor(state: FilmStripStepState, halted: boolean): string {
  if (state === 'cancelled') {
    return analogFilmPalette.frameHalted;
  }
  if (state === 'done') {
    return halted ? analogFilmPalette.frameHalted : analogFilmPalette.frameDone;
  }
  if (state === 'current') {
    return halted ? analogFilmPalette.frameHalted : analogFilmPalette.miniCurrent;
  }
  return analogFilmPalette.miniUpcoming;
}

export function MiniFilmStrip({
  steps,
  halted = false,
  testID,
  accessibilityLabel,
}: MiniFilmStripProps) {
  const { palette } = useTheme();
  const doneCount = steps.filter((s) => s.state === 'done').length;
  const maxValue = Math.max(steps.length, 1);

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: maxValue, now: doneCount }}
      accessibilityLabel={accessibilityLabel ?? `Tiến độ ${doneCount}/${steps.length} bước`}
      className="gap-0.5 rounded-md px-1.5 py-1"
      style={{ backgroundColor: analogFilmPalette.stripBg }}
    >
      <SprocketRow holeColor={palette.surface} count={Math.max(steps.length + 1, 6)} />
      <View className="flex-row items-center gap-1 px-0.5">
        {steps.map((step) => (
          <View
            key={step.key}
            className="h-2.5 flex-1 rounded-xs"
            style={{ backgroundColor: resolveMiniFrameColor(step.state, halted) }}
          />
        ))}
      </View>
      <SprocketRow holeColor={palette.surface} count={Math.max(steps.length + 1, 6)} />
    </View>
  );
}

const EXPANDED_FRAME_STYLES = {
  done: {
    bg: analogFilmPalette.frameDone,
    text: analogFilmPalette.frameDoneText,
    border: analogFilmPalette.frameDone,
    numberColor: analogFilmPalette.frameDoneText,
    iconName: 'checkmark-circle' as IconName,
    fontFamily: FONT_FAMILIES.sansSemiBold,
    borderWidth: 1,
  },
  doneHalted: {
    bg: analogFilmPalette.frameHalted,
    text: analogFilmPalette.frameDoneText,
    border: analogFilmPalette.frameHalted,
    numberColor: analogFilmPalette.frameDoneText,
    iconName: 'checkmark-circle' as IconName,
    fontFamily: FONT_FAMILIES.sansSemiBold,
    borderWidth: 1,
  },
  current: {
    bg: analogFilmPalette.frameCurrent,
    text: analogFilmPalette.frameDone,
    border: analogFilmPalette.frameCurrentRing,
    numberColor: analogFilmPalette.frameDone,
    iconName: 'radio-button-on' as IconName,
    fontFamily: FONT_FAMILIES.sansBold,
    borderWidth: 1.5,
  },
  currentHalted: {
    bg: analogFilmPalette.frameHalted,
    text: analogFilmPalette.frameDoneText,
    border: analogFilmPalette.frameHalted,
    numberColor: analogFilmPalette.frameDoneText,
    iconName: 'pause-circle' as IconName,
    fontFamily: FONT_FAMILIES.sansBold,
    borderWidth: 1,
  },
  cancelled: {
    bg: analogFilmPalette.frameHalted,
    text: analogFilmPalette.frameDoneText,
    border: analogFilmPalette.frameHalted,
    numberColor: analogFilmPalette.frameDoneText,
    iconName: 'close-circle' as IconName,
    fontFamily: FONT_FAMILIES.sansSemiBold,
    borderWidth: 1,
  },
  upcoming: {
    bg: analogFilmPalette.frameUpcoming,
    text: analogFilmPalette.frameUpcomingText,
    border: analogFilmPalette.miniUpcoming,
    numberColor: analogFilmPalette.frameNumber,
    iconName: 'ellipse-outline' as IconName,
    fontFamily: FONT_FAMILIES.sansSemiBold,
    borderWidth: 1,
  },
} as const;

function resolveExpandedFrameStyle(state: FilmStripStepState, halted: boolean) {
  if (state === 'cancelled') {
    return EXPANDED_FRAME_STYLES.cancelled;
  }
  if (state === 'done') {
    return halted ? EXPANDED_FRAME_STYLES.doneHalted : EXPANDED_FRAME_STYLES.done;
  }
  if (state === 'current') {
    return halted ? EXPANDED_FRAME_STYLES.currentHalted : EXPANDED_FRAME_STYLES.current;
  }
  return EXPANDED_FRAME_STYLES.upcoming;
}

function resolveFilmStripFooterLabel(steps: readonly FilmStripStep[], halted: boolean): string {
  if (steps.some((step) => step.state === 'cancelled')) {
    return 'Đã hủy';
  }
  if (halted) {
    return 'TẠM DỪNG';
  }
  const currentStep = steps.find((step) => step.state === 'current');
  if (currentStep) {
    return `Đang ở: ${currentStep.label}`;
  }
  if (steps.length > 0 && steps.every((step) => step.state === 'done')) {
    return 'Hoàn tất';
  }
  return 'Đang cập nhật tiến độ';
}

const OVERDUE_LABEL = 'Quá hạn';

function FilmStripStepRow({
  step,
  index,
  halted,
  palette,
}: {
  readonly step: FilmStripStep;
  readonly index: number;
  readonly halted: boolean;
  readonly palette: ThemePalette;
}) {
  const visual = resolveExpandedFrameStyle(step.state, halted);
  const frameNo = String(index + 1).padStart(2, '0');

  return (
    <View
      testID={step.testID}
      className="gap-1.5 rounded-md border px-2.5 py-2"
      style={{
        backgroundColor: visual.bg,
        borderColor: visual.border,
        borderWidth: visual.borderWidth,
      }}
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <NativeText
            style={{
              color: visual.numberColor,
              fontFamily: FONT_FAMILIES.mono,
              fontSize: 11,
              lineHeight: 14,
              fontVariant: ['tabular-nums'],
            }}
          >
            {frameNo}
          </NativeText>
          <Icon name={visual.iconName} size="xs" color={visual.text} />
          <NativeText
            numberOfLines={1}
            className="min-w-0 flex-1"
            style={{
              color: visual.text,
              fontFamily: visual.fontFamily,
              fontSize: 12,
              lineHeight: 16,
            }}
          >
            {step.label}
          </NativeText>
        </View>
        <View className="flex-row items-center gap-1.5">
          {step.overdue ? (
            <View
              className="rounded-sm px-1.5 py-0.5"
              style={{ backgroundColor: palette.status.errorBg }}
            >
              <NativeText
                style={{
                  color: palette.status.errorText,
                  fontFamily: FONT_FAMILIES.sansSemiBold,
                  fontSize: 10,
                  lineHeight: 12,
                }}
              >
                {OVERDUE_LABEL}
              </NativeText>
            </View>
          ) : null}
          {step.at ? (
            <NativeText
              style={{
                color: visual.text,
                fontFamily: FONT_FAMILIES.mono,
                fontSize: 10,
                lineHeight: 14,
                fontVariant: ['tabular-nums'],
              }}
            >
              {step.at}
            </NativeText>
          ) : null}
        </View>
      </View>
      {step.note ? (
        <NativeText
          className="pl-6"
          style={{
            color: visual.text,
            fontFamily: FONT_FAMILIES.sans,
            fontSize: 11,
            lineHeight: 15,
          }}
        >
          {step.note}
        </NativeText>
      ) : null}
    </View>
  );
}

export function FilmStrip({ steps, halted = false, testID, accessibilityLabel }: FilmStripProps) {
  const { palette } = useTheme();
  const footerLabel = resolveFilmStripFooterLabel(steps, halted);

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? footerLabel}
      className="gap-2 rounded-xl px-2.5 py-2"
      style={{ backgroundColor: analogFilmPalette.base }}
    >
      <SprocketRow holeColor={palette.background} count={10} />
      <View className="gap-1.5">
        {steps.map((step, index) => (
          <FilmStripStepRow
            key={step.key}
            step={step}
            index={index}
            halted={halted}
            palette={palette}
          />
        ))}
      </View>
      <SprocketRow holeColor={palette.background} count={10} />
      <View className="flex-row items-center px-1">
        <NativeText
          numberOfLines={1}
          className="flex-1"
          style={{
            color: halted ? analogFilmPalette.frameHalted : analogFilmPalette.frameNumber,
            fontFamily: FONT_FAMILIES.mono,
            fontSize: 11,
            lineHeight: 14,
            fontVariant: ['tabular-nums'],
          }}
        >
          {footerLabel}
        </NativeText>
      </View>
    </View>
  );
}

export type ContactSheetGridProps = {
  readonly children: ReactNode;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
};

export function ContactSheetGrid({ children, testID, accessibilityLabel }: ContactSheetGridProps) {
  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      className="gap-3 rounded-2xl px-2.5 py-3"
      style={{ backgroundColor: analogFilmPalette.base }}
    >
      {children}
    </View>
  );
}

export type ContactSheetFrameProps = {
  readonly children: ReactNode;
  readonly unperforated: boolean;
};

export function ContactSheetFrame({ children, unperforated }: ContactSheetFrameProps) {
  const { palette } = useTheme();
  return (
    <View
      className="overflow-hidden rounded-lg"
      style={{ backgroundColor: analogFilmPalette.stripBg }}
    >
      {!unperforated ? <SprocketRow holeColor={palette.background} count={8} large /> : null}
      <View className="gap-2 px-2 py-2" style={{ backgroundColor: analogFilmPalette.frameBg }}>
        {children}
      </View>
      {!unperforated ? <SprocketRow holeColor={palette.background} count={8} large /> : null}
    </View>
  );
}
