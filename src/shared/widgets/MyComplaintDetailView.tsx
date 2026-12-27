import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type ComplaintDetailResponse,
  type ComplaintOrderEvidenceResponse,
  filmLinkApi,
  filmLinkQueryKeys,
} from '@/shared/api';
import {
  COMPLAINT_PARTY_LABELS,
  COMPLAINT_TYPE_LABELS,
  ComplaintStatus,
  canRespondToComplaint,
  getComplaintConclusionMeta,
  getComplaintStatusMeta,
  MAX_COMPLAINT_EVIDENCE_FILES,
  MAX_COMPLAINT_STATEMENT_CHARS,
  mapComplaintApiError,
  SERVICE_ORDER_STATUS_LABELS,
  type ServiceOrderStatus,
  validateComplaintEvidenceCount,
  validateComplaintStatement,
} from '@/shared/domain';
import { usePermissionPrompt } from '@/shared/hooks';
import {
  captureComplaintEvidenceFromCamera,
  formatDateTimeVn,
  formatFileSize,
  formatVnd,
  openSafeExternalUrl,
  type PickedNegativeAsset,
  pickComplaintEvidenceFromLibrary,
  removeDraftMediaFile,
} from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  ImageLightboxModal,
  Input,
  MediaImage,
  PermissionRationaleModal,
  Text,
  VStack,
} from '@/shared/ui';

function ComplaintOrderEvidenceCard({
  evidence,
}: {
  readonly evidence: ComplaintOrderEvidenceResponse;
}) {
  const statusLabel =
    SERVICE_ORDER_STATUS_LABELS[evidence.orderStatus as ServiceOrderStatus] ?? evidence.orderStatus;
  return (
    <Card testID="my-complaints.detail.order-evidence" tone="muted" className="p-3">
      <VStack gap="xs">
        <Text variant="secondary" className="font-semibold">
          Bằng chứng hệ thống từ đơn {evidence.orderCode}
        </Text>
        <Text variant="caption" tone="secondary">
          Trạng thái đơn: {statusLabel} · Khai báo {evidence.declaredRollCount} cuộn · Đã nhận{' '}
          {evidence.receivedRollCount} cuộn
        </Text>
        <Text variant="caption" tone="muted">
          Bàn giao: {evidence.handovers.length} · Mốc xử lý: {evidence.processingStages.length} ·
          Giao dịch: {evidence.payments.length} · Cuộn hỏng: {evidence.damagedRolls.length} · Vận
          đơn: {evidence.shipments.length}
        </Text>
      </VStack>
    </Card>
  );
}

function ComplaintEvidenceFilesCard({
  detail,
  onOpenImage,
}: {
  readonly detail: ComplaintDetailResponse;
  readonly onOpenImage: (index: number) => void;
}) {
  const imageFiles = detail.evidenceFiles.filter((file) =>
    file.contentType.toLowerCase().startsWith('image/'),
  );
  if (detail.evidenceFiles.length === 0) {
    return null;
  }
  return (
    <Card testID="my-complaints.detail.files" tone="muted" className="p-3">
      <VStack gap="xs">
        <Text variant="secondary" className="font-semibold">
          Tệp bằng chứng đã gửi ({detail.evidenceFiles.length}/{MAX_COMPLAINT_EVIDENCE_FILES})
        </Text>
        {detail.evidenceFiles.map((file) => {
          const isImage = file.contentType.toLowerCase().startsWith('image/');
          const imageIdx = isImage ? imageFiles.findIndex((item) => item.id === file.id) : -1;
          return (
            <HStack key={file.id} justify="between" align="center" gap="sm">
              <HStack gap="sm" align="center" className="min-w-0 flex-1">
                {isImage ? (
                  <MediaImage
                    testID={`my-complaints.detail.file-img.${file.id}`}
                    uri={file.downloadUrl}
                    accessibilityLabel={file.fileName}
                    className="h-12 w-12 rounded-lg"
                    onPress={() => {
                      if (imageIdx >= 0) {
                        onOpenImage(imageIdx);
                      }
                    }}
                  />
                ) : (
                  <Icon name="document-outline" size="md" tone="brand" />
                )}
                <VStack gap="none" className="min-w-0 flex-1">
                  <Text variant="caption" numberOfLines={1}>
                    {file.fileName}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {formatFileSize(file.sizeBytes)}
                  </Text>
                </VStack>
              </HStack>
              <Button
                testID={`my-complaints.detail.file-open.${file.id}`}
                label={isImage ? 'Xem ảnh' : 'Mở tệp'}
                size="sm"
                variant="outline"
                onPress={() => {
                  if (isImage && imageIdx >= 0) {
                    onOpenImage(imageIdx);
                    return;
                  }
                  void openSafeExternalUrl(file.downloadUrl);
                }}
              />
            </HStack>
          );
        })}
      </VStack>
    </Card>
  );
}

function ComplaintReplyCard({
  complaintId,
  existingEvidenceCount,
}: {
  readonly complaintId: number;
  readonly existingEvidenceCount: number;
}) {
  const queryClient = useQueryClient();
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();
  const [content, setContent] = useState('');
  const [assets, setAssets] = useState<readonly PickedNegativeAsset[]>([]);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replyNotice, setReplyNotice] = useState<string | null>(null);
  const remainingSlots = Math.max(0, MAX_COMPLAINT_EVIDENCE_FILES - existingEvidenceCount);

  const cleanupAssets = (list: readonly PickedNegativeAsset[]) => {
    for (const item of list) {
      removeDraftMediaFile(item.uri);
    }
  };

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: filmLinkQueryKeys.complaints.detail(complaintId),
    });
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.complaints.all });
  };

  const replyMutation = useMutation({
    mutationFn: (vars: {
      readonly trimmedContent: string;
      readonly files: readonly PickedNegativeAsset[];
    }) => {
      const mappedFiles = vars.files.map((item) => ({
        uri: item.uri,
        name: item.name,
        type: item.mimeType,
        ...(item.blob ? { blob: item.blob } : {}),
      }));
      if (vars.trimmedContent.length > 0) {
        return filmLinkApi.addComplaintStatement(
          complaintId,
          { content: vars.trimmedContent },
          mappedFiles,
        );
      }
      return filmLinkApi.addComplaintEvidence(complaintId, mappedFiles);
    },
    onSuccess: (_data, vars) => {
      cleanupAssets(vars.files);
      setAssets([]);
      setContent('');
      setReplyError(null);
      setReplyNotice(
        vars.trimmedContent.length > 0
          ? 'Đã gửi giải trình bổ sung cho khiếu nại.'
          : 'Đã bổ sung tệp bằng chứng cho khiếu nại.',
      );
      invalidate();
    },
    onError: (error) => {
      setReplyNotice(null);
      setReplyError(mapComplaintApiError(error));
    },
  });

  const appendAsset = (
    kind: 'camera' | 'photoLibrary',
    picker: () => ReturnType<typeof pickComplaintEvidenceFromLibrary>,
    deniedMessage: string,
  ) => {
    const countError = validateComplaintEvidenceCount(existingEvidenceCount + assets.length, 1);
    if (countError) {
      setReplyError(countError);
      return;
    }
    void ensurePermission(
      kind,
      () => {
        void (async () => {
          const outcome = await picker();
          if (outcome.kind === 'cancelled') {
            return;
          }
          if (outcome.kind !== 'picked') {
            setReplyError(outcome.message);
            return;
          }
          setReplyError(null);
          setAssets((prev) =>
            prev.some((item) => item.uri === outcome.asset.uri) ? prev : [...prev, outcome.asset],
          );
        })();
      },
      (blocked) => {
        if (!blocked) {
          setReplyError(deniedMessage);
        }
      },
    );
  };

  const handleSubmit = () => {
    const trimmed = content.trim();
    if (trimmed.length === 0) {
      const evidenceError = validateComplaintEvidenceCount(
        existingEvidenceCount,
        assets.length,
        true,
      );
      if (evidenceError) {
        setReplyError(evidenceError);
        return;
      }
    } else {
      const statementError = validateComplaintStatement(trimmed);
      if (statementError) {
        setReplyError(statementError);
        return;
      }
      const evidenceError = validateComplaintEvidenceCount(existingEvidenceCount, assets.length);
      if (evidenceError) {
        setReplyError(evidenceError);
        return;
      }
    }
    setReplyError(null);
    setReplyNotice(null);
    replyMutation.mutate({ trimmedContent: trimmed, files: assets });
  };

  return (
    <Card testID="my-complaints.detail.reply-card" tone="muted" className="p-3">
      <VStack gap="xs">
        <Text variant="secondary" className="font-semibold">
          Bổ sung giải trình / bằng chứng
        </Text>
        <Input
          testID="my-complaints.detail.reply-input"
          label="Nội dung giải trình (từ 20 ký tự, có thể bỏ trống nếu chỉ tải thêm ảnh)"
          placeholder="Nhập thông tin bổ sung hoặc phản hồi yêu cầu..."
          value={content}
          onChangeText={(text) => {
            setContent(text);
            if (replyError) {
              setReplyError(null);
            }
          }}
          multiline
          helperText={`${content.trim().length}/${MAX_COMPLAINT_STATEMENT_CHARS} ký tự`}
        />
        <HStack gap="xs" align="center" className="flex-wrap">
          <Button
            testID="my-complaints.detail.capture-evidence"
            label="Chụp ảnh"
            size="sm"
            variant="outline"
            icon={<Icon name="camera-outline" size="xs" tone="brand" />}
            disabled={replyMutation.isPending || assets.length >= remainingSlots}
            onPress={() =>
              appendAsset(
                'camera',
                () => captureComplaintEvidenceFromCamera(),
                'Cần cấp quyền máy ảnh để chụp ảnh bằng chứng.',
              )
            }
          />
          <Button
            testID="my-complaints.detail.pick-evidence"
            label="Chọn ảnh"
            size="sm"
            variant="outline"
            icon={<Icon name="images-outline" size="xs" tone="brand" />}
            disabled={replyMutation.isPending || assets.length >= remainingSlots}
            onPress={() =>
              appendAsset(
                'photoLibrary',
                () => pickComplaintEvidenceFromLibrary(),
                'Cần cấp quyền thư viện ảnh để chọn ảnh bằng chứng.',
              )
            }
          />
        </HStack>
        {assets.length > 0 ? (
          <HStack gap="xs" className="flex-wrap">
            {assets.map((asset, index) => (
              <HStack key={asset.uri} gap="xs" align="center">
                <MediaImage
                  uri={asset.uri}
                  accessibilityLabel={asset.name}
                  className="h-10 w-10 rounded-lg"
                />
                <Button
                  testID={`my-complaints.detail.remove-evidence.${index}`}
                  label="Gỡ"
                  size="sm"
                  variant="ghost"
                  onPress={() => {
                    removeDraftMediaFile(asset.uri);
                    setAssets((prev) => prev.filter((item) => item.uri !== asset.uri));
                  }}
                />
              </HStack>
            ))}
          </HStack>
        ) : null}
        {replyError ? (
          <Alert testID="my-complaints.detail.reply-error" tone="danger" message={replyError} />
        ) : null}
        {replyNotice ? (
          <Alert testID="my-complaints.detail.reply-notice" tone="success" message={replyNotice} />
        ) : null}
        <Button
          testID="my-complaints.detail.reply-submit"
          label={replyMutation.isPending ? 'Đang gửi...' : 'Gửi bổ sung'}
          variant="primary"
          size="sm"
          loading={replyMutation.isPending}
          disabled={replyMutation.isPending}
          onPress={handleSubmit}
        />
      </VStack>
      <PermissionRationaleModal {...permissionModalProps} />
    </Card>
  );
}

function formatInfoRequestMessage(detail: ComplaintDetailResponse): string {
  const party = detail.informationTargetParty
    ? ` (${COMPLAINT_PARTY_LABELS[detail.informationTargetParty]})`
    : '';
  const due = detail.informationDueAt ? ` · Hạn ${formatDateTimeVn(detail.informationDueAt)}` : '';
  return `Yêu cầu bổ sung thông tin${party}${due}: ${detail.informationRequestMessage ?? ''}`;
}

function ComplaintResolutionCard({ detail }: { readonly detail: ComplaintDetailResponse }) {
  if (detail.status !== ComplaintStatus.RESOLVED || !detail.conclusion) {
    return null;
  }
  const meta = getComplaintConclusionMeta(detail.conclusion);
  return (
    <Card testID="my-complaints.detail.resolution" tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" className="font-semibold">
            Kết luận giải quyết
          </Text>
          <Badge label={meta.label} tone={meta.tone} />
        </HStack>
        {detail.resolutionReason ? (
          <Text variant="caption" tone="secondary">
            {detail.resolutionReason}
          </Text>
        ) : null}
        {detail.refundAmountVnd !== null && detail.refundAmountVnd > 0 ? (
          <Text variant="caption" tone="brand">
            Số tiền hoàn: {formatVnd(detail.refundAmountVnd)}
          </Text>
        ) : null}
        {detail.commissionWaived ? (
          <Text variant="caption" tone="muted">
            Đã miễn hoa hồng giao dịch.
          </Text>
        ) : null}
      </VStack>
    </Card>
  );
}

function ComplaintHeaderCard({ detail }: { readonly detail: ComplaintDetailResponse }) {
  const statusMeta = getComplaintStatusMeta(detail.status);
  const orderText = detail.orderCode ? `Đơn ${detail.orderCode}` : 'Khiếu nại hệ thống';
  const labText = detail.labName ? ` · ${detail.labName}` : '';
  return (
    <Card tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading" mono>
            {detail.complaintCode}
          </Text>
          <Badge label={statusMeta.label} tone={statusMeta.tone} />
        </HStack>
        <Text variant="secondary" className="font-semibold">
          {COMPLAINT_TYPE_LABELS[detail.complaintType]}
        </Text>
        <Text variant="caption" tone="muted">
          {`${orderText}${labText} · Tạo ${formatDateTimeVn(detail.createdAt)}`}
        </Text>
        <Text variant="body">{detail.description}</Text>
      </VStack>
    </Card>
  );
}

function ComplaintDetailBody({
  detail,
  onOpenImage,
}: {
  readonly detail: ComplaintDetailResponse;
  readonly onOpenImage: (index: number) => void;
}) {
  return (
    <VStack testID="my-complaints.detail.content" gap="sm">
      <ComplaintHeaderCard detail={detail} />

      {detail.status === ComplaintStatus.AWAITING_INFORMATION ? (
        <Alert
          testID="my-complaints.detail.info-request"
          tone="warning"
          message={formatInfoRequestMessage(detail)}
        />
      ) : null}

      <ComplaintResolutionCard detail={detail} />

      {detail.orderEvidence ? <ComplaintOrderEvidenceCard evidence={detail.orderEvidence} /> : null}

      <ComplaintEvidenceFilesCard detail={detail} onOpenImage={onOpenImage} />

      {detail.statements.length > 0 ? (
        <Card testID="my-complaints.detail.statements" tone="muted" className="p-3">
          <VStack gap="xs">
            <Text variant="secondary" className="font-semibold">
              Lịch sử giải trình ({detail.statements.length})
            </Text>
            {detail.statements.map((stmt) => (
              <Card key={stmt.id} tone="default" className="p-2.5">
                <VStack gap="none">
                  <Text variant="caption">{stmt.content}</Text>
                  <Text variant="caption" tone="muted">
                    {formatDateTimeVn(stmt.createdAt)}
                  </Text>
                </VStack>
              </Card>
            ))}
          </VStack>
        </Card>
      ) : null}

      {canRespondToComplaint(detail.status) ? (
        <ComplaintReplyCard
          complaintId={detail.id}
          existingEvidenceCount={detail.evidenceFiles.length}
        />
      ) : null}
    </VStack>
  );
}

export function MyComplaintDetailView({
  complaintId,
  onBack,
}: {
  readonly complaintId: number;
  readonly onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.complaints.detail(complaintId),
    queryFn: () => filmLinkApi.fetchComplaintDetail(complaintId),
    enabled: complaintId > 0,
  });

  const detail = detailQuery.data;
  const imageFiles = (detail?.evidenceFiles ?? []).filter((file) =>
    file.contentType.toLowerCase().startsWith('image/'),
  );
  const lightboxItems = imageFiles.map((file) => ({
    uri: file.downloadUrl,
    caption: file.fileName,
  }));

  return (
    <ScrollView
      className="flex-1 px-4 py-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <VStack gap="md" className="w-full max-w-lg self-center">
        <Button
          testID="my-complaints.detail.back"
          label="Quay lại danh sách"
          size="sm"
          variant="outline"
          icon={<Icon name="arrow-back-outline" size="xs" tone="brand" />}
          onPress={onBack}
        />

        {detailQuery.isLoading ? (
          <Card testID="my-complaints.detail.loading" tone="muted">
            <Text variant="secondary" tone="muted">
              Đang tải chi tiết khiếu nại...
            </Text>
          </Card>
        ) : null}

        {detailQuery.isError ? (
          <VStack gap="sm">
            <Alert
              testID="my-complaints.detail.error"
              tone="danger"
              message={mapComplaintApiError(detailQuery.error)}
            />
            <Button
              testID="my-complaints.detail.retry"
              label="Thử lại"
              size="sm"
              variant="outline"
              onPress={() => void detailQuery.refetch()}
            />
          </VStack>
        ) : null}

        {detail ? (
          <ComplaintDetailBody detail={detail} onOpenImage={(idx) => setLightboxIndex(idx)} />
        ) : null}
      </VStack>
      <ImageLightboxModal
        visible={lightboxIndex !== null}
        items={lightboxItems}
        initialIndex={lightboxIndex ?? 0}
        title={detail ? `Bằng chứng ${detail.complaintCode}` : 'Bằng chứng khiếu nại'}
        onClose={() => setLightboxIndex(null)}
        testIDPrefix="my-complaints.lightbox"
      />
    </ScrollView>
  );
}
