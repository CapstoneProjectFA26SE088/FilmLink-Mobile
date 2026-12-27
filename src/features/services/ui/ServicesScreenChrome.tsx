import type {
  CatalogItemResponse,
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import {
  Alert,
  Button,
  DraftRecoveryBanner,
  Icon,
  SegmentedControl,
  Text,
  VStack,
} from '@/shared/ui';
import type { DirectoryFilterValues } from '../model/directory-filters';
import { extractFilterCoords } from '../queries/useServicesQueries';
import { DirectoryFilterPanel } from './DirectoryFilterPanel';
import { DirectoryMapSection } from './DirectoryMapSection';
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
  filteredCount,
  activeTab,
  activeError,
  isLoading,
  onTabChange,
  onRetry,
  hasRecoverableDraft,
  pendingRetry,
  lastErrorDetail,
  lastSavedAt,
  onRestoreDraft,
  onDiscardDraft,
  search,
  onChangeSearch,
  appliedFilters,
  filterOpen,
  serviceTypes,
  processes,
  formats,
  viewMode,
  onChangeViewMode,
  labs,
  mapDetailsById,
  isMapDetailsLoading,
  locating,
  locationError,
  onRequestCurrentLocation,
  onClearLocation,
  onToggleFilter,
  onApplyFilters,
  onQuickChangeSort,
  onQuickChangeProcessId,
  onOpenRecommendations,
  onInspectLab,
}: {
  readonly filteredCount: number;
  readonly activeTab: 'directory' | 'booking';
  readonly activeError: unknown;
  readonly isLoading: boolean;
  readonly onTabChange: (tab: 'directory' | 'booking') => void;
  readonly onRetry: () => void;
  readonly hasRecoverableDraft: boolean;
  readonly pendingRetry: boolean;
  readonly lastErrorDetail: string | null;
  readonly lastSavedAt: string | null;
  readonly onRestoreDraft: () => void;
  readonly onDiscardDraft: () => void;
  readonly search: string;
  readonly onChangeSearch: (next: string) => void;
  readonly appliedFilters: DirectoryFilterValues;
  readonly filterOpen: boolean;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly viewMode: 'list' | 'map';
  readonly onChangeViewMode: (mode: 'list' | 'map') => void;
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly mapDetailsById: ReadonlyMap<number, PublicFilmLabResponse>;
  readonly isMapDetailsLoading: boolean;
  readonly locating: boolean;
  readonly locationError: string | null;
  readonly onRequestCurrentLocation: () => void;
  readonly onClearLocation: () => void;
  readonly onToggleFilter: () => void;
  readonly onApplyFilters: (next: DirectoryFilterValues) => void;
  readonly onQuickChangeSort: (sort: DirectoryFilterValues['sort']) => void;
  readonly onQuickChangeProcessId: (processId: number | 'ALL') => void;
  readonly onOpenRecommendations: () => void;
  readonly onInspectLab: (labId: number) => void;
}) {
  return (
    <VStack gap="md" className="pb-3">
      <ServicesTopHeader
        filteredCount={filteredCount}
        activeTab={activeTab}
        activeError={activeError}
        isLoading={isLoading}
        onTabChange={onTabChange}
        onRetry={onRetry}
      />
      <DraftRecoveryBanner
        testID="services.directory.draft-recovery"
        visible={hasRecoverableDraft}
        pendingRetry={pendingRetry}
        lastErrorDetail={lastErrorDetail}
        lastSavedAt={lastSavedAt}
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
        locating={locating}
        onRequestCurrentLocation={onRequestCurrentLocation}
        onClearLocation={onClearLocation}
        onToggle={onToggleFilter}
        onApply={onApplyFilters}
        onQuickChangeSort={onQuickChangeSort}
        onQuickChangeProcessId={onQuickChangeProcessId}
      />
      {locationError ? (
        <Alert testID="services.location.error" tone="warning" message={locationError} />
      ) : null}
      <SegmentedControl
        testIDPrefix="services.view-mode"
        options={[
          { value: 'list', label: 'Danh sách', count: filteredCount },
          { value: 'map', label: 'Bản đồ' },
        ]}
        value={viewMode}
        onChange={onChangeViewMode}
      />
      {viewMode === 'map' ? (
        <DirectoryMapSection
          labs={labs}
          detailsById={mapDetailsById}
          isLoadingDetails={isMapDetailsLoading}
          userCoords={extractFilterCoords(appliedFilters)}
          locating={locating}
          onRequestLocation={onRequestCurrentLocation}
          onInspectLab={onInspectLab}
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
  comparedLabs,
  compareNotice,
  compareModalOpen,
  onOpenCompare,
  onClearCompare,
  onRemoveCompareLab,
  onCloseCompare,
  detailModalOpen,
  inspectedLabSummary,
  matchingLabDetail,
  isDetailLoading,
  detailError,
  selectedPackageId,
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
  readonly comparedLabs: readonly PublicFilmLabSummaryResponse[];
  readonly compareNotice: string | null;
  readonly compareModalOpen: boolean;
  readonly onOpenCompare: () => void;
  readonly onClearCompare: () => void;
  readonly onRemoveCompareLab: (labId: number) => void;
  readonly onCloseCompare: () => void;
  readonly detailModalOpen: boolean;
  readonly inspectedLabSummary: PublicFilmLabSummaryResponse | null;
  readonly matchingLabDetail: PublicFilmLabResponse | null;
  readonly isDetailLoading: boolean;
  readonly detailError: unknown;
  readonly selectedPackageId: number | null;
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
  return (
    <>
      {activeTab === 'directory' && comparedLabs.length > 0 ? (
        <ServicesCompareTray
          comparedLabs={comparedLabs}
          compareNotice={compareNotice}
          onOpenCompare={onOpenCompare}
          onClearCompare={onClearCompare}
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
          onRetry={onRetryDetail}
          onSelectPackage={onSelectPackage}
          onClose={onCloseDetail}
        />
      ) : null}
      {compareModalOpen ? (
        <LabCompareModal
          visible
          labs={comparedLabs}
          initialContext={{
            serviceTypeId: appliedFilters.serviceTypeId,
            processId: appliedFilters.processId,
            formatId: appliedFilters.formatId,
          }}
          coords={extractFilterCoords(appliedFilters)}
          serviceTypes={serviceTypes}
          processes={processes}
          formats={formats}
          onRemoveLab={onRemoveCompareLab}
          onSelectPackage={onSelectPackageFromCompare}
          onClose={onCloseCompare}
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
