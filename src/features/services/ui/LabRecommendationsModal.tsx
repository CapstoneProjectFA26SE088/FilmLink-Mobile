import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  type LabRecommendationCriteriaResponse,
  type LabRecommendationItemResponse,
  type RecommendationCriterionResponse,
} from '@/shared/api';
import { authStore } from '@/shared/domain';
import { formatVnd, useStore } from '@/shared/lib';
import { analogFilmPalette, useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  HStack,
  Icon,
  IconButton,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildRecommendationParams,
  computeCriterionBarPercent,
  formatOnTimeRatePercent,
  formatRatingDisplay,
  formatRecommendationScore,
  mapRecommendationApiError,
} from '../model/lab-recommendations';

export type LabRecommendationsModalProps = {
  readonly visible: boolean;
  readonly filmFormatId: number | 'ALL';
  readonly filmProcessId: number | 'ALL';
  readonly lat?: number | null;
  readonly lng?: number | null;
  readonly radiusKm?: number | null;
  readonly onInspectLab: (labId: number) => void;
  readonly onClose: () => void;
};

function CriterionBarRow({ criterion }: { readonly criterion: RecommendationCriterionResponse }) {
  const { palette } = useTheme();
  const barPercent = computeCriterionBarPercent(criterion);
  const weightLabel =
    criterion.included && criterion.effectiveWeight !== null
      ? `${criterion.effectiveWeight}%`
      : 'Bỏ qua';

  return (
    <VStack gap="none">
      <HStack justify="between" align="center" gap="xs">
        <Text variant="caption" tone={criterion.included ? 'secondary' : 'muted'}>
          {criterion.label} ({weightLabel})
        </Text>
        <Text variant="caption" tone="muted">
          {criterion.included && criterion.points !== null
            ? `${criterion.points.toFixed(1)}đ`
            : '—'}
        </Text>
      </HStack>
      <View className="h-1.5 w-full rounded-full" style={{ backgroundColor: palette.surfaceMuted }}>
        <View
          className="h-1.5 rounded-full"
          style={{
            width: `${barPercent}%`,
            backgroundColor: criterion.neutral ? palette.borderStrong : palette.brand,
          }}
        />
      </View>
      <Text variant="caption" tone="muted">
        {criterion.evidence}
      </Text>
    </VStack>
  );
}

function RecommendationItemCard({
  item,
  fallback,
  onInspect,
}: {
  readonly item: LabRecommendationItemResponse;
  readonly fallback: boolean;
  readonly onInspect: () => void;
}) {
  return (
    <Card testID={`services.recommendations.item.${item.labId}`} tone="default" className="p-3">
      <VStack gap="sm">
        <HStack justify="between" align="start" gap="xs">
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="heading" numberOfLines={2}>
              {item.name}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {item.address}
            </Text>
          </VStack>
          <Badge label={`${formatRecommendationScore(item.score)}/100`} tone="brand" />
        </HStack>

        <HStack gap="xs" className="flex-wrap">
          <Badge label={`Từ ${formatVnd(item.minPriceVnd)}`} tone="neutral" />
          <Badge label={`Đánh giá: ${formatRatingDisplay(item.averageRating)}`} tone="info" />
          <Badge label={`Đúng hạn: ${formatOnTimeRatePercent(item.onTimeRate)}`} tone="success" />
          {typeof item.distanceKm === 'number' ? (
            <Badge label={`${item.distanceKm.toFixed(1)} km`} tone="neutral" />
          ) : null}
          {fallback ? <Badge label="Gợi ý dự phòng" tone="warning" /> : null}
        </HStack>

        <Text variant="secondary" tone="secondary">
          {item.reason}
        </Text>

        <VStack gap="xs">
          {item.criteria.map((criterion) => (
            <CriterionBarRow key={criterion.code} criterion={criterion} />
          ))}
        </VStack>

        <Button
          testID={`services.recommendations.inspect.${item.labId}`}
          label="Xem Phòng Lab"
          size="sm"
          variant="outline"
          onPress={onInspect}
        />
      </VStack>
    </Card>
  );
}

function CriteriaListCard({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly string[];
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <Text variant="secondary">{title}</Text>
        {items.map((entry) => (
          <Text key={entry} variant="caption" tone="secondary">
            • {entry}
          </Text>
        ))}
      </VStack>
    </Card>
  );
}

function CriteriaDetailsContent({ data }: { readonly data: LabRecommendationCriteriaResponse }) {
  return (
    <VStack gap="sm">
      <Card tone="brand">
        <VStack gap="xs">
          <Text variant="heading">Thang điểm {data.scoreRange}</Text>
          <Text variant="caption" tone="secondary">
            {data.aiRole}
          </Text>
          <Text variant="caption" tone="muted">
            {data.missingLocationRule}
          </Text>
        </VStack>
      </Card>

      <Card tone="default">
        <VStack gap="sm">
          <Text variant="secondary">5 tiêu chí chấm điểm</Text>
          {data.criteria.map((criterion) => (
            <VStack key={criterion.code} gap="none">
              <HStack justify="between" align="center">
                <Text variant="secondary">{criterion.label}</Text>
                <Badge label={`${criterion.weight}%`} tone="brand" />
              </HStack>
              <Text variant="caption" tone="muted">
                {criterion.description}
              </Text>
            </VStack>
          ))}
        </VStack>
      </Card>

      <CriteriaListCard title="Điều kiện lọc ban đầu" items={data.hardFilters} />
      <CriteriaListCard title="Lab bị loại khỏi gợi ý" items={data.exclusions} />
      <CriteriaListCard title="Dữ liệu không dùng để chấm điểm" items={data.notUsed} />

      <Card tone="muted">
        <VStack gap="xs">
          <Text variant="secondary">Xử lý thiếu dữ liệu & đồng hạng</Text>
          <Text variant="caption" tone="secondary">
            {data.neutralRule}
          </Text>
          <Text variant="caption" tone="muted">
            {data.tieBreak}
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}

function CriteriaModal({
  visible,
  onClose,
}: {
  readonly visible: boolean;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const criteriaQuery = useQuery({
    queryKey: filmLinkQueryKeys.ai.labRecommendationCriteria(),
    queryFn: filmLinkApi.fetchLabRecommendationCriteria,
    enabled: visible,
    staleTime: 60 * 60 * 1000,
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        testID="services.recommendations.criteria-modal"
        className="flex-1"
        style={{
          backgroundColor: palette.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
      >
        <View
          className="border-b px-4 py-3"
          style={{ borderColor: palette.border, backgroundColor: palette.surface }}
        >
          <HStack justify="between" align="center">
            <VStack gap="none" className="flex-1">
              <Text variant="heading">Cách AI chấm điểm Lab</Text>
              <Text variant="caption" tone="muted">
                Minh bạch trọng số & tiêu chí xếp hạng
              </Text>
            </VStack>
            <IconButton
              testID="services.recommendations.criteria-close"
              icon="close-outline"
              accessibilityLabel="Đóng hướng dẫn cách AI chấm điểm"
              onPress={onClose}
            />
          </HStack>
        </View>
        <ScrollView className="flex-1" contentContainerClassName="px-4 py-3">
          <VStack gap="sm" className="w-full max-w-lg self-center">
            {criteriaQuery.isLoading ? (
              <Card tone="muted">
                <Text variant="caption" tone="muted">
                  Đang tải quy tắc chấm điểm...
                </Text>
              </Card>
            ) : null}
            {criteriaQuery.isError ? (
              <Alert
                testID="services.recommendations.criteria-error"
                tone="danger"
                message={mapRecommendationApiError(criteriaQuery.error)}
              />
            ) : null}
            {criteriaQuery.data ? <CriteriaDetailsContent data={criteriaQuery.data} /> : null}
          </VStack>
        </ScrollView>
      </View>
    </Modal>
  );
}

export function LabRecommendationsModal({
  visible,
  filmFormatId,
  filmProcessId,
  lat,
  lng,
  radiusKm,
  onInspectLab,
  onClose,
}: LabRecommendationsModalProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [criteriaOpen, setCriteriaOpen] = useState(false);

  const params = buildRecommendationParams({ filmFormatId, filmProcessId, lat, lng, radiusKm });
  const recQuery = useQuery({
    queryKey: filmLinkQueryKeys.ai.labRecommendations(params),
    queryFn: () => filmLinkApi.fetchLabRecommendations(params),
    enabled: visible && isAuthenticated,
    staleTime: 60_000,
  });

  const data = recQuery.data;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        testID="services.recommendations.modal"
        className="flex-1"
        style={{
          backgroundColor: palette.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
      >
        <View
          className="border-b-2 px-4 py-3"
          style={{
            borderColor: palette.marigold,
            backgroundColor: analogFilmPalette.stripBg,
          }}
        >
          <HStack justify="between" align="center" gap="xs">
            <VStack gap="none" className="flex-1">
              <Text variant="heading" tone="film">
                AI Gợi ý Lab phù hợp
              </Text>
              <Text variant="caption" tone="filmAccent">
                Xếp hạng theo nhu cầu, đánh giá & đúng hạn
              </Text>
            </VStack>
            <IconButton
              testID="services.recommendations.close"
              icon="close-outline"
              accessibilityLabel="Đóng gợi ý Phòng Lab"
              onPress={onClose}
            />
          </HStack>
        </View>

        <ScrollView className="flex-1" contentContainerClassName="px-4 py-3">
          <VStack gap="sm" className="w-full max-w-lg self-center">
            <HStack justify="between" align="center" gap="xs" className="flex-wrap">
              <Button
                testID="services.recommendations.criteria-open"
                label="Cách AI chấm điểm"
                size="sm"
                variant="outline"
                icon={<Icon name="information-circle-outline" size="xs" tone="brand" />}
                onPress={() => setCriteriaOpen(true)}
              />
              {data?.coldStart ? <Badge label="Gợi ý khởi đầu" tone="info" /> : null}
              {data?.fallback ? <Badge label="Lý do dự phòng" tone="warning" /> : null}
            </HStack>

            {!isAuthenticated ? (
              <Alert
                testID="services.recommendations.auth-required"
                tone="warning"
                message="Vui lòng đăng nhập để nhận gợi ý Phòng Lab cá nhân hóa."
              />
            ) : null}

            {isAuthenticated && recQuery.isLoading ? (
              <Card testID="services.recommendations.loading" tone="muted">
                <Text variant="caption" tone="muted">
                  Đang chấm điểm các Phòng Lab phù hợp...
                </Text>
              </Card>
            ) : null}

            {isAuthenticated && recQuery.isError ? (
              <VStack gap="xs">
                <Alert
                  testID="services.recommendations.error"
                  tone="danger"
                  message={mapRecommendationApiError(recQuery.error)}
                />
                <Button
                  testID="services.recommendations.retry"
                  label="Thử lại"
                  size="sm"
                  variant="outline"
                  onPress={() => void recQuery.refetch()}
                />
              </VStack>
            ) : null}

            {data?.notice ? (
              <Alert
                testID="services.recommendations.radius-notice"
                tone="info"
                message={data.notice}
              />
            ) : null}

            {isAuthenticated && data && data.items.length === 0 ? (
              <EmptyState
                testID="services.recommendations.empty"
                title="Chưa có Phòng Lab phù hợp"
                description="Hãy mở rộng bộ lọc khổ phim, quy trình hoặc bán kính tìm kiếm."
                icon={<Icon name="sparkles-outline" size="lg" tone="muted" />}
              />
            ) : null}

            {data?.items.map((item) => (
              <RecommendationItemCard
                key={item.labId}
                item={item}
                fallback={data.fallback}
                onInspect={() => {
                  onClose();
                  onInspectLab(item.labId);
                }}
              />
            ))}
          </VStack>
        </ScrollView>

        <CriteriaModal visible={criteriaOpen} onClose={() => setCriteriaOpen(false)} />
      </View>
    </Modal>
  );
}
