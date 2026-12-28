import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ConsignmentReturnRequestResponse } from '@/shared/api';
import { usePermissionPrompt } from '@/shared/hooks';
import {
  captureConsignmentReturnPhotoFromCamera,
  type MediaPickOutcome,
  pickConsignmentReturnPhotoFromLibrary,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Button,
  Card,
  HStack,
  Icon,
  IconButton,
  Input,
  MediaImage,
  PermissionRationaleModal,
  Text,
  VStack,
} from '@/shared/ui';
import { mapConsignmentApiError, validateBuyerReturnRequestForm } from '../model/marketplace';
import { useCreateConsignmentReturnRequestMutation } from '../queries/useConsignmentMineQueries';

type SelectedReturnPhoto = {
  readonly id: string;
  readonly uri: string;
  readonly name: string;
  readonly type: string;
  readonly blob?: Blob;
};

const MAX_RETURN_PHOTOS = 10;

function BuyerReturnRequestModalContent({
  saleId,
  saleCode,
  onClose,
  onSubmitted,
}: {
  readonly saleId: number;
  readonly saleCode: string;
  readonly onClose: () => void;
  readonly onSubmitted: (result: ConsignmentReturnRequestResponse) => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState('');
  const [photos, setPhotos] = useState<readonly SelectedReturnPhoto[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();
  const mutation = useCreateConsignmentReturnRequestMutation();

  const handlePickedOutcome = (outcome: MediaPickOutcome) => {
    if (outcome.kind === 'cancelled') {
      return;
    }
    if (outcome.kind === 'denied' || outcome.kind === 'invalid') {
      setFormError(outcome.message);
      return;
    }
    setFormError(null);
    setPhotos((prev) => {
      if (prev.length >= MAX_RETURN_PHOTOS) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          uri: outcome.asset.uri,
          name: outcome.asset.name,
          type: outcome.asset.mimeType,
          ...(outcome.asset.blob ? { blob: outcome.asset.blob } : {}),
        },
      ];
    });
  };

  const handleAddPhoto = (source: 'camera' | 'library') => {
    if (photos.length >= MAX_RETURN_PHOTOS) {
      setFormError(`Chỉ được đính kèm tối đa ${MAX_RETURN_PHOTOS} ảnh bằng chứng.`);
      return;
    }
    setFormError(null);
    const kind = source === 'camera' ? 'camera' : 'photoLibrary';
    const picker =
      source === 'camera'
        ? captureConsignmentReturnPhotoFromCamera
        : pickConsignmentReturnPhotoFromLibrary;
    void ensurePermission(
      kind,
      () => {
        void picker().then(handlePickedOutcome);
      },
      (blocked) => {
        if (!blocked) {
          setFormError(
            source === 'camera'
              ? 'Cần cấp quyền máy ảnh để chụp ảnh bằng chứng trả hàng.'
              : 'Cần cấp quyền thư viện ảnh để chọn ảnh bằng chứng trả hàng.',
          );
        }
      },
    );
  };

  const handleSubmit = async () => {
    const error = validateBuyerReturnRequestForm(reason, photos.length);
    if (error) {
      setFormError(error);
      return;
    }
    setFormError(null);
    try {
      const result = await mutation.mutateAsync({
        saleId,
        reason: reason.trim(),
        photos,
      });
      onSubmitted(result);
    } catch {
      return;
    }
  };

  return (
    <View
      testID="marketplace.mine.return-modal"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">Yêu cầu trả hàng</Text>
            <Text variant="caption" tone="muted" mono>
              {`Đơn mua #${saleCode}`}
            </Text>
          </VStack>
          <IconButton
            testID="marketplace.mine.return-close"
            icon="close-outline"
            accessibilityLabel="Đóng biểu mẫu trả hàng"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          <Alert
            testID="marketplace.mine.return-info"
            tone="info"
            message="Bạn có thể yêu cầu trả hàng trong vòng 7 ngày kể từ khi nhận thiết bị. Vui lòng mô tả rõ lý do và đính kèm từ 2 đến 10 ảnh bằng chứng (JPEG/PNG tối đa 10 MB mỗi ảnh)."
          />

          <Input
            testID="marketplace.mine.return-reason"
            label="Lý do trả hàng (20 – 2000 ký tự)"
            value={reason}
            onChangeText={(text) => {
              if (formError) {
                setFormError(null);
              }
              setReason(text);
            }}
            placeholder="Mô tả chi tiết tình trạng thiết bị không đúng mô tả hoặc lỗi phát sinh..."
            multiline
          />

          <VStack gap="xs">
            <Text variant="secondary" className="font-semibold">
              {`Ảnh bằng chứng (${photos.length}/10 — tối thiểu 2 ảnh)`}
            </Text>
            <HStack gap="xs" className="flex-wrap">
              <Button
                testID="marketplace.mine.return-photo-capture"
                label="Chụp ảnh"
                size="sm"
                variant="outline"
                icon={<Icon name="camera-outline" size="xs" tone="brand" />}
                disabled={mutation.isPending || photos.length >= MAX_RETURN_PHOTOS}
                onPress={() => handleAddPhoto('camera')}
              />
              <Button
                testID="marketplace.mine.return-photo-pick"
                label="Chọn từ thư viện"
                size="sm"
                variant="secondary"
                icon={<Icon name="images-outline" size="xs" tone="brand" />}
                disabled={mutation.isPending || photos.length >= MAX_RETURN_PHOTOS}
                onPress={() => handleAddPhoto('library')}
              />
            </HStack>

            {photos.map((photo, index) => (
              <Card key={photo.id} tone="muted" className="p-2">
                <HStack align="center" gap="sm">
                  <MediaImage
                    uri={photo.uri}
                    accessibilityLabel={`Ảnh bằng chứng ${index + 1}`}
                    className="h-14 w-14 rounded-lg"
                  />
                  <Text variant="caption" className="min-w-0 flex-1" numberOfLines={1}>
                    {photo.name}
                  </Text>
                  <Button
                    testID="marketplace.mine.return-photo-remove"
                    label="Xóa"
                    size="sm"
                    variant="ghost"
                    disabled={mutation.isPending}
                    onPress={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                  />
                </HStack>
              </Card>
            ))}
          </VStack>

          {formError ? (
            <Alert testID="marketplace.mine.return-error" tone="danger" message={formError} />
          ) : mutation.isError ? (
            <Alert
              testID="marketplace.mine.return-error"
              tone="danger"
              message={mapConsignmentApiError(mutation.error, 'Không thể gửi yêu cầu trả hàng.')}
            />
          ) : null}

          <Button
            testID="marketplace.mine.return-submit"
            label={mutation.isPending ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu trả hàng'}
            variant="primary"
            loading={mutation.isPending}
            disabled={mutation.isPending}
            onPress={() => void handleSubmit()}
          />
        </VStack>
      </ScrollView>
      <PermissionRationaleModal {...permissionModalProps} />
    </View>
  );
}

export function BuyerReturnRequestModal({
  visible,
  saleId,
  saleCode,
  onClose,
  onSubmitted,
}: {
  readonly visible: boolean;
  readonly saleId: number | null;
  readonly saleCode: string;
  readonly onClose: () => void;
  readonly onSubmitted: (result: ConsignmentReturnRequestResponse) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible && saleId !== null ? (
        <BuyerReturnRequestModalContent
          key={saleId}
          saleId={saleId}
          saleCode={saleCode}
          onClose={onClose}
          onSubmitted={onSubmitted}
        />
      ) : null}
    </Modal>
  );
}
