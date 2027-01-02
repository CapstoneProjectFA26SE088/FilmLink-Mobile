import { type Href, router } from 'expo-router';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import { useDeferredMount } from '@/shared/hooks';
import { formatVnd, shareTextContent, type UserCoordinates } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  FilmCanisterChip,
  FullScreenModal,
  HStack,
  Icon,
  IconButton,
  MediaImage,
  Text,
  VStack,
} from '@/shared/ui';
import { formatOpeningHoursSummary, mapServiceApiError } from '../model/services';
import { LabLocationSection } from './LabLocationSection';
import { LabPostsPanel } from './LabPostsPanel';
import { LabRatingBadge } from './LabRatingBadge';
import { LabReviewsPanel } from './LabReviewsPanel';
import { LabSamplesStrip } from './LabSamplesStrip';

export type LabDetailModalProps = {
  readonly visible: boolean;
  readonly labSummary: PublicFilmLabSummaryResponse | null;
  readonly labDetail: PublicFilmLabResponse | null;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly selectedPackageId: number | null;
  readonly userCoords?: UserCoordinates | null;
  readonly locating?: boolean;
  readonly onRequestCurrentLocation?: () => void;
  readonly onRetry: () => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onClose: () => void;
};

function LabPackageRow({
  pkg,
  isSelected,
  onSelect,
}: {
  readonly pkg: PublicServicePackage;
  readonly isSelected: boolean;
  readonly onSelect: (pkg: PublicServicePackage) => void;
}) {
  return (
    <Card tone={isSelected ? 'brand' : 'muted'} className="p-3">
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="xs" className="flex-1 min-w-0">
          <Text variant="secondary" className="font-semibold">
            {pkg.packageName}
          </Text>
          <HStack gap="xs" align="center" className="flex-wrap">
            <FilmCanisterChip
              testID={`services.pkg-canister.${pkg.id}`}
              label={pkg.filmProcess.displayName}
              processCode={pkg.filmProcess.code}
            />
            <Text variant="caption" tone="muted">
              {pkg.filmFormat.displayName} · {pkg.turnaroundDays} ngày
            </Text>
          </HStack>
        </VStack>
        <Button
          testID={`services.pkg.${pkg.id}`}
          label={formatVnd(pkg.priceVnd)}
          size="sm"
          variant={isSelected ? 'primary' : 'outline'}
          onPress={() => onSelect(pkg)}
        />
      </HStack>
    </Card>
  );
}

function LabDetailBody({
  visible,
  labDetail,
  distanceKm,
  userCoords,
  locating,
  onRequestCurrentLocation,
  selectedPackageId,
  onSelectPackage,
  onOpenAuthorProfile,
}: {
  readonly visible: boolean;
  readonly labDetail: PublicFilmLabResponse;
  readonly distanceKm: number | null;
  readonly userCoords: UserCoordinates | null;
  readonly locating: boolean;
  readonly onRequestCurrentLocation?: () => void;
  readonly selectedPackageId: number | null;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onOpenAuthorProfile: (accountId: number) => void;
}) {
  const coverImage = labDetail.images[0];

  return (
    <VStack gap="md">
      {coverImage ? (
        <MediaImage
          uri={coverImage.url}
          accessibilityLabel={`Ảnh ${labDetail.labName}`}
          className="h-52 w-full rounded-xl"
        />
      ) : null}

      {labDetail.description ? (
        <Text variant="body" tone="secondary">
          {labDetail.description}
        </Text>
      ) : null}

      <Card tone="muted" className="p-3">
        <Text variant="caption" tone="secondary">
          {formatOpeningHoursSummary(labDetail.openingHours)}
        </Text>
      </Card>

      <LabLocationSection
        labDetail={labDetail}
        distanceKm={distanceKm}
        userCoords={userCoords}
        locating={locating}
        onRequestCurrentLocation={onRequestCurrentLocation}
      />

      <VStack gap="xs">
        <Text variant="heading">Gói dịch vụ tráng & scan</Text>
        {labDetail.packages.length === 0 ? (
          <Text variant="caption" tone="muted">
            Phòng Lab chưa công khai gói dịch vụ trực tuyến.
          </Text>
        ) : (
          <VStack gap="xs">
            {labDetail.packages.map((pkg) => (
              <LabPackageRow
                key={pkg.id}
                pkg={pkg}
                isSelected={pkg.id === selectedPackageId}
                onSelect={(chosenPkg) => onSelectPackage(labDetail, chosenPkg)}
              />
            ))}
          </VStack>
        )}
      </VStack>

      {labDetail.printPrices.length > 0 ? (
        <Card tone="muted" className="p-3">
          <VStack gap="xs">
            <Text variant="secondary" className="font-semibold">
              Bảng giá in ảnh tại Lab ({labDetail.printPrices.length} khổ)
            </Text>
            {labDetail.printPrices.map((size) => (
              <Text key={size.printSizeId} variant="caption" tone="muted">
                {size.code}:{' '}
                {size.tiers
                  .map((tier) => `từ ${tier.minQuantity} tấm ${formatVnd(tier.unitPriceVnd)}`)
                  .join(' · ')}
              </Text>
            ))}
          </VStack>
        </Card>
      ) : null}

      <LabSamplesStrip labId={labDetail.id} visible={visible} />

      <LabPostsPanel labId={labDetail.id} visible={visible} />

      <LabReviewsPanel
        labId={labDetail.id}
        visible={visible}
        onOpenAuthorProfile={onOpenAuthorProfile}
      />
    </VStack>
  );
}

function resolveLabHeaderMeta(
  labDetail: PublicFilmLabResponse | null,
  labSummary: PublicFilmLabSummaryResponse | null,
): { readonly title: string; readonly address: string } {
  const title = labDetail?.labName ?? labSummary?.labName ?? 'Chi tiết Phòng Lab';
  if (labDetail) {
    return {
      title,
      address: `${labDetail.addressLine}, ${labDetail.district}, ${labDetail.province}`,
    };
  }
  if (labSummary) {
    return {
      title,
      address: `${labSummary.addressLine}, ${labSummary.district}, ${labSummary.province}`,
    };
  }
  return { title, address: '' };
}

function LabDetailModalContent({
  visible,
  labDetail,
  distanceKm,
  userCoords,
  locating,
  onRequestCurrentLocation,
  isLoading,
  error,
  isDeferredReady,
  selectedPackageId,
  onRetry,
  onSelectPackage,
  onOpenAuthorProfile,
}: {
  readonly visible: boolean;
  readonly labDetail: PublicFilmLabResponse | null;
  readonly distanceKm: number | null;
  readonly userCoords: UserCoordinates | null;
  readonly locating: boolean;
  readonly onRequestCurrentLocation?: () => void;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly isDeferredReady: boolean;
  readonly selectedPackageId: number | null;
  readonly onRetry: () => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onOpenAuthorProfile: (accountId: number) => void;
}) {
  if (isLoading && !labDetail) {
    return (
      <Card testID="services.lab-detail.loading" tone="muted">
        <Text variant="secondary" tone="muted">
          Đang tải chi tiết và bảng giá Phòng Lab...
        </Text>
      </Card>
    );
  }
  if (error && !labDetail) {
    return (
      <VStack gap="sm">
        <Alert
          testID="services.lab-detail.error"
          tone="danger"
          message={mapServiceApiError(error)}
        />
        <Button
          testID="services.lab-detail.retry"
          label="Thử lại"
          variant="outline"
          size="sm"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  if (!labDetail) {
    return null;
  }
  if (!isDeferredReady) {
    return (
      <Card tone="muted">
        <Text variant="caption" tone="muted">
          Đang chuẩn bị danh sách gói dịch vụ...
        </Text>
      </Card>
    );
  }
  return (
    <LabDetailBody
      visible={visible}
      labDetail={labDetail}
      distanceKm={distanceKm}
      userCoords={userCoords}
      locating={locating}
      onRequestCurrentLocation={onRequestCurrentLocation}
      selectedPackageId={selectedPackageId}
      onSelectPackage={onSelectPackage}
      onOpenAuthorProfile={onOpenAuthorProfile}
    />
  );
}

export function LabDetailModal({
  visible,
  labSummary,
  labDetail,
  isLoading,
  error,
  selectedPackageId,
  userCoords = null,
  locating = false,
  onRequestCurrentLocation,
  onRetry,
  onSelectPackage,
  onClose,
}: LabDetailModalProps) {
  const insets = useSafeAreaInsets();
  const isDeferredReady = useDeferredMount(visible);
  const { title, address } = resolveLabHeaderMeta(labDetail, labSummary);
  const activeLabId = labDetail?.id ?? labSummary?.id ?? 0;

  const handleShareLab = () => {
    const locationPart = address ? `\n${address}` : '';
    const minPrice = labDetail?.packages[0]?.priceVnd ?? labSummary?.minPriceVnd;
    const pricePart = minPrice !== undefined ? `\nTừ ${formatVnd(minPrice)}` : '';
    void shareTextContent({ title, message: `${title}${locationPart}${pricePart}` });
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      testID="services.lab-detail.modal"
      header={
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="flex-1 min-w-0">
            <HStack gap="xs" align="center" className="min-w-0">
              <Text variant="heading" className="min-w-0 shrink" numberOfLines={1}>
                {title}
              </Text>
              <Icon name="checkmark-circle" size="xs" tone="brand" />
            </HStack>
            {address ? (
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {address}
              </Text>
            ) : null}
            <HStack gap="xs" align="center" className="pt-1">
              <LabRatingBadge
                labId={activeLabId}
                testID="services.lab-detail.rating"
                variant="detail"
              />
            </HStack>
          </VStack>
          <HStack gap="xs" align="center">
            <IconButton
              testID="services.lab-detail.share"
              icon="share-outline"
              accessibilityLabel="Chia sẻ Phòng Lab"
              onPress={handleShareLab}
            />
            <IconButton
              testID="services.lab-detail.close"
              icon="close-outline"
              accessibilityLabel="Đóng chi tiết Phòng Lab"
              onPress={onClose}
            />
          </HStack>
        </HStack>
      }
    >
      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          <LabDetailModalContent
            visible={visible}
            labDetail={labDetail}
            distanceKm={labSummary?.distanceKm ?? null}
            userCoords={userCoords}
            locating={locating}
            onRequestCurrentLocation={onRequestCurrentLocation}
            isLoading={isLoading}
            error={error}
            isDeferredReady={isDeferredReady}
            selectedPackageId={selectedPackageId}
            onRetry={onRetry}
            onSelectPackage={onSelectPackage}
            onOpenAuthorProfile={(accountId) => {
              onClose();
              router.push({
                pathname: '/users/[accountId]' as string,
                params: { accountId: String(accountId) },
              } as Href);
            }}
          />
        </VStack>
      </ScrollView>
    </FullScreenModal>
  );
}
