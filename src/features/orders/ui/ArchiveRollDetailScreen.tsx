import { useQuery } from '@tanstack/react-query';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  type FilmArchiveRollResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { isFeatureEnabled } from '@/shared/config';
import { useDeferredMount, useRefreshOnFocus } from '@/shared/hooks';
import {
  firstRouteParam,
  formatDateTimeVn,
  formatDateVn,
  openSafeExternalUrl,
  type RawRouteParam,
} from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  ContactSheetFrame,
  ContactSheetGrid,
  HStack,
  IconButton,
  ImageLightboxModal,
  MediaImage,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import {
  formatFileSizeLabel,
  formatSha256Short,
  isSignedUrlExpiredError,
  mapOrderApiError,
} from '../model/orders';
import { SampleConsentSection } from './SampleConsentSection';

function parseArchiveRollId(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function ArchiveMetadataCard({ detail }: { readonly detail: FilmArchiveRollResponse }) {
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

function ArchiveFullResolutionCard({ detail }: { readonly detail: FilmArchiveRollResponse }) {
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

function ArchivePreviewFramesSection({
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

export function ArchiveRollDetailScreen() {
  const params = useLocalSearchParams<{ archiveRollId?: RawRouteParam }>();
  const archiveRollId = parseArchiveRollId(firstRouteParam(params.archiveRollId));

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.archive.roll(archiveRollId ?? 0),
    queryFn: () => filmLinkApi.fetchArchiveRollDetail(archiveRollId ?? 0),
    enabled: archiveRollId !== null,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  useRefreshOnFocus(() => {
    if (archiveRollId !== null) {
      void detailQuery.refetch();
    }
  });
  const retriedPreviewUrlsRef = useRef<Set<string>>(new Set());
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const isFramesReady = useDeferredMount(Boolean(detailQuery.data));

  const sortedPreviews = [...(detailQuery.data?.previews ?? [])].sort(
    (a, b) => a.frameNumber - b.frameNumber,
  );
  const lightboxItems = sortedPreviews.map((frame) => ({
    uri: frame.url,
    caption: `Khung #${frame.frameNumber} · ${frame.widthPx} × ${frame.heightPx} px`,
  }));

  const handlePreviewImageError = (url: string) => {
    if (retriedPreviewUrlsRef.current.has(url)) {
      return;
    }
    retriedPreviewUrlsRef.current.add(url);
    void detailQuery.refetch();
  };

  return (
    <Screen
      testID="orders.archive-detail.screen"
      scroll
      edges="top"
      refreshing={detailQuery.isRefetching}
      onRefresh={() => {
        if (archiveRollId !== null) {
          void detailQuery.refetch();
        }
      }}
    >
      <VStack gap="md">
        <HStack align="center" justify="between" className="pt-2">
          <HStack gap="sm" align="center" className="flex-1 min-w-0">
            <IconButton
              testID="orders.archive-detail.back"
              icon="chevron-back"
              accessibilityLabel="Quay lại"
              onPress={() => router.back()}
            />
            <VStack gap="none" className="flex-1 min-w-0">
              <Text variant="title">Lưu trữ số cuộn phim</Text>
              <Text variant="caption" tone="muted">
                Contact sheet & thông tin cuộn phim
              </Text>
            </VStack>
          </HStack>
          {archiveRollId !== null ? (
            <Button
              testID="orders.archive-detail.refresh"
              label="Làm mới"
              size="sm"
              variant="ghost"
              onPress={() => void detailQuery.refetch()}
            />
          ) : null}
        </HStack>

        {archiveRollId === null ? (
          <Alert
            testID="orders.archive-detail.error"
            tone="danger"
            message="Mã cuộn phim lưu trữ không hợp lệ."
          />
        ) : null}

        {detailQuery.isLoading ? (
          <Card testID="orders.archive-detail.loading" tone="muted">
            <Text variant="secondary" tone="muted">
              Đang tải thông tin và ảnh xem trước...
            </Text>
          </Card>
        ) : null}

        {detailQuery.isError ? (
          <VStack gap="sm">
            <Alert
              testID="orders.archive-detail.error"
              tone="danger"
              message={mapOrderApiError(detailQuery.error)}
            />
            <Button
              testID="orders.archive-detail.retry"
              label={
                isSignedUrlExpiredError(detailQuery.error) ? 'Làm mới liên kết ảnh' : 'Thử lại'
              }
              variant="outline"
              size="sm"
              onPress={() => void detailQuery.refetch()}
            />
          </VStack>
        ) : null}

        {detailQuery.data ? (
          <VStack gap="md">
            <ArchiveMetadataCard detail={detailQuery.data} />
            <ArchiveFullResolutionCard detail={detailQuery.data} />
            <SampleConsentSection
              archiveRollId={detailQuery.data.archiveRollId}
              serviceOrderId={detailQuery.data.serviceOrderId}
            />
            <Text variant="heading">Khung ảnh xem trước ({sortedPreviews.length})</Text>
            {sortedPreviews.length > 0 ? (
              <Alert
                testID="orders.archive-detail.provenance"
                tone="info"
                message="Ảnh xem trước gắn watermark bảo vệ bản quyền FilmLink kèm mã kiểm chứng SHA-256."
              />
            ) : null}
            <ArchivePreviewFramesSection
              sortedPreviews={sortedPreviews}
              filmFormatName={detailQuery.data.filmFormatName}
              isFramesReady={isFramesReady}
              onSelectFrame={setLightboxIndex}
              onImageError={handlePreviewImageError}
            />
          </VStack>
        ) : null}
      </VStack>
      <ImageLightboxModal
        visible={lightboxIndex !== null}
        items={lightboxItems}
        initialIndex={lightboxIndex ?? 0}
        title={detailQuery.data?.filmStockName ?? 'Khung ảnh xem trước'}
        onClose={() => setLightboxIndex(null)}
        testIDPrefix="orders.archive-detail.lightbox"
      />
    </Screen>
  );
}
