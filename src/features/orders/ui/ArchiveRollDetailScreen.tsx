import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  type FilmArchiveRollResponse,
  fetchSafeRemoteImageBlob,
  filmLinkApi,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { setPendingFeedComposerSeed } from '@/shared/domain';
import { useDeferredMount, usePermissionPrompt, useRefreshOnFocus } from '@/shared/hooks';
import {
  downloadRemoteImageToDraftAsset,
  firstRouteParam,
  type RawRouteParam,
  saveRemoteImageToLibrary,
} from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  HStack,
  Icon,
  IconButton,
  ImageLightboxModal,
  PermissionRationaleModal,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import { isSignedUrlExpiredError, mapOrderApiError } from '../model/orders';
import {
  ArchiveFullResolutionCard,
  ArchiveMetadataCard,
  ArchivePreviewFramesSection,
} from './ArchiveRollDetailParts';
import { SampleConsentSection } from './SampleConsentSection';

type LightboxFeedback = {
  readonly tone: 'success' | 'warning' | 'danger' | 'info';
  readonly message: string;
};

function parseArchiveRollId(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function buildArchiveFrameFileName(detail: FilmArchiveRollResponse, frameNumber: number): string {
  return `${detail.orderCode}-roll-${detail.rollSequence}-frame-${String(frameNumber).padStart(2, '0')}.jpg`;
}

export function ArchiveRollDetailScreen() {
  const params = useLocalSearchParams<{ archiveRollId?: RawRouteParam }>();
  const archiveRollId = parseArchiveRollId(firstRouteParam(params.archiveRollId));
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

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
  const [savingFrame, setSavingFrame] = useState(false);
  const [sharingFrame, setSharingFrame] = useState(false);
  const [lightboxFeedback, setLightboxFeedback] = useState<LightboxFeedback | null>(null);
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

  const handleCloseLightbox = () => {
    setLightboxIndex(null);
    setLightboxFeedback(null);
  };

  const handleSaveFrame = (index: number) => {
    const detail = detailQuery.data;
    const frame = sortedPreviews[index];
    if (!detail || !frame || savingFrame) {
      return;
    }
    const fileName = buildArchiveFrameFileName(detail, frame.frameNumber);
    void ensurePermission(
      'photoLibrary',
      () => {
        setSavingFrame(true);
        setLightboxFeedback(null);
        void saveRemoteImageToLibrary(frame.url, fileName)
          .then((outcome) => {
            if (outcome.kind === 'saved') {
              setLightboxFeedback({
                tone: 'success',
                message: 'Đã lưu khung ảnh vào thư viện máy.',
              });
              return;
            }
            if (outcome.kind === 'opened-browser') {
              setLightboxFeedback({
                tone: 'info',
                message: 'Đã mở liên kết tải ảnh trên trình duyệt.',
              });
              return;
            }
            setLightboxFeedback({ tone: 'danger', message: outcome.message });
          })
          .finally(() => setSavingFrame(false));
      },
      (blocked) => {
        if (!blocked) {
          setLightboxFeedback({
            tone: 'warning',
            message: 'Cần cấp quyền thư viện ảnh để lưu ảnh về máy.',
          });
        }
      },
    );
  };

  const handleShareFrameToFeed = (index: number) => {
    const detail = detailQuery.data;
    const frame = sortedPreviews[index];
    if (!detail || !frame || sharingFrame) {
      return;
    }
    const fileName = buildArchiveFrameFileName(detail, frame.frameNumber);
    setSharingFrame(true);
    setLightboxFeedback(null);
    void downloadRemoteImageToDraftAsset(frame.url, fileName, {
      webBlobFetcher: fetchSafeRemoteImageBlob,
    })
      .then((outcome) => {
        if (outcome.kind === 'expired') {
          void detailQuery.refetch();
          setLightboxFeedback({ tone: 'warning', message: outcome.message });
          return;
        }
        if (outcome.kind === 'failed') {
          setLightboxFeedback({ tone: 'danger', message: outcome.message });
          return;
        }
        setPendingFeedComposerSeed({
          asset: outcome.asset,
          filmStockName: detail.filmStockName,
          camera: detail.camera,
        });
        handleCloseLightbox();
        router.push({
          pathname: '/(tabs)/community',
          params: { section: 'feed', compose: String(Date.now()) },
        });
      })
      .finally(() => setSharingFrame(false));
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
              <Text variant="title">Kho ảnh cuộn phim</Text>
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
              onSelectFrame={(idx) => {
                setLightboxFeedback(null);
                setLightboxIndex(idx);
              }}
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
        onClose={handleCloseLightbox}
        testIDPrefix="orders.archive-detail.lightbox"
        feedbackBanner={
          lightboxFeedback ? (
            <Alert
              testID="orders.archive-detail.lightbox.feedback"
              tone={lightboxFeedback.tone}
              message={lightboxFeedback.message}
            />
          ) : null
        }
        renderFooterActions={(_item, index) => (
          <HStack gap="sm">
            <Button
              testID="orders.archive-detail.lightbox.save"
              label={savingFrame ? 'Đang lưu...' : 'Lưu về máy'}
              size="sm"
              variant="outline"
              className="flex-1"
              loading={savingFrame}
              disabled={savingFrame || sharingFrame}
              icon={<Icon name="download-outline" size="xs" tone="default" />}
              onPress={() => handleSaveFrame(index)}
            />
            <Button
              testID="orders.archive-detail.lightbox.share-feed"
              label={sharingFrame ? 'Đang tải...' : 'Đăng lên Cộng đồng'}
              size="sm"
              variant="primary"
              className="flex-1"
              loading={sharingFrame}
              disabled={savingFrame || sharingFrame}
              icon={<Icon name="share-social-outline" size="xs" tone="inverse" />}
              onPress={() => handleShareFrameToFeed(index)}
            />
          </HStack>
        )}
      />
      <PermissionRationaleModal {...permissionModalProps} />
    </Screen>
  );
}
