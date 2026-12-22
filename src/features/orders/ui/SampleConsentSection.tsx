import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  type SampleConsentFrameResponse,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { ErrorCode, SampleConsentStatus, ServiceOrderStatus } from '@/shared/domain';
import { hasErrorCode } from '@/shared/lib';
import { Alert, Badge, Button, Card, Checkbox, HStack, Text, VStack } from '@/shared/ui';
import { mapOrderApiError } from '../model/orders';

const MAX_CONSENT_BATCH_IDS = 50;

function resolveFrameChecked(
  frame: SampleConsentFrameResponse,
  pendingGrantIds: readonly number[],
  pendingRevokeIds: readonly number[],
): boolean {
  if (pendingGrantIds.includes(frame.scanFileId)) {
    return true;
  }
  if (pendingRevokeIds.includes(frame.scanFileId)) {
    return false;
  }
  return frame.consent === SampleConsentStatus.GRANTED;
}

function SampleConsentAlerts({
  isOrderEligible,
  isConsentNotAllowedError,
  isLoading,
  hasGenericError,
  error,
  onRetry,
}: {
  readonly isOrderEligible: boolean;
  readonly isConsentNotAllowedError: boolean;
  readonly isLoading: boolean;
  readonly hasGenericError: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  if (!isOrderEligible) {
    return (
      <Alert
        testID="orders.archive-detail.consent-ineligible"
        tone="warning"
        message="Đơn hàng chưa ở trạng thái Đã bàn giao hoặc Đã hoàn tất nên chưa thể cấp hoặc thu hồi ảnh mẫu."
      />
    );
  }
  if (isConsentNotAllowedError) {
    return (
      <Alert
        testID="orders.archive-detail.consent-not-allowed"
        tone="warning"
        message="Đơn hàng hiện chưa đủ điều kiện quản lý quyền ảnh mẫu (409)."
      />
    );
  }
  if (isLoading) {
    return (
      <Text variant="caption" tone="muted">
        Đang tải trạng thái ảnh mẫu...
      </Text>
    );
  }
  if (hasGenericError) {
    return (
      <VStack gap="xs">
        <Alert
          testID="orders.archive-detail.consent-error"
          tone="danger"
          message={mapOrderApiError(error)}
        />
        <Button
          testID="orders.archive-detail.consent-retry"
          label="Thử lại"
          size="sm"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  return null;
}

function SampleConsentFramesBody({
  frames,
  pendingGrantIds,
  pendingRevokeIds,
  canEdit,
  isSaving,
  feedback,
  onToggleFrame,
  onSave,
}: {
  readonly frames: readonly SampleConsentFrameResponse[];
  readonly pendingGrantIds: readonly number[];
  readonly pendingRevokeIds: readonly number[];
  readonly canEdit: boolean;
  readonly isSaving: boolean;
  readonly feedback: {
    readonly tone: 'success' | 'danger' | 'info';
    readonly message: string;
  } | null;
  readonly onToggleFrame: (frame: SampleConsentFrameResponse) => void;
  readonly onSave: () => void;
}) {
  const totalChanges = pendingGrantIds.length + pendingRevokeIds.length;
  const exceedsBatchLimit = totalChanges > MAX_CONSENT_BATCH_IDS;

  return (
    <VStack gap="sm">
      {frames.length === 0 ? (
        <Text variant="caption" tone="muted">
          Chưa có khung ảnh nào để cấp quyền ảnh mẫu.
        </Text>
      ) : (
        frames.map((frame) => {
          const checked = resolveFrameChecked(frame, pendingGrantIds, pendingRevokeIds);
          const frameLabel = `Khung #${String(frame.frameNumber).padStart(2, '0')}`;
          return (
            <HStack
              key={frame.scanFileId}
              justify="between"
              align="center"
              gap="sm"
              className="flex-wrap"
            >
              <Checkbox
                testID={`orders.archive-detail.consent-check.${frame.scanFileId}`}
                checked={checked}
                disabled={!canEdit}
                accessibilityLabel={`Cho phép dùng ${frameLabel} làm ảnh mẫu`}
                onToggle={() => onToggleFrame(frame)}
                className="flex-1 min-w-0"
              >
                <Text variant="secondary">{frameLabel}</Text>
              </Checkbox>
              <Badge
                label={frame.consent === SampleConsentStatus.GRANTED ? 'Đã cấp' : 'Chưa cấp'}
                tone={frame.consent === SampleConsentStatus.GRANTED ? 'success' : 'neutral'}
              />
            </HStack>
          );
        })
      )}

      {exceedsBatchLimit ? (
        <Alert
          testID="orders.archive-detail.consent-limit"
          tone="warning"
          message={`Mỗi lần lưu tối đa ${MAX_CONSENT_BATCH_IDS} khung ảnh.`}
        />
      ) : null}

      {feedback ? (
        <Alert
          testID="orders.archive-detail.consent-feedback"
          tone={feedback.tone}
          message={feedback.message}
        />
      ) : null}

      <Button
        testID="orders.archive-detail.consent-save"
        label={totalChanges > 0 ? `Lưu thay đổi (${totalChanges})` : 'Lưu thay đổi'}
        variant="primary"
        size="sm"
        loading={isSaving}
        disabled={!canEdit || totalChanges < 1 || exceedsBatchLimit}
        onPress={onSave}
      />
    </VStack>
  );
}

export function SampleConsentSection({
  archiveRollId,
  serviceOrderId,
}: {
  readonly archiveRollId: number;
  readonly serviceOrderId: number;
}) {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [pendingGrantIds, setPendingGrantIds] = useState<readonly number[]>([]);
  const [pendingRevokeIds, setPendingRevokeIds] = useState<readonly number[]>([]);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'success' | 'danger' | 'info';
    readonly message: string;
  } | null>(null);

  const orderDetailQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.detail(serviceOrderId),
    queryFn: () => filmLinkApi.fetchServiceOrderDetail(serviceOrderId),
    enabled: expanded && serviceOrderId > 0,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const orderStatus = orderDetailQuery.data?.status;
  const isOrderStatusPending = expanded && orderStatus === undefined && orderDetailQuery.isLoading;
  const isOrderEligible =
    orderStatus === ServiceOrderStatus.DELIVERED || orderStatus === ServiceOrderStatus.CLOSED;
  const showIneligibleWarning = expanded && orderStatus !== undefined && !isOrderEligible;

  const consentsQuery = useQuery({
    queryKey: filmLinkQueryKeys.archive.sampleConsents(archiveRollId),
    queryFn: () => filmLinkApi.fetchRollSampleConsents(archiveRollId),
    enabled: expanded && isOrderEligible,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const saveMutation = useMutation({
    mutationFn: (vars: { readonly grant: readonly number[]; readonly revoke: readonly number[] }) =>
      filmLinkApi.updateSampleConsents({ grant: [...vars.grant], revoke: [...vars.revoke] }),
    onSuccess: async (_res, variables) => {
      setPendingGrantIds([]);
      setPendingRevokeIds([]);
      const revokedMessage =
        variables.revoke.length > 0
          ? 'Đã thu hồi quyền sử dụng ảnh mẫu. Ảnh sẽ không còn hiển thị trên trang công khai của Lab.'
          : 'Đã cập nhật quyền sử dụng ảnh mẫu thành công.';
      setFeedback({ tone: 'success', message: revokedMessage });
      await queryClient.invalidateQueries({
        queryKey: filmLinkQueryKeys.archive.sampleConsents(archiveRollId),
      });
    },
    onError: (err) => {
      const msg = hasErrorCode(err, ErrorCode.SCAN_CONSENT_NOT_ALLOWED)
        ? 'Đơn hàng chưa ở trạng thái Đã bàn giao hoặc Đã hoàn tất nên chưa thể thay đổi quyền ảnh mẫu.'
        : mapOrderApiError(err);
      setFeedback({ tone: 'danger', message: msg });
    },
  });

  const isConsentNotAllowedError =
    consentsQuery.isError && hasErrorCode(consentsQuery.error, ErrorCode.SCAN_CONSENT_NOT_ALLOWED);
  const canEdit = isOrderEligible && !isConsentNotAllowedError && !saveMutation.isPending;

  const toggleFrame = (frame: SampleConsentFrameResponse) => {
    if (!canEdit) {
      return;
    }
    setFeedback(null);
    const nextChecked = !resolveFrameChecked(frame, pendingGrantIds, pendingRevokeIds);
    const originallyGranted = frame.consent === SampleConsentStatus.GRANTED;
    setPendingGrantIds((prev) => {
      const filtered = prev.filter((id) => id !== frame.scanFileId);
      return nextChecked && !originallyGranted ? [...filtered, frame.scanFileId] : filtered;
    });
    setPendingRevokeIds((prev) => {
      const filtered = prev.filter((id) => id !== frame.scanFileId);
      return !nextChecked && originallyGranted ? [...filtered, frame.scanFileId] : filtered;
    });
  };

  const handleToggleSection = () => {
    if (expanded) {
      setPendingGrantIds([]);
      setPendingRevokeIds([]);
      setFeedback(null);
    }
    setExpanded((prev) => !prev);
  };

  return (
    <Card testID="orders.archive-detail.consent-card" tone="muted" className="p-3">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs">
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="heading">Quyền dùng làm ảnh mẫu của Lab</Text>
            <Text variant="caption" tone="muted">
              Bạn giữ bản quyền và có thể thu hồi bất kỳ lúc nào
            </Text>
          </VStack>
          <Button
            testID="orders.archive-detail.consent-toggle"
            label={expanded ? 'Thu gọn' : 'Quản lý'}
            size="sm"
            variant="outline"
            onPress={handleToggleSection}
          />
        </HStack>

        {expanded ? (
          <>
            <SampleConsentAlerts
              isOrderEligible={!showIneligibleWarning}
              isConsentNotAllowedError={isConsentNotAllowedError}
              isLoading={isOrderStatusPending || consentsQuery.isLoading}
              hasGenericError={consentsQuery.isError && !isConsentNotAllowedError}
              error={consentsQuery.error}
              onRetry={() => void consentsQuery.refetch()}
            />
            {isOrderEligible && consentsQuery.data ? (
              <SampleConsentFramesBody
                frames={consentsQuery.data.frames}
                pendingGrantIds={pendingGrantIds}
                pendingRevokeIds={pendingRevokeIds}
                canEdit={canEdit}
                isSaving={saveMutation.isPending}
                feedback={feedback}
                onToggleFrame={toggleFrame}
                onSave={() =>
                  saveMutation.mutate({ grant: pendingGrantIds, revoke: pendingRevokeIds })
                }
              />
            ) : null}
          </>
        ) : null}
      </VStack>
    </Card>
  );
}
