import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ComplaintSummaryResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import {
  authStore,
  COMPLAINT_TYPE_LABELS,
  ComplaintStatus,
  getComplaintConclusionMeta,
  getComplaintStatusMeta,
  mapComplaintApiError,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardPressArea,
  EmptyState,
  HStack,
  Icon,
  IconButton,
  Text,
  VStack,
} from '@/shared/ui';
import { MyComplaintDetailView } from './MyComplaintDetailView';

export type MyComplaintsModalProps = {
  readonly visible: boolean;
  readonly initialComplaintId?: number | null;
  readonly onClose: () => void;
};

function MyComplaintSummaryCard({
  complaint,
  onSelect,
}: {
  readonly complaint: ComplaintSummaryResponse;
  readonly onSelect: (id: number) => void;
}) {
  const statusMeta = getComplaintStatusMeta(complaint.status);
  return (
    <Card tone="muted" className="p-3">
      <CardPressArea
        testID={`my-complaints.item.${complaint.id}`}
        accessibilityLabel={`Xem khiếu nại ${complaint.complaintCode}`}
        onPress={() => onSelect(complaint.id)}
      >
        <VStack gap="xs">
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="secondary" className="font-semibold" mono>
              {complaint.complaintCode}
            </Text>
            <Badge label={statusMeta.label} tone={statusMeta.tone} />
          </HStack>
          <Text variant="caption" tone="secondary">
            {COMPLAINT_TYPE_LABELS[complaint.complaintType]}
            {complaint.orderCode ? ` · Đơn ${complaint.orderCode}` : ''}
          </Text>
          {complaint.labName ? (
            <Text variant="caption" tone="muted">
              {complaint.labName}
            </Text>
          ) : null}
          {complaint.status === ComplaintStatus.AWAITING_INFORMATION &&
          complaint.informationDueAt ? (
            <Text variant="caption" tone="warning">
              Hạn bổ sung thông tin: {formatDateTimeVn(complaint.informationDueAt)}
            </Text>
          ) : null}
          {complaint.status === ComplaintStatus.RESOLVED && complaint.conclusion ? (
            <HStack gap="xs" align="center" className="flex-wrap">
              <Badge
                label={getComplaintConclusionMeta(complaint.conclusion).label}
                tone={getComplaintConclusionMeta(complaint.conclusion).tone}
              />
              {complaint.refundAmountVnd !== null && complaint.refundAmountVnd > 0 ? (
                <Text variant="caption" tone="brand">
                  Hoàn {formatVnd(complaint.refundAmountVnd)}
                </Text>
              ) : null}
            </HStack>
          ) : null}
          <Text variant="caption" tone="muted">
            Tạo lúc {formatDateTimeVn(complaint.createdAt)}
          </Text>
        </VStack>
      </CardPressArea>
    </Card>
  );
}

function MyComplaintsModalContent({
  initialComplaintId = null,
  onClose,
}: {
  readonly initialComplaintId?: number | null;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [selectedComplaintId, setSelectedComplaintId] = useState<number | null>(initialComplaintId);
  const [page, setPage] = useState(0);

  const complaintsQuery = useQuery({
    queryKey: filmLinkQueryKeys.complaints.mine({ page, size: 20 }),
    queryFn: () => filmLinkApi.fetchMyComplaints({ page, size: 20 }),
    enabled: isAuthenticated && selectedComplaintId === null,
  });

  const complaints = complaintsQuery.data?.content ?? [];
  const totalPages = complaintsQuery.data?.totalPages ?? 0;

  return (
    <View
      testID="my-complaints.modal"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">
              {selectedComplaintId !== null ? 'Chi tiết khiếu nại' : 'Khiếu nại của tôi'}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              Theo dõi và bổ sung giải trình cho đơn dịch vụ
            </Text>
          </VStack>
          <IconButton
            testID="my-complaints.close"
            icon="close-outline"
            accessibilityLabel="Đóng danh sách khiếu nại"
            onPress={onClose}
          />
        </HStack>
      </View>

      {selectedComplaintId !== null ? (
        <MyComplaintDetailView
          complaintId={selectedComplaintId}
          onBack={() => setSelectedComplaintId(null)}
        />
      ) : (
        <ScrollView
          className="flex-1 px-4 py-4"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          <VStack gap="md" className="w-full max-w-lg self-center">
            {complaintsQuery.isLoading ? (
              <Card testID="my-complaints.loading" tone="muted">
                <Text variant="secondary" tone="muted">
                  Đang tải danh sách khiếu nại...
                </Text>
              </Card>
            ) : null}

            {complaintsQuery.isError ? (
              <VStack gap="sm">
                <Alert
                  testID="my-complaints.error"
                  tone="danger"
                  message={mapComplaintApiError(complaintsQuery.error)}
                />
                <Button
                  testID="my-complaints.retry"
                  label="Thử lại"
                  variant="outline"
                  size="sm"
                  onPress={() => void complaintsQuery.refetch()}
                />
              </VStack>
            ) : null}

            {!complaintsQuery.isLoading && !complaintsQuery.isError && complaints.length === 0 ? (
              <EmptyState
                testID="my-complaints.empty"
                title="Bạn chưa có khiếu nại nào"
                description="Khi phát sinh vấn đề về đơn tráng phim, thanh toán hoặc giao nhận, bạn có thể gửi khiếu nại trực tiếp trên thẻ đơn hàng."
                icon={<Icon name="alert-circle-outline" size="xl" tone="muted" />}
              />
            ) : null}

            {complaints.map((complaint) => (
              <MyComplaintSummaryCard
                key={complaint.id}
                complaint={complaint}
                onSelect={setSelectedComplaintId}
              />
            ))}

            {totalPages > 1 ? (
              <HStack justify="between" align="center" gap="sm">
                <Button
                  testID="my-complaints.prev-page"
                  label="Trang trước"
                  size="sm"
                  variant="outline"
                  disabled={page === 0}
                  onPress={() => setPage((prev) => Math.max(0, prev - 1))}
                />
                <Text variant="caption" tone="muted">
                  Trang {page + 1}/{totalPages}
                </Text>
                <Button
                  testID="my-complaints.next-page"
                  label="Trang sau"
                  size="sm"
                  variant="outline"
                  disabled={!complaintsQuery.data?.hasNext}
                  onPress={() => setPage((prev) => prev + 1)}
                />
              </HStack>
            ) : null}
          </VStack>
        </ScrollView>
      )}
    </View>
  );
}

export function MyComplaintsModal({
  visible,
  initialComplaintId = null,
  onClose,
}: MyComplaintsModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <MyComplaintsModalContent
          key={initialComplaintId ?? 'list'}
          initialComplaintId={initialComplaintId}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
