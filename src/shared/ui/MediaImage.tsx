import { Image as ExpoImage } from 'expo-image';
import { cssInterop } from 'nativewind';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { cn, isAllowedMediaUri } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Icon } from './Icon';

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

function resolveMediaClassName(className?: string): string {
  const tokens = (className ?? '').split(/\s+/).filter((token) => token.length > 0);
  const hasHeight = tokens.some((token) => /^(?:h-|aspect-)/.test(token));
  const hasWidth = tokens.some((token) => /^w-/.test(token));
  const hasRadius = tokens.some((token) => /^rounded(?:-|$)/.test(token));
  return cn(!hasHeight && 'h-44', !hasWidth && 'w-full', !hasRadius && 'rounded', className);
}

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
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const resolvedClassName = resolveMediaClassName(className);
  const hasError = failedUri === uri;
  if (!isAllowedMediaUri(uri)) {
    return (
      <View
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        className={cn(resolvedClassName, 'items-center justify-center')}
        style={{ backgroundColor: palette.surfaceMuted }}
      >
        <Icon name="image-outline" size="lg" tone="muted" />
      </View>
    );
  }

  const imageNode = hasError ? (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      className={cn(resolvedClassName, 'items-center justify-center')}
      style={{ backgroundColor: palette.surfaceMuted }}
    >
      <Icon name="image-outline" size="lg" tone="muted" />
    </View>
  ) : (
    <ExpoImage
      testID={testID}
      source={{ uri }}
      accessibilityLabel={accessibilityLabel}
      contentFit={resizeMode}
      cachePolicy="memory-disk"
      transition={150}
      onError={() => {
        setFailedUri(uri);
        onError?.();
      }}
      className={resolvedClassName}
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
