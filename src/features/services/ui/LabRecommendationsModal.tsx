import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authStore } from '@/shared/domain';
import { useStore } from '@/shared/lib';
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
import { buildRecommendationParams, mapRecommendationApiError } from '../model/lab-recommendations';
import { useLabRecommendationsQuery } from '../queries/useLabRecommendationQueries';
import { CriteriaModal, RecommendationItemCard } from './LabRecommendationParts';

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
  const recQuery = useLabRecommendationsQuery({
    params,
    enabled: visible && isAuthenticated,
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
