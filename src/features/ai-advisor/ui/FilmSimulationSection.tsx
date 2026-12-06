import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import {
  type FilmSimulationResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  type SimulationFilmStockResponse,
} from '@/shared/api';
import { SimulationFormatPreset } from '@/shared/domain';
import {
  captureSimulationImageFromCamera,
  formatDateTimeVn,
  isSafeExternalUrl,
  openSafeExternalUrl,
  type PickedNegativeAsset,
  pickSimulationImageFromLibrary,
} from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Icon, MediaImage, Text, VStack } from '@/shared/ui';
import {
  formatSimulationFormatLabel,
  formatSimulationPushPullLabel,
  formatSimulationStockLabel,
  isSimulationExpiredError,
  mapSimulationApiError,
  SIMULATION_FORMAT_PRESET_OPTIONS,
  SIMULATION_PUSH_PULL_STOPS,
  type SimulationPushPullStop,
  shortSimulationSha256,
  validateSimulationSubmission,
} from '../model/simulation';

function revokeBlobAssetUri(uri: string | null | undefined): void {
  if (!uri?.startsWith('blob:')) {
    return;
  }
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(uri);
  }
}

function SimulationSourcePicker({
  pickedAsset,
  picking,
  onPickLibrary,
  onPickCamera,
  onClear,
}: {
  readonly pickedAsset: PickedNegativeAsset | null;
  readonly picking: boolean;
  readonly onPickLibrary: () => void;
  readonly onPickCamera: () => void;
  readonly onClear: () => void;
}) {
  return (
    <Card tone="muted">
      <VStack gap="sm">
        <Text variant="section">1. Chọn ảnh mẫu (JPG / PNG, ≤ 10 MB)</Text>
        <HStack gap="xs" className="flex-wrap">
          <Button
            testID="ai.simulation.pick-library"
            label={picking ? 'Đang mở...' : 'Thư viện ảnh'}
            icon={<Icon name="images-outline" size="sm" tone="default" />}
            variant="outline"
            size="sm"
            disabled={picking}
            onPress={onPickLibrary}
          />
          <Button
            testID="ai.simulation.pick-camera"
            label="Chụp ảnh"
            icon={<Icon name="camera-outline" size="sm" tone="default" />}
            variant="outline"
            size="sm"
            disabled={picking}
            onPress={onPickCamera}
          />
          {pickedAsset ? (
            <Button
              testID="ai.simulation.clear-image"
              label="Bỏ ảnh"
              variant="ghost"
              size="sm"
              onPress={onClear}
            />
          ) : null}
        </HStack>
        {pickedAsset ? (
          <VStack gap="xs">
            <MediaImage
              testID="ai.simulation.source-preview"
              uri={pickedAsset.uri}
              accessibilityLabel={`Ảnh gốc ${pickedAsset.name}`}
              resizeMode="contain"
              className="h-40 w-full rounded-lg"
            />
            <Text variant="caption" tone="muted">
              {pickedAsset.name}
            </Text>
          </VStack>
        ) : (
          <Text variant="caption" tone="muted">
            Hỗ trợ ảnh JPEG hoặc PNG tối đa 10 MB để xem trước màu film tất định.
          </Text>
        )}
      </VStack>
    </Card>
  );
}

function SimulationStockSelector({
  stocks,
  isLoading,
  isError,
  errorText,
  selectedStockId,
  onSelectStock,
  onRetry,
}: {
  readonly stocks: readonly SimulationFilmStockResponse[];
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly errorText: string | null;
  readonly selectedStockId: number | null;
  readonly onSelectStock: (id: number) => void;
  readonly onRetry: () => void;
}) {
  return (
    <Card>
      <VStack gap="xs">
        <Text variant="section">2. Dòng phim giả lập</Text>
        {isLoading ? (
          <Text variant="caption" tone="muted">
            Đang tải danh sách dòng phim hỗ trợ...
          </Text>
        ) : null}
        {isError && errorText ? (
          <VStack gap="xs">
            <Alert testID="ai.simulation.stocks-error" tone="danger" message={errorText} />
            <Button
              testID="ai.simulation.retry-stocks"
              label="Tải lại dòng phim"
              variant="outline"
              size="sm"
              onPress={onRetry}
            />
          </VStack>
        ) : null}
        {!isLoading && !isError && stocks.length === 0 ? (
          <Text variant="caption" tone="muted">
            Chưa có dòng phim nào bật hồ sơ giả lập.
          </Text>
        ) : null}
        {stocks.length > 0 ? (
          <HStack gap="xs" className="flex-wrap">
            {stocks.map((stock) => {
              const selected = stock.filmStockId === selectedStockId;
              return (
                <Button
                  key={stock.filmStockId}
                  testID={`ai.simulation.stock.${stock.filmStockId}`}
                  label={formatSimulationStockLabel(stock)}
                  variant={selected ? 'primary' : 'outline'}
                  size="sm"
                  onPress={() => onSelectStock(stock.filmStockId)}
                />
              );
            })}
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

function SimulationOptionsSelector({
  formatPreset,
  pushPullStops,
  onSelectFormat,
  onSelectPushPull,
}: {
  readonly formatPreset: SimulationFormatPreset;
  readonly pushPullStops: SimulationPushPullStop;
  readonly onSelectFormat: (value: SimulationFormatPreset) => void;
  readonly onSelectPushPull: (value: SimulationPushPullStop) => void;
}) {
  return (
    <Card>
      <VStack gap="sm">
        <VStack gap="xs">
          <Text variant="section">3. Khung hình (Crop trung tâm)</Text>
          <HStack gap="xs" className="flex-wrap">
            {SIMULATION_FORMAT_PRESET_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                testID={`ai.simulation.format.${opt.value}`}
                label={opt.label}
                variant={formatPreset === opt.value ? 'primary' : 'outline'}
                size="sm"
                onPress={() => onSelectFormat(opt.value)}
              />
            ))}
          </HStack>
        </VStack>

        <VStack gap="xs">
          <Text variant="section">4. Push / Pull ISO</Text>
          <HStack gap="xs" className="flex-wrap">
            {SIMULATION_PUSH_PULL_STOPS.map((stop) => (
              <Button
                key={stop}
                testID={`ai.simulation.stop.${stop}`}
                label={formatSimulationPushPullLabel(stop)}
                variant={pushPullStops === stop ? 'primary' : 'outline'}
                size="sm"
                onPress={() => onSelectPushPull(stop)}
              />
            ))}
          </HStack>
        </VStack>
      </VStack>
    </Card>
  );
}

function SimulationResultCard({
  title,
  simulation,
  isRefreshing,
  isPinned,
  previewTestId,
  refreshTestId,
  pinTestId,
  onRefresh,
  onAutoRefreshError,
  onPinCompare,
}: {
  readonly title: string;
  readonly simulation: FilmSimulationResponse;
  readonly isRefreshing: boolean;
  readonly isPinned?: boolean;
  readonly previewTestId?: string;
  readonly refreshTestId: string;
  readonly pinTestId?: string;
  readonly onRefresh: () => void;
  readonly onAutoRefreshError: () => void;
  readonly onPinCompare?: () => void;
}) {
  const canOpen = isSafeExternalUrl(simulation.previewUrl);

  return (
    <Card tone="brand">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Badge label={title} tone={isPinned ? 'info' : 'brand'} />
          <Badge label={formatSimulationFormatLabel(simulation.formatPreset)} tone="neutral" />
          <Badge label={formatSimulationPushPullLabel(simulation.pushPullStops)} tone="neutral" />
        </HStack>

        <Text variant="section">{simulation.filmStockName}</Text>

        <MediaImage
          testID={previewTestId}
          uri={simulation.previewUrl}
          accessibilityLabel={`Ảnh giả lập ${simulation.filmStockName}`}
          resizeMode="contain"
          className="h-56 w-full rounded-lg"
          onError={onAutoRefreshError}
        />

        <Alert testID="ai.simulation.notice" tone="info" message={simulation.notice} />

        <VStack gap="none">
          <Text variant="caption" tone="muted">
            Kích thước: {simulation.widthPx} × {simulation.heightPx} px
          </Text>
          <Text variant="caption" tone="muted">
            SHA-256: {shortSimulationSha256(simulation.outputSha256)}
          </Text>
          <Text variant="caption" tone="muted">
            Hết hạn sau 24h: {formatDateTimeVn(simulation.expiresAt)}
          </Text>
        </VStack>

        <HStack gap="xs" className="flex-wrap">
          <Button
            testID={refreshTestId}
            label={isRefreshing ? 'Đang làm mới...' : 'Làm mới link 24h'}
            variant="outline"
            size="sm"
            loading={isRefreshing}
            onPress={onRefresh}
          />
          {canOpen ? (
            <Button
              testID={`${refreshTestId}.open`}
              label="Mở ảnh JPEG"
              variant="ghost"
              size="sm"
              onPress={() => void openSafeExternalUrl(simulation.previewUrl)}
            />
          ) : null}
          {pinTestId && onPinCompare ? (
            <Button
              testID={pinTestId}
              label={isPinned ? 'Đang ghim so sánh' : 'Ghim để so sánh'}
              variant="secondary"
              size="sm"
              onPress={onPinCompare}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}

function SimulationAuthPrompt({ onRequireLogin }: { readonly onRequireLogin: () => void }) {
  return (
    <VStack gap="sm">
      <Alert
        testID="ai.simulation.auth-required"
        tone="info"
        message="Đăng nhập tài khoản FilmLink để sử dụng phòng giả lập màu Film."
      />
      <Button
        testID="ai.simulation.login"
        label="Đăng nhập để giả lập Film"
        variant="primary"
        onPress={onRequireLogin}
      />
    </VStack>
  );
}

function SimulationResultsStack({
  currentSimulation,
  pinnedComparison,
  refreshingTarget,
  onRefresh,
  onPinCompare,
}: {
  readonly currentSimulation: FilmSimulationResponse | null;
  readonly pinnedComparison: FilmSimulationResponse | null;
  readonly refreshingTarget: 'current' | 'pinned' | null;
  readonly onRefresh: (
    id: number,
    target: 'current' | 'pinned',
    previewUrl: string,
    force: boolean,
  ) => void;
  readonly onPinCompare: (simulation: FilmSimulationResponse) => void;
}) {
  const showComparison =
    pinnedComparison !== null &&
    currentSimulation !== null &&
    pinnedComparison.id !== currentSimulation.id;

  return (
    <VStack gap="md">
      {showComparison && pinnedComparison ? (
        <SimulationResultCard
          title="Mốc so sánh"
          simulation={pinnedComparison}
          isPinned
          isRefreshing={refreshingTarget === 'pinned'}
          previewTestId="ai.simulation.compare-preview"
          refreshTestId="ai.simulation.compare-refresh"
          onRefresh={() =>
            onRefresh(pinnedComparison.id, 'pinned', pinnedComparison.previewUrl, true)
          }
          onAutoRefreshError={() =>
            onRefresh(pinnedComparison.id, 'pinned', pinnedComparison.previewUrl, false)
          }
        />
      ) : null}

      {currentSimulation ? (
        <VStack testID="ai.simulation.result" gap="xs">
          <SimulationResultCard
            title={showComparison ? 'Kết quả mới nhất' : 'Kết quả giả lập'}
            simulation={currentSimulation}
            isPinned={pinnedComparison?.id === currentSimulation.id}
            isRefreshing={refreshingTarget === 'current'}
            previewTestId="ai.simulation.preview"
            refreshTestId="ai.simulation.refresh"
            pinTestId="ai.simulation.pin-compare"
            onRefresh={() =>
              onRefresh(currentSimulation.id, 'current', currentSimulation.previewUrl, true)
            }
            onAutoRefreshError={() =>
              onRefresh(currentSimulation.id, 'current', currentSimulation.previewUrl, false)
            }
            onPinCompare={() => onPinCompare(currentSimulation)}
          />
        </VStack>
      ) : null}
    </VStack>
  );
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

  const stocksQuery = useQuery({
    queryKey: filmLinkQueryKeys.ai.simulationFilmStocks(),
    queryFn: () => filmLinkApi.fetchSimulationFilmStocks(),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const stocks = stocksQuery.data ?? [];
  const activeStockId = selectedStockId ?? stocks[0]?.filmStockId ?? null;

  const createMutation = useMutation({
    mutationFn: (asset: PickedNegativeAsset) =>
      filmLinkApi.createFilmSimulation(
        {
          filmStockId: activeStockId ?? 0,
          formatPreset,
          pushPullStops,
        },
        {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType,
          blob: asset.blob,
        },
      ),
  });

  const handlePickImage = async (source: 'library' | 'camera') => {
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
            <Badge label="F-25 · BR-70 · Deterministic" tone="brand" />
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
    </ScrollView>
  );
}
