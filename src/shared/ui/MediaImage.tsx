import { Image as ExpoImage } from 'expo-image';
import { cssInterop } from 'nativewind';
import { View } from 'react-native';
import { cn, isAllowedMediaUri } from '@/shared/lib';
import { useTheme } from '@/shared/theme';

cssInterop(ExpoImage, { className: 'style' });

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
    <ExpoImage
      testID={testID}
      source={{ uri }}
      accessibilityLabel={accessibilityLabel}
      contentFit={resizeMode}
      cachePolicy="memory-disk"
      transition={150}
      onError={onError}
      className={cn('h-44 w-full rounded', className)}
      style={{ backgroundColor: palette.surfaceMuted }}
    />
  );
}
