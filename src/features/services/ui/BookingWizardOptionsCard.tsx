import type { PublicFilmLabResponse, ServiceOrderQuoteResponse } from '@/shared/api';
import { HandoverMethod } from '@/shared/domain';
import {
  Button,
  Card,
  DraftRecoveryBanner,
  FilterChipGroup,
  Icon,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildPickupWindowRange,
  formatExpressTierCaption,
  type LiveBookingDraft,
  type QuoteRollWarningSummary,
} from '../model/services';
import {
  LIVE_HANDOVER_OPTIONS,
  LIVE_PAYMENT_OPTIONS,
  LIVE_SERVICE_TIER_OPTIONS,
} from '../queries/useBookingWizardQueries';
import { PickupFieldsSection, QuoteSummaryCard } from './BookingWizardParts';

export function BookingEmptySelectionView({
  hasRecoverableDraft,
  pendingRetry,
  lastErrorDetail,
  lastSavedAt,
  onRestore,
  onDiscard,
  onChooseLab,
}: {
  readonly hasRecoverableDraft: boolean;
  readonly pendingRetry: boolean;
  readonly lastErrorDetail: string | null;
  readonly lastSavedAt: string | null;
  readonly onRestore: () => void;
  readonly onDiscard: () => void;
  readonly onChooseLab: () => void;
}) {
  return (
    <VStack gap="md">
      <DraftRecoveryBanner
        testID="services.booking.draft-recovery"
        visible={hasRecoverableDraft}
        pendingRetry={pendingRetry}
        lastErrorDetail={lastErrorDetail}
        lastSavedAt={lastSavedAt}
        onRestore={onRestore}
        onDiscard={onDiscard}
      />
      <Card tone="muted">
        <VStack gap="sm">
          <Text variant="heading">Chưa chọn Phòng Lab & gói dịch vụ</Text>
          <Text variant="secondary" tone="secondary">
            Vui lòng chọn một Phòng Lab đối tác và gói tráng scan từ danh bạ trước khi tạo đơn.
          </Text>
          <Button
            testID="services.booking.choose-lab"
            label="Chọn Phòng Lab"
            variant="primary"
            onPress={onChooseLab}
          />
        </VStack>
      </Card>
    </VStack>
  );
}

export function BookingDeliveryOptionsCard({
  selectedLab,
  draft,
  quote,
  warningSummary,
  isQuoting,
  isSubmitting,
  onClearError,
  onResetExpressFull,
  onUpdateDraft,
  onToggleCrossProcess,
  onQuote,
  onSubmit,
}: {
  readonly selectedLab: PublicFilmLabResponse;
  readonly draft: LiveBookingDraft;
  readonly quote: ServiceOrderQuoteResponse | undefined;
  readonly warningSummary: QuoteRollWarningSummary;
  readonly isQuoting: boolean;
  readonly isSubmitting: boolean;
  readonly onClearError: () => void;
  readonly onResetExpressFull: () => void;
  readonly onUpdateDraft: (updater: (prev: LiveBookingDraft) => LiveBookingDraft) => void;
  readonly onToggleCrossProcess: (idx: number, checked: boolean) => void;
  readonly onQuote: () => void;
  readonly onSubmit: () => void;
}) {
  return (
    <Card>
      <VStack gap="md">
        {selectedLab.expressAvailable ? (
          <VStack gap="xs">
            <FilterChipGroup
              testIDPrefix="services.booking.tier"
              label="Tốc độ xử lý đơn hàng"
              options={LIVE_SERVICE_TIER_OPTIONS}
              value={draft.serviceTier}
              onChange={(serviceTier) => {
                onClearError();
                onResetExpressFull();
                onUpdateDraft((prev) => ({ ...prev, serviceTier }));
              }}
            />
            <Text variant="caption" tone="brand">
              {formatExpressTierCaption(selectedLab)}
            </Text>
          </VStack>
        ) : (
          <VStack gap="none">
            <Text variant="secondary">Tốc độ xử lý: Tiêu chuẩn (Standard)</Text>
            <Text testID="services.booking.tier-unavailable" variant="caption" tone="muted">
              {formatExpressTierCaption(selectedLab)}
            </Text>
          </VStack>
        )}

        <FilterChipGroup
          testIDPrefix="services.booking.payment"
          label="Phương thức thanh toán"
          options={LIVE_PAYMENT_OPTIONS}
          value={draft.paymentMethod}
          onChange={(paymentMethod) => {
            onClearError();
            onUpdateDraft((prev) => ({ ...prev, paymentMethod }));
          }}
        />

        <FilterChipGroup
          testIDPrefix="services.booking.handover"
          label="Phương thức bàn giao phim"
          options={LIVE_HANDOVER_OPTIONS}
          value={draft.handoverMethod}
          onChange={(handoverMethod) => {
            onClearError();
            const range =
              handoverMethod === HandoverMethod.PICKUP && !draft.pickupWindowStartAt
                ? buildPickupWindowRange('MORNING')
                : null;
            onUpdateDraft((prev) => ({
              ...prev,
              handoverMethod,
              ...(range
                ? { pickupWindowStartAt: range.startAt, pickupWindowEndAt: range.endAt }
                : {}),
            }));
          }}
        />

        <Text variant="caption" tone="muted">
          Hỗ trợ Tự mang đến Lab hoặc Shipper lấy nội thành với Thanh toán tại Lab hoặc VNPay. Gửi
          bưu kiện (PARCEL_SHIPPING) và COD hiện chưa khả dụng.
        </Text>

        {draft.handoverMethod === HandoverMethod.PICKUP ? (
          <PickupFieldsSection draft={draft} onUpdateDraft={onUpdateDraft} />
        ) : null}

        <Input
          testID="services.booking.note"
          label="Ghi chú kỹ thuật viên"
          value={draft.specialRequest}
          onChangeText={(specialRequest) => onUpdateDraft((prev) => ({ ...prev, specialRequest }))}
          placeholder="Ví dụ: giữ nguyên vỏ cuộn, ưu tiên tone da tự nhiên..."
          icon={<Icon name="document-text-outline" size="sm" tone="muted" />}
        />

        {quote ? (
          <QuoteSummaryCard
            quote={quote}
            warningSummary={warningSummary}
            rolls={draft.rolls}
            onToggleCrossProcess={onToggleCrossProcess}
          />
        ) : null}

        <Button
          testID="services.booking.quote"
          label={isQuoting ? 'Đang tính báo giá...' : 'Tính báo giá trực tuyến'}
          variant="outline"
          size="md"
          loading={isQuoting}
          onPress={onQuote}
        />

        <Button
          testID="services.booking.submit"
          label={isSubmitting ? 'Đang gửi đơn...' : 'Xác nhận đặt tráng & scan'}
          variant="primary"
          size="lg"
          disabled={
            warningSummary.hasIncompatibleProcess ||
            warningSummary.unconfirmedCrossProcessSequences.length > 0
          }
          loading={isSubmitting}
          onPress={onSubmit}
        />
      </VStack>
    </Card>
  );
}
