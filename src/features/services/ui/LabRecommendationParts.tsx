import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  LabRecommendationCriteriaResponse,
  LabRecommendationItemResponse,
  RecommendationCriterionResponse,
} from '@/shared/api';
import { formatVnd } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert, Badge, Button, Card, HStack, IconButton, Text, VStack } from '@/shared/ui';
import {
  computeCriterionBarPercent,
  formatOnTimeRatePercent,
  formatRatingDisplay,
  formatRecommendationScore,
  mapRecommendationApiError,
} from '../model/lab-recommendations';
import { useLabRecommendationCriteriaQuery } from '../queries/useLabRecommendationQueries';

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

export function RecommendationItemCard({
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

export function CriteriaModal({
  visible,
  onClose,
}: {
  readonly visible: boolean;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const criteriaQuery = useLabRecommendationCriteriaQuery(visible);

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
