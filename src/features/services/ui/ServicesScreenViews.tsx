import type {
  CatalogItemResponse,
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import type { UserCoordinates } from '@/shared/lib';
import {
  PermissionRationaleModal,
  type PermissionRationaleModalProps,
  Screen,
  VirtualizedScreenList,
  VStack,
} from '@/shared/ui';
import type {
  DirectoryFilterValues,
  ResolvedDirectoryLabsResult,
} from '../model/directory-filters';
import { BookingWizardSection } from './BookingWizardSection';
import {
  ServicesDirectoryHeader,
  ServicesModalsFooter,
  ServicesTopHeader,
} from './ServicesScreenChrome';
import { ServicesDirectoryEmpty } from './ServicesScreenParts';

export function ServicesScreenBody({
  activeTab,
  filteredCount,
  activeError,
  isTopLoading,
  refreshing,
  onTabChange,
  onRetry,
  onRefresh,
  resolvedDirectory,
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
  showEmptyDirectory,
  onResetFilters,
  listExtraData,
  keyExtractor,
  renderDirectoryItem,
  tray,
  detailModalOpen,
  inspectedLabSummary,
  matchingLabDetail,
  isDetailLoading,
  detailError,
  selectedPackage,
  onRetryDetail,
  onSelectPackage,
  onCloseDetail,
  recommendationsOpen,
  onInspectLab,
  onCloseRecommendations,
  permissionModalProps,
  reorderOrderId,
  onApplyReorderPackage,
  onOrderCreated,
}: {
  readonly activeTab: 'directory' | 'booking';
  readonly filteredCount: number;
  readonly activeError: unknown;
  readonly isTopLoading: boolean;
  readonly refreshing: boolean;
  readonly onTabChange: (tab: 'directory' | 'booking') => void;
  readonly onRetry: () => void;
  readonly onRefresh: () => void;
  readonly resolvedDirectory: ResolvedDirectoryLabsResult;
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
  readonly showEmptyDirectory: boolean;
  readonly onResetFilters: () => void;
  readonly listExtraData: unknown;
  readonly keyExtractor: (lab: PublicFilmLabSummaryResponse) => string;
  readonly renderDirectoryItem: (info: {
    readonly item: PublicFilmLabSummaryResponse;
  }) => React.ReactElement | null;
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
  readonly selectedPackage: PublicServicePackage | null;
  readonly onRetryDetail: () => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onCloseDetail: () => void;
  readonly recommendationsOpen: boolean;
  readonly onInspectLab: (labId: number) => void;
  readonly onCloseRecommendations: () => void;
  readonly permissionModalProps: PermissionRationaleModalProps;
  readonly reorderOrderId: number | null;
  readonly onApplyReorderPackage: (pkg: PublicServicePackage) => void;
  readonly onOrderCreated: () => void;
}) {
  const footerContent = (
    <>
      <ServicesModalsFooter
        activeTab={activeTab}
        tray={tray}
        detailModalOpen={detailModalOpen}
        inspectedLabSummary={inspectedLabSummary}
        matchingLabDetail={matchingLabDetail}
        isDetailLoading={isDetailLoading}
        detailError={detailError}
        selectedPackageId={selectedPackage?.id ?? null}
        locating={locating}
        onRequestCurrentLocation={() => onRequestCurrentLocation()}
        onRetryDetail={onRetryDetail}
        onSelectPackage={onSelectPackage}
        onSelectPackageFromCompare={(lab, pkg) => {
          tray.closeCompareModal();
          onSelectPackage(lab, pkg);
        }}
        onCloseDetail={onCloseDetail}
        appliedFilters={appliedFilters}
        serviceTypes={serviceTypes}
        processes={processes}
        formats={formats}
        recommendationsOpen={recommendationsOpen}
        onInspectLab={onInspectLab}
        onCloseRecommendations={onCloseRecommendations}
      />
      <PermissionRationaleModal {...permissionModalProps} />
    </>
  );

  if (activeTab === 'directory') {
    return (
      <VirtualizedScreenList
        testID="services.screen"
        edges="top"
        numColumns={2}
        footer={footerContent}
        refreshing={refreshing}
        onRefresh={onRefresh}
        data={resolvedDirectory.labs}
        extraData={listExtraData}
        keyExtractor={keyExtractor}
        ListHeaderComponent={
          <ServicesDirectoryHeader
            directory={resolvedDirectory}
            activeTab={activeTab}
            activeError={activeError}
            isLoading={isTopLoading}
            onTabChange={onTabChange}
            onRetry={onRetry}
            draft={draft}
            onRestoreDraft={onRestoreDraft}
            onDiscardDraft={onDiscardDraft}
            search={search}
            onChangeSearch={onChangeSearch}
            appliedFilters={appliedFilters}
            filterOpen={filterOpen}
            serviceTypes={serviceTypes}
            processes={processes}
            formats={formats}
            labCountsByProvince={labCountsByProvince}
            locating={locating}
            locationError={locationError}
            onRequestCurrentLocation={onRequestCurrentLocation}
            onToggleFilter={onToggleFilter}
            onApplyFilters={onApplyFilters}
            onQuickChangeSort={onQuickChangeSort}
            onQuickChangeProcessId={onQuickChangeProcessId}
            onOpenRecommendations={onOpenRecommendations}
          />
        }
        ListEmptyComponent={
          <ServicesDirectoryEmpty show={showEmptyDirectory} onReset={onResetFilters} />
        }
        renderItem={renderDirectoryItem}
      />
    );
  }

  return (
    <Screen
      testID="services.screen"
      scroll
      edges="top"
      footer={footerContent}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <VStack gap="md">
        <ServicesTopHeader
          filteredCount={filteredCount}
          activeTab={activeTab}
          activeError={activeError}
          isLoading={isTopLoading}
          onTabChange={onTabChange}
          onRetry={onRetry}
        />
        <BookingWizardSection
          selectedLab={matchingLabDetail}
          selectedPackage={selectedPackage}
          reorderOrderId={reorderOrderId}
          onApplyReorderPackage={onApplyReorderPackage}
          onChooseLab={() => onTabChange('directory')}
          onOrderCreated={onOrderCreated}
        />
      </VStack>
    </Screen>
  );
}
