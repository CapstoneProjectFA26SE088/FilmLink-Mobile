import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { filmLinkApi, filmLinkQueryKeys, type MyContentReportResponse } from '@/shared/api';
import {
  authStore,
  formatReportTargetTypeLabel,
  formatViolationTypeLabel,
  getContentReportStatusMeta,
  mapContentReportApiError,
} from '@/shared/domain';
import { formatDateTimeVn, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert } from './Alert';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { HStack, VStack } from './Stack';
import { Text } from './Text';

export type MyReportsModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
};

function MyReportCard({ report }: { readonly report: MyContentReportResponse }) {
  const statusMeta = getContentReportStatusMeta(report.status, report.outcome);
  return (
    <Card testID={`my-reports.item.${report.id}`} tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="sm">
          <Text variant="secondary" className="min-w-0 flex-1 font-semibold" numberOfLines={1}>
            {formatReportTargetTypeLabel(report.targetType)} #{report.targetId}
          </Text>
          <Badge label={statusMeta.label} tone={statusMeta.tone} />
        </HStack>
        <Text variant="caption" tone="secondary">
          Lý do: {formatViolationTypeLabel(report.violationType)}
        </Text>
        {report.description ? (
          <Text variant="caption" tone="muted">
            {report.description}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted">
          Gửi lúc {formatDateTimeVn(report.createdAt)}
          {report.handledAt ? ` · Xử lý ${formatDateTimeVn(report.handledAt)}` : ''}
        </Text>
      </VStack>
    </Card>
  );
}

function MyReportsModalContent({ onClose }: { readonly onClose: () => void }) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [page, setPage] = useState(0);

  const reportsQuery = useQuery({
    queryKey: filmLinkQueryKeys.moderation.myReports({ page, size: 20 }),
    queryFn: () => filmLinkApi.fetchMyContentReports({ page, size: 20 }),
    enabled: isAuthenticated,
  });

  const reports = reportsQuery.data?.content ?? [];
  const totalPages = reportsQuery.data?.totalPages ?? 0;

  return (
    <View
      testID="my-reports.modal"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">Báo cáo đã gửi</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              Theo dõi trạng thái xử lý báo cáo vi phạm nội dung
            </Text>
          </VStack>
          <IconButton
            testID="my-reports.close"
            icon="close-outline"
            accessibilityLabel="Đóng danh sách báo cáo"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {reportsQuery.isLoading ? (
            <Card testID="my-reports.loading" tone="muted">
              <Text variant="secondary" tone="muted">
                Đang tải danh sách báo cáo...
              </Text>
            </Card>
          ) : null}

          {reportsQuery.isError ? (
            <VStack gap="sm">
              <Alert
                testID="my-reports.error"
                tone="danger"
                message={mapContentReportApiError(reportsQuery.error)}
              />
              <Button
                testID="my-reports.retry"
                label="Thử lại"
                variant="outline"
                size="sm"
                onPress={() => void reportsQuery.refetch()}
              />
            </VStack>
          ) : null}

          {!reportsQuery.isLoading && !reportsQuery.isError && reports.length === 0 ? (
            <EmptyState
              testID="my-reports.empty"
              title="Bạn chưa gửi báo cáo vi phạm nào"
              description="Khi bạn báo cáo đánh giá hoặc bài viết vi phạm quy định cộng đồng, tiến độ xử lý sẽ hiển thị tại đây."
              icon={<Icon name="flag-outline" size="xl" tone="muted" />}
            />
          ) : null}

          {reports.map((report) => (
            <MyReportCard key={report.id} report={report} />
          ))}

          {totalPages > 1 ? (
            <HStack justify="between" align="center" gap="sm">
              <Button
                testID="my-reports.prev-page"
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
                testID="my-reports.next-page"
                label="Trang sau"
                size="sm"
                variant="outline"
                disabled={!reportsQuery.data?.hasNext}
                onPress={() => setPage((prev) => prev + 1)}
              />
            </HStack>
          ) : null}
        </VStack>
      </ScrollView>
    </View>
  );
}

export function MyReportsModal({ visible, onClose }: MyReportsModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <MyReportsModalContent onClose={onClose} /> : null}
    </Modal>
  );
}
