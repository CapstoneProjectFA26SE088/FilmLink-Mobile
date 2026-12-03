import { Image, View } from 'react-native';
import { cn, isAllowedMediaUri } from '@/shared/lib';
import { useTheme } from '@/shared/theme';

export type MediaImageProps = {
  readonly uri: string;
  readonly accessibilityLabel: string;
  readonly testID?: string;
  readonly className?: string;
  readonly resizeMode?: 'cover' | 'contain';
  readonly onError?: () => void;
};

export function MediaImage({
  uri,
  accessibilityLabel,
  testID,
  className,
  resizeMode = 'cover',
  onError,
}: MediaImageProps) {
  const { palette } = useTheme();
  if (!isAllowedMediaUri(uri)) {
    return (
      <View
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        className={cn('h-44 w-full rounded', className)}
        style={{ backgroundColor: palette.surfaceMuted }}
      />
    );
  }

  return (
    <Image
      testID={testID}
      source={{ uri }}
      accessibilityLabel={accessibilityLabel}
      resizeMode={resizeMode}
      onError={onError}
      className={cn('h-44 w-full rounded', className)}
      style={{ backgroundColor: palette.surfaceMuted }}
    />
  );
}
