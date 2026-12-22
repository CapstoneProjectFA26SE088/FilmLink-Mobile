import { useState } from 'react';
import { filmLinkApi, type ServiceOrderQuoteResponse } from '@/shared/api';
import { authStore } from '@/shared/domain';
import { useCurrentLocation, usePermissionPrompt } from '@/shared/hooks';
import {
  formatDateTimeVn,
  formatVnd,
  reverseGeocodeWithFallback,
  type UserCoordinates,
  useStore,
} from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FilterChipGroup,
  HStack,
  Icon,
  Input,
  LabMapView,
  PermissionRationaleModal,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildPickupWindowRange,
  type LiveBookingDraft,
  type LiveBookingRollDraft,
  type QuoteRollWarningSummary,
} from '../model/services';
import { AddressAutocompleteField } from './AddressAutocompleteField';

export function PickupFieldsSection({
  draft,
  onUpdateDraft,
}: {
  readonly draft: LiveBookingDraft;
  readonly onUpdateDraft: (updater: (prev: LiveBookingDraft) => LiveBookingDraft) => void;
}) {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const { locating, coords, locationError, fetchCurrentLocation, setLocationError } =
    useCurrentLocation();
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();
  const [pickupCoords, setPickupCoords] = useState<UserCoordinates | null>(null);
  const [reverseBusy, setReverseBusy] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const handleUseCurrentLocation = () => {
    setLocationNotice(null);
    void ensurePermission(
      'location',
      () => {
        void (async () => {
          const outcome = await fetchCurrentLocation();
          if (outcome.kind !== 'ok') {
            return;
          }
          setPickupCoords(outcome.coords);
          setReverseBusy(true);
          const resolved = await reverseGeocodeWithFallback({
            lat: outcome.coords.latitude,
            lng: outcome.coords.longitude,
            isAuthenticated,
            beReverseGeocode: filmLinkApi.reverseGeocode,
          });
          setReverseBusy(false);
          if (resolved) {
            onUpdateDraft((prev) => ({
              ...prev,
              customerAddressLine: resolved.formattedAddress,
              customerDistrict: resolved.district || prev.customerDistrict,
              customerProvince: resolved.province || prev.customerProvince,
            }));
            setLocationNotice(
              resolved.source === 'backend'
                ? 'Đã tự động điền địa chỉ từ vị trí hiện tại.'
                : 'Đã tự động điền địa chỉ từ định vị thiết bị. Vui lòng kiểm tra lại số nhà/quận.',
            );
            return;
          }
          setLocationError(
            'Đã lấy được tọa độ GPS nhưng chưa quy đổi được tên đường. Vui lòng nhập địa chỉ thủ công.',
          );
        })();
      },
      (blocked) => {
        if (!blocked) {
          setLocationError('Bạn cần cấp quyền vị trí để tự động điền địa chỉ lấy phim.');
        }
      },
    );
  };

  const activeCoords = pickupCoords ?? coords;

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" className="flex-1">
            Thông tin lấy phim tận nơi
          </Text>
          <Button
            testID="services.booking.pickup-use-location"
            label="Dùng vị trí hiện tại"
            size="sm"
            variant="outline"
            loading={locating || reverseBusy}
            icon={<Icon name="locate-outline" size="xs" tone="brand" />}
            onPress={handleUseCurrentLocation}
          />
        </HStack>
        {locationError ? (
          <Alert
            testID="services.booking.pickup-location-error"
            tone="warning"
            message={locationError}
          />
        ) : null}
        {locationNotice ? (
          <Alert
            testID="services.booking.pickup-location-notice"
            tone="success"
            message={locationNotice}
          />
        ) : null}
        {activeCoords ? (
          <LabMapView
            testID="services.booking.pickup-map"
            center={activeCoords}
            userLocation={activeCoords}
            markers={[
              {
                id: 0,
                title: draft.customerAddressLine.trim() || 'Vị trí lấy phim',
                latitude: activeCoords.latitude,
                longitude: activeCoords.longitude,
                selected: true,
              },
            ]}
            selectedMarkerId={0}
            height={160}
            zoomDelta={0.01}
          />
        ) : null}
        <AddressAutocompleteField
          testIDPrefix="services.geocoding.pickup"
          label="Tìm nhanh địa chỉ (tự điền quận/tỉnh)"
          biasCoords={
            activeCoords ? { lat: activeCoords.latitude, lng: activeCoords.longitude } : null
          }
          onSelectAddress={(applied) => {
            setPickupCoords({ latitude: applied.latitude, longitude: applied.longitude });
            setLocationError(null);
            onUpdateDraft((prev) => ({
              ...prev,
              customerAddressLine: applied.customerAddressLine,
              customerDistrict: applied.customerDistrict || prev.customerDistrict,
              customerProvince: applied.customerProvince || prev.customerProvince,
            }));
          }}
        />
        <Input
          testID="services.booking.pickup-address"
          label="Địa chỉ nhận phim"
          required
          value={draft.customerAddressLine}
          onChangeText={(customerAddressLine) =>
            onUpdateDraft((prev) => ({ ...prev, customerAddressLine }))
          }
          placeholder="42 Nguyễn Huệ"
        />
        <Input
          testID="services.booking.pickup-district"
          label="Quận / Huyện"
          required
          value={draft.customerDistrict}
          onChangeText={(customerDistrict) =>
            onUpdateDraft((prev) => ({ ...prev, customerDistrict }))
          }
          placeholder="Quận 1"
        />
        <Input
          testID="services.booking.pickup-province"
          label="Tỉnh / Thành phố"
          required
          value={draft.customerProvince}
          onChangeText={(customerProvince) =>
            onUpdateDraft((prev) => ({ ...prev, customerProvince }))
          }
          placeholder="TP.HCM"
        />
        <Input
          testID="services.booking.pickup-phone"
          label="Số điện thoại liên hệ"
          required
          value={draft.customerPhone}
          onChangeText={(customerPhone) => onUpdateDraft((prev) => ({ ...prev, customerPhone }))}
          keyboardType="phone-pad"
          placeholder="0908123456"
        />
        <FilterChipGroup
          testIDPrefix="services.booking.pickup-preset"
          label="Chọn nhanh khung giờ lấy phim"
          options={[
            { value: 'MORNING', label: 'Sáng mai (09:00–12:00)' },
            { value: 'AFTERNOON', label: 'Chiều mai (14:00–17:00)' },
          ]}
          value=""
          onChange={(preset) => {
            const range = buildPickupWindowRange(preset === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING');
            onUpdateDraft((prev) => ({
              ...prev,
              pickupWindowStartAt: range.startAt,
              pickupWindowEndAt: range.endAt,
            }));
          }}
        />
        <Input
          testID="services.booking.pickup-start"
          label="Thời gian bắt đầu (ISO)"
          value={draft.pickupWindowStartAt}
          onChangeText={(pickupWindowStartAt) =>
            onUpdateDraft((prev) => ({ ...prev, pickupWindowStartAt }))
          }
          autoCapitalize="none"
          placeholder="2026-11-23T09:00:00+07:00"
        />
        <Input
          testID="services.booking.pickup-end"
          label="Thời gian kết thúc (ISO)"
          value={draft.pickupWindowEndAt}
          onChangeText={(pickupWindowEndAt) =>
            onUpdateDraft((prev) => ({ ...prev, pickupWindowEndAt }))
          }
          autoCapitalize="none"
          placeholder="2026-11-23T12:00:00+07:00"
        />
      </VStack>
      <PermissionRationaleModal {...permissionModalProps} />
    </Card>
  );
}

function QuoteRollWarningsSection({
  warningSummary,
  rolls,
  onToggleCrossProcess,
}: {
  readonly warningSummary: QuoteRollWarningSummary;
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly onToggleCrossProcess: (index: number, checked: boolean) => void;
}) {
  const rollSeqs = Object.keys(warningSummary.warningsByRollSequence)
    .map(Number)
    .sort((a, b) => a - b);
  if (rollSeqs.length === 0) {
    return null;
  }

  return (
    <VStack gap="xs" testID="services.booking.warnings">
      {rollSeqs.map((seq) => {
        const warnings = warningSummary.warningsByRollSequence[seq] ?? [];
        const rollIdx = seq - 1;
        const rollDraft = rolls[rollIdx];
        const hasCrossProcess = warnings.some((w) => w.code === 'CROSS_PROCESS');
        return (
          <VStack key={seq} gap="xs">
            {warnings.map((warning) => (
              <Alert
                key={`${seq}-${warning.code}`}
                testID={`services.booking.roll.${rollIdx}.warning.${warning.code}`}
                tone={warning.code === 'INCOMPATIBLE_PROCESS' ? 'danger' : 'warning'}
                message={`Cuộn #${seq}: ${warning.message}`}
              />
            ))}
            {hasCrossProcess && rollDraft ? (
              <Checkbox
                testID={`services.booking.roll.${rollIdx}.cross-process-confirm`}
                checked={rollDraft.crossProcessConfirmed}
                accessibilityLabel={`Tôi xác nhận tráng chéo quy trình cho Cuộn #${seq}`}
                onToggle={() => onToggleCrossProcess(rollIdx, !rollDraft.crossProcessConfirmed)}
              >
                <Text variant="caption" tone="secondary">
                  {`Tôi xác nhận tráng chéo quy trình cho Cuộn #${seq}`}
                </Text>
              </Checkbox>
            ) : null}
          </VStack>
        );
      })}
    </VStack>
  );
}

export function QuoteSummaryCard({
  quote,
  warningSummary,
  rolls,
  onToggleCrossProcess,
}: {
  readonly quote: ServiceOrderQuoteResponse;
  readonly warningSummary: QuoteRollWarningSummary;
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly onToggleCrossProcess: (index: number, checked: boolean) => void;
}) {
  return (
    <Card testID="services.booking.quote-summary" tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Tạm tính ({quote.rolls.length} cuộn)
          </Text>
          <Text variant="caption">{formatVnd(quote.subtotalVnd)}</Text>
        </HStack>
        {quote.expressSurchargeVnd > 0 ? (
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="caption" tone="brand" className="min-w-0 shrink">
              Phụ phí Ưu tiên (Express)
            </Text>
            <Text variant="caption" tone="brand">
              {formatVnd(quote.expressSurchargeVnd)}
            </Text>
          </HStack>
        ) : null}
        {quote.printLines.map((line) => (
          <HStack
            key={`${line.printSizeId}-${line.rollSequence ?? 'all'}-${line.quantity}-${line.amountVnd}`}
            justify="between"
            align="center"
            gap="xs"
            className="flex-wrap"
          >
            <Text variant="caption" tone="secondary" className="min-w-0 shrink">
              In {line.code} × {line.quantity}
              {line.rollSequence ? ` (Cuộn #${line.rollSequence})` : ''}
            </Text>
            <Text variant="caption">{formatVnd(line.amountVnd)}</Text>
          </HStack>
        ))}
        {quote.printSubtotalVnd > 0 ? (
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="caption" tone="secondary" className="min-w-0 shrink">
              Tổng tiền in ảnh
            </Text>
            <Text variant="caption">{formatVnd(quote.printSubtotalVnd)}</Text>
          </HStack>
        ) : null}
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Phí giao nhận
          </Text>
          <Text variant="caption">{formatVnd(quote.deliveryFeeVnd)}</Text>
        </HStack>
        <HStack
          justify="between"
          align="center"
          gap="xs"
          className="flex-wrap pt-1 border-t border-border"
        >
          <Text variant="heading" className="min-w-0 shrink">
            Tổng ước tính
          </Text>
          <Text variant="title" tone="brand">
            {formatVnd(quote.estimatedTotalVnd)}
          </Text>
        </HStack>
        <Text variant="caption" tone="muted">
          Dự kiến trả: {formatDateTimeVn(quote.expectedReturnAt)}
        </Text>
        <QuoteRollWarningsSection
          warningSummary={warningSummary}
          rolls={rolls}
          onToggleCrossProcess={onToggleCrossProcess}
        />
      </VStack>
    </Card>
  );
}
