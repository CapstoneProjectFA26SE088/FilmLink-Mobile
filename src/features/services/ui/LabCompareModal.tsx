import { useState } from 'react';
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  CatalogItemResponse,
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import { useDeferredMount } from '@/shared/hooks';
import { useTheme } from '@/shared/theme';
import { Alert, Button, Card, Icon, Text, VStack } from '@/shared/ui';
import type { CompareFilterContext } from '../model/directory-filters';
import { buildCompareFooterLabel, MIN_COMPARE_LABS } from '../model/lab-compare';
import { mapServiceApiError } from '../model/services';
import { useFetchLabDetailForCompare, useLabCompareQuery } from '../queries/useLabCompareQueries';
import {
  CompareLabHeadersRow,
  CompareMetricsScrollBody,
  CompareModalHeader,
  pickInitialPackageForContext,
} from './LabCompareParts';

export type LabCompareModalProps = {
  readonly visible: boolean;
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly initialContext: CompareFilterContext;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly coords?: { readonly lat: number; readonly lng: number } | null;
  readonly onRemoveLab: (labId: number) => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onClose: () => void;
};

function LabCompareModalContent({
  labs,
  initialContext,
  coords,
  onRemoveLab,
  onSelectPackage,
  onClose,
}: Omit<LabCompareModalProps, 'visible' | 'serviceTypes' | 'processes' | 'formats'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const fetchLabDetail = useFetchLabDetailForCompare();
  const isDeferredReady = useDeferredMount(true);
  const [bookingLabId, setBookingLabId] = useState<number | null>(null);
  const [handoffError, setHandoffError] = useState<string | null>(null);

  const ids = labs.map((lab) => lab.id);
  const compareQuery = useLabCompareQuery({ ids, coords: coords ?? null });

  const handleBookLab = async (labId: number) => {
    setBookingLabId(labId);
    setHandoffError(null);
    try {
      const detail = await fetchLabDetail(labId);
      const pkg = pickInitialPackageForContext(detail, initialContext);
      if (!pkg) {
        setHandoffError('Phòng Lab này hiện chưa có gói dịch vụ đang mở bán.');
        return;
      }
      onSelectPackage(detail, pkg);
    } catch (error) {
      setHandoffError(mapServiceApiError(error));
    } finally {
      setBookingLabId(null);
    }
  };

  const items = compareQuery.data?.labs ?? [];

  return (
    <View
      testID="services.compare.modal"
      className="flex-1"
      style={{
        backgroundColor: palette.background,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      <CompareModalHeader labCount={items.length || labs.length} onClose={onClose} />

      {handoffError ? (
        <View className="px-4 pt-3">
          <Alert testID="services.compare.error" tone="danger" message={handoffError} />
        </View>
      ) : null}

      {compareQuery.isLoading || !isDeferredReady ? (
        <View className="flex-1 px-4 py-4">
          <Card testID="services.compare.loading" tone="muted">
            <Text variant="caption" tone="muted">
              Đang tải dữ liệu so sánh Phòng Lab...
            </Text>
          </Card>
        </View>
      ) : compareQuery.isError ? (
        <View className="flex-1 px-4 py-4">
          <VStack gap="sm">
            <Alert
              testID="services.compare.error"
              tone="danger"
              message={mapServiceApiError(compareQuery.error)}
            />
            <Button
              testID="services.compare.retry"
              label="Thử lại"
              size="sm"
              variant="outline"
              onPress={() => void compareQuery.refetch()}
            />
          </VStack>
        </View>
      ) : (
        <>
          <CompareLabHeadersRow items={items} onRemoveLab={onRemoveLab} />
          <CompareMetricsScrollBody items={items} />
          <View
            className="border-t px-4 py-3"
            style={{ borderColor: palette.border, backgroundColor: palette.surface }}
          >
            <View className="w-full max-w-lg flex-row flex-wrap gap-2 self-center">
              {items.map((item) => (
                <Button
                  key={item.id}
                  testID={`services.compare.book.${item.id}`}
                  label={buildCompareFooterLabel(item.labName)}
                  size="sm"
                  variant="primary"
                  icon={<Icon name="calendar-outline" size="xs" tone="inverse" />}
                  className="min-w-36 flex-1"
                  loading={bookingLabId === item.id}
                  disabled={bookingLabId !== null}
                  onPress={() => void handleBookLab(item.id)}
                />
              ))}
            </View>
          </View>
        </>
      )}
    </View>
  );
}

export function LabCompareModal({
  visible,
  labs,
  initialContext,
  coords = null,
  onRemoveLab,
  onSelectPackage,
  onClose,
}: LabCompareModalProps) {
  const isReady = visible && labs.length >= MIN_COMPARE_LABS;
  const sessionKey = `${labs.map((lab) => lab.id).join(',')}-${coords?.lat ?? ''}-${coords?.lng ?? ''}`;

  return (
    <Modal visible={isReady} animationType="slide" onRequestClose={onClose}>
      {isReady ? (
        <LabCompareModalContent
          key={sessionKey}
          labs={labs}
          initialContext={initialContext}
          coords={coords}
          onRemoveLab={onRemoveLab}
          onSelectPackage={onSelectPackage}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
