import { useQuery } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys, SIGNED_URL_STALE_TIME_MS } from '@/shared/api';
import { Card, PhotoGallery, Text, VStack } from '@/shared/ui';

const LAB_SAMPLES_PAGE_SIZE = 12;

export function LabSamplesStrip({
  labId,
  visible,
}: {
  readonly labId: number;
  readonly visible: boolean;
}) {
  const samplesQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.samples(labId, { page: 0, size: LAB_SAMPLES_PAGE_SIZE }),
    queryFn: () =>
      filmLinkApi.fetchPublicLabSamples(labId, { page: 0, size: LAB_SAMPLES_PAGE_SIZE }),
    enabled: visible && labId > 0,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const samples = samplesQuery.data?.content ?? [];
  if (samplesQuery.isLoading || samplesQuery.isError || samples.length === 0) {
    return null;
  }

  return (
    <Card testID="services.lab.samples.section" tone="muted" className="p-3">
      <VStack gap="xs">
        <Text variant="heading">Ảnh mẫu từ Lab</Text>
        <Text variant="caption" tone="muted">
          Ảnh đã được tác giả đồng ý chia sẻ làm ảnh mẫu (có watermark)
        </Text>
        <PhotoGallery
          testIDPrefix="services.lab.samples"
          lightboxTitle="Ảnh mẫu từ Phòng Lab"
          items={samples.map((sample, index) => ({
            id: `${sample.frameNumber}-${index}`,
            uri: sample.previewUrl,
            accessibilityLabel: `Ảnh mẫu khung #${sample.frameNumber} · © ${sample.authorDisplayName}`,
          }))}
        />
      </VStack>
    </Card>
  );
}
