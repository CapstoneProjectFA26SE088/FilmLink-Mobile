import { View } from 'react-native';
import {
  darkPalette,
  lightPalette,
  type ResolvedTheme,
  type ThemePreference,
  useTheme,
} from '@/shared/theme';
import { Badge, Card, HStack, Icon, Text, VStack } from '@/shared/ui';
import { describeThemeOption } from '../model/profile';

export type ProfileThemeSelectorProps = {
  readonly preference: ThemePreference;
  readonly resolvedTheme: ResolvedTheme;
  readonly onSelectPreference: (preference: ThemePreference) => void;
};

type ThemeOptionCardProps = {
  readonly testID: string;
  readonly label: string;
  readonly active: boolean;
  readonly leftBg: string;
  readonly leftSurface: string;
  readonly leftAccent: string;
  readonly rightBg: string;
  readonly rightSurface: string;
  readonly rightAccent: string;
  readonly onSelect: () => void;
};

function ThemeOptionCard({
  testID,
  label,
  active,
  leftBg,
  leftSurface,
  leftAccent,
  rightBg,
  rightSurface,
  rightAccent,
  onSelect,
}: ThemeOptionCardProps) {
  const { palette } = useTheme();
  return (
    <Card
      testID={testID}
      tone={active ? 'brand' : 'default'}
      onPress={onSelect}
      accessibilityLabel={`Chế độ giao diện ${label}`}
      accessibilityState={{ selected: active }}
      className="flex-1 min-w-0 p-2.5"
    >
      <VStack gap="xs">
        <View
          className="h-10 w-full flex-row overflow-hidden rounded-lg border"
          style={{ borderColor: active ? palette.brand : palette.border }}
        >
          <View className="flex-1 justify-between p-1.5" style={{ backgroundColor: leftBg }}>
            <View className="h-1.5 w-5 rounded-full" style={{ backgroundColor: leftAccent }} />
            <View className="h-2 w-full rounded" style={{ backgroundColor: leftSurface }} />
          </View>
          <View className="flex-1 justify-between p-1.5" style={{ backgroundColor: rightBg }}>
            <View className="h-1.5 w-5 rounded-full" style={{ backgroundColor: rightAccent }} />
            <View className="h-2 w-full rounded" style={{ backgroundColor: rightSurface }} />
          </View>
        </View>
        <HStack justify="between" align="center" gap="xs">
          <Text
            variant="caption"
            tone={active ? 'brand' : 'default'}
            numberOfLines={1}
            className="min-w-0 shrink"
          >
            {label}
          </Text>
          {active ? <Icon name="checkmark-circle" size="xs" tone="brand" /> : null}
        </HStack>
      </VStack>
    </Card>
  );
}

export function ProfileThemeSelector({
  preference,
  resolvedTheme,
  onSelectPreference,
}: ProfileThemeSelectorProps) {
  return (
    <Card tone="elevated">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading" className="min-w-0 shrink">
            Giao diện hiển thị
          </Text>
          <Badge
            label={`Đang dùng: ${resolvedTheme === 'dark' ? 'Tối' : 'Sáng'}`}
            tone={resolvedTheme === 'dark' ? 'neutral' : 'brand'}
          />
        </HStack>
        <Text variant="caption" tone="muted">
          {`${describeThemeOption(preference)} · Tự động lưu trên thiết bị`}
        </Text>
        <HStack gap="xs">
          <ThemeOptionCard
            testID="profile.theme.system"
            label="Hệ thống"
            active={preference === 'system'}
            leftBg={lightPalette.background}
            leftSurface={lightPalette.surface}
            leftAccent={lightPalette.brand}
            rightBg={darkPalette.background}
            rightSurface={darkPalette.surface}
            rightAccent={darkPalette.brand}
            onSelect={() => onSelectPreference('system')}
          />
          <ThemeOptionCard
            testID="profile.theme.light"
            label="Sáng"
            active={preference === 'light'}
            leftBg={lightPalette.background}
            leftSurface={lightPalette.surface}
            leftAccent={lightPalette.brand}
            rightBg={lightPalette.background}
            rightSurface={lightPalette.surface}
            rightAccent={lightPalette.brand}
            onSelect={() => onSelectPreference('light')}
          />
          <ThemeOptionCard
            testID="profile.theme.dark"
            label="Tối"
            active={preference === 'dark'}
            leftBg={darkPalette.background}
            leftSurface={darkPalette.surface}
            leftAccent={darkPalette.brand}
            rightBg={darkPalette.background}
            rightSurface={darkPalette.surface}
            rightAccent={darkPalette.brand}
            onSelect={() => onSelectPreference('dark')}
          />
        </HStack>
      </VStack>
    </Card>
  );
}
