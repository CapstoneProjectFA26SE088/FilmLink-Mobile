import { View } from 'react-native';
import type { FilmStockResponse } from '@/shared/api';
import type { PickedNegativeAsset } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  IconButton,
  Input,
  MediaImage,
  Text,
  VStack,
} from '@/shared/ui';
import { MAX_FEED_FILM_STOCK_TEXT_CHARS, MAX_FEED_IMAGES } from '../model/community';

export function StockPickerCard({
  selectedStock,
  customStockText,
  stockQuery,
  stockResults,
  isSearching,
  errorMessage,
  onChangeSearch,
  onSelectStock,
  onClearStock,
  onChangeCustomStockText,
}: {
  readonly selectedStock: { readonly id: number; readonly name: string } | null;
  readonly customStockText: string;
  readonly stockQuery: string;
  readonly stockResults: readonly FilmStockResponse[];
  readonly isSearching: boolean;
  readonly errorMessage: string | null;
  readonly onChangeSearch: (text: string) => void;
  readonly onSelectStock: (stock: FilmStockResponse) => void;
  readonly onClearStock: () => void;
  readonly onChangeCustomStockText: (text: string) => void;
}) {
  return (
    <Card tone="muted" className="p-3">
      <VStack gap="xs">
        <Text variant="secondary" className="font-semibold">
          Loại film sử dụng (tùy chọn)
        </Text>
        {selectedStock ? (
          <HStack justify="between" align="center" gap="sm">
            <Badge label={selectedStock.name} tone="brand" />
            <Button
              testID="community.composer.stock.clear"
              label="Bỏ chọn"
              size="sm"
              variant="outline"
              onPress={onClearStock}
            />
          </HStack>
        ) : (
          <>
            <Input
              testID="community.composer.stock.search"
              label="Tìm film từ danh mục"
              placeholder="Ví dụ: Kodak Portra 400, Ilford HP5..."
              value={stockQuery}
              onChangeText={onChangeSearch}
            />
            {isSearching ? (
              <Text variant="caption" tone="muted">
                Đang tìm danh mục film...
              </Text>
            ) : null}
            {stockQuery.trim().length > 0 && stockResults.length > 0 ? (
              <VStack gap="xs">
                {stockResults.slice(0, 5).map((stock) => (
                  <Button
                    key={stock.id}
                    testID={`community.composer.stock.option.${stock.id}`}
                    label={`${stock.manufacturer} ${stock.stockName}`}
                    size="sm"
                    variant="outline"
                    onPress={() => onSelectStock(stock)}
                  />
                ))}
              </VStack>
            ) : null}
            <Input
              testID="community.composer.stock.custom"
              label="Hoặc nhập tên film thủ công"
              placeholder="Dùng khi film chưa có trong danh mục"
              value={customStockText}
              onChangeText={onChangeCustomStockText}
              helperText={`${customStockText.trim().length}/${MAX_FEED_FILM_STOCK_TEXT_CHARS} ký tự`}
            />
          </>
        )}
        {errorMessage ? (
          <Alert testID="community.composer.stock.error" tone="danger" message={errorMessage} />
        ) : null}
      </VStack>
    </Card>
  );
}

export function PhotoPickerSection({
  isEditing,
  pickedAssets,
  isPending,
  errorMessage,
  onCapturePhoto,
  onPickPhoto,
  onRemovePhoto,
}: {
  readonly isEditing: boolean;
  readonly pickedAssets: readonly PickedNegativeAsset[];
  readonly isPending: boolean;
  readonly errorMessage: string | null;
  readonly onCapturePhoto: () => void;
  readonly onPickPhoto: () => void;
  readonly onRemovePhoto: (uri: string) => void;
}) {
  if (isEditing) {
    return (
      <Alert
        testID="community.composer.fixed-images-notice"
        tone="info"
        message="Ảnh của bài đăng được giữ cố định sau khi xuất bản. Bạn chỉ có thể cập nhật chú thích, máy ảnh và thông tin film."
      />
    );
  }

  return (
    <Card tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="sm" className="flex-wrap">
          <Text variant="secondary" className="font-semibold">
            Ảnh đính kèm ({pickedAssets.length}/{MAX_FEED_IMAGES})
          </Text>
          <HStack gap="xs" align="center" className="flex-wrap">
            <Button
              testID="community.composer.capture-photo"
              label="Chụp ảnh"
              size="sm"
              variant="outline"
              icon={<Icon name="camera-outline" size="xs" tone="brand" />}
              disabled={pickedAssets.length >= MAX_FEED_IMAGES || isPending}
              onPress={onCapturePhoto}
            />
            <Button
              testID="community.composer.add-photo"
              label="Thêm ảnh"
              size="sm"
              variant="outline"
              icon={<Icon name="images-outline" size="xs" tone="brand" />}
              disabled={pickedAssets.length >= MAX_FEED_IMAGES || isPending}
              onPress={onPickPhoto}
            />
          </HStack>
        </HStack>
        {pickedAssets.length > 0 ? (
          <HStack gap="xs" className="flex-wrap">
            {pickedAssets.map((asset, index) => (
              <VStack key={asset.uri} gap="none" className="items-center">
                <MediaImage
                  uri={asset.uri}
                  accessibilityLabel={`Ảnh đã chọn ${index + 1}`}
                  className="h-16 w-16 rounded-lg"
                />
                <Button
                  testID={`community.composer.remove-photo.${index}`}
                  label="Gỡ"
                  size="sm"
                  variant="ghost"
                  onPress={() => onRemovePhoto(asset.uri)}
                />
              </VStack>
            ))}
          </HStack>
        ) : (
          <Text variant="caption" tone="muted">
            Chọn tối thiểu 1 ảnh và tối đa 10 ảnh (JPEG/PNG, mỗi ảnh ≤ 10 MB).
          </Text>
        )}
        {errorMessage ? (
          <Alert testID="community.composer.images.error" tone="danger" message={errorMessage} />
        ) : null}
      </VStack>
    </Card>
  );
}

export function ComposerHeader({
  isEditing,
  onClose,
}: {
  readonly isEditing: boolean;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className="border-b px-4 py-3"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="none" className="min-w-0 flex-1">
          <Text variant="heading">{isEditing ? 'Chỉnh sửa bài đăng' : 'Đăng ảnh mới'}</Text>
          <Text variant="caption" tone="muted">
            {isEditing ? 'Cập nhật chú thích và thông số chụp' : 'Chia sẻ 1–10 ảnh JPEG/PNG'}
          </Text>
        </VStack>
        <IconButton
          testID="community.composer.close"
          icon="close-outline"
          accessibilityLabel="Đóng biểu mẫu bài đăng"
          onPress={onClose}
        />
      </HStack>
    </View>
  );
}
