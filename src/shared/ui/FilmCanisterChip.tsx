import { Text as NativeText, Pressable, View } from 'react-native';
import {
  analogFilmPalette,
  type FilmBrandLabelPalette,
  FONT_FAMILIES,
  filmBrandColors,
  filmProcessColors,
  useTheme,
} from '@/shared/theme';

const PROCESS_RULES: readonly (readonly [string, string])[] = [
  ['C41', filmProcessColors.C41],
  ['ECN2', filmProcessColors.ECN2],
  ['E6', filmProcessColors.E6],
  ['BW', filmProcessColors.BW],
  ['BLACK', filmProcessColors.BW],
];

const BRAND_RULES: readonly (readonly [string, FilmBrandLabelPalette])[] = [
  ['kodak', filmBrandColors.kodak],
  ['fuji', filmBrandColors.fujifilm],
  ['ilford', filmBrandColors.ilford],
  ['cinestill', filmBrandColors.cinestill],
  ['foma', filmBrandColors.foma],
  ['kentmere', filmBrandColors.kentmere],
  ['harman', filmBrandColors.harman],
  ['lomo', filmBrandColors.lomography],
];

export function resolveFilmLabelColors(
  manufacturer?: string | null,
  processCode?: string | null,
): FilmBrandLabelPalette & { readonly processBand: string } {
  const brandKey = (manufacturer ?? '').trim().toLowerCase();
  const processKey = (processCode ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const processBand =
    PROCESS_RULES.find(([token]) => processKey.includes(token))?.[1] ?? filmProcessColors.FALLBACK;
  const brandPalette =
    BRAND_RULES.find(([token]) => brandKey.includes(token))?.[1] ?? filmBrandColors.defaultKraft;

  return { ...brandPalette, processBand };
}

export type FilmCanisterChipProps = {
  readonly label: string;
  readonly manufacturer?: string | null;
  readonly processCode?: string | null;
  readonly testID?: string;
};

export function FilmCanisterChip({
  label,
  manufacturer,
  processCode,
  testID,
}: FilmCanisterChipProps) {
  const { isDark } = useTheme();
  const colors = resolveFilmLabelColors(manufacturer, processCode);
  const capColor = isDark ? analogFilmPalette.metalDark : analogFilmPalette.metalLight;
  const capBorder = isDark ? analogFilmPalette.metalDarkBorder : analogFilmPalette.metalLight;

  return (
    <View
      testID={testID}
      className="flex-row items-center self-start overflow-hidden rounded-md border"
      style={{ borderColor: capBorder }}
    >
      <View
        className="h-5 w-1.5"
        style={{ backgroundColor: capColor }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View
        className="h-5 w-1.5"
        style={{ backgroundColor: colors.processBand }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View className="h-5 justify-center px-1.5" style={{ backgroundColor: colors.paper }}>
        <NativeText
          numberOfLines={1}
          style={{
            color: colors.ink,
            fontFamily: FONT_FAMILIES.mono,
            fontSize: 10,
            lineHeight: 12,
          }}
        >
          {label}
        </NativeText>
      </View>
      <View
        className="h-5 w-1.5"
        style={{ backgroundColor: capColor }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </View>
  );
}

export type ProcessChipProps = {
  readonly label: string;
  readonly color: string;
  readonly onPress: () => void;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
};

export function ProcessChip({
  label,
  color,
  onPress,
  testID,
  accessibilityLabel,
}: ProcessChipProps) {
  const { palette } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `Xem Lab tráng quy trình ${label}`}
      onPress={onPress}
      hitSlop={4}
      className="min-h-9 flex-row items-center gap-1.5 rounded-full border px-3 py-1.5"
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.borderStrong,
      }}
    >
      <View
        className="h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color, borderWidth: 1, borderColor: palette.borderStrong }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <NativeText
        style={{
          color: palette.textPrimary,
          fontFamily: FONT_FAMILIES.mono,
          fontSize: 12,
          lineHeight: 16,
        }}
      >
        {label}
      </NativeText>
    </Pressable>
  );
}
