import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FeedPostResponse } from '@/shared/api';
import type { FeedComposerSeed } from '@/shared/domain';
import { useDebouncedValue, usePermissionPrompt } from '@/shared/hooks';
import {
  captureFeedPhotoFromCamera,
  type PickedNegativeAsset,
  pickFeedPhotoFromLibrary,
  removeDraftMediaFile,
} from '@/shared/lib';
import {
  Alert,
  Button,
  FullScreenModal,
  HStack,
  Input,
  PermissionRationaleModal,
  VStack,
} from '@/shared/ui';
import {
  MAX_FEED_CAMERA_CHARS,
  MAX_FEED_CAPTION_CHARS,
  MAX_FEED_IMAGES,
  validateFeedPostDraft,
} from '../model/community';
import {
  buildFeedSavePayload,
  useFeedComposerMutation,
  useFeedStockSearchQuery,
} from '../queries/useFeedComposerMutation';
import { ComposerHeader, PhotoPickerSection, StockPickerCard } from './FeedComposerSections';

export type FeedPostComposerModalProps = {
  readonly visible: boolean;
  readonly editingPost: FeedPostResponse | null;
  readonly initialSeed?: FeedComposerSeed | null;
  readonly onClose: () => void;
  readonly onSaved?: (post: FeedPostResponse) => void;
};

type ComposerFieldErrors = {
  readonly images?: string | null;
  readonly filmStock?: string | null;
  readonly caption?: string | null;
  readonly camera?: string | null;
};

function resolveInitialCustomStock(editingPost: FeedPostResponse | null): string {
  if (!editingPost || editingPost.filmStock) {
    return '';
  }
  return editingPost.filmStockNameText ?? '';
}

function FeedPostComposerBody({
  editingPost,
  initialSeed,
  onClose,
  onSaved,
}: Omit<FeedPostComposerModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const isEditing = editingPost !== null;

  const [caption, setCaption] = useState(editingPost?.caption ?? '');
  const [camera, setCamera] = useState(editingPost?.camera ?? initialSeed?.camera ?? '');
  const [selectedStock, setSelectedStock] = useState<{
    readonly id: number;
    readonly name: string;
  } | null>(editingPost?.filmStock ?? null);
  const [customStockText, setCustomStockText] = useState(
    () => resolveInitialCustomStock(editingPost) || initialSeed?.filmStockName || '',
  );
  const [stockSearch, setStockSearch] = useState('');
  const [pickedAssets, setPickedAssets] = useState<readonly PickedNegativeAsset[]>(() =>
    !editingPost && initialSeed ? [initialSeed.asset] : [],
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ComposerFieldErrors>({});
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const debouncedSearch = useDebouncedValue(stockSearch.trim(), 250);
  const stockSearchQuery = useFeedStockSearchQuery(debouncedSearch, !selectedStock);

  const cleanupPickedAssets = (assets: readonly PickedNegativeAsset[]) => {
    for (const asset of assets) {
      removeDraftMediaFile(asset.uri);
    }
  };

  const handleClose = () => {
    cleanupPickedAssets(pickedAssets);
    onClose();
  };

  const { createMutation, updateMutation, isPending } = useFeedComposerMutation({
    editingPost,
    pickedAssets,
    onClearMedia: () => cleanupPickedAssets(pickedAssets),
    onSaved,
    onClose,
    onError: setFormError,
  });

  const handlePickPhoto = () => {
    if (pickedAssets.length >= MAX_FEED_IMAGES) {
      setFieldErrors((prev) => ({
        ...prev,
        images: `Chỉ được chọn tối đa ${MAX_FEED_IMAGES} ảnh cho mỗi bài đăng.`,
      }));
      return;
    }
    void ensurePermission(
      'photoLibrary',
      () => {
        void (async () => {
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
        })();
      },
      (blocked) => {
        if (!blocked) {
          setFieldErrors((prev) => ({
            ...prev,
            images: 'Cần cấp quyền thư viện ảnh để chọn ảnh đăng bảng tin.',
          }));
        }
      },
    );
  };

  const handleCapturePhoto = () => {
    if (pickedAssets.length >= MAX_FEED_IMAGES) {
      setFieldErrors((prev) => ({
        ...prev,
        images: `Chỉ được chọn tối đa ${MAX_FEED_IMAGES} ảnh cho mỗi bài đăng.`,
      }));
      return;
    }
    void ensurePermission(
      'camera',
      () => {
        void (async () => {
          const outcome = await captureFeedPhotoFromCamera();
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
        })();
      },
      (blocked) => {
        if (!blocked) {
          setFieldErrors((prev) => ({
            ...prev,
            images: 'Cần cấp quyền máy ảnh để chụp ảnh đăng bảng tin.',
          }));
        }
      },
    );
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
    const payload = buildFeedSavePayload({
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
    <FullScreenModal
      visible
      onClose={handleClose}
      testID="community.composer.container"
      keyboardAvoiding
      header={<ComposerHeader isEditing={isEditing} onClose={handleClose} />}
    >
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
            onCapturePhoto={() => void handleCapturePhoto()}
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
      <PermissionRationaleModal {...permissionModalProps} />
    </FullScreenModal>
  );
}

export function FeedPostComposerModal({
  visible,
  editingPost,
  initialSeed = null,
  onClose,
  onSaved,
}: FeedPostComposerModalProps) {
  if (!visible) {
    return null;
  }
  const bodyKey = editingPost ? `edit-${editingPost.id}` : (initialSeed?.asset.uri ?? 'new');
  return (
    <FeedPostComposerBody
      key={bodyKey}
      editingPost={editingPost}
      initialSeed={initialSeed}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
