import { View, type ViewStyle } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';

export type SkeletonProps = {
  readonly className?: string;
  readonly width?: ViewStyle['width'];
  readonly height?: ViewStyle['height'];
  readonly rounded?: 'sm' | 'md' | 'lg' | 'full';
  readonly testID?: string;
};

const roundedClass = {
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-xl',
  full: 'rounded-full',
} as const;

export function Skeleton({
  className,
  width = '100%',
  height = 16,
  rounded = 'md',
  testID,
}: SkeletonProps) {
  const { palette } = useTheme();

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn(roundedClass[rounded], className)}
      style={{
        width,
        height,
        backgroundColor: palette.surfaceMuted,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    />
  );
}
