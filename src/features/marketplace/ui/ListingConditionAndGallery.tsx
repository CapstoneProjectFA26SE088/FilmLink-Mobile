import { useRef } from 'react';
import type { ConsignmentListingDetailResponse } from '@/shared/api';
import { ConditionConclusion } from '@/shared/domain';
import { formatDateTimeVn } from '@/shared/lib';
import {
  Badge,
  Card,
  HStack,
  PhotoGallery,
  type PhotoGalleryItem,
  Text,
  VStack,
} from '@/shared/ui';
import {
  getCheckCodeLabel,
  getCheckResultLabel,
  getCheckResultTone,
  getConditionConclusionLabel,
  getConditionGradeLabel,
} from '../model/marketplace';

export function ListingPhotosCard({
  detail,
  onExpiredMedia,
}: {
  readonly detail: ConsignmentListingDetailResponse;
  readonly onExpiredMedia: () => void;
}) {
  const retriedUrlsRef = useRef<Set<string>>(new Set());
  const photos = [...detail.conditionReport.photos]
    .filter((photo): photo is typeof photo & { readonly downloadUrl: string } =>
      Boolean(photo.downloadUrl),
    )
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const handleImageError = (uri: string) => {
    if (retriedUrlsRef.current.has(uri)) {
      return;
    }
    retriedUrlsRef.current.add(uri);
    onExpiredMedia();
  };

  const galleryItems: readonly PhotoGalleryItem[] = photos.map((photo, index) => ({
    id: photo.id,
    uri: photo.downloadUrl,
    accessibilityLabel: `${detail.title} ảnh kiểm định ${index + 1}`,
    caption: `${detail.title} · Ảnh kiểm định ${index + 1}/${photos.length}`,
  }));

  return (
    <PhotoGallery
      items={galleryItems}
      testIDPrefix="marketplace.detail"
      lightboxTitle="Ảnh kiểm định thiết bị"
      emptyMessage="Chưa có ảnh kiểm định khả dụng cho thiết bị này."
      onImageError={handleImageError}
    />
  );
}

export function ConditionReportCard({
  detail,
}: {
  readonly detail: ConsignmentListingDetailResponse;
}) {
  const report = detail.conditionReport;

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading">Biên bản kiểm định Lab</Text>
          <Badge
            label={getConditionConclusionLabel(report.conclusion)}
            tone={report.conclusion === ConditionConclusion.ACCEPTED ? 'success' : 'danger'}
          />
        </HStack>

        <HStack gap="xs" className="flex-wrap">
          <Badge label={getConditionGradeLabel(report.overallGrade)} tone="info" />
          <Badge label={`Kiểm định: ${formatDateTimeVn(report.inspectedAt)}`} tone="neutral" />
        </HStack>

        {report.correctedItemName ? (
          <Text variant="secondary">Tên chuẩn xác tại Lab: {report.correctedItemName}</Text>
        ) : null}
        {report.discrepancyNote ? (
          <Text variant="caption" tone="secondary">
            Ghi chú đối chiếu: {report.discrepancyNote}
          </Text>
        ) : null}
        {report.filmExpiryDate ? (
          <Text variant="caption" tone="secondary">
            Hạn phim ghi nhận: {report.filmExpiryDate}
          </Text>
        ) : null}

        {report.checks.length === 0 ? (
          <Text variant="caption" tone="muted">
            Chưa có hạng mục kiểm tra chi tiết.
          </Text>
        ) : (
          <VStack gap="xs">
            {report.checks.map((check) => (
              <Card key={check.checkCode}>
                <VStack gap="none">
                  <HStack justify="between" align="center" gap="xs" className="flex-wrap">
                    <Text variant="secondary">{getCheckCodeLabel(check.checkCode)}</Text>
                    <Badge
                      label={getCheckResultLabel(check.result)}
                      tone={getCheckResultTone(check.result)}
                    />
                  </HStack>
                  {check.note ? (
                    <Text variant="caption" tone="muted">
                      {check.note}
                    </Text>
                  ) : null}
                </VStack>
              </Card>
            ))}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
