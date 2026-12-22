import { useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { type FilmSimulationResponse, filmLinkApi } from '@/shared/api';
import { SimulationFormatPreset } from '@/shared/domain';
import { usePermissionPrompt } from '@/shared/hooks';
import {
  captureSimulationImageFromCamera,
  type PickedNegativeAsset,
  pickSimulationImageFromLibrary,
} from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  PermissionRationaleModal,
  Text,
  VStack,
} from '@/shared/ui';
import {
  isSimulationExpiredError,
  mapSimulationApiError,
  type SimulationPushPullStop,
  validateSimulationSubmission,
} from '../model/simulation';
import { useFilmSimulationQueries } from '../queries/useFilmSimulationQueries';
import {
  SimulationAuthPrompt,
  SimulationOptionsSelector,
  SimulationResultsStack,
  SimulationSourcePicker,
  SimulationStockSelector,
} from './FilmSimulationParts';

function revokeBlobAssetUri(uri: string | null | undefined): void {
  if (!uri?.startsWith('blob:')) {
    return;
  }
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(uri);
  }
}

export function FilmSimulationSection({
  isAuthenticated,
  onRequireLogin,
}: {
  readonly isAuthenticated: boolean;
  readonly onRequireLogin: () => void;
}) {
  const [pickedAsset, setPickedAsset] = useState<PickedNegativeAsset | null>(null);
  const [picking, setPicking] = useState(false);
  const [selectedStockId, setSelectedStockId] = useState<number | null>(null);
  const [formatPreset, setFormatPreset] = useState<SimulationFormatPreset>(
    SimulationFormatPreset.FORMAT_35MM,
  );
  const [pushPullStops, setPushPullStops] = useState<SimulationPushPullStop>(0);
  const [currentSimulation, setCurrentSimulation] = useState<FilmSimulationResponse | null>(null);
  const [pinnedComparison, setPinnedComparison] = useState<FilmSimulationResponse | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [refreshingTarget, setRefreshingTarget] = useState<'current' | 'pinned' | null>(null);
  const retriedPreviewUrlsRef = useRef<Set<string>>(new Set());
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const { stocksQuery, stocks, activeStockId, createMutation } = useFilmSimulationQueries({
    isAuthenticated,
    selectedStockId,
    formatPreset,
    pushPullStops,
  });

  const runPickImage = async (source: 'library' | 'camera') => {
    setPicking(true);
    setLocalError(null);
    const outcome =
      source === 'library'
        ? await pickSimulationImageFromLibrary()
        : await captureSimulationImageFromCamera();
    setPicking(false);
    if (outcome.kind === 'picked') {
      if (pickedAsset?.uri !== outcome.asset.uri) {
        revokeBlobAssetUri(pickedAsset?.uri);
      }
      setPickedAsset(outcome.asset);
      return;
    }
    if (outcome.kind !== 'cancelled') {
      revokeBlobAssetUri(pickedAsset?.uri);
      setPickedAsset(null);
      setLocalError(outcome.message);
    }
  };

  const handlePickImage = (source: 'library' | 'camera') => {
    const deniedMsg =
      source === 'camera'
        ? 'Cần cấp quyền máy ảnh để chụp ảnh tham chiếu.'
        : 'Cần cấp quyền thư viện ảnh để chọn ảnh tham chiếu.';
    void ensurePermission(
      source === 'camera' ? 'camera' : 'photoLibrary',
      () => void runPickImage(source),
      (blocked) => {
        if (!blocked) {
          setLocalError(deniedMsg);
        }
      },
    );
  };

  const handleSubmit = async () => {
    const validation = validateSimulationSubmission({
      isAuthenticated,
      filmStockId: activeStockId,
      hasAsset: pickedAsset !== null,
    });
    if (validation || pickedAsset === null) {
      setLocalError(validation);
      return;
    }
    setLocalError(null);
    try {
      const created = await createMutation.mutateAsync(pickedAsset);
      setCurrentSimulation(created);
    } catch (error) {
      setLocalError(mapSimulationApiError(error));
    }
  };

  const setTargetSimulation = (
    target: 'current' | 'pinned',
    value: FilmSimulationResponse | null,
  ) => {
    if (target === 'current') {
      setCurrentSimulation(value);
      return;
    }
    setPinnedComparison(value);
  };

  const handleRefresh = async (
    id: number,
    target: 'current' | 'pinned',
    previewUrl: string,
    force: boolean,
  ) => {
    const retryKey = `${target}:${id}:${previewUrl}`;
    if (!force) {
      if (refreshingTarget !== null || retriedPreviewUrlsRef.current.has(retryKey)) {
        return;
      }
      retriedPreviewUrlsRef.current.add(retryKey);
    } else if (refreshingTarget !== null) {
      return;
    }
    setRefreshingTarget(target);
    setLocalError(null);
    try {
      const fresh = await filmLinkApi.fetchFilmSimulation(id);
      setTargetSimulation(target, fresh);
    } catch (error) {
      const message = mapSimulationApiError(error);
      setLocalError(message);
      if (isSimulationExpiredError(error)) {
        setTargetSimulation(target, null);
      }
    } finally {
      setRefreshingTarget(null);
    }
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="px-4 py-3"
      keyboardShouldPersistTaps="handled"
    >
      <VStack
        testID="ai.simulation.container"
        gap="md"
        className="w-full max-w-lg self-center pb-8"
      >
        <Card tone="muted">
          <VStack gap="xs">
            <Badge label="Giả lập màu phim" tone="brand" />
            <Text variant="section">Phòng giả lập màu Film</Text>
            <Text variant="caption" tone="muted">
              Mô phỏng tông màu, hạt và khung crop theo dòng phim thật trước khi chụp hoặc đặt lab.
              Ảnh xem trước được lưu tạm 24 giờ và không ảnh hưởng đơn hàng.
            </Text>
          </VStack>
        </Card>

        {!isAuthenticated ? (
          <SimulationAuthPrompt onRequireLogin={onRequireLogin} />
        ) : (
          <VStack gap="md">
            <SimulationSourcePicker
              pickedAsset={pickedAsset}
              picking={picking}
              onPickLibrary={() => void handlePickImage('library')}
              onPickCamera={() => void handlePickImage('camera')}
              onClear={() => {
                revokeBlobAssetUri(pickedAsset?.uri);
                setPickedAsset(null);
                setLocalError(null);
              }}
            />

            <SimulationStockSelector
              stocks={stocks}
              isLoading={stocksQuery.isLoading}
              isError={stocksQuery.isError}
              errorText={stocksQuery.isError ? mapSimulationApiError(stocksQuery.error) : null}
              selectedStockId={activeStockId}
              onSelectStock={setSelectedStockId}
              onRetry={() => void stocksQuery.refetch()}
            />

            <SimulationOptionsSelector
              formatPreset={formatPreset}
              pushPullStops={pushPullStops}
              onSelectFormat={setFormatPreset}
              onSelectPushPull={setPushPullStops}
            />

            {localError ? (
              <Alert testID="ai.simulation.error" tone="danger" message={localError} />
            ) : null}

            <HStack gap="xs" className="flex-wrap">
              <Button
                testID="ai.simulation.submit"
                label={createMutation.isPending ? 'Đang xử lý giả lập...' : 'Tạo ảnh giả lập'}
                variant="primary"
                loading={createMutation.isPending}
                onPress={() => void handleSubmit()}
              />
              {pinnedComparison ? (
                <Button
                  testID="ai.simulation.clear-compare"
                  label="Bỏ mốc so sánh"
                  variant="outline"
                  size="sm"
                  onPress={() => setPinnedComparison(null)}
                />
              ) : null}
            </HStack>

            <SimulationResultsStack
              currentSimulation={currentSimulation}
              pinnedComparison={pinnedComparison}
              refreshingTarget={refreshingTarget}
              onRefresh={(id, target, previewUrl, force) =>
                void handleRefresh(id, target, previewUrl, force)
              }
              onPinCompare={setPinnedComparison}
            />
          </VStack>
        )}
      </VStack>
      <PermissionRationaleModal {...permissionModalProps} />
    </ScrollView>
  );
}
