import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTheme } from '@/shared/theme';
import { Card } from './Card';
import { type ImageLightboxItem, ImageLightboxModal } from './ImageLightboxModal';
import { MediaImage } from './MediaImage';
import {
  AnimatedPressable,
  buildInteractiveMotionStyle,
  useInteractivePressState,
} from './pressable-motion';
import { VStack } from './Stack';
import { Text } from './Text';

export type PhotoGalleryItem = {
  readonly id: string | number;
  readonly uri: string;
  readonly accessibilityLabel: string;
  readonly caption?: string;
};

export type PhotoGalleryProps = {
  readonly items: readonly PhotoGalleryItem[];
  readonly testIDPrefix: string;
  readonly lightboxTitle: string;
  readonly emptyMessage?: string;
  readonly onImageError?: (uri: string) => void;
};

function PhotoThumbnail({
  item,
  index,
  total,
  isActive,
  testIDPrefix,
  onSelect,
  onImageError,
}: {
  readonly item: PhotoGalleryItem;
  readonly index: number;
  readonly total: number;
  readonly isActive: boolean;
  readonly testIDPrefix: string;
  readonly onSelect: (index: number) => void;
  readonly onImageError?: (uri: string) => void;
}) {
  const { palette } = useTheme();
  const motion = useInteractivePressState(false);
  const motionStyle = buildInteractiveMotionStyle({
    isPressed: motion.isPressed,
    isHovered: motion.isHovered,
    disabled: false,
    reducedMotion: motion.reducedMotion,
    pressScale: 0.94,
    hoverScale: 1.04,
    activeOpacity: isActive ? 0.95 : 0.85,
  });

  return (
    <AnimatedPressable
      testID={`${testIDPrefix}.thumb.${index}`}
      accessibilityRole="button"
      accessibilityLabel={`Xem ảnh ${index + 1}/${total}`}
      accessibilityState={{ selected: isActive }}
      onPress={() => onSelect(index)}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      hitSlop={4}
      className="h-16 w-16 overflow-hidden rounded-lg border-2"
      style={[
        {
          width: 64,
          height: 64,
          borderColor: isActive ? palette.brand : palette.border,
          opacity: isActive ? 1 : 0.72,
        },
        motionStyle,
      ]}
    >
      <MediaImage
        uri={item.uri}
        accessibilityLabel={item.accessibilityLabel}
        className="h-16 w-16 rounded-none"
        onError={() => onImageError?.(item.uri)}
      />
    </AnimatedPressable>
  );
}

export function PhotoGallery({
  items,
  testIDPrefix,
  lightboxTitle,
  emptyMessage = 'Chưa có ảnh khả dụng.',
  onImageError,
}: PhotoGalleryProps) {
  const { palette } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <Card tone="muted">
        <Text variant="caption" tone="muted">
          {emptyMessage}
        </Text>
      </Card>
    );
  }

  const safeActiveIndex = Math.min(activeIndex, items.length - 1);
  const activeItem = items[safeActiveIndex] ?? items[0];
  if (!activeItem) {
    return null;
  }
  const lightboxItems: readonly ImageLightboxItem[] = items.map((item, index) => ({
    uri: item.uri,
    caption: item.caption ?? `${item.accessibilityLabel} (${index + 1}/${items.length})`,
  }));

  return (
    <VStack gap="sm">
      <View className="relative">
        <MediaImage
          testID={`${testIDPrefix}.photo.${safeActiveIndex}`}
          uri={activeItem.uri}
          accessibilityLabel={activeItem.accessibilityLabel}
          className="h-64 w-full rounded-xl"
          onPress={() => setLightboxIndex(safeActiveIndex)}
          onError={() => onImageError?.(activeItem.uri)}
        />
        {items.length > 1 ? (
          <View
            testID={`${testIDPrefix}.counter`}
            pointerEvents="none"
            className="absolute bottom-2.5 right-2.5 rounded-full border px-2.5 py-0.5"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <Text variant="caption" tone="secondary" className="font-semibold">
              {`${safeActiveIndex + 1} / ${items.length}`}
            </Text>
          </View>
        ) : null}
      </View>

      {items.length > 1 ? (
        <ScrollView
          testID={`${testIDPrefix}.thumbnails`}
          horizontal
          showsHorizontalScrollIndicator={false}
          className="h-20 grow-0"
          contentContainerStyle={{ gap: 8, paddingTop: 4, alignItems: 'center' }}
        >
          {items.map((item, index) => (
            <PhotoThumbnail
              key={item.id}
              item={item}
              index={index}
              total={items.length}
              isActive={index === safeActiveIndex}
              testIDPrefix={testIDPrefix}
              onSelect={setActiveIndex}
              onImageError={onImageError}
            />
          ))}
        </ScrollView>
      ) : null}

      <Text variant="caption" tone="muted">
        Nhấn vào ảnh để xem toàn màn hình.
      </Text>

      <ImageLightboxModal
        visible={lightboxIndex !== null}
        items={lightboxItems}
        initialIndex={lightboxIndex ?? safeActiveIndex}
        title={lightboxTitle}
        onClose={() => setLightboxIndex(null)}
        testIDPrefix={`${testIDPrefix}.lightbox`}
      />
    </VStack>
  );
}
