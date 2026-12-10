import { Image as ExpoImage } from 'expo-image';
import { cssInterop } from 'nativewind';
import { Pressable, View } from 'react-native';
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
  readonly onPress?: () => void;
};

export function MediaImage({
  uri,
  accessibilityLabel,
  testID,
  className,
  resizeMode = 'cover',
  onError,
  onPress,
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

  const imageNode = (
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

  if (onPress) {
    return (
      <Pressable
        testID={testID ? `${testID}.pressable` : undefined}
        accessibilityRole="button"
        accessibilityLabel={`Xem ảnh ${accessibilityLabel}`}
        accessibilityHint="Nhấn để xem ảnh toàn màn hình"
        onPress={onPress}
        className="active:opacity-90"
      >
        {imageNode}
      </Pressable>
    );
  }

  return imageNode;
}
