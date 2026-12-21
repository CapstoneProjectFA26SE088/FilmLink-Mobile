import { router } from 'expo-router';
import type { ConsignmentItemType } from '@/shared/domain';
import type { useConsignmentHistory } from '@/shared/hooks';
import { Alert, Button, Card, EmptyState, SegmentedControl, Text, VStack } from '@/shared/ui';
import {
  type ConsignmentSortOption,
  type MarketplaceFilterValues,
  mapConsignmentApiError,
} from '../model/marketplace';
import { ConsignmentFormSection } from './ConsignmentFormSection';
import { ConsignmentMineSection } from './ConsignmentMineSection';
import { MarketplaceFilterPanel } from './MarketplaceFilterPanel';

export type MarketplaceTab = 'catalog' | 'consign' | 'mine';

export function resolveMarketplaceTab(raw: string | undefined): MarketplaceTab {
  if (raw === 'consign' || raw === 'mine') {
    return raw;
  }
  return 'catalog';
}

export function resolveNumericLabId(rawLabId: string): number | 'ALL' {
  const parsedLabId = Number(rawLabId);
  return rawLabId !== 'ALL' && Number.isInteger(parsedLabId) && parsedLabId > 0
    ? parsedLabId
    : 'ALL';
}

function AuthPromptCard({ description }: { readonly description: string }) {
  return (
    <Card testID="marketplace.auth-required">
      <VStack gap="sm">
        <Text variant="heading">Đăng nhập để tiếp tục</Text>
        <Text variant="secondary" tone="muted">
          {description}
        </Text>
        <Button
          testID="marketplace.login"
          label="Đăng nhập"
          variant="primary"
          onPress={() => router.push('/(auth)/login')}
        />
      </VStack>
    </Card>
  );
}

export function MarketplaceTopSection({
  activeTab,
  totalCount,
  myReceiptsCount,
  onChangeTab,
}: {
  readonly activeTab: MarketplaceTab;
  readonly totalCount: number;
  readonly myReceiptsCount: number;
  readonly onChangeTab: (tab: MarketplaceTab) => void;
}) {
  return (
    <>
      <VStack gap="none" className="pt-2">
        <Text variant="title">Chợ ký gửi Thiết bị</Text>
        <Text variant="caption" tone="muted">
          Thiết bị analog đã kiểm định Film Lab · Đặt lịch ký gửi & Nhận tiền qua ngân hàng
        </Text>
      </VStack>

      <SegmentedControl
        testIDPrefix="marketplace.tab"
        options={[
          { value: 'catalog', label: 'Kệ hàng', count: totalCount },
          { value: 'consign', label: 'Ký gửi' },
          { value: 'mine', label: 'Của tôi', count: myReceiptsCount },
        ]}
        value={activeTab}
        onChange={onChangeTab}
      />
    </>
  );
}

export function MarketplaceCatalogHeader({
  activeTab,
  totalCount,
  myReceiptsCount,
  searchKeyword,
  appliedFilters,
  filterOpen,
  labFilterOptions,
  showLoading,
  showError,
  error,
  onChangeTab,
  onChangeSearch,
  onToggleFilter,
  onApplyFilters,
  onQuickChangeSort,
  onQuickChangeItemType,
  onRetry,
}: {
  readonly activeTab: MarketplaceTab;
  readonly totalCount: number;
  readonly myReceiptsCount: number;
  readonly searchKeyword: string;
  readonly appliedFilters: MarketplaceFilterValues;
  readonly filterOpen: boolean;
  readonly labFilterOptions: readonly { readonly value: string; readonly label: string }[];
  readonly showLoading: boolean;
  readonly showError: boolean;
  readonly error: unknown;
  readonly onChangeTab: (tab: MarketplaceTab) => void;
  readonly onChangeSearch: (value: string) => void;
  readonly onToggleFilter: () => void;
  readonly onApplyFilters: (filters: MarketplaceFilterValues) => void;
  readonly onQuickChangeSort: (sort: ConsignmentSortOption) => void;
  readonly onQuickChangeItemType: (itemType: ConsignmentItemType | 'ALL') => void;
  readonly onRetry: () => void;
}) {
  return (
    <VStack gap="md" className="pb-3">
      <MarketplaceTopSection
        activeTab={activeTab}
        totalCount={totalCount}
        myReceiptsCount={myReceiptsCount}
        onChangeTab={onChangeTab}
      />
      <MarketplaceFilterPanel
        searchKeyword={searchKeyword}
        onChangeSearch={onChangeSearch}
        appliedFilters={appliedFilters}
        expanded={filterOpen}
        labFilterOptions={labFilterOptions}
        onToggle={onToggleFilter}
        onApply={onApplyFilters}
        onQuickChangeSort={onQuickChangeSort}
        onQuickChangeItemType={onQuickChangeItemType}
      />
      {showLoading ? (
        <Card testID="marketplace.loading">
          <Text variant="secondary" tone="muted">
            Đang tải thiết bị ký gửi đang mở bán...
          </Text>
        </Card>
      ) : null}
      {showError ? (
        <VStack gap="sm">
          <Alert
            testID="marketplace.error"
            tone="danger"
            message={mapConsignmentApiError(error, 'Không thể tải danh sách thiết bị ký gửi.')}
          />
          <Button testID="marketplace.retry" label="Thử lại" variant="outline" onPress={onRetry} />
        </VStack>
      ) : null}
    </VStack>
  );
}

export function MarketplaceCatalogFooter({
  isFetchNextPageError,
  hasNextPage,
  isFetchingNextPage,
  error,
  onFetchNextPage,
}: {
  readonly isFetchNextPageError: boolean;
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly error: unknown;
  readonly onFetchNextPage: () => void;
}) {
  if (!isFetchNextPageError && !hasNextPage) {
    return null;
  }
  return (
    <VStack gap="md" className="pt-3">
      {isFetchNextPageError ? (
        <Alert
          testID="marketplace.next-error"
          tone="warning"
          message={mapConsignmentApiError(error, 'Không thể tải thêm thiết bị ký gửi.')}
        />
      ) : null}
      {hasNextPage ? (
        <Button
          testID="marketplace.load-more"
          label={isFetchingNextPage ? 'Đang tải thêm...' : 'Tải thêm'}
          variant="outline"
          disabled={isFetchingNextPage}
          onPress={onFetchNextPage}
        />
      ) : null}
    </VStack>
  );
}

export function MarketplaceCatalogEmpty({
  show,
  hasActiveFilter,
  onResetFilters,
  onRetry,
}: {
  readonly show: boolean;
  readonly hasActiveFilter: boolean;
  readonly onResetFilters: () => void;
  readonly onRetry: () => void;
}) {
  if (!show) {
    return null;
  }
  return (
    <EmptyState
      testID="marketplace.empty"
      actionTestID="marketplace.reset-filter"
      title={
        hasActiveFilter ? 'Không tìm thấy thiết bị phù hợp' : 'Chưa có thiết bị nào đang mở bán'
      }
      description={
        hasActiveFilter
          ? 'Thử xóa bộ lọc hiện tại hoặc tải thêm tin đăng mới từ Film Lab.'
          : 'Hãy tải lại trang hoặc đăng ký ký gửi thiết bị của bạn tại Lab.'
      }
      actionLabel={hasActiveFilter ? 'Xóa bộ lọc' : 'Tải lại'}
      onAction={hasActiveFilter ? onResetFilters : onRetry}
    />
  );
}

export function MarketplaceSecondaryContent({
  activeTab,
  isAuthenticated,
  history,
  onChangeTab,
}: {
  readonly activeTab: 'consign' | 'mine';
  readonly isAuthenticated: boolean;
  readonly history: ReturnType<typeof useConsignmentHistory>;
  readonly onChangeTab: (tab: MarketplaceTab) => void;
}) {
  if (!isAuthenticated) {
    return (
      <AuthPromptCard
        description={
          activeTab === 'consign'
            ? 'Đăng nhập để đặt lịch mang thiết bị tới Film Lab kiểm định ký gửi.'
            : 'Đăng nhập để quản lý tài khoản nhận tiền, đề xuất giá và lịch sử ký gửi.'
        }
      />
    );
  }
  if (activeTab === 'consign') {
    return (
      <ConsignmentFormSection
        onSuccess={() => onChangeTab('catalog')}
        onOpenMineTab={() => onChangeTab('mine')}
        onBookingSaved={history.recordBooking}
      />
    );
  }
  return (
    <ConsignmentMineSection
      bookings={history.bookings}
      purchases={history.purchases}
      isHistoryLoaded={history.isLoaded}
      onUpdatePurchaseStatus={history.updatePurchaseStatus}
    />
  );
}
