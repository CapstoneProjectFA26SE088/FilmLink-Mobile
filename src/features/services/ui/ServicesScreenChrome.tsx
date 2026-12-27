import type {
  CatalogItemResponse,
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import type { UserCoordinates } from '@/shared/lib';
import {
  Alert,
  Button,
  DraftRecoveryBanner,
  Icon,
  SegmentedControl,
  Text,
  VStack,
} from '@/shared/ui';
import type {
  DirectoryFilterValues,
  ResolvedDirectoryLabsResult,
} from '../model/directory-filters';
import { extractFilterCoords } from '../queries/useServicesQueries';
import { DirectoryFilterPanel } from './DirectoryFilterPanel';
import { LabCompareModal } from './LabCompareModal';
import { LabDetailModal } from './LabDetailModal';
import { LabRecommendationsModal } from './LabRecommendationsModal';
import { ServicesCompareTray, ServicesStatusBanner } from './ServicesScreenParts';

export function ServicesTopHeader({
  filteredCount,
  activeTab,
  activeError,
  isLoading,
  onTabChange,
  onRetry,
}: {
  readonly filteredCount: number;
  readonly activeTab: 'directory' | 'booking';
  readonly activeError: unknown;
  readonly isLoading: boolean;
  readonly onTabChange: (tab: 'directory' | 'booking') => void;
  readonly onRetry: () => void;
}) {
  return (
    <>
      <VStack gap="none" className="pt-2">
        <Text variant="title">Dịch vụ Phòng Lab</Text>
        <Text variant="caption" tone="muted">
          Tìm phòng tối xác minh & Đặt lịch tráng scan
        </Text>
      </VStack>
      <SegmentedControl
        testIDPrefix="services.tab"
        options={[
          { value: 'directory', label: 'Danh bạ Lab', count: filteredCount },
          { value: 'booking', label: 'Phiếu đặt tráng scan' },
        ]}
        value={activeTab}
        onChange={onTabChange}
      />
      <ServicesStatusBanner error={activeError} isLoading={isLoading} onRetry={onRetry} />
    </>
  );
}

export function ServicesDirectoryHeader({
  directory,
  activeTab,
  activeError,
  isLoading,
  onTabChange,
  onRetry,
  draft,
  onRestoreDraft,
  onDiscardDraft,
  search,
  onChangeSearch,
  appliedFilters,
  filterOpen,
  serviceTypes,
  processes,
  formats,
  labCountsByProvince,
  locating,
  locationError,
  onRequestCurrentLocation,
  onToggleFilter,
  onApplyFilters,
  onQuickChangeSort,
  onQuickChangeProcessId,
  onOpenRecommendations,
}: {
  readonly directory: ResolvedDirectoryLabsResult;
  readonly activeTab: 'directory' | 'booking';
  readonly activeError: unknown;
  readonly isLoading: boolean;
  readonly onTabChange: (tab: 'directory' | 'booking') => void;
  readonly onRetry: () => void;
  readonly draft: {
    readonly hasRecoverableDraft: boolean;
    readonly pendingRetry: boolean;
    readonly lastErrorDetail: string | null;
    readonly lastSavedAt: string | null;
  };
  readonly onRestoreDraft: () => void;
  readonly onDiscardDraft: () => void;
  readonly search: string;
  readonly onChangeSearch: (next: string) => void;
  readonly appliedFilters: DirectoryFilterValues;
  readonly filterOpen: boolean;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly labCountsByProvince: ReadonlyMap<string, number>;
  readonly locating: boolean;
  readonly locationError: string | null;
  readonly onRequestCurrentLocation: (onResolved?: (coords: UserCoordinates) => void) => void;
  readonly onToggleFilter: () => void;
  readonly onApplyFilters: (next: DirectoryFilterValues) => void;
  readonly onQuickChangeSort: (sort: DirectoryFilterValues['sort']) => void;
  readonly onQuickChangeProcessId: (processId: number | 'ALL') => void;
  readonly onOpenRecommendations: () => void;
}) {
  const fallbackProvinceName = directory.selectedProvince?.name ?? null;
  return (
    <VStack gap="md" className="pb-3">
      <ServicesTopHeader
        filteredCount={directory.labs.length}
        activeTab={activeTab}
        activeError={activeError}
        isLoading={isLoading}
        onTabChange={onTabChange}
        onRetry={onRetry}
      />
      <DraftRecoveryBanner
        testID="services.directory.draft-recovery"
        visible={draft.hasRecoverableDraft}
        pendingRetry={draft.pendingRetry}
        lastErrorDetail={draft.lastErrorDetail}
        lastSavedAt={draft.lastSavedAt}
        onRestore={onRestoreDraft}
        onDiscard={onDiscardDraft}
      />
      <DirectoryFilterPanel
        search={search}
        onChangeSearch={onChangeSearch}
        appliedFilters={appliedFilters}
        expanded={filterOpen}
        serviceTypes={serviceTypes}
        processes={processes}
        formats={formats}
        labCountsByProvince={labCountsByProvince}
        locating={locating}
        onRequestCurrentLocation={onRequestCurrentLocation}
        onToggle={onToggleFilter}
        onApply={onApplyFilters}
        onQuickChangeSort={onQuickChangeSort}
        onQuickChangeProcessId={onQuickChangeProcessId}
      />
      {locationError ? (
        <Alert testID="services.location.error" tone="warning" message={locationError} />
      ) : null}
      {directory.isProvinceFallback && fallbackProvinceName ? (
        <Alert
          testID="services.province.fallback"
          tone="info"
          message={`Chưa có Phòng Lab tại ${fallbackProvinceName}. Đang hiển thị các Phòng Lab gần nhất theo khoảng cách ước tính.`}
        />
      ) : null}
      <Button
        testID="services.recommendations.open"
        label="AI Gợi ý Lab phù hợp"
        size="sm"
        variant="secondary"
        icon={<Icon name="sparkles-outline" size="xs" tone="brand" />}
        onPress={onOpenRecommendations}
      />
    </VStack>
  );
}

export function ServicesModalsFooter({
  activeTab,
  tray,
  detailModalOpen,
  inspectedLabSummary,
  matchingLabDetail,
  isDetailLoading,
  detailError,
  selectedPackageId,
  locating,
  onRequestCurrentLocation,
  onRetryDetail,
  onSelectPackage,
  onSelectPackageFromCompare,
  onCloseDetail,
  appliedFilters,
  serviceTypes,
  processes,
  formats,
  recommendationsOpen,
  onInspectLab,
  onCloseRecommendations,
}: {
  readonly activeTab: 'directory' | 'booking';
  readonly tray: {
    readonly comparedLabs: readonly PublicFilmLabSummaryResponse[];
    readonly compareNotice: string | null;
    readonly compareModalOpen: boolean;
    readonly openCompareModal: () => void;
    readonly handleClearCompare: () => void;
    readonly handleRemoveCompareLab: (labId: number) => void;
    readonly closeCompareModal: () => void;
  };
  readonly detailModalOpen: boolean;
  readonly inspectedLabSummary: PublicFilmLabSummaryResponse | null;
  readonly matchingLabDetail: PublicFilmLabResponse | null;
  readonly isDetailLoading: boolean;
  readonly detailError: unknown;
  readonly selectedPackageId: number | null;
  readonly locating: boolean;
  readonly onRequestCurrentLocation: () => void;
  readonly onRetryDetail: () => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onSelectPackageFromCompare: (
    lab: PublicFilmLabResponse,
    pkg: PublicServicePackage,
  ) => void;
  readonly onCloseDetail: () => void;
  readonly appliedFilters: DirectoryFilterValues;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly recommendationsOpen: boolean;
  readonly onInspectLab: (labId: number) => void;
  readonly onCloseRecommendations: () => void;
}) {
  const filterCoords = extractFilterCoords(appliedFilters);
  const userCoords: UserCoordinates | null = filterCoords
    ? { latitude: filterCoords.lat, longitude: filterCoords.lng }
    : null;

  return (
    <>
      {activeTab === 'directory' && tray.comparedLabs.length > 0 ? (
        <ServicesCompareTray
          comparedLabs={tray.comparedLabs}
          compareNotice={tray.compareNotice}
          onOpenCompare={tray.openCompareModal}
          onClearCompare={tray.handleClearCompare}
        />
      ) : null}
      {detailModalOpen && activeTab === 'directory' ? (
        <LabDetailModal
          visible
          labSummary={inspectedLabSummary}
          labDetail={matchingLabDetail}
          isLoading={isDetailLoading}
          error={detailError}
          selectedPackageId={selectedPackageId}
          userCoords={userCoords}
          locating={locating}
          onRequestCurrentLocation={onRequestCurrentLocation}
          onRetry={onRetryDetail}
          onSelectPackage={onSelectPackage}
          onClose={onCloseDetail}
        />
      ) : null}
      {tray.compareModalOpen ? (
        <LabCompareModal
          visible
          labs={tray.comparedLabs}
          initialContext={{
            serviceTypeId: appliedFilters.serviceTypeId,
            processId: appliedFilters.processId,
            formatId: appliedFilters.formatId,
          }}
          coords={filterCoords}
          serviceTypes={serviceTypes}
          processes={processes}
          formats={formats}
          onRemoveLab={tray.handleRemoveCompareLab}
          onSelectPackage={onSelectPackageFromCompare}
          onClose={tray.closeCompareModal}
        />
      ) : null}
      {recommendationsOpen ? (
        <LabRecommendationsModal
          visible
          filmFormatId={appliedFilters.formatId}
          filmProcessId={appliedFilters.processId}
          lat={appliedFilters.lat}
          lng={appliedFilters.lng}
          radiusKm={appliedFilters.radiusKm}
          onInspectLab={onInspectLab}
          onClose={onCloseRecommendations}
        />
      ) : null}
    </>
  );
}
