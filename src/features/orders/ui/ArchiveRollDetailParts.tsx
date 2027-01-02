import { type Href, router } from 'expo-router';
import { useState } from 'react';
import type { FilmArchiveRollResponse } from '@/shared/api';
import { isFeatureEnabled } from '@/shared/config';
import { formatDateTimeVn, formatDateVn, openSafeExternalUrl } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  ContactSheetFrame,
  ContactSheetGrid,
  HStack,
  MediaImage,
  Text,
  VStack,
} from '@/shared/ui';
import { formatFileSizeLabel, formatSha256Short } from '../model/orders';

export function ArchiveMetadataCard({ detail }: { readonly detail: FilmArchiveRollResponse }) {
  const stockTitle = detail.filmStockName ?? 'Dòng phim không còn trong danh mục';
  const formatTitle = detail.filmFormatName ?? 'Không xác định';

  return (
    <Card tone="hero">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Badge label={`${detail.orderCode} · Cuộn #${detail.rollSequence}`} tone="brand" />
          <Badge label={`${detail.exposureCount} kiểu`} tone="neutral" />
        </HStack>
        <Text variant="title">{stockTitle}</Text>
        <Text variant="secondary" tone="secondary">
          {detail.labName} · Khổ {formatTitle}
        </Text>
        <Text variant="caption" tone="muted" mono>
          Giao file lúc {formatDateTimeVn(detail.deliveredAt)}
        </Text>
        {detail.camera || detail.lens ? (
          <Text variant="caption" tone="secondary">
            Thiết bị: {[detail.camera, detail.lens].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
        {detail.shotOn || detail.location ? (
          <Text variant="caption" tone="secondary">
            Ghi chú chụp:{' '}
            {[detail.shotOn ? formatDateVn(detail.shotOn) : null, detail.location]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ) : null}
        {detail.note ? <Text variant="caption">{detail.note}</Text> : null}
        {detail.frameCountDiscrepancyNote ? (
          <Alert
            testID={`orders.archive-detail.discrepancy.${detail.archiveRollId}`}
            tone="warning"
            message={`Ghi chú Lab: ${detail.frameCountDiscrepancyNote}`}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function ArchiveFullResolutionCard({
  detail,
}: {
  readonly detail: FilmArchiveRollResponse;
}) {
  const link = detail.fullResolutionLink?.trim() || null;
  const [openError, setOpenError] = useState(false);

  const handleOpenLink = (url: string) => {
    void openSafeExternalUrl(url).then((opened) => {
      setOpenError(!opened);
    });
  };

  return (
    <Card>
      <VStack gap="sm">
        <Text variant="heading">File gốc độ phân giải cao (Full-Resolution)</Text>
        {link ? (
          <>
            <Text variant="caption" tone="muted">
              {detail.linkVerifiedAt
                ? `Đã kiểm tra link lúc ${formatDateTimeVn(detail.linkVerifiedAt)}`
                : 'Link tải file gốc từ Phòng Lab'}
            </Text>
            <Text
              testID="orders.archive-detail.full-res-url"
              variant="caption"
              tone="link"
              mono
              selectable
            >
              {link}
            </Text>
            <Button
              testID="orders.archive-detail.open-full-res"
              label="Mở liên kết tải Full-Res"
              variant="primary"
              onPress={() => handleOpenLink(link)}
            />
            {openError ? (
              <Alert
                testID="orders.archive-detail.full-res-error"
                tone="warning"
                message="Không thể mở liên kết trên thiết bị này. Vui lòng giữ vào đường dẫn phía trên để sao chép."
              />
            ) : null}
          </>
        ) : (
          <Text testID="orders.archive-detail.full-res-empty" variant="caption" tone="muted">
            Chưa có liên kết file Full-Resolution cho cuộn phim này.
          </Text>
        )}
      </VStack>
    </Card>
  );
}

export function ArchivePreviewFramesSection({
  sortedPreviews,
  filmFormatName,
  isFramesReady,
  onSelectFrame,
  onImageError,
}: {
  readonly sortedPreviews: FilmArchiveRollResponse['previews'];
  readonly filmFormatName: string | null;
  readonly isFramesReady: boolean;
  readonly onSelectFrame: (index: number) => void;
  readonly onImageError: (url: string) => void;
}) {
  const isUnperforated = (filmFormatName ?? '').includes('120');
  const showNegativePreviewEntry = isFeatureEnabled('negativePreviewEntry');

  if (!isFramesReady) {
    return (
      <Card tone="muted">
        <Text variant="caption" tone="muted">
          Đang chuẩn bị danh sách khung ảnh xem trước...
        </Text>
      </Card>
    );
  }
  if (sortedPreviews.length === 0) {
    return (
      <Card tone="muted">
        <Text variant="secondary" tone="muted">
          Chưa có khung ảnh xem trước nào được tải lên.
        </Text>
      </Card>
    );
  }
  return (
    <ContactSheetGrid
      testID="orders.archive-detail.contact-sheet"
      accessibilityLabel={
        isUnperforated ? 'Bảng contact sheet phim 120' : 'Bảng contact sheet phim 35mm'
      }
    >
      {sortedPreviews.map((frame, index) => {
        const frameNo = String(frame.frameNumber).padStart(2, '0');
        const dimensionsLabel = `${frame.widthPx}×${frame.heightPx} · ${formatFileSizeLabel(frame.sizeBytes)}`;
        const checksumLabel = `SHA-256: ${formatSha256Short(frame.checksumSha256)}`;
        return (
          <ContactSheetFrame key={frame.id} unperforated={isUnperforated}>
            <HStack justify="between" align="center" gap="xs" className="flex-wrap">
              <Text variant="caption" tone="filmAccent" mono>
                {frameNo}
              </Text>
              <Text variant="caption" tone="filmMuted" mono>
                {dimensionsLabel}
              </Text>
            </HStack>
            <MediaImage
              testID={`orders.archive-detail.preview.${frame.id}`}
              uri={frame.url}
              accessibilityLabel={`Khung ảnh ${frame.frameNumber}`}
              onPress={() => onSelectFrame(index)}
              onError={() => onImageError(frame.url)}
            />
            <HStack justify="between" align="center" gap="xs" className="flex-wrap">
              <Text variant="caption" tone="filmMuted" mono>
                {checksumLabel}
              </Text>
              {showNegativePreviewEntry ? (
                <Button
                  testID={`orders.archive-detail.preview-ai.${frame.id}`}
                  label="Xem thử dương bản AI"
                  size="sm"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: '/(modals)/negative-preview' as string,
                      params: { scanFileId: String(frame.id) },
                    } as Href)
                  }
                />
              ) : null}
            </HStack>
          </ContactSheetFrame>
        );
      })}
    </ContactSheetGrid>
  );
}
