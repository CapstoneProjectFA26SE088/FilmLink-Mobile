import type { ReactNode } from 'react';
import { Text as NativeText, type TextStyle } from 'react-native';
import { cn } from '@/shared/lib';
import { analogFilmPalette, FONT_FAMILIES, useTheme } from '@/shared/theme';

const variantClass = {
  title: 'text-2xl tracking-tight',
  section: 'text-xl tracking-tight',
  heading: 'text-lg',
  body: 'text-base leading-relaxed',
  secondary: 'text-sm',
  caption: 'text-xs tracking-wide',
  display: 'text-4xl tracking-tight',
} as const;

const variantFontMap: Readonly<Record<keyof typeof variantClass, string>> = {
  display: FONT_FAMILIES.sansBold,
  title: FONT_FAMILIES.sansBold,
  section: FONT_FAMILIES.sansBold,
  heading: FONT_FAMILIES.sansSemiBold,
  body: FONT_FAMILIES.sans,
  secondary: FONT_FAMILIES.sansMedium,
  caption: FONT_FAMILIES.sansSemiBold,
};

export type TextVariant = keyof typeof variantClass;
export type TextTone =
  | 'default'
  | 'secondary'
  | 'muted'
  | 'brand'
  | 'link'
  | 'inverse'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info'
  | 'film'
  | 'filmAccent'
  | 'filmMuted';

export type TextProps = {
  readonly children: ReactNode;
  readonly variant?: TextVariant;
  readonly tone?: TextTone;
  readonly tabularNums?: boolean;
  readonly mono?: boolean;
  readonly className?: string;
  readonly testID?: string;
  readonly numberOfLines?: number;
  readonly adjustsFontSizeToFit?: boolean;
  readonly minimumFontScale?: number;
  readonly selectable?: boolean;
  readonly accessibilityRole?: 'header' | 'text' | 'alert';
};

export function Text({
  children,
  variant = 'body',
  tone = 'default',
  tabularNums = false,
  mono = false,
  className,
  testID,
  numberOfLines,
  adjustsFontSizeToFit,
  minimumFontScale,
  selectable,
  accessibilityRole = 'text',
}: TextProps) {
  const { palette } = useTheme();

  const colorMap: Record<TextTone, string> = {
    default: palette.textPrimary,
    secondary: palette.textSecondary,
    muted: palette.textMuted,
    brand: palette.brand,
    link: palette.link,
    inverse: palette.brandForeground,
    danger: palette.status.errorText,
    success: palette.status.successText,
    warning: palette.status.warningText,
    info: palette.status.infoText,
    film: analogFilmPalette.frameDone,
    filmAccent: analogFilmPalette.frameNumber,
    filmMuted: analogFilmPalette.frameUpcomingText,
  };

  const textStyle: TextStyle = {
    color: colorMap[tone],
    fontFamily: mono ? FONT_FAMILIES.mono : variantFontMap[variant],
    ...(tabularNums || mono ? { fontVariant: ['tabular-nums'] } : {}),
  };

  return (
    <NativeText
      testID={testID}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      minimumFontScale={minimumFontScale}
      selectable={selectable}
      accessibilityRole={accessibilityRole}
      className={cn(variantClass[variant], className)}
      style={textStyle}
    >
      {children}
    </NativeText>
  );
}
