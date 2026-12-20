import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type FeedPostResponse,
  type FilmStockResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type SaveFeedPostRequest,
} from '@/shared/api';
import { useDebouncedValue } from '@/shared/hooks';
import {
  type PickedNegativeAsset,
  pickFeedPhotoFromLibrary,
  removeDraftMediaFile,
} from '@/shared/lib';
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
import {
  MAX_FEED_CAMERA_CHARS,
  MAX_FEED_CAPTION_CHARS,
  MAX_FEED_FILM_STOCK_TEXT_CHARS,
  MAX_FEED_IMAGES,
  mapCommunityApiError,
  validateFeedPostDraft,
} from '../model/community';

export type FeedPostComposerModalProps = {
  readonly visible: boolean;
  readonly editingPost: FeedPostResponse | null;
  readonly onClose: () => void;
  readonly onSaved?: (post: FeedPostResponse) => void;
};

type ComposerFieldErrors = {
  readonly images?: string | null;
  readonly filmStock?: string | null;
  readonly caption?: string | null;
  readonly camera?: string | null;
};

function buildSavePayload(input: {
  readonly caption: string;
  readonly selectedStock: { readonly id: number; readonly name: string } | null;
  readonly customStockText: string;
  readonly camera: string;
  readonly filmLabId: number | null;
}): SaveFeedPostRequest {
  const caption = input.caption.trim();
  const stockText = input.customStockText.trim();
  const camera = input.camera.trim();
  return {
    caption: caption.length > 0 ? caption : null,
    filmStockId: input.selectedStock ? input.selectedStock.id : null,
    filmStockNameText: !input.selectedStock && stockText.length > 0 ? stockText : null,
    camera: camera.length > 0 ? camera : null,
    filmLabId: input.filmLabId,
  };
}

function StockPickerCard({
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

function PhotoPickerSection({
  isEditing,
  pickedAssets,
  isPending,
  errorMessage,
  onPickPhoto,
  onRemovePhoto,
}: {
  readonly isEditing: boolean;
  readonly pickedAssets: readonly PickedNegativeAsset[];
  readonly isPending: boolean;
  readonly errorMessage: string | null;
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
        <HStack justify="between" align="center" gap="sm">
          <Text variant="secondary" className="font-semibold">
            Ảnh đính kèm ({pickedAssets.length}/{MAX_FEED_IMAGES})
          </Text>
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

function ComposerHeader({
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

function resolveInitialCustomStock(editingPost: FeedPostResponse | null): string {
  if (!editingPost || editingPost.filmStock) {
    return '';
  }
  return editingPost.filmStockNameText ?? '';
}

function FeedPostComposerBody({
  editingPost,
  onClose,
  onSaved,
}: Omit<FeedPostComposerModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const isEditing = editingPost !== null;

  const [caption, setCaption] = useState(editingPost?.caption ?? '');
  const [camera, setCamera] = useState(editingPost?.camera ?? '');
  const [selectedStock, setSelectedStock] = useState<{
    readonly id: number;
    readonly name: string;
  } | null>(editingPost?.filmStock ?? null);
  const [customStockText, setCustomStockText] = useState(() =>
    resolveInitialCustomStock(editingPost),
  );
  const [stockSearch, setStockSearch] = useState('');
  const [pickedAssets, setPickedAssets] = useState<readonly PickedNegativeAsset[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ComposerFieldErrors>({});

  const debouncedSearch = useDebouncedValue(stockSearch.trim(), 250);
  const stockSearchQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.stocks(debouncedSearch),
    queryFn: () => filmLinkApi.searchFilmStocks(debouncedSearch),
    enabled: !selectedStock && debouncedSearch.length > 0,
  });

  const cleanupPickedAssets = (assets: readonly PickedNegativeAsset[]) => {
    for (const asset of assets) {
      removeDraftMediaFile(asset.uri);
    }
  };

  const handleClose = () => {
    cleanupPickedAssets(pickedAssets);
    onClose();
  };

  const onMutationSuccess = async (saved: FeedPostResponse, clearMedia: boolean) => {
    if (clearMedia) {
      cleanupPickedAssets(pickedAssets);
    }
    await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.all });
    onSaved?.(saved);
    onClose();
  };

  const createMutation = useMutation({
    mutationFn: (payload: SaveFeedPostRequest) =>
      filmLinkApi.createFeedPost(
        payload,
        pickedAssets.map((asset) => ({
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType,
          ...(asset.blob ? { blob: asset.blob } : {}),
        })),
      ),
    onSuccess: (saved) => void onMutationSuccess(saved, true),
    onError: (error) => setFormError(mapCommunityApiError(error)),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: SaveFeedPostRequest) =>
      filmLinkApi.updateFeedPost(editingPost?.id ?? 0, payload),
    onSuccess: (saved) => void onMutationSuccess(saved, false),
    onError: (error) => setFormError(mapCommunityApiError(error)),
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handlePickPhoto = async () => {
    if (pickedAssets.length >= MAX_FEED_IMAGES) {
      setFieldErrors((prev) => ({
        ...prev,
        images: `Chỉ được chọn tối đa ${MAX_FEED_IMAGES} ảnh cho mỗi bài đăng.`,
      }));
      return;
    }
    const outcome = await pickFeedPhotoFromLibrary();
    if (outcome.kind === 'picked') {
      setPickedAssets((prev) =>
        prev.some((item) => item.uri === outcome.asset.uri) ? prev : [...prev, outcome.asset],
      );
      setFieldErrors((prev) => ({ ...prev, images: null }));
      setFormError(null);
      return;
    }
    if (outcome.kind === 'denied' || outcome.kind === 'invalid') {
      setFieldErrors((prev) => ({ ...prev, images: outcome.message }));
    }
  };

  const handleRemovePhoto = (uri: string) => {
    removeDraftMediaFile(uri);
    setPickedAssets((prev) => prev.filter((item) => item.uri !== uri));
  };

  const handleSubmit = () => {
    const validation = validateFeedPostDraft({
      mode: isEditing ? 'edit' : 'create',
      caption,
      filmStockId: selectedStock?.id ?? null,
      filmStockNameText: customStockText,
      camera,
      imageCount: pickedAssets.length,
    });
    if (!validation.valid) {
      setFieldErrors({
        images: validation.images,
        filmStock: validation.filmStock,
        caption: validation.caption,
        camera: validation.camera,
      });
      setFormError(null);
      return;
    }
    setFieldErrors({});
    setFormError(null);
    const payload = buildSavePayload({
      caption,
      selectedStock,
      customStockText,
      camera,
      filmLabId: editingPost?.lab?.id ?? null,
    });
    if (isEditing) {
      updateMutation.mutate(payload);
      return;
    }
    createMutation.mutate(payload);
  };

  return (
    <View
      testID="community.composer.container"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <ComposerHeader isEditing={isEditing} onClose={handleClose} />

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {formError ? (
            <Alert testID="community.composer.error" tone="danger" message={formError} />
          ) : null}

          <PhotoPickerSection
            isEditing={isEditing}
            pickedAssets={pickedAssets}
            isPending={isPending}
            errorMessage={fieldErrors.images ?? null}
            onPickPhoto={() => void handlePickPhoto()}
            onRemovePhoto={handleRemovePhoto}
          />

          <Input
            testID="community.composer.caption"
            label="Chú thích bài đăng"
            placeholder="Chia sẻ câu chuyện hoặc cảm nhận về cuộn film này..."
            value={caption}
            onChangeText={(text) => {
              setCaption(text);
              setFieldErrors((prev) => ({ ...prev, caption: null }));
            }}
            multiline
            helperText={`${caption.trim().length}/${MAX_FEED_CAPTION_CHARS} ký tự`}
          />
          {fieldErrors.caption ? (
            <Alert
              testID="community.composer.caption.error"
              tone="danger"
              message={fieldErrors.caption}
            />
          ) : null}

          <StockPickerCard
            selectedStock={selectedStock}
            customStockText={customStockText}
            stockQuery={stockSearch}
            stockResults={stockSearchQuery.data ?? []}
            isSearching={stockSearchQuery.isFetching}
            errorMessage={fieldErrors.filmStock ?? null}
            onChangeSearch={setStockSearch}
            onSelectStock={(stock) => {
              setSelectedStock({ id: stock.id, name: `${stock.manufacturer} ${stock.stockName}` });
              setCustomStockText('');
              setStockSearch('');
              setFieldErrors((prev) => ({ ...prev, filmStock: null }));
            }}
            onClearStock={() => setSelectedStock(null)}
            onChangeCustomStockText={(text) => {
              setCustomStockText(text);
              if (text.trim().length > 0 && selectedStock) {
                setSelectedStock(null);
              }
              setFieldErrors((prev) => ({ ...prev, filmStock: null }));
            }}
          />

          <Input
            testID="community.composer.camera"
            label="Máy ảnh (tùy chọn)"
            placeholder="Ví dụ: Nikon FM2n, Olympus OM-1..."
            value={camera}
            onChangeText={(text) => {
              setCamera(text);
              setFieldErrors((prev) => ({ ...prev, camera: null }));
            }}
            helperText={`${camera.trim().length}/${MAX_FEED_CAMERA_CHARS} ký tự`}
          />
          {fieldErrors.camera ? (
            <Alert
              testID="community.composer.camera.error"
              tone="danger"
              message={fieldErrors.camera}
            />
          ) : null}

          <HStack gap="sm">
            <Button
              testID="community.composer.cancel"
              label="Hủy"
              variant="outline"
              className="flex-1"
              disabled={isPending}
              onPress={handleClose}
            />
            <Button
              testID="community.composer.submit"
              label={isPending ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Đăng bài'}
              variant="primary"
              className="flex-1"
              loading={isPending}
              disabled={isPending}
              onPress={handleSubmit}
            />
          </HStack>
        </VStack>
      </ScrollView>
    </View>
  );
}

export function FeedPostComposerModal({
  visible,
  editingPost,
  onClose,
  onSaved,
}: FeedPostComposerModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <FeedPostComposerBody editingPost={editingPost} onClose={onClose} onSaved={onSaved} />
      ) : null}
    </Modal>
  );
}
