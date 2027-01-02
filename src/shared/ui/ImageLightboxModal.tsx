import type { ReactNode } from 'react';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/shared/theme';
import { Button } from './Button';
import { FullScreenModal } from './FullScreenModal';
import { IconButton } from './IconButton';
import { MediaImage } from './MediaImage';
import { HStack, VStack } from './Stack';
import { Text } from './Text';

export type ImageLightboxItem = {
  readonly uri: string;
  readonly caption?: string | null;
};

export type ImageLightboxModalProps = {
  readonly visible: boolean;
  readonly items: readonly ImageLightboxItem[];
  readonly initialIndex: number;
  readonly title?: string;
  readonly onClose: () => void;
  readonly testIDPrefix?: string;
  readonly renderFooterActions?: (item: ImageLightboxItem, index: number) => ReactNode;
  readonly feedbackBanner?: ReactNode;
};

function clampIndex(index: number, length: number): number {
  if (length <= 0) {
    return 0;
  }
  const normalized = Number.isFinite(index) ? Math.trunc(index) : 0;
  return Math.min(Math.max(0, normalized), length - 1);
}

function ImageLightboxContent({
  items,
  initialIndex,
  title,
  onClose,
  testIDPrefix,
  renderFooterActions,
  feedbackBanner,
}: Omit<ImageLightboxModalProps, 'visible'> & { readonly testIDPrefix: string }) {
  const { palette } = useTheme();
  const [activeIndex, setActiveIndex] = useState(() => clampIndex(initialIndex, items.length));

  const safeIndex = clampIndex(activeIndex, items.length);
  const currentItem = items[safeIndex];
  if (!currentItem) {
    return null;
  }
  const footerActions = renderFooterActions?.(currentItem, safeIndex);
  const showFooter = Boolean(
    currentItem.caption || items.length > 1 || footerActions || feedbackBanner,
  );

  return (
    <FullScreenModal
      visible
      animationType="fade"
      onClose={onClose}
      testID={`${testIDPrefix}.modal`}
      padBottom
      header={
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="flex-1 min-w-0">
            {title ? (
              <Text testID={`${testIDPrefix}.title`} variant="heading" numberOfLines={1}>
                {title}
              </Text>
            ) : null}
            <Text testID={`${testIDPrefix}.counter`} variant="caption" tone="muted">
              Ảnh {safeIndex + 1} / {items.length}
            </Text>
          </VStack>
          <IconButton
            testID={`${testIDPrefix}.close`}
            icon="close-outline"
            accessibilityLabel="Đóng trình xem ảnh"
            onPress={onClose}
          />
        </HStack>
      }
    >
      <View className="flex-1 items-center justify-center px-4 py-3">
        <MediaImage
          testID={`${testIDPrefix}.image`}
          uri={currentItem.uri}
          accessibilityLabel={
            currentItem.caption?.trim() ? currentItem.caption : `Ảnh ${safeIndex + 1}`
          }
          resizeMode="contain"
          className="h-full w-full"
        />
      </View>

      {showFooter ? (
        <View
          className="border-t px-4 py-3"
          style={{ borderColor: palette.border, backgroundColor: palette.surface }}
        >
          <VStack gap="sm">
            {feedbackBanner}
            {currentItem.caption ? (
              <Text
                testID={`${testIDPrefix}.caption`}
                variant="secondary"
                tone="secondary"
                className="text-center"
              >
                {currentItem.caption}
              </Text>
            ) : null}
            {footerActions}
            {items.length > 1 ? (
              <HStack justify="between" align="center" gap="sm">
                <Button
                  testID={`${testIDPrefix}.prev`}
                  label="Ảnh trước"
                  size="sm"
                  variant="outline"
                  disabled={safeIndex <= 0}
                  onPress={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                />
                <Button
                  testID={`${testIDPrefix}.next`}
                  label="Ảnh sau"
                  size="sm"
                  variant="outline"
                  disabled={safeIndex >= items.length - 1}
                  onPress={() => setActiveIndex((prev) => Math.min(items.length - 1, prev + 1))}
                />
              </HStack>
            ) : null}
          </VStack>
        </View>
      ) : null}
    </FullScreenModal>
  );
}

export function ImageLightboxModal({
  visible,
  items,
  initialIndex,
  title,
  onClose,
  testIDPrefix = 'lightbox',
  renderFooterActions,
  feedbackBanner,
}: ImageLightboxModalProps) {
  if (!visible || items.length === 0) {
    return null;
  }

  return (
    <ImageLightboxContent
      key={String(initialIndex)}
      items={items}
      initialIndex={initialIndex}
      title={title}
      onClose={onClose}
      testIDPrefix={testIDPrefix}
      renderFooterActions={renderFooterActions}
      feedbackBanner={feedbackBanner}
    />
  );
}
