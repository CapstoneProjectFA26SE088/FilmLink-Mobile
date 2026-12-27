import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ComplaintDetailResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import {
  ComplaintType,
  MAX_COMPLAINT_DESCRIPTION_CHARS,
  mapComplaintApiError,
  type ServiceOrderComplaintType,
  validateComplaintDescription,
  validateComplaintEvidenceCount,
} from '@/shared/domain';
import { usePermissionPrompt } from '@/shared/hooks';
import {
  captureComplaintEvidenceFromCamera,
  type PickedNegativeAsset,
  pickComplaintEvidenceFromLibrary,
  removeDraftMediaFile,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Button,
  HStack,
  IconButton,
  Input,
  PermissionRationaleModal,
  Text,
  VStack,
} from '@/shared/ui';
import { ComplaintEvidenceEditor, ComplaintTypeSelector } from './OrderComplaintParts';

export type OrderComplaintTarget = {
  readonly id: number;
  readonly orderCode: string;
  readonly labName: string | null;
};

export type OrderComplaintModalProps = {
  readonly visible: boolean;
  readonly order: OrderComplaintTarget | null;
  readonly onClose: () => void;
  readonly onSubmitted: (complaint: ComplaintDetailResponse) => void;
};

function OrderComplaintModalContent({
  order,
  onClose,
  onSubmitted,
}: {
  readonly order: OrderComplaintTarget;
  readonly onClose: () => void;
  readonly onSubmitted: (complaint: ComplaintDetailResponse) => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const [complaintType, setComplaintType] = useState<ServiceOrderComplaintType>(
    ComplaintType.SCAN_QUALITY,
  );
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState<readonly PickedNegativeAsset[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const cleanupAssets = (assets: readonly PickedNegativeAsset[]) => {
    for (const asset of assets) {
      removeDraftMediaFile(asset.uri);
    }
  };

  const handleClose = () => {
    cleanupAssets(evidence);
    onClose();
  };

  const submitMutation = useMutation({
    mutationFn: (vars: {
      readonly complaintType: ServiceOrderComplaintType;
      readonly description: string;
      readonly evidence: readonly PickedNegativeAsset[];
    }) =>
      filmLinkApi.submitOrderComplaint(
        {
          serviceOrderId: order.id,
          complaintType: vars.complaintType,
          description: vars.description,
        },
        vars.evidence.map((item) => ({
          uri: item.uri,
          name: item.name,
          type: item.mimeType,
          ...(item.blob ? { blob: item.blob } : {}),
        })),
      ),
    onSuccess: (complaint) => {
      cleanupAssets(evidence);
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.complaints.all });
      onSubmitted(complaint);
    },
    onError: (error) => {
      setFormError(mapComplaintApiError(error));
    },
  });

  const appendEvidence = (
    permissionKind: 'camera' | 'photoLibrary',
    picker: () => ReturnType<typeof pickComplaintEvidenceFromLibrary>,
    deniedFallback: string,
  ) => {
    const countError = validateComplaintEvidenceCount(evidence.length, 1);
    if (countError) {
      setFormError(countError);
      return;
    }
    void ensurePermission(
      permissionKind,
      () => {
        void (async () => {
          const outcome = await picker();
          if (outcome.kind === 'cancelled') {
            return;
          }
          if (outcome.kind !== 'picked') {
            setFormError(outcome.message);
            return;
          }
          setFormError(null);
          setEvidence((prev) =>
            prev.some((item) => item.uri === outcome.asset.uri) ? prev : [...prev, outcome.asset],
          );
        })();
      },
      (blocked) => {
        if (!blocked) {
          setFormError(deniedFallback);
        }
      },
    );
  };

  const handleSubmit = () => {
    const descError = validateComplaintDescription(description);
    if (descError) {
      setFormError(descError);
      return;
    }
    const countError = validateComplaintEvidenceCount(0, evidence.length);
    if (countError) {
      setFormError(countError);
      return;
    }
    setFormError(null);
    submitMutation.mutate({
      complaintType,
      description: description.trim(),
      evidence,
    });
  };

  return (
    <View
      testID="orders.complaint.modal"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">Khiếu nại đơn hàng</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {order.orderCode} · {order.labName ?? 'Phòng Lab đối tác'}
            </Text>
          </VStack>
          <IconButton
            testID="orders.complaint.close"
            icon="close-outline"
            accessibilityLabel="Đóng biểu mẫu khiếu nại"
            onPress={handleClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {formError ? (
            <Alert testID="orders.complaint.error" tone="danger" message={formError} />
          ) : null}

          <Alert
            testID="orders.complaint.notice"
            tone="info"
            message="Nếu đơn này đã có khiếu nại cùng loại đang mở, nội dung mới sẽ tự động được gộp vào hồ sơ đó."
          />

          <ComplaintTypeSelector
            value={complaintType}
            disabled={submitMutation.isPending}
            onSelect={(nextType) => {
              setComplaintType(nextType);
              if (formError) {
                setFormError(null);
              }
            }}
          />

          <Input
            testID="orders.complaint.description"
            label="Mô tả chi tiết (từ 20 ký tự)"
            placeholder="Mô tả rõ vấn đề gặp phải, số lượng cuộn phim, thời gian và yêu cầu của bạn..."
            value={description}
            onChangeText={(text) => {
              setDescription(text);
              if (formError) {
                setFormError(null);
              }
            }}
            multiline
            helperText={`${description.trim().length}/${MAX_COMPLAINT_DESCRIPTION_CHARS} ký tự`}
          />

          <ComplaintEvidenceEditor
            evidence={evidence}
            disabled={submitMutation.isPending}
            onCapture={() =>
              appendEvidence(
                'camera',
                () => captureComplaintEvidenceFromCamera(),
                'Cần cấp quyền máy ảnh để chụp ảnh bằng chứng khiếu nại.',
              )
            }
            onPickLibrary={() =>
              appendEvidence(
                'photoLibrary',
                () => pickComplaintEvidenceFromLibrary(),
                'Cần cấp quyền thư viện ảnh để chọn ảnh bằng chứng khiếu nại.',
              )
            }
            onRemove={(uri) => {
              removeDraftMediaFile(uri);
              setEvidence((prev) => prev.filter((item) => item.uri !== uri));
            }}
          />

          <HStack gap="sm">
            <Button
              testID="orders.complaint.cancel"
              label="Hủy"
              variant="outline"
              className="flex-1"
              disabled={submitMutation.isPending}
              onPress={handleClose}
            />
            <Button
              testID="orders.complaint.submit"
              label={submitMutation.isPending ? 'Đang gửi...' : 'Gửi khiếu nại'}
              variant="primary"
              className="flex-1"
              loading={submitMutation.isPending}
              disabled={submitMutation.isPending}
              onPress={handleSubmit}
            />
          </HStack>
        </VStack>
      </ScrollView>
      <PermissionRationaleModal {...permissionModalProps} />
    </View>
  );
}

export function OrderComplaintModal({
  visible,
  order,
  onClose,
  onSubmitted,
}: OrderComplaintModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible && order ? (
        <OrderComplaintModalContent order={order} onClose={onClose} onSubmitted={onSubmitted} />
      ) : null}
    </Modal>
  );
}
